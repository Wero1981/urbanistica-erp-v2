#Requires -RunAsAdministrator
param([string]$Application,[string]$Documents)
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\Common.ps1"
$Application = [IO.Path]::GetFullPath($Application).TrimEnd('\')
$Documents = [IO.Path]::GetFullPath($Documents).TrimEnd('\')
if (![Environment]::Is64BitProcess -or $PSVersionTable.PSVersion -lt [version]'5.1') {
    throw 'Se requiere Windows PowerShell x64 5.1.'
}
foreach ($path in $Application,$Documents,$state) {
    if ($path -notmatch '^[a-zA-Z]:\\.+' -or $path -match '[%#;"\[\]]' -or $path.Length -gt 110) {
        throw "Ruta local no permitida: $path"
    }
    $drive = [IO.DriveInfo]::new([IO.Path]::GetPathRoot($path))
    if ($drive.DriveFormat -ne 'NTFS' -or $drive.DriveType -ne 'Fixed' -or $drive.AvailableFreeSpace -lt 1GB) {
        throw 'Se requiere un disco NTFS local con espacio disponible.'
    }
    for ($dir = [IO.DirectoryInfo]::new($path); $dir; $dir = $dir.Parent) {
        if ($dir.Exists -and ($dir.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            throw "Ruta redireccionada: $dir"
        }
    }
}
foreach ($path in $Application,$state) {
    if ("$Documents\".StartsWith("$path\", 'OrdinalIgnoreCase') -or
        "$path\".StartsWith("$Documents\", 'OrdinalIgnoreCase')) { throw 'Elija carpetas independientes.' }
}
if ("$Application\".StartsWith("$state\", 'OrdinalIgnoreCase') -or
    "$state\".StartsWith("$Application\", 'OrdinalIgnoreCase')) { throw 'Ruta de aplicacion no permitida.' }

# Solo reutilizar el registro persistente si su propietario es de confianza.
if (Test-Path $state) {
    $owner = (Get-Acl $state).GetOwner([Security.Principal.SecurityIdentifier]).Value
    if ($owner -notin 'S-1-5-18','S-1-5-32-544',[Security.Principal.WindowsIdentity]::GetCurrent().User.Value) {
        throw 'Propietario de la carpeta de estado no valido.'
    }
}
if (Test-Path "$state\settings.json") {
    $config = Get-Content "$state\settings.json" -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($config.app -ne $Application -or $config.documents -ne $Documents) {
        throw 'Conserve las rutas originales al reinstalar.'
    }
} else {
    foreach ($dir in $Application,$Documents,$state) {
        if ((Test-Path -LiteralPath $dir) -and (Get-ChildItem -LiteralPath $dir -Force)) {
            throw "La primera instalacion requiere una carpeta vacia: $dir"
        }
    }
}
Protect-ErpDirectory $Application
