$stdout = Join-Path $env:RUNNER_TEMP "waitress.log"
$stderr = Join-Path $env:RUNNER_TEMP "waitress-error.log"

$server = Start-Process `
  -FilePath "waitress-serve.exe" `
  -ArgumentList "--listen=127.0.0.1:8000", "config.wsgi:application" `
  -WorkingDirectory (Get-Location).Path `
  -RedirectStandardOutput $stdout `
  -RedirectStandardError $stderr `
  -PassThru

try {
  $ready = $false

  for ($i = 0; $i -lt 5; $i++) {
    if ($server.HasExited) {
      throw "Waitress termino inesperadamente"
    }

    try {
      $response = Invoke-WebRequest `
        -Uri "http://127.0.0.1:8000/" `
        -SkipHttpErrorCheck `
        -TimeoutSec 3

      if ($response.StatusCode -lt 500) {
        $ready = $true
        break
      }
    } catch {
      Start-Sleep -Seconds 2
    }
  }

  if (-not $ready) {
    throw "Waitress no respondio correctamente"
  }

  Write-Host "Waitress HTTP OK: $($response.StatusCode)"

} finally {
  if (-not $server.HasExited) {
    taskkill.exe /PID $server.Id /T /F
  }

  Get-Content $stdout -ErrorAction SilentlyContinue
  Get-Content $stderr -ErrorAction SilentlyContinue
}
