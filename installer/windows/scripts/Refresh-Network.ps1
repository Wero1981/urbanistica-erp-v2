# Ejecutar como administrador despues de un cambio de red.
. "$PSScriptRoot/Common.ps1"
. "$PSScriptRoot/Network.ps1"
$settings = Get-Content "$state\settings.json" -Raw -Encoding UTF8 | ConvertFrom-Json
$net = Get-ErpNetwork $settings
$backup = @{}
try {
    foreach ($name in 'UrbanisticaWeb','UrbanisticaBackend') {
        if (!(Test-ErpOwner $name "$state\Services")) { throw "Falta $name" }
        $file = "$state\Services\$name\$name.xml"
        $group = if ($name -eq 'UrbanisticaWeb') { $net.web } else { $net.backend }
        $original = [IO.File]::ReadAllBytes($file)
        $xml = [xml]::new()
        $xml.Load($file)
        foreach ($envNode in $xml.service.env) {
            $key = $envNode.GetAttribute('name')
            if ($group.ContainsKey($key) -and $envNode.GetAttribute('value') -ne $group[$key]) {
                $backup[$file] = $original
                $envNode.SetAttribute('value', $group[$key])
            }
        }
        if ($backup.ContainsKey($file)) { $xml.Save($file) }
    }
    if ($backup.Count) {
        & "$PSScriptRoot/Stop-Services.ps1"
        & "$PSScriptRoot/Start-Services.ps1"
    }
    & "$PSScriptRoot/Test-Services.ps1" "https://localhost:$($settings.https)" "$state\Public\Urbanistica-CA.crt"
    Save-ErpReport $net $settings
} catch {
    if ($backup.Count) {
        foreach ($file in $backup.Keys) { [IO.File]::WriteAllBytes($file, $backup[$file]) }
        & "$PSScriptRoot/Stop-Services.ps1"
        & "$PSScriptRoot/Start-Services.ps1"
    }
    throw
}
