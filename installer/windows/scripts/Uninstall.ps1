#Requires -RunAsAdministrator
. "$PSScriptRoot\Common.ps1"
& "$PSScriptRoot\Remove-Services.ps1" "$state\Services" -IncludeDatabase
Get-NetFirewallRule -Name 'UrbanisticaERP-HTTPS' -ErrorAction SilentlyContinue | Remove-NetFirewallRule
# ProgramData, credenciales, CA, directorio documental y base permanecen intactos.
