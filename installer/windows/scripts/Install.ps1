#Requires -RunAsAdministrator
param(
    [Parameter(Mandatory)][string]$Documents,
    [string]$AdminFile
)
. "$PSScriptRoot\Common.ps1"
. "$PSScriptRoot\Network.ps1"
. "$PSScriptRoot\Database.ps1"
$runtime = Split-Path $PSScriptRoot
$app = Split-Path $runtime
$serviceRoot = "$state\Services"
$settingsPath = "$state\settings.json"
$firewall = 'UrbanisticaERP-HTTPS'
$Documents = [IO.Path]::GetFullPath($Documents).TrimEnd('\')
$previous = $null
$changed = $false

function Test-ErpDirectory($Path) {
    if ($Path -notmatch '^[a-zA-Z]:\\.+' -or $Path -match '[%#;"\[\]]' -or $Path.Length -gt 110) {
        throw "Ruta local no permitida: $Path"
    }
    $drive = [IO.DriveInfo]::new([IO.Path]::GetPathRoot($Path))
    if ($drive.DriveFormat -ne 'NTFS' -or $drive.DriveType -ne 'Fixed' -or $drive.AvailableFreeSpace -lt 1GB) {
        throw 'Se requiere un disco NTFS local con espacio disponible.'
    }
    for ($dir = [IO.DirectoryInfo]::new($Path); $dir; $dir = $dir.Parent) {
        if ($dir.Exists -and ($dir.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            throw "Ruta redireccionada: $dir"
        }
    }
}

function Restore-ErpServices {
    foreach ($name in 'UrbanisticaDB','UrbanisticaBackend','UrbanisticaWeb') {
        $old = "$state\Rollback\$name.xml"
        if (Test-Path $old) {
            Copy-Item $old "$serviceRoot\$name\$name.xml" -Force
            Invoke-Checked "$serviceRoot\$name\$name.exe" @('install')
            Invoke-Checked sc.exe @('sidtype',$name,'unrestricted')
            Invoke-Checked sc.exe @('config',$name,'obj=','NT AUTHORITY\LocalService')
            Start-Service $name
        }
    }
}

try {
    if (![Environment]::Is64BitProcess -or $PSVersionTable.PSVersion -lt [version]'5.1') {
        throw 'Se requiere PowerShell x64 5.1.'
    }
    foreach ($path in $Documents,$app,$state) { Test-ErpDirectory $path }
    foreach ($path in $app,$state) {
        if ("$Documents\".StartsWith("$path\", 'OrdinalIgnoreCase') -or
            "$path\".StartsWith("$Documents\", 'OrdinalIgnoreCase')) { throw 'Elija carpetas independientes.' }
    }
    if (Test-Path $settingsPath) {
        $previous = Get-Content $settingsPath -Encoding UTF8 -Raw | ConvertFrom-Json
        if ($previous.documents -ne $Documents -or $previous.app -ne $app) {
            throw 'Conserve las rutas originales al reinstalar.'
        }
    } else {
        foreach ($dir in $Documents,$state) {
            if ((Test-Path -LiteralPath $dir) -and (Get-ChildItem -LiteralPath $dir -Force)) {
                throw "La primera instalacion requiere una carpeta vacia: $dir"
            }
        }
        if (Get-NetFirewallRule -Name $firewall -ErrorAction SilentlyContinue) { throw 'Regla de red ya existente' }
    }
    foreach ($name in 'UrbanisticaDB','UrbanisticaBackend','UrbanisticaWeb') {
        if ((Test-ErpOwner $name $serviceRoot) -and !$previous) { throw "Servicio ocupado: $name" }
    }
    Protect-ErpDirectory $state
    Protect-ErpDirectory $Documents
    foreach ($dir in 'Data','DatabaseConfig','Services','Config','Certificates','Report','Public',
                     'Logs\Web','Logs\Backend','Logs\Database','Rollback','Static') {
        Protect-ErpDirectory "$state\$dir"
    }
    if ($previous) {
        $settings = Get-Content $settingsPath -Encoding UTF8 -Raw | ConvertFrom-Json
    } else {
        $settings = [pscustomobject]@{
            dbPort = Get-ErpPort 33306
            backend = Get-ErpPort 18000
            https = Get-ErpPort 8443
            documents = $Documents
            app = $app
            dbKey = New-ErpSecret
            setupKey = New-ErpSecret
            rootKey = New-ErpSecret
            secret = New-ErpSecret
            installed = [DateTime]::UtcNow.ToString('o')
            uuid = $null
            version = $null
        }
        Write-ErpJson $settingsPath $settings
    }
    $settings.version = Split-Path $runtime -Leaf
    foreach ($name in 'UrbanisticaDB','UrbanisticaBackend','UrbanisticaWeb') {
        $old = "$state\Rollback\$name.xml"
        if (Test-Path $old) { Remove-Item $old }
        if (Test-ErpOwner $name $serviceRoot) {
            Copy-Item "$serviceRoot\$name\$name.xml" $old
        }
    }
    foreach ($file in 'DatabaseConfig\my.ini','Config\Caddyfile') {
        if (Test-Path "$state\$file") { Copy-Item "$state\$file" "$state\Rollback\" -Force }
    }
    & "$PSScriptRoot\Remove-Services.ps1" $serviceRoot -IncludeDatabase
    $changed = $true
    foreach ($port in $settings.dbPort,$settings.backend,$settings.https) {
        if ((Get-ErpPort $port) -ne $port) { throw "Puerto $port ocupado por otro proceso." }
    }
    $net = Get-ErpNetwork $settings
    $paths = @{
        ERP_DB_ROOT = "$runtime\MariaDB"
        ERP_CONFIG_ROOT = "$state\DatabaseConfig"
        ERP_DATABASE_SERVICE = 'UrbanisticaDB'
        ERP_LOG_ROOT = "$state\Logs"
        ERP_PYTHON_ROOT = "$runtime\Python"
        ERP_BACKEND_ROOT = "$runtime\backend"
        ERP_CADDY_ROOT = "$runtime\Caddy"
        ERP_BACKEND_PORT = $settings.backend
    }
    $backend = $net.backend + @{
        APP_ENV='production'; DEMO_SEED_ENABLED='false'; DJANGO_DEBUG='false'
        DJANGO_SECRET_KEY=$settings.secret; DJANGO_TRUST_PROXY='true'; DJANGO_HTTPS_ENABLED='true'
        DJANGO_PRIVATE_ROOT=$Documents; DJANGO_LEGACY_MEDIA_ROOT=$Documents
        DJANGO_STATIC_ROOT="$state\Static"; ERP_SYSTEM_REPORT_PATH="$state\Report\installation.json"
        DB_ENGINE='django.db.backends.mysql'; DB_HOST='127.0.0.1'; DB_PORT="$($settings.dbPort)"
        DB_USER='erp_app'; DB_NAME='urbanistica'; DB_PASSWORD=$settings.dbKey
        PATH="$runtime\OpenSSL\x64\bin;$env:SystemRoot\System32;$env:SystemRoot"
        TEMP="$state\Logs\Backend"; TMP="$state\Logs\Backend"
    }
    $web = $net.web + @{
        ERP_FRONTEND_ROOT="$runtime\Web".Replace('\','/')
        ERP_STATIC_ROOT="$state\Static".Replace('\','/')
        ERP_CADDY_STORAGE="$state\Certificates".Replace('\','/')
        ERP_BACKEND_PORT="$($settings.backend)"
        APPDATA="$state\Certificates"
    }
    $registration = @{
        ServiceRoot=$serviceRoot; WinSW="$runtime\WinSW-x64.exe"; ConfigRoot="$runtime\config"
        Paths=$paths; BackendEnvironment=$backend; WebEnvironment=$web; Restricted=$true
    }
    Start-ErpDatabase $settings $runtime $registration
    Initialize-ErpBackend $runtime $settings $backend $AdminFile
    $paths.ERP_CONFIG_ROOT = "$state\Config"
    Copy-Item "$runtime\config\Caddyfile.https.template" "$state\Config\Caddyfile" -Force
    & "$PSScriptRoot\Register-Services.ps1" @registration
    foreach ($dir in 'Python','backend','OpenSSL') { Grant-ErpAccess "$runtime\$dir" UrbanisticaBackend RX }
    foreach ($dir in 'Caddy','Web') { Grant-ErpAccess "$runtime\$dir" UrbanisticaWeb RX }
    Grant-ErpAccess $Documents UrbanisticaBackend M
    Grant-ErpAccess "$state\Report" UrbanisticaBackend RX
    Grant-ErpAccess "$state\Logs\Backend" UrbanisticaBackend M
    Grant-ErpAccess "$state\Logs\Web" UrbanisticaWeb M
    Grant-ErpAccess "$state\Static" UrbanisticaWeb RX
    Grant-ErpAccess "$state\Config" UrbanisticaWeb RX
    Grant-ErpAccess "$state\Certificates" UrbanisticaWeb M
    & "$PSScriptRoot\Start-Services.ps1"
    $certificate = "$state\Certificates\pki\authorities\local\root.crt"
    & "$PSScriptRoot\Test-Services.ps1" "https://localhost:$($settings.https)" $certificate
    Copy-Item $certificate "$state\Public\Urbanistica-CA.crt" -Force
    $hash = (Get-FileHash $certificate).Hash
    if (!(Get-NetFirewallRule -Name $firewall -ErrorAction SilentlyContinue)) {
        New-NetFirewallRule -Name $firewall -DisplayName 'Urbanistica ERP HTTPS LAN' -Direction Inbound `
            -Profile Private,Domain -Protocol TCP -LocalPort $settings.https -RemoteAddress LocalSubnet `
            -Action Allow | Out-Null
        $addedRule = $true
    }
    Save-ErpReport $net $settings
    Write-ErpJson $settingsPath $settings
    $result = @("Servicios, base de datos y HTTPS local verificados.",
        "https://$($net.network.hostname):$($settings.https)/")
    if ($net.network.ip) { $result += "https://$($net.network.ip):$($settings.https)/" }
    $result += "CA publica: $state\Public\Urbanistica-CA.crt"
    $result += "SHA256: $hash"
    [IO.File]::WriteAllLines("$state\Public\resultado.txt", $result, $utf8)
    $result | Write-Host
} catch {
    Write-Warning "PowerShell: $($PSVersionTable.PSVersion)"
    Write-Warning "PSHOME: $PSHOME"
    Write-Warning "PSModulePath: $env:PSModulePath"
    Write-Warning "Tipo de error: $($_.Exception.GetType().FullName)"
    if ($AdminFile -and (Test-Path $settingsPath)) {
        "Error en $($_.InvocationInfo.ScriptName):$($_.InvocationInfo.ScriptLineNumber) - $($_.Exception.Message)" | Set-Content "$state\error.txt"
    }
    Write-Warning "Instalacion interrumpida en $($_.InvocationInfo.ScriptName):$($_.InvocationInfo.ScriptLineNumber) - $($_.Exception.Message)"
    if ($addedRule) { Remove-NetFirewallRule -Name $firewall }
    if ($changed) {
        & "$PSScriptRoot\Remove-Services.ps1" $serviceRoot -IncludeDatabase
        if ($previous) {
            foreach ($file in 'DatabaseConfig\my.ini','Config\Caddyfile') {
                $old = "$state\Rollback\$(Split-Path $file -Leaf)"
                if (Test-Path $old) { Copy-Item $old "$state\$file" -Force }
            }
            Write-ErpJson $settingsPath $previous
            Restore-ErpServices
        }
    }
    if (!$AdminFile) { Read-Host 'Presione Enter para cerrar' }
    exit 1
}
