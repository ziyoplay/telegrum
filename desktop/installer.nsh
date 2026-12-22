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
