<h1><picture><source media="(prefers-color-scheme: dark)" srcset="site/logo-koyu.svg"><img src="site/logo.svg" alt="MarsPDF" width="265" height="60"></picture></h1>

Windows için PDF okuyucu, düzenleyici ve dönüştürücü; yanında telefonla belge tarayan ve düzenleyen web uygulaması. Arayüzü Türkçe ve İngilizcedir. Ücretsizdir, kart istemez, aboneliği yoktur, açık kaynaktır (MIT lisansı).

- Tanıtım sayfası: **https://marspdf.github.io**
- Telefon uygulaması: **https://marspdf.github.io/telefon/** (telefonunda aç, "Yükle"ye dokun)
- Resimli ve videolu rehber: **https://marspdf.github.io/rehber/**
- Nasıl çalıştığı, ağ adresleri, şirkette kurulum: **[Teknik ayrıntılar](CONTRIBUTING.md)** (sitede: https://marspdf.github.io/teknik/)
- Windows kurulumu: [Sürümler](https://github.com/MarsPDF/marspdf.github.io/releases) sayfasındaki kurulum dosyası

**SE Logic** tarafından yapıldı. İletişim: **theselogic@gmail.com** · *English summary at the end.*

![MarsPDF'te bir gezi planının yazısı değiştiriliyor](site/resim/pc.webp)

| Kamera belgeyi kendisi bulur | Belgelerin elinin altında | Parmağınla imzala |
| --- | --- | --- |
| ![Telefonda tarama](site/resim/tel-kamera.webp) | ![Telefonda ana sayfa](site/resim/tel-ana.webp) | ![Telefonda imzalama](site/resim/tel-imza.webp) |

## Neler yapar

**Bilgisayarda**

- **Oku:** sürüklenip sıralanan sekmeler, küçük resimler, içindekiler, katmanlar, arama (klasörde de), iki belgeyi yan yana açma, sekmeyi ayrı pencereye alma, karşılaştırma, sesli okuma, yazıyı akıtıp büyüten rahat okuma
- **Düzenle:** var olan metni, resmi ve çizimi değiştirme; bul ve değiştir; Türkçe yazım denetimi; bağlantı, numara, filigran, arka plan
- **Alan seç:** örtme, kırpma, karartma, kesit alma, çizim ve ölçmede dikdörtgen, kare, elips, daire, çokgen ya da serbest çizim
- **Dönüştür:** PDF'ten Word, Excel, PowerPoint, web sayfası, e-kitap, RTF, Markdown, CSV, XML, resim ve PDF/A; bunlardan, UDF'den ve web sayfasından PDF
- **Taramayı temizle:** gri kâğıdı beyazlatır, eğri sayfayı düzeltir, siyah kenarı ve lekeleri siler; nokta, virgül ve harf işaretleri yerinde kalır
- **Yazıyı tanı:** taranmış belgede Türkçe ve İngilizce birlikte, toplam 8 dil; bilgisayarın içinde, internetsiz
- **Ekrandan yazı al:** ekranda seçtiğin yerin yazısını ya da tablosunu kopyalar; resimde, videoda ve web sayfasında da çalışır
- **Bozuk PDF'i onar:** açılmayan ya da eksik görünen dosyanın sağlam kalan sayfalarını yeni bir belgede toplar
- **Toplu işler:** Excel listesindeki her satır için belge, iş zinciri, izlenen klasör, "en çok 5 MB" gibi istenen boyuta küçültme ve bölme
- **İmzala ve koru:** telefondan parmakla imza, sertifikalı e-imza (PAdES), imza denetleme, e-Devlet barkod doğrulama, parola, içeriği gerçekten silen karartma, kimlik fotokopisinin üstüne "yalnızca … için" yazısı
- **Bağlantıyla imza iste:** belgeyi bir bağlantıyla yolla; karşı taraf program kurmadan telefonunda imzalar, imzalı hâli sana döner. Belge uçtan uca şifrelidir, iş bitince internetteki kopyası silinir
- **Dosya olarak kopyala:** Ctrl+Shift+C, sonra WhatsApp'a, e-postaya ya da klasöre Ctrl+V
- **Formlar:** alan bulma, alan ekleme, denetim ve hesaplama

**Telefonda**

- **Tara:** kâğıdı kendisi bulup çeker, kenarı, kıvrımı ve gölgeyi düzeltir; masadaki birkaç kâğıdı tek karede ayırır, bulanık çıkanı söyler
- **Fişler:** firma, tarih, KDV ve toplamı okur, Excel listesi yapar
- **Kimlik fotokopisi:** kartın iki yüzünü bir sayfaya koyar, istersen ne için verdiğini üstüne işler
- **Son tarihler:** faturadaki son ödeme gününü, poliçenin bitişini, duruşmanın gününü bulur, takvimine ekler
- **Seç ve kopyala:** taradığın belgede de yazıya basılı tut; kopyala, vurgula, çevir
- **Belgeler:** içinde arama, ad önerisi, klasörler, Son silinenler, telefonda bir klasöre ya da kendi Drive'ına ikinci kopya, parmak iziyle kilit
- **İmza iste:** karşı taraf bağlantıyı açar, kendi telefonunda parmağıyla imzalar
- **Taramayı temizle:** başkasından gelen soluk, lekeli taramayı beyazlatır
- **Gönder:** WhatsApp, e-posta ya da tek dokunuşla bilgisayar; QR kodu bir kez okutmak yeter, hesap ve aynı Wi-Fi gerekmez, uçtan uca şifreli
- İnternetsiz çalışır, resimli rehberi içindedir

**Yapay zekâ (isteğe bağlı):** kendi Google Gemini anahtarınla ya da bilgisayarında çalışan Ollama ile özet, çeviri, soru sorma. Gemini'ye giden yazıda kimlik no, telefon ve IBAN gibi bilgiler önce gizlenir.

Belgeler cihazında işlenir. İnternete yalnızca telefon bağlantısı, bağlantıyla imza, Google Drive eşitlemesi ya da yapay zekâ kullanılırsa bir şey gider. Hangi adrese ne gittiği [Teknik ayrıntılar](CONTRIBUTING.md#bilgi-işlem-için) içinde yazar.

## Kaynaktan çalıştırma

[Node.js](https://nodejs.org) 22 ya da yenisi gerekir. Proje klasöründe:

```
npm install
npm run vendor
npm start
```

`npm run vendor` kütüphaneleri `node_modules` içinden, yazı tanıma modellerini ve sözlükleri `scripts/tani` içinden `web/vendor` klasörüne hazırlar. `web/vendor/fonts` kaynakla birlikte gelir.

Logo `web/icon.svg`, yazısı `web/js/logo.js` içindedir. Değiştirince `node scripts/png.mjs` bütün simgeleri, `node scripts/kurulum/gorsel.mjs` kurulum sihirbazının resimlerini yeniden üretir.

## Windows programını hazırlama

Windows'ta `npm run paket` komutu programı `dist/MarsPDF` klasörüne hazırlar. Kurulum gerekmez, `MarsPDF.exe` çift tıklanınca açılır.
Başka bir işletim sisteminde, Windows için indirilmiş Electron klasörünü ver: `npm run paket -- <electron klasörü> <çıkış klasörü>`

### Kurulum dosyası

[NSIS 3](https://nsis.sourceforge.io) kuruluysa `npm run kurulum`, hazırlanan klasörden Türkçe kurulum sihirbazını yapar: `dist/MarsPDF-<sürüm>-Kurulum.exe`. Başka klasörler için: `npm run kurulum -- <program klasörü> <çıkış.exe>`

- Yönetici izni istemez, `%LOCALAPPDATA%\Programs\MarsPDF` klasörüne kurulur. Klasör değiştirilebilir.
- Eski sürümün üzerine kurulur; ayarlar ve seçenekler korunur.
- Windows'un Uygulamalar listesine yazılır. Kaldırıcı yalnızca kurduğu dosyaları ve kayıtları siler, kişisel ayarları ancak istenirse siler.
- Sessiz kurulum: `Kurulum.exe /S`, sessiz kaldırma: `Kaldir.exe /S`. Öteki seçenekler `scripts/kurulum/kurulum.nsi` dosyasının başında yazar.

### Yeni sürüm yayımlamak

1. Sürümü `package.json`, `package-lock.json` ve `web/js/config.js` içinde yükselt, yenilikleri `web/js/kilavuz.js`'e yaz.
2. `GOOGLE_PC=<dosya> npm run paket` ve `npm run kurulum` çalıştır.
3. GitHub'da `v<sürüm>` etiketiyle sürüm aç, `dist` içindeki kurulum dosyasını ekle. Açıklamasını `node scripts/yenilik.mjs <kurulum dosyası>` yazar.
4. Sürüm yayımlanınca site kendiliğinden yenilenir ve indirme düğmesi yeni dosyayı gösterir.
5. Kurulu programların kendini güncellemesi için: `YAYIN=<gizli json> npm run guncelleme -- dist/MarsPDF <0.6.4 program klasörü>`, sonra `YAYIN=<gizli json> npm run yayimla`. İlki imzalı paketi `site/guncelleme/` içine yazar, ikincisi aynı paketi Google'daki depoya (Firestore, `g/`) koyar. 0.6.4 ve sonrası yeni sürümü oradan, ulaşamazsa siteden bulur. Electron'un değiştiği sürümler böyle dağıtılamaz; program o zaman kurulum dosyasına yönlendirir.
6. İstersen elden taşımak için küçük bir güncelleme dosyası da hazırla: `npm run kurulum -- dist/MarsPDF site/guncelleme/MarsPDF-<sürüm>-Guncelleme.exe <önceki sürümün program klasörü>`. Yalnızca değişen dosyaları taşır (Electron aynı kaldıysa), sitede bağlantısı çıkar.

Güncellemenin imza anahtarı ve depoya yazma anahtarlarının tohumu depoda durmaz (`YAYIN` dosyası: `{ "imza": "<Ed25519 özel anahtarı, PEM>", "tohum": "<64 onaltılık basamak>" }`). Kendi kopyanı dağıtacaksan `electron/guncel.js` içindeki açık anahtarı ve adresleri değiştir.

"Kurulum" iş akışının hazırladığı dosya yalnızca deneme içindir: masaüstü istemci kimliği depoda olmadığından Google girişi kapalıdır.

## QR kodla telefon bağlantısı

Bilgisayardaki QR kodun içinde bir kez kullanılan gizli bir sayı vardır. Telefon kodu okutunca iki cihaz ortak bir anahtar belirler. Kod `web/js/kopru.js` dosyasındadır.

- İki cihaz birbirini görüyorsa belge doğrudan gider (WebRTC).
- Görmüyorsa ya da karşı taraf kapalıysa AES-256-GCM ile şifrelenmiş parçaları Firebase'deki geçici bir depoya (Cloud Firestore) konur. Karşı taraf alınca silinir. Alınmayanları uygulamalar ve haftada bir çalışan "Temizlik" iş akışı iki ay sonra siler.
- Anahtar hiçbir sunucuya gitmez. QR koddaki sayı adresin `#` bölümünde olduğu için siteye de gönderilmez.

Bağlantıyla imza isteme de aynı depoyu kullanır (`web/js/imzaortak.js`). İmzalayanın açtığı sayfa `web/imzala.html` dosyasıdır, sitede `/imza/` adresinde yayımlanır.

Depo işleri `web/js/depo.js` dosyasındadır ve iki yol bilir. Yeni bağlantılar `firestore.googleapis.com` üzerinden kurulur; şirket ve okul ağları bu adresi çoğunlukla kapatmaz. 0.6 sürümüyle kurulmuş bağlantılar Realtime Database'den sürer.

Kendi kopyanı yayımlayacaksan Firebase'de bir Cloud Firestore ve bir Realtime Database aç, `firebase/firestore.rules` ve `firebase/kurallar.json` içindeki kuralları yayımla, `web/js/config.js` içindeki `PROJE`, `KOPRU` ve `WEB_URL` değerlerini, `web/index.html` ile `web/imzala.html` içindeki `connect-src` listesini kendininkiyle değiştir. Ücretsiz plan yeterlidir.

## Google Drive eşitlemesi

İsteğe bağlıdır, QR kodla bağlantı bunsuz da çalışır. Telefonda taranan belge, aynı Google hesabıyla girilen bilgisayarda kendiliğinden görünür. Yalnızca `drive.file` izni istenir: MarsPDF Drive'da sadece kendi yüklediği dosyaları görür. Arada başka bir sunucu yoktur.

Kendi kopyanı yayımlayacaksan Google Cloud'da kendi istemci kimliklerini aç:

1. Yeni bir proje aç, **Google Drive API**'yi etkinleştir ve izin ekranını doldur (kapsam: `.../auth/drive.file`).
2. **Web uygulaması** türünde bir OAuth istemcisi ekle. JavaScript kaynağı sitenin adresi, yönlendirme adresi `<telefon sayfasının adresi>/oturum.html` olmalı. Kimliği `web/js/config.js` içindeki `WEB_CLIENT_ID`'ye yaz.
3. **Masaüstü uygulaması** türünde bir istemci daha ekle ve kimliğini, gizli anahtarıyla birlikte `electron/google-config.json` biçiminde bir dosyaya yaz. Bu dosyayı depoya koyma, paketlerken yerini söyle: `GOOGLE_PC=<dosya> npm run paket`. İki istemci aynı projede olmalı, yoksa birbirinin dosyalarını göremezler.

Kimlikler boşsa giriş düğmeleri görünmez, geri kalan her şey çalışır. `web` klasörü herhangi bir HTTPS sunucusunda yayımlanabilir.

## Denemeler

Chrome kurulu bir bilgisayarda `npm test`. İngilizce sözlük `node scripts/ingilizce.mjs` ile üretilir, eksik çeviri kalmadığını `node test/dil.mjs pc` denetler. Kurulum denemesi (`test/kurulum.mjs`) Linux'ta Wine ve NSIS ister, yoksa atlanır. Taranan ve dönüştürülen dosyaları denetlemek için `pdftotext` (poppler) ve Python'da `pypdf` de gerekir.

## Klasörler

| Klasör | İçinde |
| --- | --- |
| `web/` | arayüz ve bütün PDF işlemleri; bilgisayar ile telefon aynı kodu kullanır |
| `electron/` | Windows programı: pencere, dosyalar, yazıcı, tarayıcı, Office, e-imza kartı |
| `site/` | tanıtım ve gizlilik sayfaları; `npm run site` telefon uygulamasıyla birleştirir, `main` dalına itilince GitHub Actions yayımlar |
| `firebase/` | QR kodla aktarmanın ve güncellemenin kullandığı veritabanlarının kuralları |
| `scripts/` | kütüphaneleri hazırlama, paketleme ve kurulum dosyası |
| `test/` | denemeler |
| `CONTRIBUTING.md` | teknik ayrıntılar: yapı, güvenlik, ağ, kurulum seçenekleri, katkı |

Kullanılan kütüphaneler ve lisansları: `web/LICENSES.txt`

## English

MarsPDF is a free, open-source (MIT) PDF reader, editor and converter for Windows, with a phone web app that scans, previews and edits documents. The interface comes in Turkish and English (Settings, "Dil / Language"). No account, card or subscription is needed.

- **On the PC:** edit existing text in place, convert to and from Word, Excel and PowerPoint, recognise text in scans offline (Turkish and English together, 8 languages in total), copy text or a table from any part of the screen, work on two documents side by side or in separate windows, clean up old scans (white paper, straight pages, no black edges or specks), copy the PDF as a file, recover the intact pages of a damaged PDF, sign (drawn, from your phone, or certificate-based PAdES), ask someone else to sign by link, redact for real, fill and build forms, shrink to a size limit, create one document per row of an Excel list, chain steps into one button, watch a folder.
- **On the phone:** automatic capture, edge and shadow correction, several papers in one shot, receipts to Excel, ID copies marked with what they are for, due dates to your calendar, search inside documents, fingerprint lock. Works offline.
- **Between them:** pair once by scanning a QR code. Files go over a direct WebRTC link, or through an end-to-end encrypted temporary store (Firebase) when the devices cannot see each other. Signature requests use the same encrypted store: the signer opens a link and signs on their own phone, with no app or account. Syncing through the user's own Google Drive (`drive.file` scope only) is optional.

Run it with `npm install`, `npm run vendor`, `npm start`; build the Windows folder with `npm run paket` and the installer with `npm run kurulum` (needs NSIS 3). Architecture, network addresses and deployment notes are in [CONTRIBUTING.md](CONTRIBUTING.md) (in Turkish). Made by SE Logic, contact theselogic@gmail.com.
