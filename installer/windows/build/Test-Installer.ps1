# Solo para runners Windows desechables, sin instalaciones previas.
param([Parameter(Mandatory)][string]$Installer)
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') {
    throw 'Ejecute en un runner desechable de GitHub.'
}
$state = "$env:ProgramData\UrbanisticaERP"
$app = "$env:ProgramFiles\Urbanistica ERP"
$docs = "$env:RUNNER_TEMP\ERP Documents"
$inputPath = "$env:RUNNER_TEMP\initial.xml"
if ((Test-Path $state) -or (Test-Path $app) -or (Test-Path $docs)) { throw 'Se requiere una maquina limpia.' }
$password = [guid]::NewGuid().ToString() + 'P!9'
@{
    name = 'Prueba Windows'; first = 'Prueba'; last = 'Windows'; user = 'administrador_prueba'
    email = 'admin@example.test'; password = ConvertTo-SecureString $password -AsPlainText -Force
} | Export-Clixml $inputPath

function Invoke-Setup($Exe, $Options) {
    $process = Start-Process $Exe -ArgumentList "/VERYSILENT /NORESTART /SUPPRESSMSGBOXES /LOG=`"$env:RUNNER_TEMP\erp-setup.log`" $Options" -PassThru -Wait
    if ($process.ExitCode -ne 0 -or ($Exe -eq $Installer -and !(Test-Path "$state\settings.json"))) {
        if (Test-Path "$state\error.txt") { Get-Content "$state\error.txt" }
        Get-Content "$env:RUNNER_TEMP\erp-setup.log" -Tail 35
        throw "Fallo de instalacion $($process.ExitCode)"
    }
}

function Test-Installed {
    $settings = Get-Content "$state\settings.json" -Raw | ConvertFrom-Json
    $url = "https://localhost:$($settings.https)"
    $scripts = "$app\$($settings.version)\scripts"
    $cert = "$state\Public\Urbanistica-CA.crt"
    & "$scripts\Test-Services.ps1" $url $cert
    foreach ($port in $settings.backend,$settings.dbPort) {
        $bindings = Get-NetTCPConnection -LocalPort $port -State Listen
        if (@($bindings | Where-Object LocalAddress -ne '127.0.0.1').Count) { throw 'Puerto interno expuesto' }
    }
    foreach ($name in 'UrbanisticaDB','UrbanisticaBackend','UrbanisticaWeb') {
        $svc = Get-CimInstance Win32_Service -Filter "Name='$name'"
        if ($svc.StartMode -ne 'Auto' -or $svc.StartName -notmatch 'LocalService$') { throw "Cuenta o inicio de $name" }
    }
    $body = @{username='administrador_prueba';password=$password} | ConvertTo-Json -Compress
    $login = $body | curl.exe -fsS --ssl-revoke-best-effort --cacert $cert -H 'Content-Type: application/json' --data-binary '@-' "$url/api/auth/login/"
    if ($LASTEXITCODE) { throw 'Fallo al autenticar' }
    $token = ($login | ConvertFrom-Json).access
    $header = "Authorization: Bearer $token"
    $profile = $header | curl.exe -fsS --ssl-revoke-best-effort --cacert $cert -H '@-' "$url/api/auth/me/"
    if ($LASTEXITCODE -or ($profile | ConvertFrom-Json).role.code -ne 'administrador') { throw 'Perfil incorrecto' }
    $info = $header | curl.exe -fsS --ssl-revoke-best-effort --cacert $cert -H '@-' "$url/api/system-settings/"
    if ($LASTEXITCODE -or ($info | ConvertFrom-Json).general.installation_id -ne $settings.uuid) { throw 'UUID incorrecto' }
    $manifest = curl.exe -fsS --ssl-revoke-best-effort --cacert $cert "$url/manifest.webmanifest"
    if (($manifest | ConvertFrom-Json).display -ne 'standalone') { throw 'Falta PWA' }
}
$options = "/DIR=`"$app`" /DOCUMENTS=`"$docs`" /ADMINFILE=`"$inputPath`""
Invoke-Setup $Installer $options
Test-Installed
$before = Get-Content "$state\settings.json" -Raw | ConvertFrom-Json
$ca = (Get-FileHash "$state\Public\Urbanistica-CA.crt").Hash
$tools = "$app\$($before.version)\scripts"
Set-Content "$docs\persist.txt" 'prueba'
& "$tools\Stop-Services.ps1"
Restart-Service UrbanisticaDB
& "$tools\Start-Services.ps1"
Test-Installed
Invoke-Setup $Installer $options
Test-Installed
$after = Get-Content "$state\settings.json" -Raw | ConvertFrom-Json
if ($before.uuid -ne $after.uuid -or $before.secret -ne $after.secret -or $ca -ne (Get-FileHash "$state\Public\Urbanistica-CA.crt").Hash) {
    throw 'Cambio de identidad durante la reinstalacion'
}
Invoke-Setup "$app\unins000.exe" ''
if (Get-Service UrbanisticaBackend,UrbanisticaWeb,UrbanisticaDB -ErrorAction SilentlyContinue) { throw 'Quedaron servicios' }
if ((Get-Content "$docs\persist.txt") -ne 'prueba' -or !(Test-Path "$state\Data\urbanistica") -or !(Test-Path "$state\settings.json")) {
    throw 'No se conservaron los datos'
}
Write-Host 'Instalacion, reinicio, reinstalacion y desinstalacion OK'
