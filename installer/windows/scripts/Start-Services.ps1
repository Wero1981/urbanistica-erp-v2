$ErrorActionPreference = "Stop"

foreach ($name in @(
    "UrbanisticaBackend",
    "UrbanisticaWeb"
)) {
    Start-Service -Name $name

    $service = Get-Service -Name $name

    $service.WaitForStatus(
        "Running",
        [TimeSpan]::FromSeconds(30)
    )

    Write-Host "Servicio iniciado: $name"
}
