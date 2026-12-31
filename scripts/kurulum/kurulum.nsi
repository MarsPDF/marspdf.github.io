; MarsPDF kurulum sihirbazı (NSIS 3). Doğrudan derlenmez: npm run kurulum -- <program klasörü> <çıkış.exe>
; Yönetici izni istemez: program kullanıcının kendi klasörüne kurulur, bütün kayıtlar HKEY_CURRENT_USER altındadır.
; Sessiz kullanım: Kurulum.exe /S [/MASAUSTU=0] [/BIRLIKTE=0] [/SAGTUS=0] [/D=klasör]   ·   Kaldir.exe /S [/AYARLAR=1]
; Çıkış kodları: 0 tamam, 1 vazgeçildi, 2 MarsPDF açık kaldı ya da yazılamadı, 3 bu Windows'ta çalışmaz, 4 küçük güncelleme bu bilgisayardaki sürüme uymuyor
; TABAN tanımlıysa küçük güncelleme dosyası çıkar: yalnızca o sürümden beri değişen dosyaları taşır, kurulu programın üzerine yazar
Unicode true
!ifdef HIZLI
  SetCompress off
!else
  SetCompressor lzma ; dosya dosya: geçici kopya yazmaz, büyük dosyada yüzde gösterir
  SetCompressorDictSize 64
!endif

!include MUI2.nsh
!include LogicLib.nsh
!include FileFunc.nsh
!include WordFunc.nsh
!include WinVer.nsh
!include x64.nsh
!include Win\COM.nsh
!include Win\Propkey.nsh
!include "${GECICI}/liste.nsh" ; scripts/kurulum.mjs yazar: dosyalar ve Windows kayıtları

!define KOK "Software\Microsoft\Windows\CurrentVersion\Uninstall\MarsPDF"
!define EXE "$INSTDIR\MarsPDF.exe"
!define SIMGE "$INSTDIR\resources\app\electron\mars.ico" ; program kendini güncelleyince logo da yenilensin diye .exe'den değil dosyadan
!define N "$\r$\n"
!ifdef TABAN
  !define ILERI "Güncelle"
!else
  !define ILERI "İleri"
!endif

Name "MarsPDF"
OutFile "${CIKIS}"
!ifdef TABAN
  Caption "MarsPDF ${KISA} Güncellemesi"
!else
  Caption "MarsPDF ${KISA} Kurulumu"
!endif
UninstallCaption "MarsPDF'i Kaldır"
BrandingText "MarsPDF ${KISA}  ·  SE Logic"
RequestExecutionLevel user
ManifestDPIAware true
ManifestSupportedOS all
SetFont "Segoe UI" 9
InstallDir "$LOCALAPPDATA\Programs\MarsPDF"
ShowInstDetails nevershow
ShowUninstDetails nevershow
AllowSkipFiles off
CRCCheck on
FileErrorText "" "Bu dosya yazılamadı:$\r$\n$\r$\n$0$\r$\n$\r$\nMarsPDF açıksa kapat, sonra Yeniden Dene düğmesine bas."

VIProductVersion "${SURUM}.0"
VIFileVersion "${SURUM}.0"
VIAddVersionKey /LANG=1055 "ProductName" "MarsPDF"
VIAddVersionKey /LANG=1055 "FileDescription" "MarsPDF Kurulumu"
VIAddVersionKey /LANG=1055 "CompanyName" "SE Logic"
VIAddVersionKey /LANG=1055 "LegalCopyright" "Copyright (c) 2026 SE Logic. MIT lisansı."
VIAddVersionKey /LANG=1055 "FileVersion" "${SURUM}"
VIAddVersionKey /LANG=1055 "ProductVersion" "${SURUM}"

Var Eski        ; kurulu sürüm, yoksa boş
Var Masaustu    ; seçenekler: 1 ya da 0
Var Birlikte
Var SagTus
Var AyarSil
Var Baslik
Var Metin
Var K1
!ifndef TABAN
  Var K2
  Var K3
!endif
Var YaziBaslik
Var Kopya       ; 1: kurulmamış, klasörden çalışan bir MarsPDF güncelleniyor; kısayol ve kayıt yazılmaz

; ---------- görünüm ----------
!define MUI_ICON "${KAYNAK}/electron/mars.ico"
!define MUI_UNICON "${KAYNAK}/electron/mars.ico"
!define MUI_BGCOLOR FFFFFF
!define MUI_TEXTCOLOR 241B19
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "${KAYNAK}/scripts/kurulum/ust.bmp"
!define MUI_HEADERIMAGE_UNBITMAP "${KAYNAK}/scripts/kurulum/ust.bmp"
!define MUI_WELCOMEFINISHPAGE_BITMAP "${KAYNAK}/scripts/kurulum/yan.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "${KAYNAK}/scripts/kurulum/yan.bmp"
!define MUI_CUSTOMFUNCTION_GUIINIT gorunum
!define MUI_CUSTOMFUNCTION_UNGUIINIT un.gorunum
!define MUI_ABORTWARNING
!ifdef TABAN
  !define MUI_ABORTWARNING_TEXT "MarsPDF henüz güncellenmedi.${N}${N}Çıkmak istiyor musun?"
!else
  !define MUI_ABORTWARNING_TEXT "MarsPDF henüz kurulmadı.${N}${N}Kurulumdan çıkmak istiyor musun?"
!endif
!define MUI_UNABORTWARNING
!define MUI_UNABORTWARNING_TEXT "MarsPDF henüz kaldırılmadı.${N}${N}Kaldırmadan vazgeçmek istiyor musun?"

; ---------- kurulum sayfaları ----------
!define MUI_WELCOMEPAGE_TITLE "$Baslik"
!define MUI_WELCOMEPAGE_TEXT "$Metin"
!define MUI_PAGE_CUSTOMFUNCTION_SHOW yanResim
!insertmacro MUI_PAGE_WELCOME

!ifndef TABAN
!define MUI_PAGE_HEADER_TEXT "Lisans"
!define MUI_PAGE_HEADER_SUBTEXT "MarsPDF ücretsiz ve açık kaynaklıdır."
!define MUI_LICENSEPAGE_TEXT_TOP "Kısa özet ve lisansın tam metni:"
!define MUI_LICENSEPAGE_TEXT_BOTTOM "Devam etmek için Kabul et düğmesine bas."
!define MUI_LICENSEPAGE_BUTTON "&Kabul et"
!define MUI_PAGE_CUSTOMFUNCTION_PRE yeniyse
!insertmacro MUI_PAGE_LICENSE "${GECICI}/lisans.txt"

!define MUI_PAGE_HEADER_TEXT "Kurulacak klasör"
!define MUI_PAGE_HEADER_SUBTEXT "Emin değilsen olduğu gibi bırak."
!define MUI_DIRECTORYPAGE_TEXT_TOP "MarsPDF aşağıdaki klasöre kurulacak. Başka bir yere kurmak istersen Gözat düğmesine bas."
!define MUI_DIRECTORYPAGE_TEXT_DESTINATION "Klasör"
!define MUI_PAGE_CUSTOMFUNCTION_PRE yeniyse
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE klasorTamam
!insertmacro MUI_PAGE_DIRECTORY

Page custom secenekler seceneklerTamam
!endif

!ifdef TABAN
  !define MUI_PAGE_HEADER_TEXT "Güncelleniyor"
  !define MUI_PAGE_HEADER_SUBTEXT "Değişen dosyalar kopyalanıyor, birkaç saniye sürer."
  !define MUI_INSTFILESPAGE_FINISHHEADER_TEXT "Güncelleme tamamlandı"
  !define MUI_INSTFILESPAGE_FINISHHEADER_SUBTEXT "MarsPDF güncellendi."
!else
  !define MUI_PAGE_HEADER_TEXT "Kuruluyor"
  !define MUI_PAGE_HEADER_SUBTEXT "MarsPDF bilgisayarına kopyalanıyor, birkaç saniye sürer."
  !define MUI_INSTFILESPAGE_FINISHHEADER_TEXT "Kurulum tamamlandı"
  !define MUI_INSTFILESPAGE_FINISHHEADER_SUBTEXT "MarsPDF kuruldu."
!endif
!define MUI_INSTFILESPAGE_ABORTHEADER_TEXT "Kurulum tamamlanmadı"
!define MUI_INSTFILESPAGE_ABORTHEADER_SUBTEXT "Kurulum yarıda kaldı. Kurulum dosyasını yeniden çalıştırabilirsin."
!insertmacro MUI_PAGE_INSTFILES

!define MUI_FINISHPAGE_NOREBOOTSUPPORT
!ifdef TABAN
  !define MUI_FINISHPAGE_TITLE "MarsPDF ${KISA} hazır"
  !define MUI_FINISHPAGE_TEXT "Güncelleme bitti. Ayarların, imzaların ve belgelerin yerinde duruyor."
!else
  !define MUI_FINISHPAGE_TITLE "MarsPDF ${KISA} kuruldu"
  !define MUI_FINISHPAGE_TEXT "Başlat menüsünde MarsPDF adıyla bulabilirsin.${N}${N}Bir gün kaldırmak istersen: Ayarlar > Uygulamalar > MarsPDF > Kaldır. Belgelerin silinmez."
!endif
!define MUI_FINISHPAGE_TEXT_LARGE
!define MUI_FINISHPAGE_BUTTON "&Bitir"
!define MUI_FINISHPAGE_RUN "$INSTDIR\MarsPDF.exe"
!define MUI_FINISHPAGE_RUN_TEXT "MarsPDF'i şimdi aç"
!ifndef TABAN
!define MUI_FINISHPAGE_SHOWREADME ""
!define MUI_FINISHPAGE_SHOWREADME_NOTCHECKED
!define MUI_FINISHPAGE_SHOWREADME_TEXT "PDF'leri hep MarsPDF ile aç (Windows ayarı açılır)"
!define MUI_FINISHPAGE_SHOWREADME_FUNCTION varsayilan
!endif
!define MUI_PAGE_CUSTOMFUNCTION_SHOW yanResimSon
!insertmacro MUI_PAGE_FINISH

; ---------- kaldırma sayfaları ----------
UninstPage custom un.onay un.onayTamam

!define MUI_PAGE_HEADER_TEXT "Kaldırılıyor"
!define MUI_PAGE_HEADER_SUBTEXT "MarsPDF bilgisayarından siliniyor."
!insertmacro MUI_UNSET MUI_INSTFILESPAGE_FINISHHEADER_TEXT
!insertmacro MUI_UNSET MUI_INSTFILESPAGE_FINISHHEADER_SUBTEXT
!insertmacro MUI_UNSET MUI_INSTFILESPAGE_ABORTHEADER_TEXT
!insertmacro MUI_UNSET MUI_INSTFILESPAGE_ABORTHEADER_SUBTEXT
!define MUI_INSTFILESPAGE_FINISHHEADER_TEXT "Kaldırma tamamlandı"
!define MUI_INSTFILESPAGE_FINISHHEADER_SUBTEXT "MarsPDF kaldırıldı."
!define MUI_INSTFILESPAGE_ABORTHEADER_TEXT "Kaldırma tamamlanmadı"
!define MUI_INSTFILESPAGE_ABORTHEADER_SUBTEXT "Kaldırma yarıda kaldı. Yeniden deneyebilirsin."
!insertmacro MUI_UNPAGE_INSTFILES

!define MUI_FINISHPAGE_NOREBOOTSUPPORT
!define MUI_FINISHPAGE_TITLE "MarsPDF kaldırıldı"
!define MUI_FINISHPAGE_TEXT "$Metin"
!define MUI_FINISHPAGE_BUTTON "&Bitir"
!define MUI_PAGE_CUSTOMFUNCTION_SHOW un.yanResimSon
!insertmacro MUI_UNPAGE_FINISH

!insertmacro MUI_LANGUAGE "Turkish"
LicenseForceSelection off
LangString ^Extract 1055 "Kopyalanıyor: "

; Tek başına uzun süren büyük dosyada çubuk donmuş görünmesin: akan çubuk (1 başlat, 0 durdur)
!macro AKAN durum
  FindWindow $R8 "#32770" "" $HWNDPARENT
  GetDlgItem $R8 $R8 1004
  ${If} $R8 P<> 0
    System::Call 'user32::GetWindowLong(p R8, i -16) i .R9'
    !if ${durum} = 1
      IntOp $R9 $R9 | 8
    !else
      IntOp $R9 $R9 & 0xFFFFFFF7
    !endif
    System::Call 'user32::SetWindowLong(p R8, i -16, i R9)'
    SendMessage $R8 0x40A ${durum} 25
  ${EndIf}
!macroend

; ---------- kurma ve kaldırmada ortak işler ----------
!macro ORTAK un
; Resmi denetimin ölçüsüne pürüzsüz küçültür (yığın: denetim, dosya)
Function ${un}resim
  Exch $1
  Exch
  Exch $0
  Push $2
  Push $3
  Push $4
  Push $5
  Push $6
  Push $7
  Push $8
  Push $9
  Push $R0
  Push $R1
  Push $R2
  System::Call 'user32::LoadImage(p 0, t r1, i 0, i 0, i 0, i 0x2010) p .r2'
  ${If} $2 P<> 0
    System::Call '*(i, i, i, i, i, i, p) p .r3'
    System::Call 'gdi32::GetObject(p r2, i 24, p r3)'
    System::Call '*$3(i, i .r4, i .r5)'
    System::Call 'user32::GetClientRect(p r0, p r3)'
    System::Call '*$3(i, i, i .r6, i .r7)'
    System::Free $3
    ${If} $6 > 0
    ${AndIf} $7 > 0
      System::Call 'user32::GetDC(p r0) p .r8'
      System::Call 'gdi32::CreateCompatibleDC(p r8) p .r9'
      System::Call 'gdi32::CreateCompatibleDC(p r8) p .R0'
      System::Call 'gdi32::CreateCompatibleBitmap(p r8, i r6, i r7) p .R1'
      System::Call 'gdi32::SelectObject(p r9, p r2) p .r3'
      System::Call 'gdi32::SelectObject(p R0, p R1) p .R2'
      System::Call 'gdi32::SetStretchBltMode(p R0, i 4)'
      System::Call 'gdi32::SetBrushOrgEx(p R0, i 0, i 0, p 0)'
      System::Call 'gdi32::StretchBlt(p R0, i 0, i 0, i r6, i r7, p r9, i 0, i 0, i r4, i r5, i 0xCC0020)'
      System::Call 'gdi32::SelectObject(p r9, p r3)'
      System::Call 'gdi32::SelectObject(p R0, p R2)'
      System::Call 'gdi32::DeleteDC(p r9)'
      System::Call 'gdi32::DeleteDC(p R0)'
      System::Call 'user32::ReleaseDC(p r0, p r8)'
      SendMessage $0 ${STM_SETIMAGE} ${IMAGE_BITMAP} $R1
    ${EndIf}
    System::Call 'gdi32::DeleteObject(p r2)'
  ${EndIf}
  Pop $R2
  Pop $R1
  Pop $R0
  Pop $9
  Pop $8
  Pop $7
  Pop $6
  Pop $5
  Pop $4
  Pop $3
  Pop $2
  Pop $0
  Pop $1
FunctionEnd

Function ${un}gorunum
  GetDlgItem $0 $HWNDPARENT 1046
  Push $0
  Push "$PLUGINSDIR\modern-header.bmp"
  Call ${un}resim
  CreateFont $YaziBaslik "Segoe UI Semibold" 14 600
FunctionEnd

Function ${un}yanResimSon
  Push $mui.FinishPage.Image
  Push "$PLUGINSDIR\modern-wizard.bmp"
  Call ${un}resim
  Push $mui.FinishPage.Title
  Push $mui.FinishPage.Text
  Call ${un}yazilar
FunctionEnd

; Karşılama ve bitiş sayfası: büyük başlık, altında metin (yığın: başlık, metin)
Function ${un}yazilar
  Exch $1
  Exch
  Exch $0
  Push $2
  Push $3
  Push $4
  Push $5
  SendMessage $0 ${WM_SETFONT} $YaziBaslik 1
  System::Call '*(i, i, i, i) p .r3'
  System::Call 'user32::GetWindowRect(p r0, p r3)'
  System::Call '*$3(i, i .r4, i, i .r5)'
  IntOp $5 $5 - $4
  IntOp $5 $5 * 12
  IntOp $5 $5 / 28 ; başlık tek satır: boş kalan ikinci satır kadar yukarı al
  System::Call 'user32::GetParent(p r0) p .r2'
  System::Call 'user32::GetWindowRect(p r1, p r3)'
  System::Call 'user32::MapWindowPoints(p 0, p r2, p r3, i 2)'
  System::Call '*$3(i .r4, i .r2)'
  IntOp $5 $2 - $5
  System::Call 'user32::SetWindowPos(p r1, p 0, i r4, i r5, i 0, i 0, i 0x15)'
  System::Free $3
  Pop $5
  Pop $4
  Pop $3
  Pop $2
  Pop $0
  Pop $1
FunctionEnd

; Bu oturumda çalışan MarsPDF sayısı (yığına konur)
Function ${un}acik
  Push $0
  Push $1
  Push $2
  Push $3
  Push $4
  Push $5
  Push $6
  StrCpy $4 0
  System::Call 'kernel32::GetCurrentProcessId() i .r5'
  System::Call 'kernel32::ProcessIdToSessionId(i r5, *i .r6)'
  System::Call 'kernel32::CreateToolhelp32Snapshot(i 2, i 0) p .r0'
  ${If} $0 P<> -1
    System::Call '*(i 556, i, i, p, i, i, i, i, i, &w260) p .r1'
    System::Call 'kernel32::Process32FirstW(p r0, p r1) i .r2'
    ${DoWhile} $2 <> 0
      System::Call '*$1(i, i, i .r5, p, i, i, i, i, i, &w260 .r3)'
      ${If} $3 == "MarsPDF.exe"
        System::Call 'kernel32::ProcessIdToSessionId(i r5, *i .r2)'
        ${If} $2 = $6
          IntOp $4 $4 + 1
          System::Call 'kernel32::OpenProcess(i 0x100000, i 0, i r5) p .r3' ; kapanmış ama henüz silinmemiş süreci sayma
          ${If} $3 P<> 0
            System::Call 'kernel32::WaitForSingleObject(p r3, i 0) i .r2'
            System::Call 'kernel32::CloseHandle(p r3)'
            ${If} $2 = 0
              IntOp $4 $4 - 1
            ${EndIf}
          ${EndIf}
        ${EndIf}
      ${EndIf}
      System::Call 'kernel32::Process32NextW(p r0, p r1) i .r2'
    ${Loop}
    System::Free $1
    System::Call 'kernel32::CloseHandle(p r0)'
  ${EndIf}
  StrCpy $0 $4
  Pop $6
  Pop $5
  Pop $4
  Pop $3
  Pop $2
  Pop $1
  Exch $0
FunctionEnd

; MarsPDF pencerelerine "kapan" der; kaydedilmemiş belge varsa program kendisi sorar
Function ${un}kapat
  Push $0
  Push $1
  Push $2
  Push $3
  Push $4
  Push $5
  StrCpy $0 0
  StrCpy $5 0
  ${ForEach} $1 1 3000 + 1 ; pencere sırası bu arada değişebilir: sonsuza kadar dönme
    System::Call 'user32::FindWindowEx(p 0, p r0, p 0, p 0) p .r0'
    ${If} $0 P= 0
      ${ExitFor}
    ${EndIf}
    System::Call 'user32::IsWindowVisible(p r0) i .r2'
    ${If} $2 <> 0
      System::Call 'user32::GetWindowThreadProcessId(p r0, *i .r2)'
      System::Call 'kernel32::OpenProcess(i 0x1000, i 0, i r2) p .r3'
      ${If} $3 P<> 0
        StrCpy $4 ""
        System::Call 'kernel32::QueryFullProcessImageName(p r3, i 0, t .r4, *i ${NSIS_MAX_STRLEN})'
        System::Call 'kernel32::CloseHandle(p r3)'
        ${GetFileName} "$4" $4
        ${If} $4 == "MarsPDF.exe"
          StrCpy $5 $0
          System::Call 'user32::PostMessage(p r0, i ${WM_CLOSE}, p 0, p 0)'
        ${EndIf}
      ${EndIf}
    ${EndIf}
  ${Next}
  ${If} $5 P<> 0 ; kaydetme sorusu görünsün diye pencereyi öne getir
    System::Call 'user32::IsIconic(p r5) i .r2'
    ${If} $2 <> 0
      System::Call 'user32::ShowWindow(p r5, i 9)'
    ${EndIf}
    System::Call 'user32::SetForegroundWindow(p r5)'
  ${EndIf}
  Pop $5
  Pop $4
  Pop $3
  Pop $2
  Pop $1
  Pop $0
FunctionEnd

; Program açıksa kapatmayı önerir. Yığına 1 (kapalı) ya da 0 (vazgeçildi) koyar
Function ${un}kapaliMi
  Push $0
  Push $1
  Push $2
  StrCpy $2 0
  ${Do}
    Call ${un}acik
    Pop $0
    ${If} $0 = 0
      StrCpy $0 1
      ${ExitDo}
    ${EndIf}
    StrCpy $0 0
    ${If} $2 = 0
      MessageBox MB_OKCANCEL|MB_ICONINFORMATION "MarsPDF şu anda açık. Devam etmek için kapanması gerekiyor.${N}${N}Tamam'a basarsan kapatılır. Kaydetmediğin bir belge varsa önce sana sorulur." /SD IDOK IDCANCEL ${un}vazgec
    ${ElseIf} ${Silent}
      ${ExitDo}
    ${Else}
      MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "MarsPDF hâlâ açık. Belgeni kaydedip programı kapat, sonra Yeniden Dene'ye bas." IDCANCEL ${un}vazgec
    ${EndIf}
    StrCpy $2 1
    Call ${un}kapat
    StrCpy $1 0
    ${Do}
      Sleep 250
      IntOp $1 $1 + 1
      Call ${un}acik
      Pop $0
      ${If} $0 = 0
        ${ExitDo}
      ${EndIf}
    ${LoopUntil} $1 >= 32
  ${Loop}
  Goto ${un}bitti
${un}vazgec:
  StrCpy $0 0
${un}bitti:
  Pop $2
  Pop $1
  Exch $0
FunctionEnd

; Kayıt anahtarı boşsa siler (yığın: anahtar)
Function ${un}bosSil
  Exch $0
  Push $1
  Push $2
  ClearErrors
  EnumRegKey $1 HKCU $0 0
  ClearErrors
  EnumRegValue $2 HKCU $0 0
  ${If} ${Errors}
  ${AndIf} $1 == ""
    DeleteRegKey HKCU $0
  ${EndIf}
  ClearErrors
  Pop $2
  Pop $1
  Pop $0
FunctionEnd

; Kısayolun gösterdiği dosya (yığın: .lnk -> hedef)
Function ${un}hedef
  Exch $0
  Push $1
  Push $2
  Push $3
  StrCpy $3 ""
  !insertmacro ComHlpr_CreateInProcInstance ${CLSID_ShellLink} ${IID_IShellLink} r1 ""
  ${If} $1 P<> 0
    ${IUnknown::QueryInterface} $1 '("${IID_IPersistFile}", .r2)'
    ${If} $2 P<> 0
      ${IPersistFile::Load} $2 '("$0", 0)'
      ${IShellLink::GetPath} $1 '(.r3, ${NSIS_MAX_STRLEN}, 0, 0)'
      ${IUnknown::Release} $2 ""
    ${EndIf}
    ${IUnknown::Release} $1 ""
  ${EndIf}
  StrCpy $0 $3
  Pop $3
  Pop $2
  Pop $1
  Exch $0
FunctionEnd

; Kısayolu, bu kurulumun programını gösteriyorsa ya da gösterdiği dosya artık yoksa siler (yığın: .lnk)
Function ${un}kisayolSil
  Exch $0
  Push $1
  ${If} ${FileExists} "$0"
    Push "$0"
    Call ${un}hedef
    Pop $1
    ${If} $1 == "${EXE}"
    ${OrIfNot} ${FileExists} "$1"
      Delete "$0"
    ${EndIf}
  ${EndIf}
  Pop $1
  Pop $0
FunctionEnd

Function ${un}tazele ; Windows Gezgini simge ve menüleri yeniden okusun
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0x1000, p 0, p 0)'
FunctionEnd
!macroend
!insertmacro ORTAK ""
!insertmacro ORTAK "un."

; Bu kuruluma ait kayıtları siler; başka bir MarsPDF kopyasının kayıtlarına dokunmaz
!macro BIRLIKTE_KALDIR un
  ReadRegStr $0 HKCU "${BIRLIKTE_KOMUT}" ""
  ${If} $0 == '"${EXE}" "%1"'
    !insertmacro BIRLIKTE_SIL "${un}"
  ${EndIf}
!macroend
!macro SAGTUS_KALDIR un
  ReadRegStr $0 HKCU "${SAGTUS_KOMUT}" ""
  ${If} $0 == '"${EXE}" --cevir "%1"'
    !insertmacro SAGTUS_SIL "${un}"
  ${EndIf}
!macroend

; ---------- kurulum ----------
!ifdef TABAN
; Güncellenecek MarsPDF: kurulu olan, yoksa bu dosyanın yanındaki, o da yoksa kullanıcının gösterdiği klasör. $1 klasör, $Eski sürüm; uymuyorsa nedenini söyleyip çıkar
Function hangisi
  ${If} $Eski == ""
  ${OrIfNot} ${FileExists} "$1\MarsPDF.exe"
    StrCpy $Kopya 1
    StrCpy $1 $EXEDIR
    ${IfNot} ${FileExists} "$1\MarsPDF.exe"
      MessageBox MB_OKCANCEL|MB_ICONINFORMATION "MarsPDF bu bilgisayarda bulunamadı.${N}${N}Bir klasörden çalıştırıyorsan Tamam'a basıp MarsPDF.exe dosyasının bulunduğu klasörü seç. Daha önce hiç kurmadıysan önce tam kurulum dosyasını çalıştır." /SD IDCANCEL IDCANCEL yok
sec:
      nsDialogs::SelectFolderDialog "MarsPDF.exe dosyasının bulunduğu klasörü seç" "$DESKTOP"
      Pop $1
      ${If} $1 == "error"
        Goto yok
      ${EndIf}
      ${IfNot} ${FileExists} "$1\MarsPDF.exe"
        MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "Seçtiğin klasörde MarsPDF.exe yok.${N}${N}$1" IDRETRY sec
        Goto yok
      ${EndIf}
    ${EndIf}
  ${EndIf}
  ; sürüm, programın kendi dosyasından okunur
  StrCpy $Eski ""
  ClearErrors
  FileOpen $0 "$1\resources\app\package.json" r
  ${IfNot} ${Errors}
    ${Do}
      ClearErrors
      FileRead $0 $2
      ${If} ${Errors}
        ${ExitDo}
      ${EndIf}
      ${WordFind} "$2" '"version"' "E+1}" $3
      ${IfNot} ${Errors}
        ${WordFind2X} "$3" '"' '"' "E+1" $Eski
        ${If} ${Errors}
          StrCpy $Eski ""
        ${EndIf}
        ${ExitDo}
      ${EndIf}
    ${Loop}
    FileClose $0
  ${EndIf}
  ClearErrors
  ${VersionCompare} "$Eski" "${TABAN}" $2
  ${VersionCompare} "$Eski" "${SURUM}" $3
  ${If} $Eski == ""
    MessageBox MB_OK|MB_ICONEXCLAMATION "Bu klasördeki MarsPDF'in sürümü okunamadı. MarsPDF-${KISA}-Kurulum.exe ile yeniden kur:${N}${N}$1" /SD IDOK
  ${ElseIf} $2 = 2
    MessageBox MB_OK|MB_ICONINFORMATION "Bilgisayarındaki MarsPDF $Eski, bu küçük dosyayla güncellenemeyecek kadar eski. Tam kurulum dosyasını çalıştır: MarsPDF-${KISA}-Kurulum.exe" /SD IDOK
  ${ElseIf} $3 = 1
    MessageBox MB_OK|MB_ICONINFORMATION "Bilgisayarında daha yeni bir sürüm var: MarsPDF $Eski. Güncellemeye gerek yok." /SD IDOK
  ${Else}
    Return
  ${EndIf}
yok:
  SetErrorLevel 4
  Quit
FunctionEnd
!endif

Function .onInit
  SetShellVarContext current
  ${IfNot} ${RunningX64}
  ${OrIfNot} ${AtLeastWin10}
    MessageBox MB_OK|MB_ICONSTOP "MarsPDF, Windows 10 ve Windows 11'in 64 bit sürümlerinde çalışır. Bu bilgisayara kurulamaz." /SD IDOK
    SetErrorLevel 3
    Quit
  ${EndIf}
  System::Call 'kernel32::CreateMutex(p 0, i 0, t "MarsPDFKurulum") p .r0 ?e'
  Pop $0
  ${If} $0 = 183
    MessageBox MB_OK|MB_ICONINFORMATION "MarsPDF kurulumu zaten açık. Görev çubuğundan o pencereye geç." /SD IDOK
    SetErrorLevel 1
    Quit
  ${EndIf}
  StrCpy $Masaustu 1
  StrCpy $Birlikte 1
  StrCpy $SagTus 1
  ReadRegStr $Eski HKCU "${KOK}" "DisplayVersion"
  ReadRegStr $1 HKCU "${KOK}" "InstallLocation"
  StrCpy $Kopya 0
!ifdef TABAN
  Call hangisi
!endif
  ${If} $Eski == ""
  ${OrIfNot} ${FileExists} "$1\MarsPDF.exe"
    StrCpy $Eski ""
    StrCpy $Baslik "MarsPDF kurulumuna hoş geldin"
    StrCpy $Metin "Bu sihirbaz MarsPDF ${KISA} sürümünü bilgisayarına kurar. Bir dakikadan kısa sürer, yönetici izni istemez.${N}${N}MarsPDF ile PDF belgelerini açar, düzenler, birleştirir, imzalar, Word'e ve Excel'e çevirirsin.${N}${N}Başlamak için İleri düğmesine bas."
  ${Else}
    ; yerinde güncelleme: klasör ve seçenekler şimdiki gibi kalsın
    StrCpy $INSTDIR $1
    ${IfNot} ${FileExists} "$DESKTOP\MarsPDF.lnk"
      StrCpy $Masaustu 0
    ${EndIf}
    ReadRegStr $1 HKCU "${BIRLIKTE_KOMUT}" ""
    ${If} $1 == ""
      StrCpy $Birlikte 0
    ${EndIf}
    ReadRegStr $1 HKCU "${SAGTUS_KOMUT}" ""
    ${If} $1 == ""
      StrCpy $SagTus 0
    ${EndIf}
    ${VersionCompare} "$Eski" "${SURUM}" $2
    StrCpy $3 $Eski "" -2 ; 0.3.0 yerine 0.3 göster
    ${If} $3 == ".0"
      StrCpy $Eski $Eski -2
    ${EndIf}
    ${If} $2 = 2
      StrCpy $Baslik "MarsPDF'i güncelle"
      StrCpy $Metin "Bilgisayarında MarsPDF $Eski kurulu. Bu sihirbaz onu ${KISA} sürümüne günceller.${N}${N}Ayarların, imzaların ve son açtığın belgeler olduğu gibi kalır.${N}${N}Devam etmek için ${ILERI} düğmesine bas."
    ${ElseIf} $2 = 1
      StrCpy $Baslik "Daha yeni bir sürüm kurulu"
      StrCpy $Metin "Bilgisayarında MarsPDF $Eski kurulu, bu dosya ise daha eski olan ${KISA} sürümü.${N}${N}Yeni sürümde kalmak istersen Vazgeç düğmesine bas. Eskisine dönmek istersen İleri düğmesine bas."
    ${Else}
      StrCpy $Baslik "MarsPDF'i onar"
      StrCpy $Metin "MarsPDF ${KISA} zaten kurulu.${N}${N}Devam edersen program dosyaları yeniden yazılır. Ayarların ve belgelerin olduğu gibi kalır.${N}${N}Devam etmek için ${ILERI} düğmesine bas."
    ${EndIf}
  ${EndIf}
  ${GetParameters} $1
  ClearErrors
  ${GetOptions} $1 "/MASAUSTU=" $2
  ${IfNot} ${Errors}
    StrCpy $Masaustu $2
  ${EndIf}
  ClearErrors
  ${GetOptions} $1 "/BIRLIKTE=" $2
  ${IfNot} ${Errors}
    StrCpy $Birlikte $2
  ${EndIf}
  ClearErrors
  ${GetOptions} $1 "/SAGTUS=" $2
  ${IfNot} ${Errors}
    StrCpy $SagTus $2
  ${EndIf}
  ClearErrors
FunctionEnd

Function yanResim
  Push $mui.WelcomePage.Image
  Push "$PLUGINSDIR\modern-wizard.bmp"
  Call resim
  Push $mui.WelcomePage.Title
  Push $mui.WelcomePage.Text
  Call yazilar
!ifdef TABAN
  SendMessage $mui.Button.Next ${WM_SETTEXT} 0 "STR:&Güncelle"
!endif
FunctionEnd

!ifndef TABAN
Function yeniyse ; güncellemede lisans ve klasör yeniden sorulmaz
  ${If} $Eski != ""
    Abort
  ${EndIf}
FunctionEnd

Function klasorTamam
  ; içinde başka dosyalar olan klasöre dağılmasın
  ${IfNot} ${FileExists} "$INSTDIR\MarsPDF.exe"
    ${DirState} "$INSTDIR" $0
    ${If} $0 = 1
      MessageBox MB_OKCANCEL|MB_ICONINFORMATION "Seçtiğin klasörde başka dosyalar var. Karışmasın diye MarsPDF bu klasörün içinde kendi klasörüne kurulacak:${N}${N}$INSTDIR\MarsPDF" IDOK +2
      Abort
      StrCpy $INSTDIR "$INSTDIR\MarsPDF"
      SendMessage $mui.DirectoryPage.Directory ${WM_SETTEXT} 0 "STR:$INSTDIR"
    ${EndIf}
  ${EndIf}
  ; yazma izni var mı?
  ${DirState} "$INSTDIR" $0
  ClearErrors
  CreateDirectory "$INSTDIR"
  ${IfNot} ${Errors}
    GetTempFileName $1 "$INSTDIR"
    ${IfNot} ${Errors}
      Delete "$1"
    ${EndIf}
  ${EndIf}
  ${If} ${Errors}
    MessageBox MB_OK|MB_ICONEXCLAMATION "Bu klasöre yazılamıyor. Yönetici izni isteyen bir klasör olabilir.${N}${N}Başka bir klasör seç, örneğin:${N}$LOCALAPPDATA\Programs\MarsPDF"
    Abort
  ${EndIf}
  ${If} $0 = -1 ; vazgeçilirse boş klasör kalmasın
    RMDir "$INSTDIR"
  ${EndIf}
FunctionEnd

!macro SECENEK var y baslik aciklama deger
  ${NSD_CreateCheckbox} 0 ${y}u 100% 11u "${baslik}"
  Pop ${var}
  ${If} ${deger} = 1
    ${NSD_Check} ${var}
  ${EndIf}
  !define /math _Y ${y} + 11
  ${NSD_CreateLabel} 13u ${_Y}u -13u 18u "${aciklama}"
  !undef _Y
  Pop $0
  SetCtlColors $0 6B5F5B transparent
!macroend

Function secenekler
  !insertmacro MUI_HEADER_TEXT "Kurulum seçenekleri" "Bunları sonra programın Ayarlar ekranından da değiştirebilirsin."
  nsDialogs::Create 1018
  Pop $0
  !insertmacro SECENEK $K1 6 "&Masaüstüne kısayol koy" "Programı masaüstünden çift tıklayarak açarsın. Başlat menüsüne her durumda eklenir." $Masaustu
  !insertmacro SECENEK $K2 44 "&PDF belgelerinin sağ tık > Birlikte aç listesine ekle" "PDF'leri açan şimdiki programın değişmez, MarsPDF listede bir seçenek olarak görünür." $Birlikte
  !insertmacro SECENEK $K3 82 "&Sağ tık menüsüne dönüştürme seçeneklerini ekle" "Word, Excel ve resim dosyalarında “MarsPDF ile PDF yap”, PDF'lerde “Word'e, Excel'e çevir” çıkar. Windows 11'de “Diğer seçenekleri göster”in içindedir." $SagTus
  nsDialogs::Show
FunctionEnd

Function seceneklerTamam
  ${NSD_GetState} $K1 $Masaustu
  ${NSD_GetState} $K2 $Birlikte
  ${NSD_GetState} $K3 $SagTus
  Call kapaliMi
  Pop $0
  ${If} $0 = 0
    Abort
  ${EndIf}
FunctionEnd
!endif

; Başlat menüsü ve masaüstü kısayolu; görev çubuğunda tek simge olsun diye program kimliği de yazılır (yığın: .lnk)
Function kisayol
  Exch $0
  Push $1
  Push $2
  Push $3
  Push $4
  Push $5
  Push $6
  SetOutPath "$INSTDIR"
  CreateShortcut "$0" "${EXE}" "" "${SIMGE}" 0 SW_SHOWNORMAL "" "${ACIKLAMA}"
  !insertmacro ComHlpr_CreateInProcInstance ${CLSID_ShellLink} ${IID_IShellLink} r1 ""
  ${If} $1 P<> 0
    ${IUnknown::QueryInterface} $1 '("${IID_IPersistFile}", .r2)'
    ${If} $2 P<> 0
      ${IPersistFile::Load} $2 '("$0", ${STGM_READWRITE})'
      ${IUnknown::QueryInterface} $1 '("${IID_IPropertyStore}", .r3)'
      ${If} $3 P<> 0
        System::Call '*(&w64 "${KIMLIK}") p .r4'
        System::Call '*${SYSSTRUCT_PROPERTYKEY}(${PKEY_AppUserModel_ID}) p .r5'
        System::Call '*${SYSSTRUCT_PROPVARIANT}(${VT_LPWSTR},, p r4) p .r6'
        ${IPropertyStore::SetValue} $3 '($5, $6)'
        ${IPropertyStore::Commit} $3 ""
        ${IPersistFile::Save} $2 '("$0", 1)'
        System::Free $4
        System::Free $5
        System::Free $6
        ${IUnknown::Release} $3 ""
      ${EndIf}
      ${IUnknown::Release} $2 ""
    ${EndIf}
    ${IUnknown::Release} $1 ""
  ${EndIf}
  ClearErrors
  Pop $6
  Pop $5
  Pop $4
  Pop $3
  Pop $2
  Pop $1
  Pop $0
FunctionEnd

!ifndef TABAN
Function varsayilan ; Windows'ta varsayılan programı ancak kullanıcı seçebilir: doğru ekranı aç
  !insertmacro BIRLIKTE_YAZ
  Call tazele
  ExecShell "open" "ms-settings:defaultapps?registeredAppUser=MarsPDF"
FunctionEnd
!endif

Section "MarsPDF"
  Call kapaliMi
  Pop $0
  ${If} $0 = 0
    SetErrorLevel 2
    Abort "MarsPDF açık olduğu için kurulamadı."
  ${EndIf}
  SetDetailsPrint textonly
  DetailPrint "Program dosyaları kopyalanıyor..."
  SetDetailsPrint none
  RMDir /r "$INSTDIR\resources\guncelleme" ; programın yarıda kalmış kendi güncellemesi bu sürümün üzerine yazmasın
  ClearErrors
  !insertmacro DOSYALARI_KUR
  ${If} ${Errors}
  ${OrIfNot} ${FileExists} "${EXE}"
    SetDetailsPrint textonly
    SetErrorLevel 2
    MessageBox MB_OK|MB_ICONSTOP "Bazı dosyalar yazılamadı. Diskte yer olduğundan emin olup kurulumu yeniden çalıştır." /SD IDOK
    Abort "Dosyalar yazılamadı."
  ${EndIf}
  !insertmacro ESKILERI_SIL
  ${If} $Kopya <> 1
    WriteUninstaller "$INSTDIR\Kaldir.exe"
    SetDetailsPrint textonly
    DetailPrint "Kısayollar ve ayarlar yazılıyor..."
    SetDetailsPrint none

    Push "$SMPROGRAMS\MarsPDF.lnk"
    Call kisayol
    CreateShortcut "$SMPROGRAMS\MarsPDF'i Kaldır.lnk" "$INSTDIR\Kaldir.exe" "" "$INSTDIR\Kaldir.exe" 0 SW_SHOWNORMAL "" "MarsPDF'i bilgisayardan kaldırır"
    ${If} $Masaustu = 1
      Push "$DESKTOP\MarsPDF.lnk"
      Call kisayol
    ${Else}
      Push "$DESKTOP\MarsPDF.lnk"
      Call kisayolSil
    ${EndIf}
    ${If} $Birlikte = 1
      !insertmacro BIRLIKTE_YAZ
    ${Else}
      !insertmacro BIRLIKTE_KALDIR ""
    ${EndIf}
    ${If} $SagTus = 1
      !insertmacro SAGTUS_YAZ
    ${Else}
      !insertmacro SAGTUS_KALDIR ""
    ${EndIf}

    ; Windows > Ayarlar > Uygulamalar
    WriteRegStr HKCU "${KOK}" "DisplayName" "MarsPDF"
    WriteRegStr HKCU "${KOK}" "DisplayVersion" "${SURUM}"
    WriteRegStr HKCU "${KOK}" "DisplayIcon" "${SIMGE}"
    WriteRegStr HKCU "${KOK}" "Publisher" "SE Logic"
    WriteRegStr HKCU "${KOK}" "Contact" "theselogic@gmail.com"
    WriteRegStr HKCU "${KOK}" "Comments" "${ACIKLAMA}"
    WriteRegStr HKCU "${KOK}" "InstallLocation" "$INSTDIR"
    WriteRegStr HKCU "${KOK}" "UninstallString" '"$INSTDIR\Kaldir.exe"'
    WriteRegStr HKCU "${KOK}" "QuietUninstallString" '"$INSTDIR\Kaldir.exe" /S'
    ${GetTime} "" "L" $0 $1 $2 $3 $4 $5 $6
    WriteRegStr HKCU "${KOK}" "InstallDate" "$2$1$0"
    WriteRegDWORD HKCU "${KOK}" "EstimatedSize" ${BOY}
    WriteRegDWORD HKCU "${KOK}" "NoModify" 1
    WriteRegDWORD HKCU "${KOK}" "NoRepair" 1
  ${EndIf}
  Call tazele
  SetDetailsPrint textonly
  DetailPrint "Tamamlandı"
SectionEnd

; ---------- kaldırma ----------
Function un.onInit
  SetShellVarContext current
  StrCpy $AyarSil 0
  ${GetParameters} $1
  ClearErrors
  ${GetOptions} $1 "/AYARLAR=" $2
  ${IfNot} ${Errors}
    StrCpy $AyarSil $2
  ${EndIf}
  ClearErrors
FunctionEnd

Function un.onay
  !insertmacro MUI_HEADER_TEXT "MarsPDF'i kaldır" "Program bu bilgisayardan silinecek."
  nsDialogs::Create 1018
  Pop $0
  ${NSD_CreateLabel} 0 6u 100% 22u "MarsPDF, kısayolları ve sağ tık menüsündeki seçenekleri kaldırılacak. PDF'lerine ve öteki belgelerine dokunulmaz."
  Pop $0
  ${NSD_CreateLabel} 0 34u 100% 20u "Kurulu olduğu klasör:${N}$INSTDIR"
  Pop $0
  SetCtlColors $0 6B5F5B transparent
  ${NSD_CreateCheckbox} 0 66u 100% 11u "&Kişisel ayarlarımı da sil"
  Pop $K1
  ${If} $AyarSil = 1
    ${NSD_Check} $K1
  ${EndIf}
  ${NSD_CreateLabel} 13u 77u -13u 28u "Kayıtlı imzaların, damgaların, son açılanlar listesi ve oturum bilgilerin silinir. İşaretlemezsen MarsPDF'i yeniden kurduğunda kaldığın yerden devam edersin."
  Pop $0
  SetCtlColors $0 6B5F5B transparent
  nsDialogs::Show
FunctionEnd

Function un.onayTamam
  ${NSD_GetState} $K1 $AyarSil
  Call un.kapaliMi
  Pop $0
  ${If} $0 = 0
    Abort
  ${EndIf}
FunctionEnd

Section "Uninstall"
  Call un.kapaliMi
  Pop $0
  ${If} $0 = 0
    SetErrorLevel 2
    Abort "MarsPDF açık olduğu için kaldırılamadı."
  ${EndIf}
  SetDetailsPrint textonly
  DetailPrint "Kısayollar ve ayarlar siliniyor..."
  SetDetailsPrint none
  ; önce kayıtlar: kısayolun hedefi program dosyası dururken okunur
  Push "$SMPROGRAMS\MarsPDF.lnk"
  Call un.kisayolSil
  Push "$DESKTOP\MarsPDF.lnk"
  Call un.kisayolSil
  Delete "$SMPROGRAMS\MarsPDF'i Kaldır.lnk"
  !insertmacro BIRLIKTE_KALDIR "un."
  !insertmacro SAGTUS_KALDIR "un."
  ReadRegStr $0 HKCU "Software\Classes\Applications\MarsPDF.exe\shell\open\command" "" ; Windows'un kendi eklediği kayıt
  ${If} $0 == '"${EXE}" "%1"'
    DeleteRegKey HKCU "Software\Classes\Applications\MarsPDF.exe"
  ${EndIf}
  DeleteRegValue HKCU "Software\Classes\Local Settings\Software\Microsoft\Windows\Shell\MuiCache" "${EXE}.FriendlyAppName" ; bu ikisini de program açılınca Windows yazar
  DeleteRegValue HKCU "Software\Classes\Local Settings\Software\Microsoft\Windows\Shell\MuiCache" "${EXE}.ApplicationCompany"
  SetDetailsPrint textonly
  DetailPrint "Program dosyaları siliniyor..."
  SetDetailsPrint none
  SetOutPath "$TEMP" ; silinecek klasörün içinde durma
  !insertmacro DOSYALARI_SIL
  !insertmacro ESKILERI_SIL
  Delete "$INSTDIR\Kaldir.exe"
  RMDir "$INSTDIR" ; yalnızca boşsa silinir
  ${If} $AyarSil = 1
    RMDir /r "$APPDATA\MarsPDF"
  ${EndIf}
  ReadRegStr $0 HKCU "${KOK}" "InstallLocation"
  ${If} $0 == "$INSTDIR"
  ${OrIf} $0 == ""
    DeleteRegKey HKCU "${KOK}"
  ${EndIf}
  Call un.tazele
  StrCpy $Metin "Program dosyaları, kısayollar ve sağ tık seçenekleri silindi. PDF'lerin ve öteki belgelerin yerinde duruyor."
  ${If} $AyarSil = 1
    StrCpy $Metin "$Metin${N}${N}Kişisel ayarların da silindi."
  ${Else}
    StrCpy $Metin "$Metin${N}${N}Ayarların saklandı. MarsPDF'i yeniden kurarsan kaldığın yerden devam edersin."
  ${EndIf}
  ${If} ${FileExists} "$INSTDIR\*.*"
    StrCpy $Metin "$Metin${N}${N}Kurulum klasöründe sana ait dosyalar bulunduğu için klasör silinmedi:${N}$INSTDIR"
  ${EndIf}
  SetDetailsPrint textonly
  DetailPrint "Tamamlandı"
SectionEnd
