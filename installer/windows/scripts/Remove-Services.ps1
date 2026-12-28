param(
    [Parameter(Mandatory)]
    [string]$ServiceRoot
)

$ErrorActionPreference = "Stop"

& "$PSScriptRoot/Stop-Services.ps1"

foreach ($name in @(
    "UrbanisticaWeb",
    "UrbanisticaBackend"
)) {
    $service = Get-Service `
        -Name $name `
        -ErrorAction SilentlyContinue

    if (-not $service) {
        continue
    }

    $wrapper = Join-Path $ServiceRoot "$name/$name.exe"

    if (-not (Test-Path $wrapper)) {
        throw "No se encontro el ejecutable de $name"
    }

    & $wrapper uninstall

    if ($LASTEXITCODE -ne 0) {
        throw "Error al eliminar $name"
    }

    Write-Host "Servicio eliminado: $name"
}
