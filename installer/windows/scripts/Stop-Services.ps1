$ErrorActionPreference = "Stop"

foreach ($name in @(
    "UrbanisticaWeb",
    "UrbanisticaBackend"
)) {
    $service = Get-Service `
        -Name $name `
        -ErrorAction SilentlyContinue

    if ($service -and $service.Status -ne "Stopped") {
        Stop-Service -Name $name

        $service.WaitForStatus(
            "Stopped",
            [TimeSpan]::FromSeconds(30)
        )

        Write-Host "Servicio detenido: $name"
    }
}
