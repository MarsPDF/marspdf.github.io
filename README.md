# MarsPDF

Bilgisayarda çalışan PDF okuyucu, düzenleyici ve dönüştürücü; yanında telefonla tarama yapan web uygulaması.
Açık kaynaktır (MIT lisansı). **SE Logic** tarafından yapıldı. İletişim: **theselogic@gmail.com**

*English summary at the end.*

## Neler yapar

- **Oku:** sekmeler, küçük resimler, içindekiler, katmanlar, arama (klasörde de), karşılaştırma, sesli okuma
- **Düzenle:** var olan metni, resmi ve çizimi değiştirme; bul ve değiştir; bağlantı, numara, filigran, arka plan
- **Dönüştür:** PDF'ten Word, Excel, PowerPoint, web sayfası, e-kitap, RTF, Markdown, CSV, XML, resim ve PDF/A; bunlardan ve web sayfasından PDF
- **Tara:** telefonla ya da masaüstü tarayıcıyla; eğrilik düzeltme, Türkçe dahil 8 dilde yazı tanıma
- **İmzala ve koru:** sertifikalı e-imza (PAdES), imza denetleme, parola, içeriği gerçekten silen karartma
- **Formlar:** alan bulma, alan ekleme, denetim ve hesaplama
- **Yapay zekâ (isteğe bağlı):** kendi Google Gemini anahtarınla özet, çeviri, soru sorma

Belgeler bilgisayarda işlenir. İnternete yalnızca Google Drive eşitlemesi ya da yapay zekâ açılırsa bir şey gider.

## Kaynaktan çalıştırma

[Node.js](https://nodejs.org) 22 ya da yenisi gerekir. Proje klasöründe:

```
npm install
npm run vendor
npm start
```

`npm run vendor` kütüphaneleri `node_modules` içinden `web/vendor` klasörüne hazırlar. `web/vendor/fonts` kaynakla birlikte gelir.

## Windows programını hazırlama

Windows'ta `npm run paket` komutu programı `dist/MarsPDF` klasörüne hazırlar. Kurulum gerekmez, `MarsPDF.exe` çift tıklanınca açılır.
Başka bir işletim sisteminde, Windows için indirilmiş Electron klasörünü ver: `npm run paket -- <electron klasörü> <çıkış klasörü>`

### Kurulum dosyası

[NSIS 3](https://nsis.sourceforge.io) kuruluysa `npm run kurulum`, hazırlanan klasörden Türkçe kurulum sihirbazını yapar: `dist/MarsPDF-<sürüm>-Kurulum.exe`. Başka klasörler için: `npm run kurulum -- <program klasörü> <çıkış.exe>`

- Yönetici izni istemez, `%LOCALAPPDATA%\Programs\MarsPDF` klasörüne kurulur. Klasör değiştirilebilir.
- Eski sürümün üzerine kurulur; ayarlar ve seçenekler korunur.
- Windows'un Uygulamalar listesine yazılır. Kaldırıcı yalnızca kurduğu dosyaları ve kayıtları siler, kişisel ayarları ancak istenirse siler.
- Sessiz kurulum: `Kurulum.exe /S`, sessiz kaldırma: `Kaldir.exe /S`. Öteki seçenekler `scripts/kurulum/kurulum.nsi` dosyasının başında yazar.

## Google Drive eşitlemesi

Telefon ile bilgisayar arasındaki aktarım için Google Cloud'da iki OAuth istemci kimliği (biri "Web", biri "Masaüstü") gerekir. Değerler `web/js/config.js` ve `electron/google-config.json` dosyalarına yazılır. Yalnızca `drive.file` izni istenir: program Drive'da sadece kendi yüklediği dosyaları görür. `web` klasörü herhangi bir HTTPS sunucusunda yayımlanabilir.

## Denemeler

Chrome kurulu bir bilgisayarda `npm test`. Kurulum denemesi (`test/kurulum.mjs`) Linux'ta Wine ve NSIS ister, yoksa atlanır. Taranan ve dönüştürülen dosyaları denetlemek için `pdftotext` (poppler) ve Python'da `pypdf` de gerekir.

## Klasörler

| Klasör | İçinde |
| --- | --- |
| `web/` | arayüz ve bütün PDF işlemleri; bilgisayar ile telefon aynı kodu kullanır |
| `electron/` | Windows programı: pencere, dosyalar, yazıcı, tarayıcı, Office, e-imza kartı |
| `scripts/` | kütüphaneleri hazırlama, paketleme ve kurulum dosyası |
| `test/` | denemeler |

Kullanılan kütüphaneler ve lisansları: `web/LICENSES.txt`

## English

MarsPDF is an open-source (MIT) PDF reader, editor and converter for Windows, with a phone web app for scanning. The interface is in Turkish. Run it with `npm install`, `npm run vendor`, `npm start`; build the Windows folder with `npm run paket` and the installer with `npm run kurulum` (needs NSIS 3). Made by SE Logic, contact theselogic@gmail.com.
