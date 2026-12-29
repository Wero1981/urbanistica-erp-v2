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
    Grant-ErpAccess $data UrbanisticaDB M -Recurse
    Grant-ErpAccess "$state\DatabaseConfig" UrbanisticaDB RX
    Grant-ErpAccess "$state\Logs\Database" UrbanisticaDB M
    Grant-ErpAccess "$Runtime\MariaDB" UrbanisticaDB RX

    # Iniciar MariaDB.
    Start-Service UrbanisticaDB

    # Esperar a que MariaDB acepte conexiones TCP.
    for ($i = 0; $i -lt 60; $i++) {
        $service = Get-Service UrbanisticaDB

        Write-Host "MariaDB: intento $($i + 1), estado $($service.Status), puerto $port"

        $socket = [Net.Sockets.TcpClient]::new()

        try {
            $connection = $socket.ConnectAsync("127.0.0.1", $port)

            if ($connection.Wait(1000) -and $socket.Connected) {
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

    # Mostrar logs de MariaDB sin exponer credenciales.
    if ($env:GITHUB_ACTIONS -eq 'true') {
        $log = "$state\Logs\Database\mariadb-error.log"

        if (Test-Path $log) {
            Write-Host '=== MariaDB error log ==='

            Get-Content $log -Tail 40 | ForEach-Object {
                $line = $_

                foreach ($secret in @(
                    $Settings.rootKey,
                    $Settings.setupKey,
                    $Settings.dbKey,
                    $Settings.secret
                )) {
                    if ($secret) {
                        $line = $line.Replace($secret, '[REDACTED]')
                    }
                }

                if ($line -notmatch '(?i)IDENTIFIED BY|PASSWORD|ALTER USER|CREATE USER') {
                    Write-Host $line
                }
            }
        } else {
            Write-Warning 'MariaDB no genero el archivo de errores.'
        }
    }
    # Diagnostico de WinSW y MariaDB.
if ($env:GITHUB_ACTIONS -eq 'true') {
    $logs = @(
        "$state\Logs\Database\UrbanisticaDB.err.log",
        "$state\Logs\Database\UrbanisticaDB.wrapper.log"
    )

    foreach ($log in $logs) {
        if (Test-Path -LiteralPath $log) {
            Write-Host "=== DIAGNOSTICO: $log ==="

            Get-Content -LiteralPath $log -Tail 40 |
                ForEach-Object {
                    $line = $_

                    foreach ($secret in @(
                        $Settings.rootKey,
                        $Settings.setupKey,
                        $Settings.dbKey,
                        $Settings.secret
                    )) {
                        if ($secret) {
                            $line = $line.Replace(
                                [string]$secret,
                                '[REDACTED]'
                            )
                        }
                    }

                    if ($line -notmatch '(?i)PASSWORD|SECRET|IDENTIFIED BY|ALTER USER|CREATE USER|Authorization|Bearer') {
                        Write-Host $line
                    }
                }
        }
    }
}
    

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
