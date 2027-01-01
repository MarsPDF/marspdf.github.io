# Teknik ayrıntılar

Bu belge MarsPDF'in nasıl çalıştığını anlatır: hangi parça ne iş yapar, bir belge açılıştan kayda kadar hangi yoldan geçer, telefon ile bilgisayar nasıl konuşur, program kendini nasıl günceller. Kodu okuyacak geliştiriciler, programı şirketine kuracak bilgi işlemciler ve katkı vermek isteyenler için yazıldı. Aynısı [marspdf.github.io/teknik](https://marspdf.github.io/teknik/) adresinde de durur.

Kurma ve derleme komutları [README](README.md) dosyasındadır.

## Kısaca

| Konu | Karşılığı |
| --- | --- |
| Bilgisayar programı | Electron 45, Windows 10 ve 11, 64 bit |
| Telefon uygulaması | Yüklenebilen web uygulaması (PWA). Android'de Chrome, iPhone'da Safari |
| Arayüz | Çatısız JavaScript, ES modülleri, tek CSS dosyası ve telefon için bir ek. Derleme adımı yoktur, `web/js` içindeki dosya olduğu gibi çalışır |
| PDF çizme | pdf.js 6 |
| PDF yazma | pdf-lib'in @cantoo sürümü ve fontkit |
| Yazı tanıma | PP-OCRv6 küçük modelleri, onnxruntime-web (WebAssembly). Yedeği tesseract.js 7 |
| Aktarma | WebRTC. Cihazlar birbirini görmezse Cloud Firestore'da şifreli geçici depo |
| Kurulum | NSIS 3, yönetici izni istemez |
| Güncelleme | Ed25519 ile imzalı, brotli ile sıkıştırılmış fark paketi |
| Sunucu | Yok. Site GitHub Pages'te durur, geçici depo Firebase'in ücretsiz planındadır |

## Genel yapı

![Bilgisayar programı ile telefon uygulaması aynı arayüz kodunu kullanır, ağ yalnızca aktarma, güncelleme ve isteğe bağlı hizmetler için açılır](site/resim/teknik-mimari.svg)

Bilgisayar ve telefon aynı kodu çalıştırır: `web/` klasörü. Aradaki farklar üç yerde toplanır.

- `ui.js` içindeki `native` değişkeni. Programın içinde `electron/preload.js` köprüsünü gösterir, tarayıcıda boştur. Dosya kaydetme, klasör seçme, yazıcı ve tarayıcı gibi işler önce buna bakar.
- `ui.js` içindeki `tel` değişkeni. Telefonda doğrudur; menüler alttan açılan yaprağa, sekmeler alt çubuğa dönüşür.
- `tel.css` ve `tel` ile başlayan modüller. Telefonun kendi ekranlarıdır, bilgisayarda yüklenmez.

Electron tarafı ince tutulur. PDF ile ilgili hiçbir iş ana süreçte yapılmaz; orada yalnızca tarayıcının yapamadığı işler durur: dosyalar, pencereler, yazıcı, tarayıcı, Office, sertifika deposu, güncelleme.

## Bir belgenin yolu

1. **Açma.** `main.js` dosyayı alır ve `openBytes` ile açar. PDF değilse `pdfyap.js` önce PDF'e çevirir (Word, Excel, resim, web sayfası, UDF). Bilgisayarda Office kuruluysa çeviriyi ona yaptırır, değilse kendi çözümleyicisini kullanır.
2. **Belge modeli.** `doc.js` içindeki `Doc`, kaynakları (`sources`), sayfaları (`pages`) ve geri alma yığınını tutar. Sayfa, kaynağındaki bir sayfaya işaret eder; döndürme, silme, sıralama kaynağa dokunmaz.
3. **Düzenleme.** Eklenen her şey (`yazı`, `resim`, `vurgu`, `imza`, `form alanı`) sayfanın `objs` listesinde bir nesnedir. Koordinatların başlangıcı sol üst köşe, birimi PDF noktasıdır (1/72 inç). Her değişiklik `d.change(fn)` içinden geçer, geri alma oradan gelir.
4. **Ekran.** `editor.js` pdf.js ile sayfanın resmini, üstüne seçilebilir yazı katmanını, onun üstüne nesneleri çizer. Yalnızca görünen sayfalar çizilir.
5. **Kaydetme.** `bake.js` nesneleri gerçek PDF öğesine çevirir: yazı yazı olarak, yorum yorum olarak, form alanı form alanı olarak kalır. Yazı tipleri yalnızca kullanılan harfleriyle gömülür. Nesnelerin MarsPDF'e özgü bilgisi dosyada `MarsPDFObj` anahtarıyla saklanır, bu sayede kaydedilen belge yeniden açılınca nesneler yine tek tek düzenlenir.
6. **Yedek.** Kaydedilmemiş değişiklikler IndexedDB'ye yazılır. Program çökerse açılışta geri sorulur.

## Klasörler ve modüller

| Yer | İş |
| --- | --- |
| `web/js/main.js` | Açılış, dosya alma, kaydetme |
| `web/js/sekme.js` | Programın belge sekmeleri: sürükleyip sıralama, kaydırma, klavye |
| `web/js/editor.js`, `commands.js` | Çalışma alanı; bütün komutlar ve sekmelerin düzeni (`CMD`, `TABS`) |
| `web/js/ui.js` | Pencere, bildirim, ilerleme, alttan açılan yaprak; başka yerde DOM yardımcıları yoktur |
| `web/js/doc.js`, `bake.js`, `text.js`, `textops.js` | Belge modeli, PDF'e işleme, yazı yerleşimi, içerik akışını düzenleme |
| `web/js/analiz.js`, `duzen.js`, `sutun.js` | Sayfa çözümleme: harf, satır, paragraf, sütun, tablo |
| `web/js/sekil.js`, `sekilsec.js` | Alan şekilleri: geometri, araçların şekil düğmeleri |
| `web/js/word.js`, `excel.js`, `sunum.js`, `htmlyaz.js`, `rtf.js`, `metin.js`, `arsiv.js` | Çeviri yazıcıları |
| `web/js/tani.js`, `tani-is.js`, `ocr.js`, `gozden.js` | Yazı tanıma, yerleşimi, emin olunmayan kelimeleri gözden geçirme |
| `web/js/ekran.js`, `electron/ekran.js` | Ekranda seçilen yerin yazısını ve tablosunu kopyalama |
| `web/js/onar.js`, `onarfont.js`, `onarac.js` | Bozuk PDF onarma, kaybolan yazı tipleri, onarma penceresi |
| `web/js/yanyana.js` | İki belgeyi yan yana açma |
| `web/js/temizle.js`, `temizpdf.js` | Eski taramayı temizleme: görüntü işleri; sayfaya uygulama ve penceresi |
| `web/js/silgi.js` | Kalem çizgisini geçilen yerden silme |
| `web/js/koruma.js`, `kimlik.js` | Kimlik fotokopisine işlenen "yalnızca … için" yazısı |
| `web/js/sontarih.js`, `takvim.js` | Belgedeki son tarihi bulma, takvime verme |
| `web/js/imza.js`, `der.js`, `karart.js`, `gizle.js` | Sertifikalı imza, ASN.1, kalıcı karartma, kişisel bilgi gizleme |
| `web/js/toplu.js`, `toplubelge.js`, `zincir.js`, `boyut.js` | Toplu işlem, Excel listesinden belge, iş zinciri, istenen boyuta küçültme |
| `web/js/kamera.js`, `mercek.js`, `scan.js`, `tarama-is.js`, `imgproc.js`, `bul.js`, `bul-cok.js` | Telefonda tarama |
| `web/js/tel*.js`, `belgelik.js`, `geri.js`, `yakin.js`, `kilit.js`, `yedek.js` | Telefonun ekranları, belge listesi, geri tuşu, yakınlaştırma, kilit, yedek |
| `web/js/kopru.js`, `depo.js`, `sifre.js`, `aktar.js`, `telaktar.js` | QR ile bağlantı, geçici depo, şifreleme, aktarma |
| `web/js/imzaortak.js`, `imzapencere.js`, `imzayaz.js` | Bağlantıyla imza isteme: depo işleri, gönderenin pencereleri, gelen imzayı belgeye işleme |
| `web/imzala.html`, `web/js/imzala.js` | İmzalayanın açtığı sayfa, sitede `/imza/` |
| `web/js/ayripencere.js`, `electron/pencere.js` | Sekmeyi ayrı pencereye alma, açık pencereler |
| `electron/` | Pencere, dosyalar, Windows işleri (`ps` klasöründe PowerShell betikleri), güncelleme |
| `scripts/` | Kütüphane hazırlama, paketleme, kurulum, site, rehber resimleri ve videoları |
| `test/` | Denemeler |

## Yazıyı yerinde değiştirme

PDF'te paragraf yoktur, yerleri belli harf grupları vardır. "Metni değiştir" şöyle çalışır:

1. `analiz.js` içerik akışını okur, harflerin yerini, yazı tipini, boyutunu ve rengini çıkarır.
2. Harfler kelimeye, kelimeler satıra, satırlar paragrafa ya da tablo hücresine toplanır.
3. Tıklanan parça düzenlenebilir kutuya döner. Yazı tipi dosyada gömülüyse ve yeni harfleri içeriyorsa o kullanılır, içermiyorsa ölçüsü en yakın gömülü yazı tipi seçilir.
4. `textops.js` akıştan yalnızca değişen harfleri çıkarır, gerisi bayt bayt aynı kalır. Yeni yazı aynı yere yazılır.

## Alan seçme

Örtme, karartma, kırpma, kesit alma, çizim, ölçme ve resim kırpma aynı şekil düğmelerini kullanır: dikdörtgen, kare, elips, daire, çokgen, serbest çizim. Hangi araçta hangi şeklin olduğu ve son seçim `sekilsec.js`te, geometri `sekil.js`te durur.

1. Serbest çizimde farenin ya da parmağın geçtiği noktalar toplanır, gereksiz olanlar elenir, bırakınca şekil kapanır.
2. Elips ve serbest şekil, öğenin kutusuna oranlanarak saklanır. Öğe taşınınca ya da büyütülünce şekil bozulmaz.
3. Sayfa kırparken şeklin dışı bir kırpma yoluyla gizlenir. İçerik dosyada kaldığı için pencerede bu yazar. Resim kırparken dışarıda kalan noktalar resimden silinir.
4. Karartmada şekle değen harfler sayfadan çıkarılır, resimlerin o bölümü boyanır. Kutunun içinde ama şeklin dışında kalan yazı durur. İşaretlenip uygulanmamış yer varken kaydetmek, göndermek ya da yazdırmak istenirse önce sorulur.
5. Öğe konunca "Seç" aracına dönülür. Boş yere ya da sayfanın dışına tıklamak seçimi kaldırır ve araçtan çıkar. "Art arda" açıksa araç açık kalır.

## Çevirme

Word, Excel, PowerPoint ve öbür biçimler ortak bir ara gösterimden yazılır. `analiz.js` sayfadan harf, çizgi, dolgu ve resimleri çıkarır; `duzen.js` bunlardan başlık, paragraf, liste, sütun, tablo, üst ve alt bilgi bulur. Tablolarda önce çizgilere, çizgi yoksa sütun boşluklarına bakılır. Yazıcılar Office Open XML dosyasını doğrudan üretir, Office gerekmez. Excel'e giden tutarlar ve tarihler gerçek sayı ve tarih hücresi olur.

Taranmış sayfada harf yoksa önce yazı tanıma çalışır, sonra aynı yol izlenir.

## Bozuk PDF'i onarma

Bir PDF'in sonunda, içindeki nesnelerin yerini söyleyen bir çizelge vardır. Dosya yarım indiyse ya da aktarılırken bozulduysa bu çizelge kaybolur ve çoğu program dosyayı açmaz. `onar.js` çizelgeye hiç bakmaz:

1. Önce dosyanın gerçekte ne olduğuna bakar. Adı PDF olan bir web sayfası, ZIP ya da Word dosyasıysa bunu söyler.
2. Dosyayı baştan sona tarar, `12 0 obj` gibi başlangıçları arar ve her nesneyi tek tek okur. Aynı numaradan birkaç tane varsa sonuncusu geçerlidir. Sıkıştırılmış nesne kümeleri yarım kalmışsa sağlam başı okunur.
3. Sayfa listesini yeniden kurar. Listeden kopan sayfalar kendi kayıtlarından bulunur. Sayfa kaydı hiç kalmadıysa sayfa içerikleri, onlar da yoksa büyük resimler birer sayfa yapılır.
4. Yarım kalan sayfa içeriği son düzgün komutunda kesilir, yarım resim görünebildiği yere kadar gösterilir. Yazı tipi kaybolduysa `onarfont.js` yerine bilgisayardakini ya da benzerini koyar ve harflerin kodunu kalan bilgilerden çözer.
5. Sonucu yeni bir PDF olarak yazar, pdf.js ile açar ve zarar görmüş sayfaları çizerek denetler. Kaç sayfanın kurtulduğunu ve hangilerinde eksik olabileceğini söyler.

Açılmayan her dosyada bu yol kendiliğinden denenir. Asıl dosyaya dokunulmaz, onarılmış hâli kaydedilmemiş yeni bir belge olarak açılır.

## Yazı tanıma

Tanıma cihazda yapılır, sayfa hiçbir yere gönderilmez.

1. Sayfanın yönü ve eğimi bulunur, düzeltilir.
2. PP-OCRv6 küçük bulucu modeli yazı satırlarını işaretler.
3. Her satır kesilir ve tanıyıcıya verilir. Tanıyıcının son katmanı desteklenen dillerin harflerine daraltılmış, ağ Türkçe satırlarla ek eğitim görmüştür.
4. Her harf için birkaç aday tutulur. `soz-<dil>.gz` sözlükleri ve Türkçe ek çözümü adaylardan anlamlı olanı öne çıkarır.
5. Sonuç PDF'e görünmeyen yazı olarak eklenir. Emin olunmayan kelimeler "Tanınanı düzelt" ekranında resmiyle gösterilir.

Modeller WebAssembly ile işçi (worker) içinde çalışır. Eğitilmiş ağırlıklar 8 bit saklanır, yüklenirken açılır. Desteklenen diller: Türkçe, İngilizce, Almanca, Fransızca, İspanyolca, İtalyanca. Rusça ve Arapça ile eski cihazlarda tesseract.js devreye girer. El yazısı ve çok eğik fotoğraflarda sonuç zayıftır.

**Ekrandan yazı.** `electron/ekran.js` ekranların o anki görüntüsünü alır, her ekranın üstüne bu görüntüyü gösteren bir seçim penceresi açar. Seçilen yer kesilir ve aynı modellerle okunur. Parçalar baştan aşağı boşluklarla ayrılıyorsa tablo sayılır; panoya hem sekmeyle ayrılmış yazı hem HTML tablosu olarak konur, Excel'e yapıştırınca sütunlarına oturur. Görüntü diske yazılmaz. Program açıkken Windows+Shift+Y kısayolu her programda çalışır, Ayarlar'dan kapatılabilir.

## Taramayı temizleme

Yalnızca taranmış sayfalarda çalışır: sayfanın çoğu resimse ve üstünde görünen yazı azsa. İş bir işçide (worker) yapılır, sonra düzeltilen resim sayfadaki eskisinin yerine konur. Yorumlar, form alanları ve aranabilir yazı, sayfa ne kadar döndüyse o kadar döndürülür.

1. **Eğiklik.** Satırların yatay izdüşümü en keskin olan açı aranır, sayfa o kadar döndürülür.
2. **Kenar.** Kenara dayanan koyu yerler ve delgeç izleri küçük resimde bulunur, kâğıt rengine boyanır. İnce çizgilere ve içinde açık renkli yazı olan koyu bölümlere dokunulmaz.
3. **Kâğıt.** Sayfa karolara bölünür, her karonun en açık yeri kâğıt sayılır ve sayfa buna bölünerek gri zemin ile gölge silinir.
4. **Lekeler.** 0,75 mm'den küçük koyu parçalar tek tek değerlendirilir. Yazıdan uzaktakiler silinir. Yazının dibindekiler için satır çizgisi ve harf boyu bulunur; parça nokta, virgül, iki nokta, kesme işareti, tırnak, kısa çizgi, madde işareti, harf üstü noktası ya da noktalı satırın bir parçası olabilecek yerde ve boydaysa kalır. Satır bulunamazsa (el yazısı, kaşe) silinmez.

`node test/leke.mjs 150,200,300` bunu uydurma sayfalarda ölçer: on yazı tipinde, 150, 200 ve 300 noktada lekelerin yaklaşık %92'si silinir, 24.929 işaretten hiçbiri kaybolmaz.

## Yazım denetimi

`yazim.js` sözlük, Türkçe ek çözümü (ünlü uyumu, kaynaştırma, yumuşama) ve sık yapılan yanlışlar listesiyle çalışır; internet ya da yapay zekâ kullanmaz. Büyük harfle başlayan sözcükler ve soyadları hata sayılmaz.

## Telefon uygulaması

**Kamera.** `mercek.js` ana arka kamerayı açar. Android'de Chrome birden çok arka kamera görünce en yüksek numaralısını seçebilir; ana kamera en küçük numaralıdır. Görüntü 4:3 ve `resizeMode: none` ile istenir, çünkü 16:9 görüntü algılayıcının kesilmiş hâlidir. Ekranda karenin tamamı durur, boş kalan yeri aynı görüntünün bulanık hâli doldurur. Başka arka kamera varsa "Geniş" düğmesi çıkar: ilk dokunuşta kameralar sırayla açılır, görüntüleri ana kameranınkiyle karşılaştırılır, en geniş gören ve oranı (örneğin 0,6x) hatırlanır. Android Chrome yakınlaştırmayı 1'in altına indirmediği için başka yol yoktur.

**Tarama.** `kamera.js` görüntüden saniyede birkaç kare alır, `bul.js` kâğıdın dört köşesini arar. Köşeler kısa bir süre yerinde durunca sayfa çekilir. Ayrıca fotoğraf çektirilmez: Android'de Chrome fotoğraf için kamera oturumunu yeniden kurar, o yarım saniyede el oynar ve sayfa bulanır. Bunun yerine kameradan algılayıcının tam boyu (en çok 4096x3072) istenir, `net-kare.js` sayfa sabit dururken ve çekim anında gelen kareleri bire bir ölçekte sekiz yerinden ölçüp en netini alır. Yatay ve dikey keskinlik ayrı ölçülür, çünkü el bir yöne kayınca yalnızca öbür yöndeki çizgiler net kalır. Tam boy görüntüyü kaldıramayan telefonda 2560x1920 görüntü ve fotoğraf birlikte alınır, işçi hangisinde ayrıntı çoksa onu seçer. `tarama-is.js` işçide kenarları inceltir, perspektifi ve kıvrımı düzeltir, gölgeyi siler. Bulanıklık, kenarların keskinliğinden ölçülür.

**Otomatik görünüm.** `imgproc.js` sayfayı karolara böler, her karonun en açık yerini kâğıt sayar ve sayfayı bu parlaklığa bölerek gölgeyi siler. Resmin ve renkli başlığın altındaki ışık, çevredeki kâğıttan düzlemle kestirilir. Afişte bölünecek beyaz kâğıt yoktur: karoların yarıya yakını aynı kâğıt renginde değilse ya da sayfanın çoğu koyuysa renkler olduğu gibi kalır, yalnızca parlaklık ve kontrast ayarlanır.

**Birden çok kâğıt.** Yan yana duran kâğıtlar birbirine değince aradaki çizgi zayıflar, üçü birden tek büyük kâğıda benzer. `bul-cok.js` bunu dört adımda çözer: `bul.js`in bütün dörtgen adaylarını (kare başına on binden çok) küçük bir ağla eler; kalanları içinden baştan başa geçen çizgi, içinde görünen masa ve en/boy gibi ek özelliklerle puanlar; üst üste binmeyen takımlar kurup takımın bütününe bakar, çünkü aynı masadaki kâğıtlar çoğunlukla aynı boydadır ve bir sayfanın yarısı tek başına tuhaf bir en/boy verir (telefon eğikse kâğıtlar yamuk ve farklı boyda görünür; 97 olası eğim denenir, takımı en düzgün yapan eğimde ölçülür); en sonda her kenarın çevresindeki şeridi düzleştirip gerçek sınırı sayfanın içindeki çizgilerden ayırır. Ağlar (`bul-cok-model.js`, 45 KB) uydurma sahnelerle eğitildi, gerçek belge kullanılmadı; dik ve eğik çekilmiş sahnelerle ayrı ayrı eğitilen ikişer ağın ortalaması alınır, biri şaşırınca öbürü düzeltir. Kamera açıkken sonuç saniyede birkaç kez ekrana çizilir, çekimde aynı köşeler ipucu olarak kullanılır.

**Saklama.** Belgeler IndexedDB'de durur (`yapi.js`): `belge` bilgi ve kapak, `icerik` dosyanın kendisi, `yazi` aranacak yazı, `sayfa` özgün fotoğraflar, `klasor` klasörler. Uygulama tarayıcıdan kalıcı depo ister. İkinci kopya telefondaki bir klasöre (File System Access) ya da kullanıcının Drive'ına yazılabilir.

**Çevrimdışı.** `sw.js` açılış için gereken dosyaları kurulumda önbelleğe alır (`sw-liste.js`, `scripts/liste.mjs` yazar). Yazı tanıma dosyaları gibi büyük parçalar ayrı önbellektedir, her sürümde yeniden inmez.

**Uygulama kilidi.** Açılınca belgeler, kapaklar ve içlerindeki yazı AES-256-GCM ile şifrelenir. Anahtar rastgeledir. Paroladan PBKDF2 (SHA-256, 600.000 tur) ile, istenirse parmak izinden WebAuthn PRF ile türetilen anahtarlar onu ayrı ayrı sarar. Klasördeki ve Drive'daki ikinci kopyalar şifrelenmez.

**Kimlik koruması.** `koruma.js` "yalnızca … için" yazısını fotokopinin noktalarına çizer; ayrı bir PDF öğesi olmadığı için düzenleyicide seçilip silinemez. Satırlar çapraz ve iki ayrı renktedir, tek renk süzülünce de yazı kalır. Siyah beyaz taramada yalnızca ince kenar çizgileri çizilir, alttaki harfler ve numaralar okunur kalır. Bilgisayarda kaydedilmiş belgeye uygulanınca sayfa resme çevrilir, yazısız hâli dosyada kalmaz. Resim düzenleyen biri yazıyı yine de boyayabilir: amaç fotokopinin başka bir iş için kullanılmasını zorlaştırmaktır.

**Son tarihler.** `sontarih.js` belgenin yazısındaki tarihleri bulur, sonra "son ödeme", "bitiş", "duruşma" gibi sözlerle eşleştirir: aynı satırda solda, sütununda üstte ya da aynı cümlede. Fatura kesim ya da doğum tarihi gibi geçmişi anlatanlar elenir. Bulunan tarih kullanıcıya gösterilir, onaylanınca `takvim.js` Google Takvim'i dolu bir kayıtla açar ya da öbür takvimler için `.ics` dosyası verir. MarsPDF takvimi okuyamaz ve kendisi kayıt eklemez.

**Yazı seçme.** Belgenin yazısı telefonda tarayıcının seçimine kapalıdır (`user-select: none`): açık olsa Android'in Kopyala/Çevir menüsü sayfanın, Chrome'un arama paneli de alt menünün üstünü kapatır. Seçimi `telsecim.js` yapar: basılı tutulan sözcüğü bulur, uçlardaki tutamaklar genişletir, işlemler alt çubukta çıkar. Seçim sayfa, yazı parçası ve harf sırası olarak tutulur, bu yüzden yakınlaştırınca kaybolmaz; uzaktaki sayfanın yazısı bellekten atılınca son bilinen yerleri kullanılır, kopyalama ve vurgulama birkaç sayfa boyunca eksiksiz çalışır. Uygulama yüklenince ekran dik kalır (`manifest.webmanifest`), telefon kâğıdın üstünde yatık tutulurken yan dönmez.

**Geri tuşu.** Açık her ekran `geri.js` yığınında bir kattır. Android'de Chrome dokunulmadan eklenen geçmiş kayıtlarını atladığı için geçmişin yanında `CloseWatcher` da kullanılır. Meşgul telefonda `history.go` saniyelerce gecikebilir; istek yinelenmez, çünkü ikisi birden işlerse uygulamadan çıkılır.

**Arkadan gelen yenileme.** Yazı tanıma, gönderme ve yedekleme arkada sürer ve bitince listeyi yeniler. Parmak ekrandaysa ya da liste kayıyorsa `tel.js` bu yenilemeyi parmak kalkana kadar bekletir. Yoksa parmağın altındaki düğme değişir, dokunuş boşa gider ve kaydırma durur.

## QR kodla aktarma

![Bilgisayardaki QR kodda gizli bir sayı vardır. İki cihaz bu sayıdan aynı anahtarı türetir. Belge doğrudan ya da şifreli depo üzerinden gider](site/resim/teknik-aktarim.svg)

1. Bilgisayar 128 bitlik, bir kez kullanılan rastgele bir sayı üretir ve QR kodla gösterir. Sayı adresin `#` bölümündedir; tarayıcı bu bölümü sunucuya göndermez.
2. İki cihaz HKDF-SHA-256 ile bu sayıdan aynı iki şeyi türetir: görüşme yerinin adı ve AES-256-GCM anahtarı. Yerin adından anahtara dönülemez.
3. İlk konuşmada her çift için yeni ve kalıcı bir anahtar belirlenir, QR kodun işi biter.
4. WebRTC bağlantı bilgileri şifreli olarak görüşme yerinden geçer. Cihazlar birbirini görüyorsa belge doğrudan gider.
5. Görmüyorsa ya da karşı taraf kapalıysa belge 585 KB'lık parçalara bölünür, her parça ayrı şifrelenip Firestore'a konur. Parçanın yeri şifrelemeye ek veri olarak girer, başka yere taşınan parça açılmaz.
6. Karşı taraf alınca parçalar silinir. Alınmayanları uygulamalar ve haftada bir çalışan "Temizlik" iş akışı iki ay sonra siler.

Depo üzerinden en çok 50 MB gider, doğrudan bağlantıda sınır yoktur. Depoya yazma tek bir POST'tur, dinleme uzun sorgudur; WebSocket ve CORS ön sorusu gerekmez, bu yüzden çoğu şirket vekil sunucusundan geçer. "Telefondan imzala" ve "Telefondan sayfa" aynı bağlantıyı kullanır: bilgisayar istek yollar, telefonda ilgili ekran açılır, sonuç açık belgeye konur.

Okuma ve yazma kuralları `firebase/firestore.rules` dosyasındadır: görüşme yerinin 32 basamaklı adını bilmeyen hiçbir kaydı listeleyemez.

## Bağlantıyla imza isteme

1. Gönderen belgeyi ve imzalanacak yerleri seçer. Cihazı 128 bitlik rastgele bir sayı üretir; görüşme yerinin adı ve AES-256-GCM anahtarı HKDF ile ondan türetilir.
2. Belge parçalara bölünüp şifrelenir, aynı Firestore deposuna konur. Belgenin adı, kişi adları, mesaj ve yerler de şifrelidir. Sınır 30 MB'tır.
3. Bağlantı `https://marspdf.github.io/imza/#<sayı>` biçimindedir. `#` işaretinden sonrasını tarayıcı hiçbir sunucuya göndermez. Bağlantı kimdeyse belgeyi açabilir.
4. İmzalayanın sayfası ayrı ve küçüktür (`web/imzala.html`), uygulamanın verilerine erişmez, çerez ve sayaç kullanmaz. Belge pdf.js ile o cihazda çizilir.
5. İmzalayan belgeyi geri yollamaz, yalnızca imzasını ve doldurduğu yerleri yollar. Gönderenin programı bunları kendi yolladığı belgenin üstüne işler ve belgenin SHA-256 özetini karşılaştırır. Bu yüzden karşı taraf belgenin içeriğini değiştiremez.
6. İmza alınınca depodaki bütün izler silinir. Geri çekilen istek de hemen silinir. Bağlantı 30 gün geçerlidir; süresi dolanı gönderenin programı, o açılmazsa haftalık "Temizlik" iş akışı iki ay sonra siler.

Sonuç elle atılan imzanın görüntüsüdür; sertifikalı imza değildir ve imzalayanın kimliğini kanıtlamaz.

## Yapay zekâ

İsteğe bağlıdır ve iki yolu vardır.

- **Google Gemini.** Kullanıcının kendi anahtarıyla, doğrudan cihazından. `gizle.js` kimlik no, telefon, e-posta, IBAN, kart ve vergi numarasını göndermeden önce `{{TC1}}` gibi işaretlere çevirir, yanıtta geri koyar.
- **Bilgisayarda çalışan model.** Ollama ya da LM Studio kuruluysa istekler yalnızca bu bilgisayarın kendi adresine gider.

## Bilgisayar programı

**Güvenlik ayarları.** `contextIsolation` ve `sandbox` açık, `nodeIntegration` kapalıdır. Arayüz `app://marspdf` adresinden yüklenir, başka adrese gidemez; dış bağlantılar sistem tarayıcısında açılır. İçerik güvenliği kuralı yalnızca kendi dosyalarına ve aşağıdaki Google adreslerine izin verir. Preload köprüsü dosya yolunu ana sürece bırakır, arayüz diske doğrudan erişmez.

**Windows işleri.** `electron/windows.js` ve `electron/ps` içindeki betikler Office'i (COM), tarayıcıyı (WIA), Outlook'u ve Windows sertifika deposunu kullanır. E-imzayı Windows'un kendi şifreleme hizmeti atar, özel anahtar karttan ya da depodan dışarı çıkmaz.

**Sekmeler.** `sekme.js` her belgenin sekmesini bir kez yapar, sonra yalnızca değişen yerini yeniler. Böylece kaydırılan şerit başa sarmaz. Sürüklerken gelen yenileme, sekme bırakılana kadar bekler. Sıra `docs` dizisinin sırasıdır. Şerit pencerenin başlık çubuğunda durur; sürüklenebilmesi için `-webkit-app-region: no-drag` gerekir.

**İki belge.** `yanyana.js` öbür belgeyi düzenleyicinin yanına yalnızca görüntü olarak çizer. O tarafa tıklanınca düzenleyici oraya geçer, belgeler yerinden oynamaz. Birlikte kaydırma sayfa sırasına göre yapılır, sayfa boyları ayrı olsa da aynı yer görünür.

**Ayrı pencere.** Sekme dışarı sürüklenince ana süreç ikinci bir pencere açar, belgeyi baytları, kaydedilmemiş nesneleri ve geri alma adımlarıyla birlikte ona geçirir. Dosya diske yazılmaz, kaydedilmemiş değişiklik kaybolmaz. Aynı dosya iki pencerede birden açılmaz, açık olanı öne gelir. Son pencere kapanınca program kapanır.

**Dosya olarak kopyalama.** `electron/ps/pano.ps1` belgenin bir kopyasını geçici klasöre yazıp panoya dosya olarak koyar (`CF_HDROP`). Kaydedilmemiş değişiklikler de bu kopyadadır, asıl dosyaya dokunulmaz.

**İzlenen klasör.** Ana süreç klasörü izler, yeni dosyanın yazılmasının bitmesini bekler, arayüze verir. Sonuç `Hazır`, asıl dosya `İşlenen` klasörüne konur.

## Kendini güncelleme

1. Program açılışta ve 4 saatte bir sürüm künyesini ister: önce Firestore, ulaşamazsa bu site.
2. Künye ve paket özetleri Ed25519 ile imzalıdır. Açık anahtar programın içindedir (`electron/guncel.js`), imza tutmazsa hiçbir şey kurulmaz.
3. Paket yalnızca `resources/app` altındaki dosyaları taşır, çalıştırılabilir dosya taşımaz. Klasörün dışına yazamaz.
4. Dosyalar önce yan klasöre açılır, program kapanırken yerlerine konur, program açık belgelerle yeniden başlar. Yarıda kalırsa açılışta tamamlanır, yazılamazsa eski sürüme dönülür.

Electron'un değiştiği sürümler bu yolla kurulamaz, program o zaman kurulum dosyasına yönlendirir.

## Bilgi işlem için

**Kurulum.** `MarsPDF-<sürüm>-Kurulum.exe /S` sessiz kurar, yönetici izni istemez. Varsayılan yer `%LOCALAPPDATA%\Programs\MarsPDF`. Seçenekler: `/MASAUSTU=0`, `/BIRLIKTE=0`, `/SAGTUS=0`, `/D=<klasör>`. Çıkış kodları: 0 tamam, 1 vazgeçildi, 2 program açık kaldı ya da yazılamadı, 3 bu Windows'ta çalışmaz, 4 küçük güncelleme sürüme uymuyor. Kaldırma: `Kaldir.exe /S`, ayarlarla birlikte `/AYARLAR=1`.

**Kayıtlar.** Bütün kayıtlar `HKEY_CURRENT_USER` altındadır. Hizmet, sürücü ya da zamanlanmış görev kurulmaz. Ayarlar `%APPDATA%\MarsPDF` klasöründedir.

**İmza.** Kurulum dosyasının ücretli bir kod imzası yoktur, Windows SmartScreen ilk açılışta uyarır. Dağıtmadan önce dosyanın SHA-256 özetini GitHub sürüm sayfasındakiyle karşılaştır.

**Ağ.** Program aşağıdakiler dışında bağlantı kurmaz. Hepsi HTTPS'tir, sistemin vekil sunucu ve sertifika ayarlarına uyar.

| Adres | Ne zaman | Ne gider |
| --- | --- | --- |
| `firestore.googleapis.com` | Güncelleme bakarken, telefon bağlıyken, bağlantıyla imza istenince | Sürüm sorusu; aktarmada ve imzada yalnızca şifreli parça |
| `marspdf.github.io` | Yukarıdakine ulaşılamazsa, telefon uygulaması açılırken | Sürüm sorusu, sayfa isteği |
| `*.firebasedatabase.app` | Yalnızca 0.6 sürümüyle kurulmuş telefon bağlantılarında | Şifreli parça |
| `stun.l.google.com:19302` (UDP) | Telefona doğrudan bağlanırken | Ağ adresi sorusu |
| `accounts.google.com`, `oauth2.googleapis.com`, `www.googleapis.com` | Kullanıcı Google ile giriş yaparsa | Giriş ve kendi Drive'ındaki MarsPDF klasörü |
| `generativelanguage.googleapis.com` | Kullanıcı Gemini anahtarı eklerse | Sorulan yazı, kişisel bilgiler gizlenmiş olarak |
| `calendar.google.com` | Telefonda "Google Takvim'e ekle" seçilince | Kaydın adı, günü ve notu; tarayıcı ya da takvim uygulaması açar |

Kullanım istatistiği ve hata bildirimi gönderilmez. Güncelleme bakışı Ayarlar'dan kapatılabilir. Telefon ile bilgisayar aynı ağda olmak zorunda değildir, içeriye doğru kapı açmak gerekmez.

## Diller

Metinler kodda Türkçedir. Ayarlar'dan İngilizce seçilince `dil.js` ekrana gelen her yazıyı `en.js` sözlüğünden çevirir; belgenin içine, dosya adlarına ve kullanıcının yazdıklarına dokunmaz. Sözlük `scripts/en/` içindeki metin dosyalarından `node scripts/ingilizce.mjs` ile üretilir. Yeni bir Türkçe metin eklersen `scripts/en/ek6.txt` dosyasına `Türkçe => English` satırı yaz, `node test/dil.mjs pc` ve `node test/dil.mjs tel` çevrilmemiş metin kalmadığını denetler.

## Denemeler ve yayın

Denemeler programı gerçekten açar, tıklar ve çıkan dosyayı okur. Birim denemesi yerine bu yol seçildi, çünkü hatalar çoğunlukla parçaların birleştiği yerde çıkar. `npm test` hepsini çalıştırır; `node test/pc.mjs yazi` gibi tek grup da verilebilir. Firebase ve Drive için sahte sunucular `test/rtdb-mock.mjs` ve `test/drive-mock.mjs` içindedir.

`main` dalına gelen her değişiklikte GitHub Actions şunları yapar:

| İş akışı | Yaptığı |
| --- | --- |
| Site | Tanıtım sitesini ve telefon uygulamasını yayımlar |
| Telefon | Uygulamayı Android Chrome ve iPhone WebKit'te dener |
| Kurulum | Gerçek Windows'ta kurar, programı ve kendini güncellemeyi dener, kaldırır |
| Temizlik | Haftada bir geçici depoda kalan eski parçaları siler |
| Sürüm | Yeni sürüm yayımlanınca indirme düğmesini yeniler |

Rehberdeki resimler ve videolar da programın kendisinden çekilir: `node scripts/rehber.mjs`, `node scripts/telrehber.mjs`, `node scripts/video.mjs`. Görünen kişi, şirket ve belgeler uydurmadır.

## Katkı vermek

- Hata ve öneriler için [GitHub'da kayıt aç](https://github.com/MarsPDF/marspdf.github.io/issues) ya da theselogic@gmail.com adresine yaz. İçinde kişisel bilgi olan belge ekleme.
- Güvenlik açığını herkese açık kayıt yerine e-postayla bildir.
- Kod yalın JavaScript'tir, yeni kütüphane eklemeden önce kayıt aç. Dış hizmet olarak yalnızca Google kullanılır.
- Değişikliğinle birlikte ilgili denemeyi de güncelle. `web/` değiştiyse `node scripts/liste.mjs` çalıştır, telefonun çevrimdışı listesi yenilensin.
- Katkın MIT lisansıyla yayımlanır.

## Bilinen sınırlar

- Karmaşık çizim içeren sayfada karartma, sayfayı resme çevirerek yapılır.
- El yazısı tanıma zayıftır.
- Taramayı temizleme, yazının dibinde tam nokta ya da virgül yerinde duran lekeyi ayıramaz ve bırakır.
- Hem parolalı hem bozuk PDF'lerin çoğu onarılamaz. Dosyanın hiç gelmemiş bölümündeki sayfalar geri gelmez.
- iPhone'da ana ekrana eklenen uygulama ile Safari ayrı depolar kullanır; QR kodu uygulamanın içinden okutmak gerekir.
- Mac ve Linux için hazır paket yoktur, kaynaktan `npm start` ile çalışır ama Windows'a özel işler kapalıdır.
