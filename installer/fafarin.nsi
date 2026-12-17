; 
; fafarin.nsi — Fafarin Browser インストーラ（NSIS 3.x / 設計書 第14章）
;
; ビルド: cd installer && makensis fafarin.nsi
;         （相対パス ..\target ..\ui_bundle は installer/ 基準で解決）
; 出力:   installer/output/Fafarin-Setup-<version>.exe
;

!include "MUI2.nsh"
Unicode true

!define APP_NAME      "Fafarin"
!define APP_VERSION   "0.2.0"
!define APP_EXE       "fafarin-app.exe"
!define APP_PUBLISHER "MaruRiln"
!define APP_URL       "https://github.com/ykrHositukir/fafarin"
!define APP_ICON      "fafarin.ico"

Name "${APP_NAME} ${APP_VERSION}"
Icon "${APP_ICON}"
UninstallIcon "${APP_ICON}"
OutFile "output\Fafarin-Setup-${APP_VERSION}.exe"
InstallDir "$LOCALAPPDATA\Fafarin"
InstallDirRegKey HKCU "Software\${APP_NAME}" "InstallDir"
RequestExecutionLevel user

!define MUI_LANGDLL_ALL_LANGUAGES
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\${APP_EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Fafarin を起動"

; 日本語 UI
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_LANGUAGE "Japanese"
!insertmacro MUI_LANGUAGE "English"

; --- 既定の言語 ---
Function .onInit
  !insertmacro MUI_LANGDLL_DISPLAY
FunctionEnd

Section "Install"
  SetOutPath "$INSTDIR"

  ; 本体（cargo build --release の成果物）
  File /oname=${APP_EXE} ..\target\release\${APP_EXE}

  ; UI バンドル（scripts/package-ui.ps1 の成果物）
  ; ※ File /r と /oname=dir\ は併用不可のため、SetOutPath で出力先を切り替える
  SetOutPath "$INSTDIR\ui_bundle"
  File /r ..\ui_bundle\*

  ; レジストリ
  WriteRegStr HKCU "Software\${APP_NAME}" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_NAME}" \
    "DisplayName" "${APP_NAME} ${APP_VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_NAME}" \
    "UninstallString" "$INSTDIR\uninstall.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_NAME}" \
    "Publisher" "${APP_PUBLISHER}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_NAME}" \
    "DisplayVersion" "${APP_VERSION}"

  ; ショートカット（アイコン付き）
  CreateDirectory "$SMPROGRAMS\${APP_NAME}"
  CreateShortcut "$SMPROGRAMS\${APP_NAME}\${APP_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\${APP_EXE}" 0
  CreateShortcut "$DESKTOP\${APP_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\${APP_EXE}" 0
  CreateShortcut "$SMPROGRAMS\${APP_NAME}\アンインストール.lnk" "$INSTDIR\uninstall.exe"

  ; アンインストーラ
  WriteUninstaller "$INSTDIR\uninstall.exe"
SectionEnd

Section "Uninstall"
  Delete "$INSTDIR\${APP_EXE}"
  Delete "$INSTDIR\uninstall.exe"
  RMDir /r "$INSTDIR\ui_bundle"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\${APP_NAME}\${APP_NAME}.lnk"
  Delete "$SMPROGRAMS\${APP_NAME}\アンインストール.lnk"
  RMDir "$SMPROGRAMS\${APP_NAME}"
  Delete "$DESKTOP\${APP_NAME}.lnk"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_NAME}"
  DeleteRegKey HKCU "Software\${APP_NAME}"
SectionEnd
