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

function Get-ErpLocalStatus([string]$Path) {
    $result = curl.exe --disable `
        --silent --show-error `
        --ipv4 --noproxy localhost `
        --ssl-revoke-best-effort `
        --cacert "$Certificate" `
        --connect-timeout 30 `
        --max-time 40 `
        --output NUL `
        --write-out "%{http_code} TCP=%{time_connect}s TLS=%{time_appconnect}s total=%{time_total}s" `
        "$BaseUrl$Path"

    $code = $LASTEXITCODE
    Write-Host "GET $BaseUrl$Path curl=$code HTTP=$result"
    if ($code -ne 0) { return "curl=$code" }
    return ($result -split ' ')[0]
}

# Esperar el certificado sin consumir intentos de la API.
$timer = [Diagnostics.Stopwatch]::StartNew()
while (!(Test-Path -LiteralPath $Certificate -PathType Leaf)) {
    if ($timer.Elapsed.TotalSeconds -ge 60) {
        throw "Certificado no encontrado: $Certificate"
    }
    Start-Sleep -Seconds 2
}

$maxAttempts = 3
for ($attempt = 1; $attempt -le $maxAttempts; $attempt++) {
    if ($attempt -gt 1) { Start-Sleep -Seconds 2 }
    Write-Host "Intento de API $attempt de $maxAttempts"
    $status = Get-ErpLocalStatus "/api/companies/"
    if ($status -eq "401") { break }
}

if ($status -ne "401") {
    throw "La API HTTPS no esta disponible en $BaseUrl/api/companies/ ($status)"
}

Write-Host "API HTTPS protegida OK"

$status = Get-ErpLocalStatus "/"
if ($status -ne "200") {
    throw "Frontend HTTPS no disponible: $status"
}

Write-Host "Frontend HTTPS OK"

foreach ($path in @(
    "/private/test.pdf",
    "/media/test.pdf",
    "/company-documents/test.pdf",
    "/property-documents/test.pdf"
)) {
    $status = Get-ErpLocalStatus $path
    if ($status -ne "404") {
        throw "Ruta privada no bloqueada: $path ($status)"
    }

    Write-Host "Ruta privada bloqueada: $path"
}

Write-Host "Servicios Urbanistica validados correctamente"
