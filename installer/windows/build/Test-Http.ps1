$env:ERP_FRONTEND_ROOT = (
  Join-Path $env:GITHUB_WORKSPACE "frontend/dist"
).Replace('\', '/')

$env:ERP_STATIC_ROOT = (
  Join-Path $env:GITHUB_WORKSPACE "backend/staticfiles"
).Replace('\', '/')

$backend = $null
$web = $null

try {
  $backend = Start-Process `
    -FilePath "waitress-serve.exe" `
    -ArgumentList "--listen=127.0.0.1:8000", "config.wsgi:application" `
    -WorkingDirectory "$env:GITHUB_WORKSPACE/backend" `
    -RedirectStandardError "$env:RUNNER_TEMP/backend-error.log" `
    -PassThru

  $web = Start-Process `
    -FilePath "caddy.exe" `
    -ArgumentList "run", "--config", "installer/windows/config/Caddyfile.template", "--adapter", "caddyfile" `
    -WorkingDirectory $env:GITHUB_WORKSPACE `
    -RedirectStandardError "$env:RUNNER_TEMP/caddy-error.log" `
    -PassThru

  $ready = $false

  for ($i = 0; $i -lt 30; $i++) {
    if ($backend.HasExited -or $web.HasExited) {
      throw "Un servidor termino inesperadamente"
    }

    try {
      $response = Invoke-WebRequest `
        -Uri "http://127.0.0.1:8080/" `
        -TimeoutSec 3

      $api = Invoke-WebRequest -Uri "http://127.0.0.1:8080/api/companies/" -TimeoutSec 3 -SkipHttpErrorCheck
      if ($response.StatusCode -eq 200 -and $api.StatusCode -eq 401) {
        $ready = $true
        break
      }
    } catch {
      Write-Host 'Esperando el inicio de los servidores.'
    }
    Start-Sleep -Seconds 2
  }

  if (-not $ready) {
    throw "ERP no disponible. Frontend $($response.StatusCode), API $($api.StatusCode)"
  }

  Write-Host "Frontend 200 y API protegida 401 OK"

  foreach ($path in @(
    "/private/test.pdf",
    "/media/test.pdf",
    "/company-documents/test.pdf",
    "/property-documents/test.pdf"
  )) {
    $response = Invoke-WebRequest `
      -Uri "http://127.0.0.1:8080$path" `
      -SkipHttpErrorCheck

    if ($response.StatusCode -ne 404) {
      throw "Ruta privada no bloqueada: $path"
    }

    Write-Host "Ruta bloqueada: $path"
  }

  Write-Host "Integracion Windows ERP OK"

} finally {
  foreach ($process in @($web, $backend)) {
    if ($null -ne $process -and -not $process.HasExited) {
      taskkill.exe /PID $process.Id /T /F
    }
  }

  Get-Content "$env:RUNNER_TEMP/backend-error.log" `
    -ErrorAction SilentlyContinue

  Get-Content "$env:RUNNER_TEMP/caddy-error.log" `
    -ErrorAction SilentlyContinue
}
