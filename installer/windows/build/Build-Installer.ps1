param([Parameter(Mandatory)][string]$Output)
$ErrorActionPreference = 'Stop'
$work = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid())
$payload = Join-Path $work 'payload'
$version = git rev-parse --short=12 HEAD
if ($LASTEXITCODE -or $version -notmatch '^[0-9a-f]{12}$') { throw 'Falta identificador de compilacion' }
python "$PSScriptRoot\prepare.py" "$work\cache" $payload
if ($LASTEXITCODE) { throw 'Fallo al preparar el paquete' }
$compiler = "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe"
if (!(Test-Path $compiler)) { throw 'Instale Inno Setup 6 en el equipo de compilacion.' }
New-Item -ItemType Directory -Path $Output -Force | Out-Null
& $compiler /Qp "/DBuildId=$version" "/DPayload=$payload" "/O$Output" "$PSScriptRoot\..\Urbanistica.iss"
if ($LASTEXITCODE) { throw 'Fallo Inno Setup' }
$exe = Join-Path $Output 'Urbanistica-ERP-Setup.exe'
(Get-FileHash $exe -Algorithm SHA256).Hash | Set-Content "$exe.sha256" -Encoding ascii
