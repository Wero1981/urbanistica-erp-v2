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
        Invoke-Checked "$bin\mariadb-install-db.exe" @("--datadir=$data", "--port=$port")
    }
    $lines = @(
        '[mysqld]', "basedir=$Runtime\MariaDB", "datadir=$data", 'bind-address=127.0.0.1',
        "port=$port", 'character-set-server=utf8mb4', 'collation-server=utf8mb4_unicode_ci',
        'skip-name-resolve', 'local-infile=0', 'secure-file-priv=', 'skip-log-bin'
    )
    if (!$Settings.uuid) {
        # El primer arranque aplica estas sentencias antes de aceptar conexiones.
        $sql = @(
            "ALTER USER 'root'@'localhost' IDENTIFIED BY '$($Settings.rootKey)';",
            "DROP USER IF EXISTS ''@'localhost', 'root'@'127.0.0.1', 'root'@'::1';",
            'CREATE DATABASE IF NOT EXISTS urbanistica CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;'
        )
        foreach ($hostName in 'localhost','127.0.0.1') {
            $sql += "CREATE USER IF NOT EXISTS 'erp_setup'@'$hostName' IDENTIFIED BY '$($Settings.setupKey)';"
            $sql += "GRANT ALL PRIVILEGES ON urbanistica.* TO 'erp_setup'@'$hostName';"
            $sql += "CREATE USER IF NOT EXISTS 'erp_app'@'$hostName' IDENTIFIED BY '$($Settings.dbKey)';"
            $sql += "GRANT SELECT, INSERT, UPDATE, DELETE ON urbanistica.* TO 'erp_app'@'$hostName';"
        }
        [IO.File]::WriteAllLines($initial, $sql, $utf8)
    }
    $base = ($lines -join "`r`n").Replace('\','/')
    $config = $base
    if (Test-Path $initial) { $config += "`r`ninit-file=" + $initial.Replace('\','/') }
    [IO.File]::WriteAllText($ini, $config, $utf8)
    & "$PSScriptRoot\Register-Services.ps1" @ServiceArgs -DatabaseOnly
    Grant-ErpAccess $data UrbanisticaDB M
    Grant-ErpAccess "$state\DatabaseConfig" UrbanisticaDB RX
    Grant-ErpAccess "$state\Logs\Database" UrbanisticaDB M
    Grant-ErpAccess "$Runtime\MariaDB" UrbanisticaDB RX
    Start-Service UrbanisticaDB
    for ($i=0; $i -lt 60; $i++) {
        $socket = [Net.Sockets.TcpClient]::new()
        try { $socket.Connect("127.0.0.1", $port); return } catch [Net.Sockets.SocketException] { } finally { $socket.Dispose() }
        Start-Sleep 1
    }
    throw 'MariaDB no responde'
}

function Initialize-ErpBackend($Runtime, $Settings, $Environment, $AdminFile) {
    $python = "$Runtime\Python\python.exe"
    $manage = "$Runtime\backend\manage.py"
    foreach ($key in $Environment.Keys) { [Environment]::SetEnvironmentVariable($key, $Environment[$key]) }
    $env:DB_USER = 'erp_setup'
    $env:DB_PASSWORD = $Settings.setupKey
    Invoke-Checked $python @($manage,'check','--database','default')
    Invoke-Checked $python @($manage,'migrate','--noinput')
    Invoke-Checked $python @($manage,'migrate','--check')
    Invoke-Checked $python @($manage,'collectstatic','--noinput','--verbosity','0')
    if (!$Settings.uuid) { Invoke-Checked $python @($manage,'import_postal_code') }

    $status = (Invoke-Checked $python @($manage,'installation_status')) | ConvertFrom-Json
    if ($Settings.uuid -and $status.installation_id -ne $Settings.uuid) {
        throw 'La base de datos no corresponde a la instalacion.'
    }
    if (!$status.initialized) {
        if ($Settings.uuid) { throw 'La instalacion existente requiere revision administrativa.' }
        if ($AdminFile) {
            # Entrada desatendida explicita, protegida con DPAPI para la cuenta que instala.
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
            if ([Net.NetworkCredential]::new('', $confirm).Password -cne
                [Net.NetworkCredential]::new('', $admin.password).Password) { throw 'Las contrasenas no coinciden' }
        }
        if ($admin.password -isnot [Security.SecureString]) { throw 'Credencial invalida' }
        $OutputEncoding = $utf8
        [Net.NetworkCredential]::new('', $admin.password).Password | & $python $manage initialize_installation `
            "--installation-name=$($admin.name)" "--first-name=$($admin.first)" "--last-name=$($admin.last)" `
            "--username=$($admin.user)" "--email=$($admin.email)" --password-stdin
        if ($LASTEXITCODE -ne 0) { throw 'No se pudo inicializar el administrador.' }
    }
    $env:DB_USER = $Environment.DB_USER
    $env:DB_PASSWORD = $Environment.DB_PASSWORD
    $status = (Invoke-Checked $python @($manage,'installation_status')) | ConvertFrom-Json
    if (!$status.initialized) { throw 'Inicializacion incompleta.' }
    $Settings.uuid = $status.installation_id
    $ini = "$state\DatabaseConfig\my.ini"
    $clean = [IO.File]::ReadAllLines($ini) | Where-Object { $_ -notmatch '^init-file=' }
    [IO.File]::WriteAllLines($ini, $clean, $utf8)
    if (Test-Path "$state\DatabaseConfig\initialize.sql") {
        Remove-Item -LiteralPath "$state\DatabaseConfig\initialize.sql"
    }
}
