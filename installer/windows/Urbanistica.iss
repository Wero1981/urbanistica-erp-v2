#ifndef BuildId
  #error Falta BuildId
#endif
#ifndef Payload
  #error Falta Payload
#endif

[Setup]
AppId=UrbanisticaERP
AppName=Urbanística ERP
AppVersion={#BuildId}
DefaultDirName={autopf}\Urbanistica ERP
DisableDirPage=no
ArchitecturesAllowed=x64os
ArchitecturesInstallIn64BitMode=x64os
MinVersion=10.0.17763
PrivilegesRequired=admin
OutputBaseFilename=Urbanistica-ERP-Setup
Compression=lzma2/fast
SolidCompression=yes
WizardStyle=modern
SetupLogging=yes
UninstallDisplayName=Urbanística ERP
CloseApplications=no
ExtraDiskSpaceRequired=1073741824

[Languages]
Name: "es"; MessagesFile: "compiler:Languages\Spanish.isl"

[Files]
Source: "{#Payload}\*"; DestDir: "{app}\{#BuildId}"; Flags: recursesubdirs createallsubdirs onlyifdoesntexist

[Code]
var
  Docs: TInputDirWizardPage;
  ResultText: String;
  SetupFailed: Boolean;

function PowerShell: String;
begin
  Result := ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe');
end;

function InitializeSetup: Boolean;
begin
  Result := FileExists(PowerShell) and FileExists(ExpandConstant('{sys}\curl.exe'));
  if not Result then
    MsgBox('Se requieren Windows x64, PowerShell 5.1 y curl.exe.', mbError, MB_OK);
end;

procedure InitializeWizard;
begin
  Docs := CreateInputDirPage(wpSelectDir, 'Documentos privados', 'Almacenamiento externo',
    'Seleccione una carpeta NTFS dedicada y vacía. Al reinstalar conserve la ruta original.', False, '');
  Docs.Add('Documentos');
  Docs.Values[0] := ExpandConstant('{param:DOCUMENTS|' +
    GetPreviousData('Documents', ExpandConstant('{commonappdata}\UrbanisticaDocumentos')) + '}');
end;

procedure RegisterPreviousData(PreviousDataKey: Integer);
begin
  SetPreviousData(PreviousDataKey, 'Documents', Docs.Values[0]);
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  AdminFile: String;
begin
  AdminFile := ExpandConstant('{param:ADMINFILE|}');
  if (Pos('"', Docs.Values[0] + AdminFile) > 0) or (Length(Docs.Values[0]) < 4) then
    Result := 'Ruta no válida.'
  else if WizardSilent and (AdminFile = '') and
    not FileExists(ExpandConstant('{commonappdata}\UrbanisticaERP\settings.json')) then
    Result := 'La primera instalación silenciosa requiere ADMINFILE protegido con DPAPI.';
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  Args, AdminFile: String;
  Code: Integer;
  Success: Boolean;
  Lines: TArrayOfString;
  I: Integer;
begin
  if CurStep <> ssPostInstall then exit;
  Args := '-NoProfile -ExecutionPolicy Bypass -File "' +
    ExpandConstant('{app}\{#BuildId}\scripts\Install.ps1') +
    '" -Documents "' + RemoveBackslashUnlessRoot(Docs.Values[0]) + '"';
  AdminFile := ExpandConstant('{param:ADMINFILE|}');
  if AdminFile <> '' then Args := Args + ' -AdminFile "' + AdminFile + '"';
  SetupFailed := True;
  if WizardSilent then
    Success := ExecAndLogOutput(PowerShell, Args, ExpandConstant('{app}'), SW_HIDE, ewWaitUntilTerminated, Code, nil)
  else
    Success := Exec(PowerShell, Args, ExpandConstant('{app}'), SW_SHOW, ewWaitUntilTerminated, Code);
  if (not Success) or (Code <> 0) then begin
    ResultText := 'Instalación incompleta. Consulte el diagnóstico antes de reintentar.';
    Log(ResultText);
    exit;
  end;
  SetupFailed := False;
  if LoadStringsFromFile(ExpandConstant('{commonappdata}\UrbanisticaERP\Public\resultado.txt'), Lines) then
    for I := 0 to GetArrayLength(Lines) - 1 do ResultText := ResultText + Lines[I] + #13#10;
end;

procedure CurPageChanged(CurPageID: Integer);
begin
  if CurPageID = wpFinished then WizardForm.FinishedLabel.Caption := ResultText;
end;

function GetCustomSetupExitCode: Integer;
begin
  if SetupFailed then Result := 10 else Result := 0;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  Code: Integer;
begin
  if CurUninstallStep <> usUninstall then exit;
  if not Exec(PowerShell, '-NoProfile -NonInteractive -ExecutionPolicy Bypass -File "' +
    ExpandConstant('{app}\{#BuildId}\scripts\Uninstall.ps1') + '"',
    ExpandConstant('{app}'), SW_HIDE, ewWaitUntilTerminated, Code) or (Code <> 0) then
    RaiseException('No fue posible retirar los servicios. Se conservarán los datos.');
end;
