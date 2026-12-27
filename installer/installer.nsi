Unicode true
SetCompressor /SOLID lzma
!include MUI2.nsh
!include x64.nsh
!include WinVer.nsh
!include FileFunc.nsh
!define N "VL Studio"
!define V "0.17.0"
!define K "Software\Microsoft\Windows\CurrentVersion\Uninstall\VLStudio"
Name "${N}"
OutFile "VL-Studio-Setup.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\VL Studio"
InstallDirRegKey HKCU "Software\Visualab Studios\VL Studio" "Dir"
VIProductVersion "${V}.0"
VIAddVersionKey "ProductName" "${N}"
VIAddVersionKey "CompanyName" "Visualab Studios"
VIAddVersionKey "FileDescription" "Instalador de VL Studio"
VIAddVersionKey "FileVersion" "${V}"
VIAddVersionKey "LegalCopyright" "Visualab Studios. MIT OR Apache-2.0."
!define MUI_ICON "VL Studio\assets\app-icon\photocraft.ico"
!define MUI_UNICON "VL Studio\assets\app-icon\photocraft.ico"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\VL Studio.exe"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Spanish"
!insertmacro MUI_LANGUAGE "English"
Function .onInit
  ${IfNot} ${AtLeastWin10}
  ${OrIfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "VL Studio necesita Windows 10 o posterior de 64 bits." /SD IDOK
    Abort
  ${EndIf}
FunctionEnd
Section
  SetOutPath "$INSTDIR"
  retry:
  ClearErrors
  Delete "$INSTDIR\VL Studio.exe"
  IfErrors 0 +3
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "Cierra VL Studio para continuar." /SD IDCANCEL IDRETRY retry
    Abort
  File /r "VL Studio\*"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  CreateShortcut "$SMPROGRAMS\VL Studio.lnk" "$INSTDIR\VL Studio.exe"
  CreateShortcut "$DESKTOP\VL Studio.lnk" "$INSTDIR\VL Studio.exe"
  WriteRegStr HKCU "Software\Visualab Studios\VL Studio" "Dir" "$INSTDIR"
  WriteRegStr HKCU "${K}" "DisplayName" "${N}"
  WriteRegStr HKCU "${K}" "DisplayVersion" "${V}"
  WriteRegStr HKCU "${K}" "Publisher" "Visualab Studios"
  WriteRegStr HKCU "${K}" "URLInfoAbout" "https://www.visualabstudios.com"
  WriteRegStr HKCU "${K}" "DisplayIcon" "$INSTDIR\VL Studio.exe"
  WriteRegStr HKCU "${K}" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
  WriteRegStr HKCU "${K}" "QuietUninstallString" '"$INSTDIR\Desinstalar.exe" /S'
  WriteRegDWORD HKCU "${K}" "NoModify" 1
  WriteRegDWORD HKCU "${K}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKCU "${K}" "EstimatedSize" $0
SectionEnd
Section "Uninstall"
  Delete "$INSTDIR\VL Studio.exe"
  Delete "$INSTDIR\LICENSE-APACHE"
  Delete "$INSTDIR\LICENSE-MIT"
  Delete "$INSTDIR\NOTICE"
  Delete "$INSTDIR\ATTRIBUTION.md"
  RMDir /r "$INSTDIR\assets"
  Delete "$INSTDIR\Desinstalar.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\VL Studio.lnk"
  Delete "$DESKTOP\VL Studio.lnk"
  DeleteRegKey HKCU "${K}"
  DeleteRegKey HKCU "Software\Visualab Studios\VL Studio"
SectionEnd
