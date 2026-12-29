$ErrorActionPreference = 'Stop'

# Utilizar los módulos nativos de Windows PowerShell 5.1.
if ($PSVersionTable.PSEdition -eq 'Desktop') {
    $env:PSModulePath = "$PSHOME\Modules"
}

# Cargar explícitamente el módulo de seguridad.
Import-Module "$PSHOME\Modules\Microsoft.PowerShell.Security\Microsoft.PowerShell.Security.psd1" -ErrorAction Stop

$state = Join-Path $env:ProgramData 'UrbanisticaERP'
$utf8 = [Text.UTF8Encoding]::new($false)

function Invoke-Checked {
    param([string]$File, [string[]]$Arguments)
    & $File @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Fallo en $File (codigo $LASTEXITCODE)" }
}

function Write-ErpJson($Path, $Value) {
    $temp = "$Path.$([guid]::NewGuid()).tmp"
    [IO.File]::WriteAllText($temp, ($Value | ConvertTo-Json -Depth 6), $utf8)
    if (Test-Path -LiteralPath $Path) {
        [IO.File]::Replace($temp, $Path, "$temp.bak")
        Remove-Item -LiteralPath "$temp.bak"
    } else {
        [IO.File]::Move($temp, $Path)
    }
}

function New-ErpSecret {
    $bytes = [byte[]]::new(40)
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    return [BitConverter]::ToString($bytes).Replace('-', '')
}

function Protect-ErpDirectory($Path) {
    if (!(Test-Path -LiteralPath $Path)) {
        New-Item -ItemType Directory -Path $Path -Force | Out-Null
    }
    $item = Get-Item -LiteralPath $Path
    if (!$item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw "Directorio no permitido: $Path"
    }
    $acl = [Security.AccessControl.DirectorySecurity]::new()
    $acl.SetAccessRuleProtection($true, $false)
    foreach ($id in 'S-1-5-18','S-1-5-32-544') {
        $sid = [Security.Principal.SecurityIdentifier]::new($id)
        $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new(
            $sid, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow'))
    }
    Set-Acl -LiteralPath $Path -AclObject $acl
}

function Grant-ErpAccess($Path, $Service, $Rights, [switch]$Recurse) {
    $sid = [Security.Principal.NTAccount]::new("NT SERVICE\$Service").Translate(
        [Security.Principal.SecurityIdentifier]).Value
    $arguments = @($Path, '/grant:r', "*${sid}:(OI)(CI)$Rights", '/Q')
    if ($Recurse) {
        $arguments += @('/T', '/L')
    }
    Invoke-Checked icacls.exe $arguments | Out-Null
}

function Test-ErpOwner($Name, $ServiceRoot) {
    $item = Get-CimInstance Win32_Service -Filter "Name='$Name'"
    if (!$item) { return $false }
    $expected = [IO.Path]::GetFullPath("$ServiceRoot\$Name\$Name.exe")
    if ($item.PathName.Trim('"') -ne $expected) {
        throw "El servicio $Name no pertenece a esta instalacion."
    }
    return $true
}

function Get-ErpPort($Preferred, $Reserved) {
    $used = [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port
    foreach ($port in $Preferred..($Preferred + 30)) {
        if ($port -notin $used -and $port -notin $Reserved) { return $port }
    }
    throw "No hay puerto disponible desde $Preferred"
}
