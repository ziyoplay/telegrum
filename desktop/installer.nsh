!macro customWelcomePage
  !insertmacro MUI_PAGE_WELCOME
!macroend

; Always installs for the current user, so the wizard needs neither administrator rights nor the page that asks for whom
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

; electron-builder has no Uzbek translation of its own messages, and the last definition wins (2115 is Uzbek).
; It makes NSIS warn, as does Uzbek.nsh, which lacks a few strings, so `warningsAsErrors` is off in package.json
!macro customHeader
  LangString appRunning 2115 "${PRODUCT_NAME} hozir ishlab turibdi.$\r$\nYopish uchun OK tugmasini bosing.$\r$\nAgar yopilmasa, uni o'zingiz yoping."
  LangString appCannotBeClosed 2115 "${PRODUCT_NAME} yopilmadi.$\r$\nUni o'zingiz yoping va qayta urinib ko'ring."
  LangString installing 2115 "O'rnatilmoqda, kuting..."
  LangString areYouSureToUninstall 2115 "${PRODUCT_NAME} o'chirilsinmi?"
  LangString decompressionFailed 2115 "Fayllarni ochib bo'lmadi. O'rnatuvchini qayta ishga tushiring."
  LangString uninstallFailed 2115 "Eski versiyani o'chirib bo'lmadi. O'rnatuvchini qayta ishga tushiring."
  LangString appClosing 2115 "${PRODUCT_NAME} yopilmoqda..."
!macroend

; The app's own files: the top level of `release/win-unpacked`, compared by `installer.test.cjs`
!macro forEachAppFile ACTION
  !insertmacro ${ACTION} "LICENSE.electron.txt"
  !insertmacro ${ACTION} "LICENSES.chromium.html"
  !insertmacro ${ACTION} "Telegrum.exe"
  !insertmacro ${ACTION} "chrome_100_percent.pak"
  !insertmacro ${ACTION} "chrome_200_percent.pak"
  !insertmacro ${ACTION} "d3dcompiler_47.dll"
  !insertmacro ${ACTION} "dxcompiler.dll"
  !insertmacro ${ACTION} "electron_wer.dll"
  !insertmacro ${ACTION} "ffmpeg.dll"
  !insertmacro ${ACTION} "icudtl.dat"
  !insertmacro ${ACTION} "locales"
  !insertmacro ${ACTION} "resources"
  !insertmacro ${ACTION} "resources.pak"
  !insertmacro ${ACTION} "snapshot_blob.bin"
  !insertmacro ${ACTION} "v8_context_snapshot.bin"
  !insertmacro ${ACTION} "vk_swiftshader.dll"
  !insertmacro ${ACTION} "vk_swiftshader_icd.json"
  !insertmacro ${ACTION} "vulkan-1.dll"
!macroend

!macro moveAppFileAway NAME
  ${if} ${FileExists} "$INSTDIR\${NAME}"
    Rename "$INSTDIR\${NAME}" "$INSTDIR\.telegrum-old\${NAME}"
  ${endIf}
!macroend

!macro moveAppFileBack NAME
  ${if} ${FileExists} "$INSTDIR\.telegrum-old\${NAME}"
    Rename "$INSTDIR\.telegrum-old\${NAME}" "$INSTDIR\${NAME}"
  ${endIf}
!macroend

; By default an update or uninstall deletes the whole folder, with anything the user keeps there.
; The files are moved first, so that an update that meets a busy file leaves the old version working.
!macro customRemoveFiles
  SetOutPath $TEMP
  RMDir /r "$INSTDIR\.telegrum-old"
  CreateDirectory "$INSTDIR\.telegrum-old"
  ClearErrors
  !insertmacro forEachAppFile moveAppFileAway
  ${if} ${Errors}
  ${andIf} ${isUpdated}
    !insertmacro forEachAppFile moveAppFileBack
    RMDir "$INSTDIR\.telegrum-old"
    Abort
  ${endIf}
  RMDir /r "$INSTDIR\.telegrum-old"
  Delete "$INSTDIR\uninstallerIcon.ico"
  Delete "$INSTDIR\${UNINSTALL_FILENAME}"
  ; Only when nothing else is left in it
  RMDir "$INSTDIR"
  ClearErrors
!macroend
