$ErrorActionPreference = "Stop"

$installer = Join-Path $env:GITHUB_WORKSPACE "installer/windows"
$scripts = Join-Path $installer "scripts"
$templates = Join-Path $installer "config"

$root = Join-Path $env:RUNNER_TEMP "urbanistica-native"
$serviceRoot = Join-Path $root "Services"
$configRoot = Join-Path $root "Config"
$logRoot = Join-Path $root "Logs"
$caddyStorage = Join-Path $root "Certificates"

foreach ($directory in @(
  $serviceRoot,
  $configRoot,
  "$logRoot/Backend",
  "$logRoot/Web",
  $caddyStorage
)) {
  New-Item -ItemType Directory `
    -Path $directory -Force | Out-Null
}

$pythonRoot = python -c "import sys; print(sys.prefix)"

$caddyExe = Get-ChildItem `
  "$env:ChocolateyInstall/lib/caddy" `
  -Filter "caddy.exe" `
  -File -Recurse |
  Select-Object -First 1

if (-not $caddyExe) {
  throw "No se encontro el ejecutable real de Caddy"
}

$caddyRoot = $caddyExe.DirectoryName

Write-Host "Caddy real: $($caddyExe.FullName)"

Copy-Item `
  "$templates/Caddyfile.https.template" `
  "$configRoot/Caddyfile"

$paths = @{
  ERP_PYTHON_ROOT = $pythonRoot
  ERP_BACKEND_ROOT = "$env:GITHUB_WORKSPACE/backend"
  ERP_CADDY_ROOT = $caddyRoot
  ERP_CONFIG_ROOT = $configRoot
  ERP_LOG_ROOT = $logRoot
  ERP_DATABASE_SERVICE = "MySQL"
}

$backendEnvironment = @{
  APP_ENV = $env:APP_ENV
  DEMO_SEED_ENABLED = "false"
  DJANGO_DEBUG = "false"
  DJANGO_SECRET_KEY = $env:DJANGO_SECRET_KEY
  DJANGO_ALLOWED_HOSTS = $env:DJANGO_ALLOWED_HOSTS
  DJANGO_HTTPS_ENABLED = "true"
  DJANGO_TRUST_PROXY = "true"
  DJANGO_CSRF_TRUSTED_ORIGINS = "https://localhost:8443"
  DB_ENGINE = $env:DB_ENGINE
  DB_NAME = $env:DB_NAME
  DB_USER = $env:DB_USER
  DB_PASSWORD = $env:DB_PASSWORD
  DB_HOST = $env:DB_HOST
  DB_PORT = $env:DB_PORT
}

$webEnvironment = @{
  ERP_HOSTNAME = "localhost"
  ERP_HTTPS_PORT = "8443"
  ERP_FRONTEND_ROOT = (
    "$env:GITHUB_WORKSPACE/frontend/dist"
  ).Replace('\', '/')
  ERP_STATIC_ROOT = (
    "$env:GITHUB_WORKSPACE/backend/staticfiles"
  ).Replace('\', '/')
  ERP_CADDY_STORAGE = $caddyStorage.Replace('\', '/')
}

$certificate = Join-Path `
  $caddyStorage "pki/authorities/local/root.crt"

$occupied = Get-NetTCPConnection `
  -State Listen `
  -ErrorAction SilentlyContinue |
  Where-Object {
    $_.LocalPort -in @(8000, 8080, 8443)
  }

if ($occupied) {
  $occupied |
    Format-Table LocalAddress, LocalPort, OwningProcess

  throw "Existen puertos ocupados antes de iniciar los servicios"
}

Write-Host "Puertos disponibles correctamente"
try {
  & "$scripts/Register-Services.ps1" `
    -ServiceRoot $serviceRoot `
    -WinSW $env:WINSW_EXE `
    -ConfigRoot $templates `
    -Paths $paths `
    -BackendEnvironment $backendEnvironment `
    -WebEnvironment $webEnvironment

  & "$scripts/Start-Services.ps1"

  & "$scripts/Test-Services.ps1" `
    -BaseUrl "https://localhost:8443" `
    -Certificate $certificate

  Get-CimInstance Win32_Service |
    Where-Object {
      $_.Name -in @(
        "MySQL",
        "UrbanisticaBackend",
        "UrbanisticaWeb"
      )
    } |
    Select-Object Name, State, StartMode, StartName |
    Format-Table

  & "$scripts/Stop-Services.ps1"

  Write-Host "Reiniciando servicios"

  & "$scripts/Start-Services.ps1"

  & "$scripts/Test-Services.ps1" `
    -BaseUrl "https://localhost:8443" `
    -Certificate $certificate

  Write-Host "Reinicio de servicios OK"

} finally {
  try {
    & "$scripts/Remove-Services.ps1" `
      -ServiceRoot $serviceRoot
  } finally {
    Get-ChildItem $logRoot -Recurse -Filter "*.log" |
      ForEach-Object {
        Write-Host "=== $($_.Name) ==="
        Get-Content $_.FullName -Tail 50
      }
  }
}
