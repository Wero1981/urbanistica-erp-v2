param(
    [Parameter(Mandatory)]
    [string]$ServiceRoot,

    [Parameter(Mandatory)]
    [string]$WinSW,

    [Parameter(Mandatory)]
    [string]$ConfigRoot,

    [Parameter(Mandatory)]
    [hashtable]$Paths,

    [Parameter(Mandatory)]
    [hashtable]$BackendEnvironment,

    [Parameter(Mandatory)]
    [hashtable]$WebEnvironment,
    [switch]$DatabaseOnly,
    [switch]$Restricted
)

. "$PSScriptRoot/Common.ps1"
if (!$Paths.ERP_BACKEND_PORT) { $Paths.ERP_BACKEND_PORT = '8000' }

function Register-ErpService {
    param(
        [string]$ServiceId,
        [string]$Template,
        [hashtable]$Environment
    )

    if (Get-Service -Name $ServiceId -ErrorAction SilentlyContinue) {
        throw "El servicio $ServiceId ya existe"
    }

    $directory = Join-Path $ServiceRoot $ServiceId

    New-Item -ItemType Directory `
        -Path $directory -Force | Out-Null

    $executable = Join-Path $directory "$ServiceId.exe"
    $configFile = Join-Path $directory "$ServiceId.xml"

    [xml]$config = Get-Content $Template -Raw

    foreach ($node in $config.service.ChildNodes) {
        if ($node.NodeType -ne "Element" -or $node.HasAttributes) {
            continue
        }

        foreach ($key in $Paths.Keys) {
            $node.InnerText = $node.InnerText.Replace(
                "%$key%",
                [string]$Paths[$key]
            )
        }
    }

    foreach ($key in $Environment.Keys) {
        $element = $config.CreateElement("env")

        $element.SetAttribute("name", $key)
        $element.SetAttribute(
            "value",
            [string]$Environment[$key]
        )

        [void]$config.service.AppendChild($element)
    }

    $config.Save($configFile)

    Copy-Item $WinSW $executable -Force

    & $executable install

    if ($LASTEXITCODE -ne 0) {
        throw "Error al registrar $ServiceId"
    }

    if ($Restricted) {
        Invoke-Checked sc.exe @('sidtype', $ServiceId, 'unrestricted')
        Invoke-Checked sc.exe @('config', $ServiceId, 'obj=', 'NT AUTHORITY\LocalService')
        Grant-ErpAccess $directory $ServiceId RX
    }
    Write-Host "Servicio registrado: $ServiceId"
}

if ($DatabaseOnly) {
    Register-ErpService UrbanisticaDB (Join-Path $ConfigRoot "database-service.xml.template") @{}
    return
}

Register-ErpService `
    -ServiceId "UrbanisticaBackend" `
    -Template (Join-Path $ConfigRoot "backend-service.xml.template") `
    -Environment $BackendEnvironment

Register-ErpService `
    -ServiceId "UrbanisticaWeb" `
    -Template (Join-Path $ConfigRoot "web-service.xml.template") `
    -Environment $WebEnvironment
