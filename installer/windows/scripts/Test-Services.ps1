param(
    [Parameter(Mandatory)]
    [string]$BaseUrl,

    [Parameter(Mandatory)]
    [string]$Certificate
)

$ErrorActionPreference = "Stop"

$services = @(
    "UrbanisticaBackend",
    "UrbanisticaWeb"
)

foreach ($name in $services) {
    $service = Get-Service -Name $name

    if ($service.Status -ne "Running") {
        throw "El servicio $name no esta iniciado"
    }

    Write-Host "Servicio activo: $name"
}

$ready = $false

for ($i = 0; $i -lt 30; $i++) {
    if (Test-Path $Certificate) {
        $status = curl.exe `
            --silent --show-error `
            --ipv4 `
            --ssl-revoke-best-effort `
            --cacert "$Certificate" `
            --connect-timeout 2 `
            --max-time 5 `
            --output NUL `
            --write-out "%{http_code}" `
            "$BaseUrl/api/companies/"

        if ($LASTEXITCODE -eq 0 -and $status -eq "401") {
            $ready = $true
            break
        }

        Write-Host "Esperando API. HTTP: $status"
    }

    Start-Sleep -Seconds 2
}

if (-not $ready) {
    throw "La API HTTPS no esta disponible"
}

Write-Host "API HTTPS protegida OK"

$status = curl.exe `
    --silent --show-error `
    --ipv4 `
    --ssl-revoke-best-effort `
    --cacert "$Certificate" `
    --max-time 10 `
    --output NUL `
    --write-out "%{http_code}" `
    "$BaseUrl/"

if ($LASTEXITCODE -ne 0 -or $status -ne "200") {
    throw "Frontend HTTPS no disponible: $status"
}

Write-Host "Frontend HTTPS OK"

foreach ($path in @(
    "/private/test.pdf",
    "/media/test.pdf",
    "/company-documents/test.pdf",
    "/property-documents/test.pdf"
)) {
    $status = curl.exe `
        --silent --show-error `
        --ipv4 `
        --ssl-revoke-best-effort `
        --cacert "$Certificate" `
        --max-time 10 `
        --output NUL `
        --write-out "%{http_code}" `
        "$BaseUrl$path"

    if ($LASTEXITCODE -ne 0 -or $status -ne "404") {
        throw "Ruta privada no bloqueada: $path"
    }

    Write-Host "Ruta privada bloqueada: $path"
}

Write-Host "Servicios Urbanistica validados correctamente"
