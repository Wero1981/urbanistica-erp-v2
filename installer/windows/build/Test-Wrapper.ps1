$serviceId = "UrbanisticaTestService"
$serviceRoot = Join-Path $env:RUNNER_TEMP "urbanistica-services"

New-Item -ItemType Directory `
  -Path $serviceRoot -Force | Out-Null

$wrapper = Join-Path $serviceRoot "$serviceId.exe"
$config = Join-Path $serviceRoot "$serviceId.xml"
if (-not (Test-Path $env:WINSW_EXE)) {
  throw "No se encontro el ejecutable WinSW"
}

Copy-Item $env:WINSW_EXE $wrapper
@"
<service>
    <id>$serviceId</id>
    <name>Urbanistica Test Service</name>
    <description>Servicio temporal de validacion CI</description>
    <executable>powershell.exe</executable>
    <arguments>-NoProfile -NonInteractive -Command "while (`$true) { Start-Sleep -Seconds 5 }"</arguments>
    <startmode>Automatic</startmode>
    <log mode="roll"/>
</service>
"@ | Set-Content $config -Encoding utf8

try {
  & $wrapper install

  if ($LASTEXITCODE -ne 0) {
    throw "Error al registrar servicio"
  }

  Write-Host "Servicio registrado OK"

  Start-Service -Name $serviceId

  $service = Get-Service -Name $serviceId

  $service.WaitForStatus(
    "Running",
    [TimeSpan]::FromSeconds(20)
  )

  Write-Host "Servicio iniciado OK"

  Get-CimInstance Win32_Service `
    -Filter "Name='$serviceId'" |
    Select-Object Name, State, StartMode, StartName |
    Format-List

  Stop-Service -Name $serviceId

  $service.WaitForStatus(
    "Stopped",
    [TimeSpan]::FromSeconds(20)
  )

  Write-Host "Servicio detenido OK"

} finally {
  $service = Get-Service `
    -Name $serviceId `
    -ErrorAction SilentlyContinue

  if ($service) {
    Stop-Service -Name $serviceId `
      -Force -ErrorAction SilentlyContinue

    & $wrapper uninstall

    if ($LASTEXITCODE -ne 0) {
      throw "Error al eliminar servicio"
    }

    Write-Host "Servicio eliminado OK"
  }
}
