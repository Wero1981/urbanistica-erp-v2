param([Parameter(Mandatory)][string]$ServiceRoot, [switch]$IncludeDatabase)
. "$PSScriptRoot/Common.ps1"
$names = @('UrbanisticaWeb','UrbanisticaBackend')
if ($IncludeDatabase) { $names += 'UrbanisticaDB' }
foreach ($name in $names) {
    if (!(Test-ErpOwner $name $ServiceRoot)) { continue }
    $service = Get-Service $name
    if ($service.Status -ne 'Stopped') {
        Stop-Service $name
        $service.WaitForStatus('Stopped', [TimeSpan]::FromSeconds(100))
    }
    $service.Dispose()
    Invoke-Checked "$ServiceRoot\$name\$name.exe" @('uninstall')
    for ($i=0; $i -lt 30 -and (Get-Service $name -ErrorAction SilentlyContinue); $i++) {
        Start-Sleep -Milliseconds 500
    }
    if (Get-Service $name -ErrorAction SilentlyContinue) { throw "No se pudo retirar $name" }
}
