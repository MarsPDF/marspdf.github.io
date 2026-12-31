<h1><picture><source media="(prefers-color-scheme: dark)" srcset="site/logo-koyu.svg"><img src="site/logo.svg" alt="MarsPDF" width="265" height="60"></picture></h1>

Windows için PDF okuyucu, düzenleyici ve dönüştürücü; yanında telefonla belge tarayan ve düzenleyen web uygulaması. Arayüzü Türkçedir, ücretsizdir ve açık kaynaktır (MIT lisansı).

- Tanıtım sayfası: **https://marspdf.github.io**
- Telefon uygulaması: **https://marspdf.github.io/telefon/** (telefonunda aç, "Yükle"ye dokun)
- Windows kurulumu: [Sürümler](https://github.com/MarsPDF/marspdf.github.io/releases) sayfasındaki kurulum dosyası

**SE Logic** tarafından yapıldı. İletişim: **theselogic@gmail.com** · *English summary at the end.*

![MarsPDF'te bir gezi planının yazısı değiştiriliyor](site/resim/pc-duzenle.webp)

| Kamera belgeyi kendisi bulur | PDF hemen önünde açılır | Araçlar altta |
| --- | --- | --- |
| ![Telefonda tarama](site/resim/tel-kamera.webp) | ![Telefonda önizleme](site/resim/tel-belge.webp) | ![Telefonda imzalama](site/resim/tel-imza.webp) |

## Neler yapar

- **Oku:** sekmeler, küçük resimler, içindekiler, katmanlar, arama (klasörde de), karşılaştırma, sesli okuma
- **Düzenle:** var olan metni, resmi ve çizimi değiştirme; bul ve değiştir; bağlantı, numara, filigran, arka plan
- **Dönüştür:** PDF'ten Word, Excel, PowerPoint, web sayfası, e-kitap, RTF, Markdown, CSV, XML, resim ve PDF/A; bunlardan ve web sayfasından PDF
- **Tara:** telefonla ya da masaüstü tarayıcıyla; belgeyi kendisi bulup çekme, kenar ve kıvrım düzeltme, gölge silme, Türkçe dahil 8 dilde yazı tanıma
- **Telefondan bilgisayara:** QR kodu bir kez okut, taradığın belge bilgisayarda açılsın; hesap ve aynı Wi-Fi gerekmez, uçtan uca şifreli
- **Telefonda:** belge listesi ve klasörler, önizleme, bütün düzenleme araçları, WhatsApp ve e-posta ile paylaşma; internetsiz de çalışır
- **İmzala ve koru:** sertifikalı e-imza (PAdES), imza denetleme, parola, içeriği gerçekten silen karartma
- **Formlar:** alan bulma, alan ekleme, denetim ve hesaplama
- **Yapay zekâ (isteğe bağlı):** kendi Google Gemini anahtarınla özet, çeviri, soru sorma

Belgeler cihazında işlenir. İnternete yalnızca telefon bağlantısı, Google Drive eşitlemesi ya da yapay zekâ kullanılırsa bir şey gider.

## Kaynaktan çalıştırma

[Node.js](https://nodejs.org) 22 ya da yenisi gerekir. Proje klasöründe:

```
npm install
npm run vendor
npm start
```

`npm run vendor` kütüphaneleri `node_modules` içinden `web/vendor` klasörüne hazırlar. `web/vendor/fonts` kaynakla birlikte gelir.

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

Depo işleri `web/js/depo.js` dosyasındadır ve iki yol bilir. Yeni bağlantılar `firestore.googleapis.com` üzerinden kurulur; şirket ve okul ağları bu adresi çoğunlukla kapatmaz. 0.6 sürümüyle kurulmuş bağlantılar Realtime Database'den sürer.

Kendi kopyanı yayımlayacaksan Firebase'de bir Cloud Firestore ve bir Realtime Database aç, `firebase/firestore.rules` ve `firebase/kurallar.json` içindeki kuralları yayımla, `web/js/config.js` içindeki `PROJE` ve `KOPRU` değerlerini, `web/index.html` içindeki `connect-src` listesini kendininkiyle değiştir. Ücretsiz plan yeterlidir.

## Google Drive eşitlemesi

İsteğe bağlıdır, QR kodla bağlantı bunsuz da çalışır. Telefonda taranan belge, aynı Google hesabıyla girilen bilgisayarda kendiliğinden görünür. Yalnızca `drive.file` izni istenir: MarsPDF Drive'da sadece kendi yüklediği dosyaları görür. Arada başka bir sunucu yoktur.

Kendi kopyanı yayımlayacaksan Google Cloud'da kendi istemci kimliklerini aç:

1. Yeni bir proje aç, **Google Drive API**'yi etkinleştir ve izin ekranını doldur (kapsam: `.../auth/drive.file`).
2. **Web uygulaması** türünde bir OAuth istemcisi ekle. JavaScript kaynağı sitenin adresi, yönlendirme adresi `<telefon sayfasının adresi>/oturum.html` olmalı. Kimliği `web/js/config.js` içindeki `WEB_CLIENT_ID`'ye yaz.
3. **Masaüstü uygulaması** türünde bir istemci daha ekle ve kimliğini, gizli anahtarıyla birlikte `electron/google-config.json` biçiminde bir dosyaya yaz. Bu dosyayı depoya koyma, paketlerken yerini söyle: `GOOGLE_PC=<dosya> npm run paket`. İki istemci aynı projede olmalı, yoksa birbirinin dosyalarını göremezler.

Kimlikler boşsa giriş düğmeleri görünmez, geri kalan her şey çalışır. `web` klasörü herhangi bir HTTPS sunucusunda yayımlanabilir.

## Denemeler

Chrome kurulu bir bilgisayarda `npm test`. Kurulum denemesi (`test/kurulum.mjs`) Linux'ta Wine ve NSIS ister, yoksa atlanır. Taranan ve dönüştürülen dosyaları denetlemek için `pdftotext` (poppler) ve Python'da `pypdf` de gerekir.

## Klasörler

| Klasör | İçinde |
| --- | --- |
| `web/` | arayüz ve bütün PDF işlemleri; bilgisayar ile telefon aynı kodu kullanır |
| `electron/` | Windows programı: pencere, dosyalar, yazıcı, tarayıcı, Office, e-imza kartı |
| `site/` | tanıtım ve gizlilik sayfaları; `npm run site` telefon uygulamasıyla birleştirir, `main` dalına itilince GitHub Actions yayımlar |
| `firebase/` | QR kodla aktarmanın ve güncellemenin kullandığı veritabanlarının kuralları |
| `scripts/` | kütüphaneleri hazırlama, paketleme ve kurulum dosyası |
| `test/` | denemeler |

Kullanılan kütüphaneler ve lisansları: `web/LICENSES.txt`

## English

MarsPDF is an open-source (MIT) PDF reader, editor and converter for Windows, with a phone web app that scans, previews and edits documents. The interface is in Turkish. Pair the phone by scanning a QR code: scans then open on the PC over a direct WebRTC link, or through an end-to-end encrypted temporary store (Firebase) when the devices cannot see each other. Syncing through the user's own Google Drive (`drive.file` scope only) is optional. Run it with `npm install`, `npm run vendor`, `npm start`; build the Windows folder with `npm run paket` and the installer with `npm run kurulum` (needs NSIS 3). Made by SE Logic, contact theselogic@gmail.com.
