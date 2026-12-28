$env:DJANGO_HTTPS_ENABLED = "true"
$env:DJANGO_TRUST_PROXY = "true"
$env:DJANGO_CSRF_TRUSTED_ORIGINS = "https://localhost:8443"
$env:ERP_HOSTNAME = "localhost"
$env:ERP_HTTPS_PORT = "8443"

$env:ERP_FRONTEND_ROOT = (
  Join-Path $env:GITHUB_WORKSPACE "frontend/dist"
).Replace('\', '/')

$env:ERP_STATIC_ROOT = (
  Join-Path $env:GITHUB_WORKSPACE "backend/staticfiles"
).Replace('\', '/')

$env:ERP_CADDY_STORAGE = (
  Join-Path $env:RUNNER_TEMP "urbanistica-caddy"
).Replace('\', '/')

$web = $null
$backend = $null

try {
  $backend = Start-Process `
    -FilePath "waitress-serve.exe" `
    -ArgumentList `
      "--listen=127.0.0.1:8000", `
      "--trusted-proxy=127.0.0.1", `
      "--trusted-proxy-count=1", `
      "--trusted-proxy-headers=x-forwarded-proto", `
      "--clear-untrusted-proxy-headers", `
      "config.wsgi:application" `
    -WorkingDirectory "$env:GITHUB_WORKSPACE/backend" `
    -RedirectStandardError "$env:RUNNER_TEMP/https-backend.log" `
    -PassThru

  $web = Start-Process `
    -FilePath "caddy.exe" `
    -ArgumentList "run", "--config", "installer/windows/config/Caddyfile.https.template", "--adapter", "caddyfile" `
    -RedirectStandardError "$env:RUNNER_TEMP/caddy-https.log" `
    -PassThru

  $certificate = Join-Path `
    $env:ERP_CADDY_STORAGE "pki/authorities/local/root.crt"

  for ($i = 0; $i -lt 30; $i++) {
    if ($web.HasExited -or $backend.HasExited) {
      throw "Un servidor termino inesperadamente"
    }

    if (Test-Path $certificate) {
      break
    }

    Start-Sleep -Seconds 2
  }

  if (-not (Test-Path $certificate)) {
    throw "No se genero el certificado raiz"
  }

  Write-Host "Certificado raiz generado correctamente"

  curl.exe --version
  $ready = $false

  for ($i = 0; $i -lt 5; $i++) {
    curl.exe --silent --show-error --fail `
      --ipv4 `
    --ssl-revoke-best-effort `
      --cacert "$certificate" `
      --connect-timeout 3 `
      --max-time 5 `
      --output NUL `
      "https://localhost:8443/"

    $curlExitCode = $LASTEXITCODE
    Write-Host "Curl exit code: $curlExitCode"

    if ($curlExitCode -eq 0) {
      $ready = $true
      break
    }

    Start-Sleep -Seconds 2
  }

  if (-not $ready) {
    throw "No se pudo establecer HTTPS confiable"
  }

  Write-Host "Frontend HTTPS OK"

  $backendReady = $false

  for ($i = 0; $i -lt 15; $i++) {
    $backend.Refresh()

    if ($backend.HasExited) {
      throw "Waitress termino inesperadamente: $($backend.ExitCode)"
    }

    $status = curl.exe --silent --show-error `
      --ssl-revoke-best-effort `
      --ipv4 `
      --cacert "$certificate" `
      --connect-timeout 2 `
      --max-time 5 `
      --output NUL `
      --write-out "%{http_code}" `
      "https://localhost:8443/api/companies/"

    if ($LASTEXITCODE -eq 0 -and $status -eq "401") {
      $backendReady = $true
      break
    }

    Write-Host "Esperando Django. HTTP: $status"
    Start-Sleep -Seconds 1
  }

  if (-not $backendReady) {
    throw "Django no esta disponible. Ultimo HTTP: $status"
  }

  Write-Host "Waitress y Django disponibles"

  $status = curl.exe --silent --show-error `
    --ssl-revoke-best-effort `
    --cacert "$certificate" `
    --max-time 10 `
    --output NUL `
    --write-out "%{http_code}" `
    "https://localhost:8443/api/companies/"

  if ($LASTEXITCODE -ne 0 -or $status -ne "401") {
    throw "Respuesta HTTPS API inesperada: $status"
  }

  Write-Host "API protegida mediante HTTPS OK"

  $baseUrl = "https://localhost:8443"

  $credentials = @{
    username = "admin_ci"
    password = "CiWindowsAdmin2026!Testing"
  } | ConvertTo-Json -Compress

  $login = $credentials | curl.exe `
    --silent --show-error --fail `
    --ssl-revoke-best-effort `
    --cacert "$certificate" `
    --max-time 10 `
    --header "Content-Type: application/json" `
    --data-binary "@-" `
    "$baseUrl/api/auth/login/"

  if ($LASTEXITCODE -ne 0) {
    throw "Error de autenticacion HTTPS"
  }

  $token = ($login | ConvertFrom-Json).access

  if ([string]::IsNullOrWhiteSpace($token)) {
    throw "No se recibio el token JWT"
  }

  Write-Host "Autenticacion HTTPS OK"

  $profile = curl.exe `
    --silent --show-error --fail `
    --ssl-revoke-best-effort `
    --cacert "$certificate" `
    --max-time 10 `
    --header "Authorization: Bearer $token" `
    "$baseUrl/api/auth/me/"

  if ($LASTEXITCODE -ne 0) {
    throw "Error al consultar usuario autenticado"
  }

  $user = $profile | ConvertFrom-Json

  if ($user.username -ne "admin_ci") {
    throw "Usuario autenticado incorrecto"
  }

  if ($user.role.code -ne "administrador") {
    throw "Rol de usuario incorrecto"
  }

  Write-Host "Usuario autenticado OK"
  Write-Host "Rol administrador OK"

  $status = curl.exe `
    --silent --show-error `
    --ssl-revoke-best-effort `
    --cacert "$certificate" `
    --max-time 10 `
    --header "Authorization: Bearer $token" `
    --output NUL `
    --write-out "%{http_code}" `
    "$baseUrl/api/system-settings/"

  if ($LASTEXITCODE -ne 0 -or $status -ne "200") {
    throw "Error al consultar configuracion global: $status"
  }

  Write-Host "API administrativa autorizada OK"

  $status = curl.exe `
    --silent --show-error `
    --ssl-revoke-best-effort `
    --cacert "$certificate" `
    --max-time 10 `
    --header "Authorization: Bearer invalid-token" `
    --output NUL `
    --write-out "%{http_code}" `
    "$baseUrl/api/auth/me/"

  if ($LASTEXITCODE -ne 0 -or $status -ne "401") {
    throw "Token invalido no rechazado: $status"
  }

  Write-Host "Token invalido rechazado OK"

} finally {
  foreach ($process in @($web, $backend)) {
    if ($null -ne $process -and -not $process.HasExited) {
      taskkill.exe /PID $process.Id /T /F
    }
  }

  Get-Content "$env:RUNNER_TEMP/caddy-https.log" `
    -ErrorAction SilentlyContinue

  Get-Content "$env:RUNNER_TEMP/https-backend.log" `
    -ErrorAction SilentlyContinue
}
