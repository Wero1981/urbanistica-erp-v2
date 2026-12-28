function Get-ErpLan {
    # Solo adaptadores fisicos con direccion privada y puerta de enlace.
    $interfaces = Get-NetAdapter -Physical | Where-Object Status -eq Up
    Get-NetIPConfiguration | Where-Object {
        $_.InterfaceIndex -in $interfaces.ifIndex -and $_.IPv4DefaultGateway
    } | Sort-Object { $_.NetIPv4Interface.InterfaceMetric } |
        ForEach-Object { $_.IPv4Address } | Where-Object {
            $_.IPAddress -match '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)' -and
            $_.AddressState -eq 'Preferred'
        } | Select-Object -First 1
}

function Get-ErpNetwork($Settings) {
    $adapter = Get-ErpLan
    $ip = $adapter.IPAddress
    $server = $env:COMPUTERNAME.ToLowerInvariant()
    if ($server -notmatch '^[a-z0-9][a-z0-9-]{0,62}$') { throw 'Nombre de equipo no valido para HTTPS' }
    $hosts = @('localhost','127.0.0.1',$server)
    if ($ip) { $hosts += $ip }
    $port = $Settings.https
    $urls = @($hosts | ForEach-Object { "https://${_}:$port" })
    $network = [ordered]@{
        hostname = $server
        host_os = (Get-CimInstance Win32_OperatingSystem).Caption
        protocol = 'https'
        port = $port
        ip = $ip
        host_lan_verified = [bool]$ip
        autostart = $true
    }
    if ($ip) {
        $network.assignment = if ($adapter.PrefixOrigin -eq 'Dhcp') { 'dhcp' } else { 'static' }
        try { $network.dns_ok = $ip -in [Net.Dns]::GetHostAddresses($server).IPAddressToString }
        catch { $network.dns_ok = $false }
    }
    return @{
        network = $network
        backend = @{
            DJANGO_ALLOWED_HOSTS = $hosts -join ','
            DJANGO_CSRF_TRUSTED_ORIGINS = $urls -join ','
        }
        web = @{
            ERP_HOSTNAME = 'localhost'
            ERP_EXTRA_SITES = $urls[1..($urls.Count - 1)] -join ' '
            ERP_HTTPS_PORT = "$port"
            ERP_BIND = '0.0.0.0'
        }
    }
}

function Save-ErpReport($Net, $Settings) {
    $path = "$state\Report\installation.json"
    if (Test-Path $path) {
        $old = (Get-Content $path -Raw -Encoding UTF8 | ConvertFrom-Json).network
        $Net.network.previous_ip = $old.previous_ip
        $Net.network.changed_at = $old.changed_at
        if ($old.ip -and $old.ip -ne $Net.network.ip) {
            $Net.network.previous_ip = $old.ip
            $Net.network.changed_at = [DateTime]::UtcNow.ToString('o')
        }
    }
    $Net.network.services_ok = $true
    $disk = [IO.DriveInfo]::new([IO.Path]::GetPathRoot($Settings.documents))
    Write-ErpJson $path @{
        installation_id = $Settings.uuid
        installed_at = $Settings.installed
        version = $Settings.version
        network = $Net.network
        storage = @{
            directory = $Settings.documents
            total = $disk.TotalSize
            used = $disk.TotalSize - $disk.TotalFreeSpace
            available = $disk.AvailableFreeSpace
        }
    }
}
