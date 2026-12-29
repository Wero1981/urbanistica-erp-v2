function Test-ErpDatabaseModify($Acl, $Sid) {
    $modify = [Security.AccessControl.FileSystemRights]::Modify
    foreach ($rule in $Acl.GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier])) {
        if ($rule.IdentityReference -eq $Sid -and $rule.AccessControlType -eq 'Allow' -and
            !($rule.PropagationFlags -band [Security.AccessControl.PropagationFlags]::InheritOnly) -and
            ($rule.FileSystemRights -band $modify) -eq $modify) {
            return $true
        }
    }
    return $false
}

function Grant-ErpDatabaseContents($Directory, $Sid) {
    foreach ($item in Get-ChildItem -LiteralPath $Directory -Force) {
        $path = $item.FullName
        if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
            throw "Enlace no permitido en los datos de MariaDB: $path"
        }

        $acl = Get-Acl -LiteralPath $path
        if (!(Test-ErpDatabaseModify $acl $Sid)) {
            # Los archivos requieren una regla directa sin indicadores de herencia.
            $inheritance = if ($item.PSIsContainer) { 'ContainerInherit,ObjectInherit' } else { 'None' }
            $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new(
                $Sid, 'Modify', $inheritance, 'None', 'Allow'))
            Set-Acl -LiteralPath $path -AclObject $acl
            if (!(Test-ErpDatabaseModify (Get-Acl -LiteralPath $path) $Sid)) {
                throw "Falta permiso de modificacion para UrbanisticaDB en $path"
            }
        }

        if ($item.PSIsContainer) {
            Grant-ErpDatabaseContents $path $Sid
        }
    }
}

function Start-ErpDatabase($Settings, $Runtime, $ServiceArgs) {
    $bin = "$Runtime\MariaDB\bin"
    $data = "$state\Data"
    $ini = "$state\DatabaseConfig\my.ini"
    $initial = "$state\DatabaseConfig\initialize.sql"
    $port = $Settings.dbPort

    if (!(Test-Path "$data\mysql")) {
        if ($Settings.uuid -or (Get-ChildItem -LiteralPath $data -Force)) {
            throw 'Directorio de datos incompleto. Se conserva para recuperacion manual.'
        }

        Invoke-Checked "$bin\mariadb-install-db.exe" @(
            "--datadir=$data",
            "--port=$port"
        )
    }

    $lines = @(
        '[mysqld]',
        "basedir=$Runtime\MariaDB",
        "datadir=$data",
        'bind-address=127.0.0.1',
        "port=$port",
        'character-set-server=utf8mb4',
        'collation-server=utf8mb4_unicode_ci',
        'skip-name-resolve',
        'local-infile=0',
        'secure-file-priv=',
        'skip-log-bin',
        "log-error=$state\Logs\Database\mariadb-error.log"
    )

    if (!$Settings.uuid) {
        # El primer arranque aplica estas sentencias antes de aceptar conexiones.
        $sql = @(
            "ALTER USER 'root'@'localhost' IDENTIFIED BY '$($Settings.rootKey)';",
            "DROP USER IF EXISTS ''@'localhost', 'root'@'127.0.0.1', 'root'@'::1';",
            'CREATE DATABASE IF NOT EXISTS urbanistica CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;'
        )

        foreach ($hostName in 'localhost', '127.0.0.1') {
            $sql += "CREATE USER IF NOT EXISTS 'erp_setup'@'$hostName' IDENTIFIED BY '$($Settings.setupKey)';"
            $sql += "GRANT ALL PRIVILEGES ON urbanistica.* TO 'erp_setup'@'$hostName';"
            $sql += "CREATE USER IF NOT EXISTS 'erp_app'@'$hostName' IDENTIFIED BY '$($Settings.dbKey)';"
            $sql += "GRANT SELECT, INSERT, UPDATE, DELETE ON urbanistica.* TO 'erp_app'@'$hostName';"
        }

        [IO.File]::WriteAllLines($initial, $sql, $utf8)
    }

    $base = ($lines -join "`r`n").Replace('\', '/')
    $config = $base

    if (Test-Path $initial) {
        $config += "`r`ninit-file=" + $initial.Replace('\', '/')
    }

    [IO.File]::WriteAllText($ini, $config, $utf8)

    # Registrar el servicio de MariaDB.
    & "$PSScriptRoot\Register-Services.ps1" @ServiceArgs -DatabaseOnly

    # Asignar permisos al SID del servicio.
    # Los archivos creados por mariadb-install-db pueden tener la herencia desactivada.
    Grant-ErpAccess $data UrbanisticaDB M
    $dbSid = [Security.Principal.NTAccount]::new('NT SERVICE\UrbanisticaDB').Translate(
        [Security.Principal.SecurityIdentifier])
    Grant-ErpDatabaseContents $data $dbSid
    Grant-ErpAccess "$state\DatabaseConfig" UrbanisticaDB RX
    Grant-ErpAccess "$state\Logs\Database" UrbanisticaDB M
    Grant-ErpAccess "$Runtime\MariaDB" UrbanisticaDB RX

    # WinSW puede programar un reinicio aunque Start-Service devuelva un error.
    $startFailure = $null
    try {
        Start-Service UrbanisticaDB -ErrorAction Stop
    } catch {
        $startFailure = $_
        Write-Warning $_.Exception.GetBaseException().Message
        & sc.exe queryex UrbanisticaDB
    }

    # Esperar a que MariaDB acepte conexiones TCP.
    for ($i = 0; $i -lt 60; $i++) {
        $service = Get-Service UrbanisticaDB

        Write-Host "MariaDB: intento $($i + 1), estado $($service.Status), puerto $port"

        if ($service.Status -eq 'Stopped') {
            # Dar tiempo a la recuperacion automatica configurada a los 10 segundos.
            Start-Sleep -Seconds 1
            continue
        }

        $socket = [Net.Sockets.TcpClient]::new()

        try {
            $connection = $socket.ConnectAsync("127.0.0.1", $port)

            if ($connection.Wait(1000) -and $socket.Connected -and $service.Status -eq 'Running') {
                Write-Host "MariaDB disponible en 127.0.0.1:$port"
                return
            }
        } catch {
            # El servidor todavia no acepta conexiones.
        } finally {
            $socket.Dispose()
        }

        Start-Sleep -Seconds 1
    }

    # Diagnostico antes de retirar el servicio.
    Write-Warning "MariaDB no inicio correctamente."

    Write-Host '=== ESTADO DEL SERVICIO ==='

    Get-Service UrbanisticaDB |
        Format-List Name, Status, StartType |
        Out-Host

    Write-Host '=== ARCHIVOS DE LOG ==='

    Get-ChildItem "$state\Logs\Database" -File |
        Select-Object Name, Length, LastWriteTime |
        Format-Table |
        Out-Host

    # Verificar permisos NTFS.
    foreach ($path in @(
        "$state\Data",
        "$state\Data\aria_log_control",
        "$state\Data\ibdata1",
        "$state\DatabaseConfig",
        "$state\Logs\Database",
        "$state\Services\UrbanisticaDB",
        "$Runtime\MariaDB"
    )) {
        Write-Host "=== ACL: $path ==="
        & icacls.exe $path
    }

    # Filtrar credenciales antes de enviar los registros al log de instalacion.
    if ($env:GITHUB_ACTIONS -eq 'true') {
        foreach ($name in 'mariadb-error.log', 'UrbanisticaDB.err.log', 'UrbanisticaDB.wrapper.log') {
            $log = "$state\Logs\Database\$name"
            if (!(Test-Path -LiteralPath $log)) { continue }

            Write-Host "=== DIAGNOSTICO: $log ==="
            Get-Content -LiteralPath $log -Tail 40 -ErrorAction Continue | ForEach-Object {
                $line = $_
                foreach ($secret in $Settings.rootKey, $Settings.setupKey, $Settings.dbKey, $Settings.secret) {
                    if ($secret) {
                        $line = $line.Replace([string]$secret, '[REDACTED]')
                    }
                }
                if ($line -notmatch '(?i)PASSWORD|SECRET|IDENTIFIED BY|ALTER USER|CREATE USER|Authorization|Bearer') {
                    Write-Host $line
                }
            }
        }
    }

    if ($startFailure) { throw $startFailure }
    throw 'MariaDB no responde'
}


function Initialize-ErpBackend($Runtime, $Settings, $Environment, $AdminFile) {
    $python = "$Runtime\Python\python.exe"
    $manage = "$Runtime\backend\manage.py"

    foreach ($key in $Environment.Keys) {
        [Environment]::SetEnvironmentVariable(
            $key,
            $Environment[$key]
        )
    }

    # Utilizar la cuenta de preparacion del esquema.
    $env:DB_USER = 'erp_setup'
    $env:DB_PASSWORD = $Settings.setupKey

    Invoke-Checked $python @($manage, 'check', '--database', 'default')
    Invoke-Checked $python @($manage, 'migrate', '--noinput')
    Invoke-Checked $python @($manage, 'migrate', '--check')
    Invoke-Checked $python @($manage, 'collectstatic', '--noinput', '--verbosity', '0')

    if (!$Settings.uuid) {
        Invoke-Checked $python @($manage, 'import_postal_code')
    }

    $status = (
        Invoke-Checked $python @($manage, 'installation_status')
    ) | ConvertFrom-Json

    if ($Settings.uuid -and $status.installation_id -ne $Settings.uuid) {
        throw 'La base de datos no corresponde a la instalacion.'
    }

    if (!$status.initialized) {
        if ($Settings.uuid) {
            throw 'La instalacion existente requiere revision administrativa.'
        }

        if ($AdminFile) {
            # Entrada desatendida protegida con DPAPI.
            $admin = Import-Clixml -LiteralPath $AdminFile
        } else {
            $admin = @{
                name = Read-Host 'Nombre de instalacion'
                first = Read-Host 'Nombre del administrador'
                last = Read-Host 'Apellidos'
                user = Read-Host 'Usuario'
                email = Read-Host 'Correo'
                password = Read-Host 'Contrasena' -AsSecureString
            }

            $confirm = Read-Host 'Confirmar contrasena' -AsSecureString

            if (
                [Net.NetworkCredential]::new('', $confirm).Password -cne
                [Net.NetworkCredential]::new('', $admin.password).Password
            ) {
                throw 'Las contrasenas no coinciden'
            }
        }

        if ($admin.password -isnot [Security.SecureString]) {
            throw 'Credencial invalida'
        }

        $OutputEncoding = $utf8

        [Net.NetworkCredential]::new('', $admin.password).Password |
            & $python $manage initialize_installation `
                "--installation-name=$($admin.name)" `
                "--first-name=$($admin.first)" `
                "--last-name=$($admin.last)" `
                "--username=$($admin.user)" `
                "--email=$($admin.email)" `
                --password-stdin

        if ($LASTEXITCODE -ne 0) {
            throw 'No se pudo inicializar el administrador.'
        }
    }

    # Restaurar la cuenta de operacion con permisos limitados.
    $env:DB_USER = $Environment.DB_USER
    $env:DB_PASSWORD = $Environment.DB_PASSWORD

    $status = (
        Invoke-Checked $python @($manage, 'installation_status')
    ) | ConvertFrom-Json

    if (!$status.initialized) {
        throw 'Inicializacion incompleta.'
    }

    $Settings.uuid = $status.installation_id

    # Retirar las instrucciones de inicializacion.
    $ini = "$state\DatabaseConfig\my.ini"

    $clean = [IO.File]::ReadAllLines($ini) |
        Where-Object { $_ -notmatch '^init-file=' }

    [IO.File]::WriteAllLines($ini, $clean, $utf8)

    if (Test-Path "$state\DatabaseConfig\initialize.sql") {
        Remove-Item -LiteralPath "$state\DatabaseConfig\initialize.sql"
    }
}
