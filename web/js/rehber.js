// Resimli ve videolu kullanım rehberi (bilgisayar ana sayfası, sitede de aynısı). Resimleri ve işaretlerin yerini scripts/rehber.mjs programın kendisinden çeker: web/rehber/<konu>-<sıra>.webp ve rehberyer.js.
// Sessiz ve alt yazılı videolar scripts/video.mjs'ten: web/rehber/<konu>.mp4 ve rehbervideo.js (süresi, sonra adımlarının başladığı saniyeler)
import { h, icon, btn, iconBtn } from './ui.js';
import YER from './rehberyer.js';
import VIDEO from './rehbervideo.js';

// t: konu, a: kartın altındaki yazı, c: "Şimdi dene" düğmesinin komutu, s: adımlar [başlık, açıklama]
export const KONU = [
  { id: 'tanit', t: "MarsPDF'i tanı", a: 'Kısa filmini izle, neler yapabileceğini gör', buyuk: 1, kapak: 4, s: [
    ["PDF'in yazısını yerinde değiştir", 'Yazıya tıkla ve yaz. Yazı tipi, boyutu ve satır düzeni korunur.'],
    ["Word'e, Excel'e, PowerPoint'e çevir", 'Yazılar yazı, tablolar tablo olarak gelir. Word, Excel ve resimlerden PDF de yapabilirsin.'],
    ['İşaretle, not bırak, imzala', 'Vurgula, kaşe bas, imzanı at. Karşındaki kişi belgeyi hangi programla açarsa açsın görür.'],
    ['Telefonunla tara, bilgisayarında aç', 'Telefonu bir kez QR kodla bağla. Taradığın belgeyi sen gönderince burada açılır, hesap gerekmez.'],
    ['Aradığın düğmeyi yazarak bul', 'F1 tuşuna bas ve ne yapmak istediğini yaz. Bütün işlemler tek kutudan bulunur.'],
  ] },
  { id: 'ac', t: 'PDF açma ve okuma', c: 'open', kapak: 3, s: [
    ['"PDF aç"a tıkla', 'Dosyayı pencerenin üstüne sürükleyip bırakman da yeter.'],
    ['Sayfalar arasında gez', 'Soldaki küçük resimlere tıkla. Her belge üstte kendi sekmesinde durur, sekmeleri sürükleyip sıralayabilirsin.'],
    ['Ctrl+F ile yazı ara', 'Bulunan yerler sayfada işaretlenir, oklarla sonrakine geçersin.'],
  ] },
  { id: 'yazi', t: "PDF'teki yazıyı değiştirme", c: 'edit', kapak: 2, s: [
    ['"Düzenle" sekmesinde "Metni değiştir"e tıkla', 'Değiştirilebilen yazıların çevresinde kesik çizgi çıkar.'],
    ['Değiştireceğin yazıya tıkla ve yaz', 'Yazı tipini, boyutunu ve rengini üstteki çubuktan değiştirebilirsin.'],
    ['Ctrl+S ile kaydet', 'Aslı kalsın istersen "Farklı kaydet"i seç.'],
  ] },
  { id: 'alan', t: 'Alanı kare, daire ya da elle çizerek seçme', c: 'white', kapak: 2, s: [
    ['Alan seçen bir araca tıkla', '"Alanı ört", "Kırp", "Karart" ve "Kesit al" aynı şekilleri kullanır.'],
    ['Şekli seç ve sayfada çiz', 'Serbest çizimde basılı tutup çevresini dolan, bırakınca kapanır. Kare, daire ve çokgen de var.'],
    ['Boş bir yere tıkla, seçim kalkar', 'İş bitince araç kendiliğinden kapanır. Peş peşe çizeceksen "Art arda" düğmesini aç.'],
  ] },
  { id: 'imza', t: 'Belgeyi imzalama', c: 'sign', kapak: 3, s: [
    ['"Koru ve imzala" sekmesinde "İmza at"a tıkla', ''],
    ['İmzanı çiz, yaz ya da fotoğrafını yükle', 'İmzan saklanır, sonraki belgede hazır gelir.'],
    ['Sayfada yerine koy', 'Sürükleyerek taşı, köşesinden büyütüp küçült.'],
  ] },
  { id: 'imzaiste', t: 'Bağlantıyla imza isteme', c: 'imzaiste', kapak: 4, s: [
    ['"Koru ve imzala" sekmesinde "İmza iste"ye tıkla', ''],
    ['İmzalanacak yerlere tıkla', 'Ad ve tarih de isteyebilirsin. Yer seçmezsen karşı taraf istediği yere imzalar.'],
    ['Bağlantıyı yolla', "Mesaj kopyalanmış olur, WhatsApp'ta ya da e-postada Ctrl+V ile yapıştır."],
    ['İmzalı belge sana gelir', 'Karşı taraf telefonunda parmağıyla imzalar. Program kurmaz, hesap açmaz.'],
  ] },
  { id: 'birlestir', t: "PDF'leri birleştirme", c: 'merge', kapak: 2, s: [
    ['Ana sayfada "Birleştir"e tıkla, dosyaları ekle', 'PDF, Word, Excel ve resimler karışık olabilir.'],
    ['Sırayı ayarla', 'İstersen her dosyanın yalnızca bazı sayfalarını al.'],
    ['Birleşen belge yeni sekmede açılır', 'Ctrl+S ile istediğin yere kaydet.'],
  ] },
  { id: 'word', t: "Word'e çevirme", c: 'word', s: [
    ['"Dönüştür" sekmesinde "Word\'e çevir"e tıkla', 'Excel, PowerPoint ve resim düğmeleri de burada.'],
    ['Sayfaları ve düzeni seç', 'Taranmış belgelerin yazısı da okunur.'],
    ["Word dosyasını aç", 'Yazılar, tablolar ve resimler düzenlenebilir gelir.'],
  ] },
  { id: 'sayfa', t: 'Sayfaları sıralama, silme, döndürme', c: 'del', s: [
    ['Soldaki panelden sayfayı seç', 'Birkaç sayfa için Ctrl tuşunu basılı tutarak tıkla.'],
    ['Yerini değiştirmek için sürükle', ''],
    ['"Sayfalar" sekmesinden döndür, sil ya da ayır', 'Yanlış olursa Ctrl+Z geri alır.'],
  ] },
  { id: 'yan', t: 'İki belgeyi yan yana açma', c: 'yan', kapak: 2, s: [
    ['"Görünüm" sekmesinde "İki belge"ye tıkla', 'Yanında duracak belgeyi seç. Sekmeye sağ tıklayıp "Yanına belge aç"ı seçmen de yeter.'],
    ['Çalışmak istediğin tarafa tıkla', 'İkisi de düzenlenebilir ve birlikte kayar.'],
    ['Düzeni başlıktaki düğmelerden değiştir', 'Zincir ikisini ayrı ayrı kaydırır, yanındaki düğme alt alta koyar. Aradaki çizgiyi sürükleyerek genişlikleri ayarla.'],
  ] },
  { id: 'ayir', t: 'Sekmeyi ayrı pencereye alma', c: 'ayir', kapak: 2, s: [
    ['Sekmeyi pencerenin dışına sürükle', 'Sekmeye sağ tıklayıp "Ayrı pencereye al"ı seçmen de yeter.'],
    ['Belge kendi penceresinde açılır', 'Kaydetmediğin değişiklikler de gelir. İkinci ekranın varsa orada açılır.'],
    ['Geri almak için "Ana pencereye al"a tıkla', ''],
  ] },
  { id: 'kopya', t: "PDF'i kopyalayıp yapıştırma", c: 'kopya', kapak: 2, s: [
    ['"Giriş" sekmesinde "PDF\'i kopyala"ya tıkla', 'Ctrl+Shift+C de aynı işi yapar.'],
    ['Göndereceğin yerde Ctrl+V\'ye bas', "WhatsApp, e-posta ya da bir klasör olabilir. Yazısı değil, dosyanın kendisi yapışır."],
  ] },
  { id: 'telefon', t: 'Telefonla tarayıp bilgisayara gönderme', kapak: 2, s: [
    ['Ana sayfada "Telefonu bağla"ya tıkla', 'Çıkan QR kodu telefonunun kamerasıyla okut. Bunu yalnızca bir kez yaparsın.'],
    ['Telefonda "Tara"ya dokun', 'Telefonu kâğıdın üstünde tut. Kâğıdı kendisi bulup çeker.'],
    ['Kaydedince "Bilgisayara gönder"i seç', 'Belge birkaç saniye içinde bilgisayarında açılır.'],
  ] },
  { id: 'telimza', t: 'Telefonunla imza atma', c: 'telimza', kapak: 2, s: [
    ['"Koru ve imzala" sekmesinde "Telefondan imzala"ya tıkla', 'Telefonun henüz bağlı değilse çıkan kodu okutman yeter.'],
    ['Telefonunda imzanı parmağınla at', 'İmza ekranı telefonunda kendiliğinden açılır. Bitince "Bilgisayara gönder"e dokun.'],
    ['İmza açık belgeye gelir, yerine taşı', '"Sayfalar" sekmesindeki "Telefondan sayfa" da aynı yolla fotoğrafını çektiğin sayfayı ekler.'],
  ] },
  { id: 'kimlik', t: 'Kimlik fotokopisini koruma', c: 'kimlik', kapak: 3, s: [
    ['"Koru ve imzala" sekmesinde "Kimlik koruması"na tıkla', 'Kimliğin olduğu belge açık olsun.'],
    ['Ne için verdiğini yaz ya da seç', 'Kartın nasıl görüneceğini aynı anda görürsün.'],
    ['Yazı kartın üstüne işlenir', 'Bilgiler okunur kalır, fotokopi başka bir işte kullanılamaz. Kaydedince yazısız hâli dosyada kalmaz.'],
  ] },
  { id: 'kucult', t: 'Dosyayı istenen boyuta indirme', c: 'compress', kapak: 2, s: [
    ['"Dönüştür" sekmesinde "Dosyayı küçült"e tıkla', ''],
    ['"Boyutu ben belirleyeyim"i seç, sınırı yaz', 'Örneğin 5 MB. Sınırın altında kalan en okunaklı sonuç aranır.'],
    ['Küçülen belge yeni sekmede açılır', 'Sınıra sığmayan belgeyi MarsPDF istersen boyuta göre parçalara böler.'],
  ] },
  { id: 'liste', t: 'Excel listesinden toplu belge', c: 'topbel', kapak: 2, s: [
    ['Şablonu aç, "Dönüştür" sekmesinde "Listeden belge"ye tıkla', 'Şablonda {Ad Soyad} gibi yerler olsun. Yoksa MarsPDF sayfaya kendisi koyar.'],
    ['Excel dosyanı seç ya da satırları yapıştır', 'İlk satırda sütun adları olmalı.'],
    ['"Hazırla"ya tıkla', 'Her satır için ayrı PDF ya da hepsi için tek PDF oluşur.'],
  ] },
  { id: 'zincir', t: 'İşleri tek düğmede toplama', c: 'zincir', kapak: 2, s: [
    ['"Dönüştür" sekmesinde "Toplu işlem"e, sonra "İş zincirleri"ne tıkla', ''],
    ['Zinciri açık belgeye ya da dosyalara uygula', 'Yazıyı tanıma, küçültme, numaralama ve adlandırma sırayla yapılır. Kendi zincirini de kurabilirsin.'],
    ['İstersen bir klasörü izlet', 'Klasöre düşen her dosya kendiliğinden işlenir. Tarayıcısı olan ofisler için uygundur.'],
  ] },
  { id: 'ocr', t: 'Taranmış yazıyı seçilebilir yapma', c: 'ocr', kapak: 3, s: [
    ['"Dönüştür" sekmesinde "Yazıyı tanı"ya tıkla', ''],
    ['Belgenin dilini seç', 'Tanıma bu bilgisayarda yapılır, belge internete gitmez.'],
    ['Artık yazıyı seç, ara, kopyala', 'Sayfanın görünüşü değişmez.'],
  ] },
  { id: 'temiz', t: 'Eski taramayı temizleme', c: 'temiz', kapak: 2, s: [
    ['"Dönüştür" sekmesinde "Temizle"ye tıkla', ''],
    ['Çizgiyi sürükleyip farkı gör', 'Solda önceki, sağda yeni hâli görünür. Beğenmezsen ayarları değiştir.'],
    ['"Temizle"ye tıkla', 'Kâğıt beyazlar, sayfa düzelir, siyah kenar ve lekeler silinir. Yazı ve yorumlar yerinde kalır.'],
  ] },
  { id: 'silgi', t: 'Kalemle çizdiğini silme', c: 'silgi', kapak: 2, s: [
    ['"Yorum" sekmesinde "Silgi"ye tıkla', ''],
    ['Çizginin üstünden geç', 'Yalnızca geçtiğin yer silinir, belgenin kendi yazısına dokunulmaz.'],
    ['Boyunu üstteki çubuktan seç', '"Çizgiyi tümden sil" açıksa dokunduğun çizginin tamamı gider.'],
  ] },
  { id: 'ekran', t: 'Ekrandaki yazıyı kopyalama', c: 'ekran', kapak: 2, s: [
    ['"Dönüştür" sekmesinde "Ekrandan yazı"ya tıkla', 'Başka bir programdayken Windows+Shift+Y tuşları da aynı işi yapar.'],
    ['Yazının olduğu yeri sürükleyerek seç', 'Web sitesi, resim, video ya da başka bir program olabilir.'],
    ['Yazı kopyalandı, istediğin yere yapıştır', "Tablolar Excel'e sütunlarıyla gider. Yazı bilgisayarında okunur, internete gitmez."],
  ] },
  { id: 'onar', t: 'Bozuk PDF kurtarma', c: 'onar', s: [
    ['Dosyayı her zamanki gibi aç', 'Bozuk yer varsa MarsPDF kendiliğinden onarır ve neyi kurtardığını söyler.'],
    ['Açılıyor ama eksikse "Bozuk PDF onar"a tıkla', '"Dönüştür" sekmesinin sonundadır.'],
    ['Onarılmış hâlini kaydet', 'Asıl dosyan değişmez.'],
  ] },
];
const yol = (id, n) => `rehber/${id}-${n}.webp`;
export const kapakResmi = k => h('img', { src: yol(k.id, k.kapak || 1), alt: '', loading: 'lazy', decoding: 'async', width: 1120, height: 700 });

export const sure = k => { const v = VIDEO[k.id]; return v ? `${Math.floor(v[0] / 60)}:${String(Math.round(v[0] % 60)).padStart(2, '0')}` : ''; };

export function rehber(id) { // n: gösterilen adım, -1: video
  document.querySelector('dialog.rhb')?.close(); let k, n = 0, adres = ''; const d = h('dialog.dlg.rhb', { 'aria-label': 'Kullanım rehberi' }), kapat = () => d.close(), sakin = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const resim = h('img', { alt: '' }), isaret = h('i.isaret'), film = h('video', { controls: true, playsInline: true, disablePictureInPicture: true, preload: 'auto', 'aria-label': 'Kullanım videosu, sessiz ve alt yazılı' }), sahne = h('div.rsahne', {}, h('div.rcer', {}, resim, isaret, film)), adimlar = h('ol.radim'), baslik = h('h2'), geri = iconBtn('chevron-left', 'Önceki', () => git(n - 1)), ileri = iconBtn('chevron-right', 'Sonraki', () => git(n + 1)), sayac = h('span.muted'), alt = h('div.ralt'); film.muted = true; film.setAttribute('controlslist', 'nodownload noplaybackrate noremoteplayback');
  const ilk = () => VIDEO[k.id] ? -1 : 0, birak = () => { film.pause(); film.removeAttribute('src'); film.load(); if (adres) URL.revokeObjectURL(adres); adres = ''; };
  const oynat = async () => { const bu = k; film.poster = yol(k.id, k.kapak || 1); try { const b = await (await fetch(`rehber/${k.id}.mp4`)).blob(); if (bu !== k || n !== -1 || !d.open) return; if (adres) URL.revokeObjectURL(adres); film.src = adres = URL.createObjectURL(b); if (!sakin) await film.play(); } catch { if (bu === k && n === -1 && d.open && !film.src) git(0); } }; // dosya tek parça iner: istenen yere sarılabilir
  const isaretle = i => adimlar.querySelectorAll('button').forEach(b => { const on = +b.dataset.n === i; b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'); });
  film.ontimeupdate = () => { if (n !== -1) return; const v = VIDEO[k.id], i = v.slice(1).findLastIndex(t => film.currentTime >= t); adimlar.querySelectorAll('button[data-n]').forEach(b => b.classList.toggle('simdi', +b.dataset.n === i)); };
  const git = i => { if (i < ilk() || i >= k.s.length) return; const video = i === -1; if (n === -1 && !video) film.pause(); n = i; film.hidden = !video; resim.hidden = video; adimlar.querySelectorAll('.simdi').forEach(b => b.classList.remove('simdi'));
    if (video) { isaret.hidden = true; if (!film.src) oynat(); else if (!sakin) film.play().catch(() => {}); } else { const [t, p] = k.s[n], y = YER[`${k.id}-${n + 1}`]; resim.src = yol(k.id, n + 1); resim.alt = `${t}. ${p}`; isaret.hidden = !y; if (y) { Object.assign(isaret.style, { left: y[0] + '%', top: y[1] + '%', width: y[2] + '%', height: y[3] + '%' }); isaret.style.animation = 'none'; void isaret.offsetWidth; isaret.style.animation = ''; } if (k.s[n + 1]) new Image().src = yol(k.id, n + 2); }
    isaretle(n); geri.disabled = n === ilk(); ileri.disabled = n === k.s.length - 1; sayac.textContent = video ? 'Video' : `${n + 1} / ${k.s.length}`; };
  const sec = x => { birak(); k = x; baslik.textContent = k.t; adimlar.replaceChildren(...[VIDEO[k.id] && h('li', {}, h('button.vd', { type: 'button', 'data-n': -1, onclick: () => git(-1) }, h('i', {}, icon('play', 13)), h('span', {}, h('b', {}, 'Videoyu izle'), h('small', {}, `${sure(k)}, sessiz ve alt yazılı`)))), ...k.s.map(([t, p], i) => h('li', {}, h('button', { type: 'button', 'data-n': i, onclick: () => git(i) }, h('i', {}, i + 1), h('span', {}, h('b', {}, t), p && h('small', {}, p)))))].filter(Boolean)); const s = KONU[(KONU.indexOf(k) + 1) % KONU.length];
    alt.replaceChildren(...[k.c && btn('play', 'Şimdi dene', () => { kapat(); import('./yardim.js').then(m => m.calistir(k.c)); }, 'primary'), btn('', `Sıradaki: ${s.t}`, () => sec(s))].filter(Boolean)); n = 0; git(ilk()); };
  d.append(h('header', {}, baslik, iconBtn('x', 'Kapat', kapat)), h('div.rgov', {}, h('div.rsol', {}, sahne, h('div.rdugme', {}, geri, sayac, ileri)), h('div.rsag', {}, adimlar, alt)));
  d.onclick = e => { if (e.target === d) kapat(); }; d.addEventListener('close', () => { birak(); d.remove(); }); d.addEventListener('keydown', e => { e.stopPropagation(); if (e.target === film) return; if (e.key === 'ArrowRight') git(n + 1); else if (e.key === 'ArrowLeft') git(n - 1); }); document.body.append(d); d.showModal(); sec(KONU.find(x => x.id === id) || KONU[0]); d.querySelector('.radim button').focus({ focusVisible: false });
}
