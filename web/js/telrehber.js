// Telefondaki "Nasıl kullanılır?": konular kapak resimli, adımlar uygulamanın gerçek ekranıyla. Resimleri ve işaretlerin yerini scripts/telrehber.mjs çeker:
// web/rehber/tel/<konu>-<sıra>.webp ve telrehberyer.js. Resimler internetsiz çalışır (sw-liste.js); kısa filmler telefona inmez, internetten oynar.
import { h, icon, iconBtn } from './ui.js';
import { katla } from './adoner.js'; import { tamEkran } from './geri.js';
import YER, { FILM } from './telrehberyer.js';

// id: resimlerin adı ve "Şimdi dene", t: konu, a: aramada geçen başka sözler, s: adımlar [başlık, açıklama]
export const KONU = [
  { id: 'tara', t: 'Kâğıt tarama', a: 'kamera çek fotoğraf belge ekle pdf yap', s: [
    ['Kameraya dokun', 'Ortadaki kırmızı düğme kamerayı açar.'],
    ['Telefonu kâğıdın üstünde tut', 'Kâğıdı kendisi bulur ve çeker. Düğmeye basman gerekmez.'],
    ['“Kaydet”e dokun', 'Çektiğin sayfalar tek bir PDF olur, belgelerinde durur.'],
  ] },
  { id: 'coklu', kapak: 2, t: 'Birkaç kâğıdı tek karede çekme', a: 'çoklu yan yana birden çok fiş fotoğraf toplu hepsi', s: [
    ['Kamerada “Diğer”e dokun, “Birden çok kâğıt”ı seç', 'Kâğıtları masaya yan yana koy. Birbirine değseler de olur.'],
    ['Hepsi kareye girsin, düğmeye bas', 'Bulduğu her kâğıdı çerçeveler ve numaralar.'],
    ['Her kâğıt ayrı sayfa olur', 'Sırasını değiştirebilir, istemediğini silebilirsin.'],
  ] },
  { id: 'imza', t: 'İmza atma', a: 'imzala çiz paraf', s: [
    ['Belgeyi aç, “İmzala”ya dokun', 'Çıkan araçlardan “İmza at”ı seç.'],
    ['Parmağınla imzanı çiz', 'İmzan saklanır, sonraki belgede hazır gelir.'],
    ['Yerine koy', 'Dokunduğun yere gelir. Sürükle, köşesinden büyütüp küçült, sonra “Kaydet”e dokun.'],
  ] },
  { id: 'imzaiste', kapak: 2, t: 'Başkasından imza isteme', a: 'imza iste bağlantı link yolla karşı taraf uzaktan müşteri sözleşme onay imzalat', s: [
    ['“İmzala”ya, sonra “İmza iste”ye dokun', 'Belge açıkken alttaki menüde durur.'],
    ['İmzalanacak yere dokun', 'Ad ve tarih de isteyebilirsin. Yer seçmezsen karşı taraf istediği yere imzalar.'],
    ['Bağlantıyı gönder', '“Gönder”e dokununca WhatsApp ve öbür uygulamalar açılır.'],
    ['İmzalı belge sana gelir', 'Karşı taraf kendi telefonunda imzalar. Uygulama kurmaz, hesap açmaz.'],
  ] },
  { id: 'duzelt', t: 'Taramayı düzeltme', a: 'kırp döndür süzgeç renk siyah beyaz parmak leke temizle sayfa ekle', s: [
    ['Görünümü seç', 'Altta her görünümün önizlemesi var. Sayfaya basılı tutunca ilk hâlini görürsün.'],
    ['Kenarları düzelt', '“Kırp”a dokun, köşeleri sürükle. “Kenarları bul” yeniden arar.'],
    ['Lekeyi ve parmağı sil', '“Temizle”ye dokun, üstünü boya. Yerine kâğıdın rengi gelir.'],
    ['Eksik sayfayı ekle', '“Sayfa ekle” kamerayı yeniden açar. Bulanık çıkanı “Yeniden” ile bir daha çek.'],
  ] },
  { id: 'kimlik', kapak: 4, t: 'Kimlik fotokopisini koruma', a: 'nüfus cüzdanı ehliyet kart yalnızca için üstüne yazı dolandırıcılık', s: [
    ['Kamerada “Kimlik”i seç, iki yüzünü çek', 'Ön yüzü çekince kartı çevirmeni ister. İkisi tek sayfada durur.'],
    ['Çıkan öneride “Ekle”ye dokun', 'Kaydettiğin bir belgede “Koru”daki “Kimlik koruması” aynı işi yapar.'],
    ['Ne için verdiğini seç ya da yaz', 'Kartın nasıl görüneceğini üstte görürsün. Sonra “Yazıyı ekle”ye dokun.'],
    ['Kaydet ve gönder', 'Bilgiler okunur kalır, fotokopi başka bir işte kullanılamaz.'],
  ] },
  { id: 'temiz', kapak: 2, t: 'Eski taramayı temizleme', a: 'gri leke siyah kenar eğri beyazlat düzelt fotokopi kötü tarama delgeç gölge', s: [
    ['“Tümü”nde “Taramayı temizle”ye dokun', 'Belge açıkken alttaki “Tümü” bütün araçları gösterir.'],
    ['Çizgiyi sürükleyip farkı gör', 'Solda önceki, sağda yeni hâli görünür. Ayarları altındadır.'],
    ['“Temizle”ye dokun', 'Kâğıt beyazlar, sayfa düzelir, siyah kenar ve lekeler silinir.'],
  ] },
  { id: 'gonder', t: 'PDF gönderme', a: 'paylaş whatsapp e-posta mail ilet gmail', s: [
    ['“Gönder”e dokun', 'Belge açıkken sağ alttadır. Ana sayfada belgenin yanındaki paylaş simgesi de aynı işi yapar.'],
    ['Nereye gideceğini seç', '“PDF gönder” WhatsApp’ı, e-postayı ve telefonundaki öbür uygulamaları açar. Büyük belgede “Küçültüp gönder”i seç.'],
  ] },
  { id: 'bagla', kapak: 1, t: 'Bilgisayara bağlama', a: 'pc qr kod aktar gönder bilgisayarım', s: [
    ['Bilgisayarda “Telefonu bağla”yı seç', 'MarsPDF’in ana sayfasında durur. Ekrana bir kod gelir.'],
    ['Kodu okut', 'Sağ üstteki simgeye dokun, kamerayı koda tut. Bunu bir kez yaparsın, hesap gerekmez.'],
    ['“Bilgisayara gönder”i seç', 'Belge birkaç saniyede bilgisayarında açılır. Sen göndermeden hiçbir şey gitmez.'],
  ] },
  { id: 'yazi', t: 'Yazıyı değiştirme', a: 'düzenle metin değiştir sil ekle yaz', s: [
    ['“Düzenle”ye, sonra “Metni değiştir”e dokun', 'Değiştirebileceğin yazıların çevresinde çizgi çıkar.'],
    ['Yazıya dokun ve yaz', 'Yazı tipi, boyutu ve rengi olduğu gibi kalır.'],
    ['“Bitti”ye dokun', 'Üstteki “Kaydet” ile sakla. Yanlış olduysa geri al okuna dokun.'],
  ] },
  { id: 'secme', t: 'Belgedeki yazıyı kopyalama', a: 'seç kopyala vurgula altını çiz çevir metin al', s: [
    ['Bir sözcüğe basılı tut', 'Sözcük seçilir. Taradığın belgelerde de çalışır.'],
    ['Uçlarından çekerek uzat', 'Satır satır seçebilirsin, sayfanın sonuna gelince belge kayar.'],
    ['“Kopyala”ya dokun', 'Yanındaki düğmeler vurgular, altını çizer. “Diğer”de çeviri ve arama var.'],
  ] },
  { id: 'silgi', kapak: 2, t: 'Kalemle çizme ve silme', a: 'kalem silgi çiz keçeli yanlış çizgi sil', s: [
    ['“Tümü”nde “Kalem”e dokun, parmağınla çiz', 'Rengini ve kalınlığını alttan seçersin.'],
    ['Yanlışı “Silgi” ile sil', 'Parmağını çizginin üstünden geçir, yalnızca geçtiğin yer silinir.'],
    ['Boyunu alttan seç', '“Çizgiyi tümden sil” açıksa dokunduğun çizginin tamamı gider.'],
  ] },
  { id: 'birlestir', t: 'Belgeleri birleştirme', a: 'tek pdf yap seç çoklu', s: [
    ['Bir belgeye basılı tut', '“Belgeler” sayfasında belge seçmeye başlarsın.'],
    ['Öbürlerine dokun, “Birleştir”i seç', 'Seçtiklerini aynı yerden gönderebilir ya da silebilirsin.'],
    ['Sırayı ayarla, “Birleştir”e dokun', 'Tutup sürükleyerek yer değiştir. Yeni belge listende çıkar, öbürleri durur.'],
  ] },
  { id: 'ara', t: 'Aradığını bulma', a: 'ara bul kelime içerik belgelerinde rahat okuma', s: [
    ['“Belgelerinde ara”ya dokun', 'Ana sayfanın en üstündedir.'],
    ['Hatırladığın bir sözü yaz', 'Belgenin adında da içindeki yazıda da arar. Taradıkların da bulunur.'],
  ] },
  { id: 'fis', kapak: 3, t: 'Fişleri Excel’e dökme', a: 'fiş fatura kdv toplam masraf gider excel', s: [
    ['Kamerada “Fiş”i seç, çek', 'Uzun fişi de tek karede bulur.'],
    ['Okunan bilgilere bak', 'Firma, tarih, KDV ve toplam kendiliğinden yazılır. Yanlış olanı düzelt.'],
    ['“Excel’e aktar”a dokun', '“Araçlar”daki “Fişlerim” bütün fişleri ay ay toplar.'],
  ] },
  { id: 'takvim', t: 'Son günü takvime ekleme', a: 'fatura son ödeme vade bitiş duruşma randevu hatırlat hatırlatma google takvim', s: [
    ['Belgenin yanındaki üç noktaya dokun, “Takvime ekle”yi seç', 'Taradığını kaydedince de önerilir.'],
    ['Bulunan güne bak', 'Son ödeme, bitiş ya da duruşma günü belgeden okunur. Yanlışsa öbür tarihi seç ya da kendin yaz.'],
    ['“Google Takvim’e ekle”ye dokun', 'Ne zaman hatırlatacağını seçebilirsin. Takvim dolu açılır, orada “Kaydet”i seç.'],
  ] },
  { id: 'kilit', t: 'Belgeleri koruma', a: 'parmak izi şifre parola kilit yedek silinme çöp', s: [
    ['“Ayarlar”da “Uygulama kilidi”ni aç', 'Parmak izi, yüz ya da parola seçersin. Belgelerin telefonda şifreli durur.'],
    ['Belgelerin bir kopyası dursun', 'Google Drive’ı ya da telefonunda bir klasörü seç. Tarayıcı verisi silinse de geri gelir.'],
    ['Yanlışlıkla silersen', 'Silinen belge 30 gün “Son silinenler”de bekler.'],
  ] },
];
const TANI = { id: 'tani', t: "MarsPDF'i tanı", s: [['tara', 0], ['tara', 1], ['tara', 2], ['imza', 0], ['imza', 1], ['gonder', 0], ['gonder', 1], ['bagla', 2]] };
const adimlar = k => k.id === 'tani' ? k.s.map(([id, i]) => [...KONU.find(x => x.id === id).s[i], `${id}-${i + 1}`]) : k.s.map((s, i) => [...s, `${k.id}-${i + 1}`]), resim = ad => `rehber/tel/${ad}.webp`;
const bakilan = () => { try { return new Set(JSON.parse(localStorage.telRehber || '[]')); } catch { return new Set(); } }, bakildi = id => { localStorage.telRehber = JSON.stringify([...bakilan().add(id)]); };
const dug = (ic, ad, fn) => { const b = iconBtn(ic, ad, fn); b.replaceChildren(icon(ic, 24)); return b; }, kutu = (cls, ad) => { const d = h('dialog.kayd.' + cls, { 'aria-label': ad }); d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal(); tamEkran(d); d.tabIndex = -1; d.focus(); return d; };

export function ac(konu) { // konu verilirse doğrudan o anlatım açılır
  if (konu) return anlat(KONU.find(k => k.id === konu) || TANI); document.querySelector('dialog.trh')?.close(); const d = kutu('trh', 'Nasıl kullanılır?'); let q = '';
  const say = h('span.say'), izgara = h('div.tizg'), yok = h('p.tyok', {}, 'Böyle bir konu yok. Başka bir sözle dene.'), kart = k => h('button', { type: 'button', onclick: () => anlat(k, ciz) }, h('i.kp', {}, h('img', { src: resim(`${k.id}-${k.kapak || 2}`), alt: '', style: { objectPosition: `50% ${KAPAK[k.id] ?? 40}%` } }), bakilan().has(k.id) && h('b.tik', { 'aria-label': 'Bakıldı' }, icon('check', 15)), h('em', {}, FILM[k.id] ? 'Video' : 'Resimli')), h('span', {}, h('b', {}, k.t), h('small', {}, `${k.s.length} adım`)));
  const ciz = () => { const s = katla(q).split(/\s+/).filter(Boolean), l = KONU.filter(k => { const m = katla([k.t, k.a, ...k.s.flat()].join(' ')); return s.every(w => m.includes(w)); }), b = bakilan(); izgara.replaceChildren(...l.map(kart)); yok.hidden = !!l.length; tani.hidden = !!s.length; say.textContent = `${KONU.filter(k => b.has(k.id)).length} / ${KONU.length} tamam`; };
  const tani = h('section.ttan', {}, h('div', {}, h('b', {}, TANI.t), h('p', {}, 'Tara, imzala, gönder. Bir dakika sürer.'), h('button.tbas', { type: 'button', onclick: () => anlat(TANI, ciz) }, icon('play', 20), 'Başla')), h('img', { src: resim('tara-2'), alt: '' }));
  d.append(h('header', {}, dug('arrow-left', 'Geri', () => d.close()), h('h1', {}, 'Nasıl kullanılır?')), h('div.kgov.tgov', {}, h('label.aramak', {}, icon('search', 21), h('input', { type: 'search', placeholder: 'Ne yapmak istiyorsun?', 'aria-label': 'Konu ara', enterkeyhint: 'search', autocomplete: 'off', oninput: e => { q = e.target.value; ciz(); } })), tani, h('div.tbol', {}, h('h2', {}, 'Konular'), say), izgara, yok)); ciz();
}
const KAPAK = { tara: 40, imza: 78, duzelt: 45, gonder: 80, bagla: 24, yazi: 27, birlestir: 24, ara: 11, fis: 13, kilit: 30 };

function anlat(k, bitince) {
  const A = adimlar(k), d = kutu('tan', k.t), cub = h('div.tcub', {}, A.map(() => h('i'))), img = h('img', { alt: '' }), isaret = h('i.tis'), cep = h('div.tcep', {}, img, isaret), bas = h('b'), alt = h('p'), film = FILM[k.id] && h('button.tflm', { type: 'button', onclick: () => oynat() }, icon('play', 17), 'Videoyu izle'), geriB = h('button.btn.dn', { type: 'button', onclick: () => k.id === 'tani' ? git(i - 1) : dene() }), ileri = h('button.btn.primary', { type: 'button', onclick: () => i < A.length - 1 ? git(i + 1) : d.close() }); let i = 0;
  const dene = async () => { bakildi(k.id); for (const x of document.querySelectorAll('dialog.trh,dialog.tan')) x.close(); (await import('./tel.js')).dene(k.id); };
  const oynat = () => { const v = h('video', { src: `rehber/tel/${k.id}.mp4`, playsinline: true, autoplay: true, controls: false, poster: resim(`${k.id}-1`), onended: () => git(0), onerror: () => { v.remove(); cep.classList.remove('oyn'); alt.textContent = 'Video için internet gerekir. Resimli anlatım internetsiz de çalışır.'; }, onclick: () => v.paused ? v.play() : v.pause() }); v.muted = true; cep.querySelector('video')?.remove(); cep.classList.add('oyn'); cep.append(v); };
  function git(n, ilk) { if (n < 0 || n >= A.length) return; i = n; const [b, a, r] = A[i]; cep.querySelector('video')?.remove(); cep.classList.remove('oyn'); [...cub.children].forEach((x, j) => x.classList.toggle('on', j <= i)); img.src = resim(r); img.alt = b; const y = YER[r]; isaret.hidden = !y; if (y) Object.assign(isaret.style, { left: y[0] + '%', top: y[1] + '%', width: y[2] + '%', height: y[3] + '%' }); if (!ilk) { cep.classList.remove('gel'); void cep.offsetWidth; cep.classList.add('gel'); } bas.textContent = b; alt.textContent = a;
    geriB.textContent = k.id === 'tani' ? 'Geri' : 'Şimdi dene'; geriB.disabled = k.id === 'tani' && !i; const son = i === A.length - 1; ileri.replaceChildren(son ? 'Bitti' : 'İleri', icon(son ? 'check' : 'arrow-right', 20)); if (son) bakildi(k.id); }
  let x0 = null, y0 = 0; cep.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true }); cep.addEventListener('touchend', e => { if (x0 == null) return; const x = e.changedTouches[0].clientX - x0; if (Math.abs(x) > 44 && Math.abs(e.changedTouches[0].clientY - y0) < 60) git(i + (x < 0 ? 1 : -1)); x0 = null; }); // yana kaydırınca adım değişir
  d.addEventListener('close', () => bitince?.()); d.append(h('header', {}, dug('arrow-left', 'Geri', () => d.close()), h('h1', {}, k.t), h('span.grow'), dug('x', 'Kapat', () => { document.querySelector('dialog.trh')?.close(); d.close(); })), cub, h('div.torta', {}, cep, film), h('div.tyaz', { 'aria-live': 'polite' }, bas, alt), h('footer.tayak', {}, geriB, ileri)); git(0, true);
}
