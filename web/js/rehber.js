// Resimli kullanım rehberi (bilgisayar ana sayfası). Resimleri ve işaretlerin yerini scripts/rehber.mjs programın kendisinden çeker: web/rehber/<konu>-<sıra>.webp ve rehberyer.js
import { h, icon, btn, iconBtn } from './ui.js';
import YER from './rehberyer.js';

// t: konu, a: kartın altındaki yazı, c: "Şimdi dene" düğmesinin komutu, s: adımlar [başlık, açıklama]
export const KONU = [
  { id: 'tanit', t: "MarsPDF'i tanı", a: 'Beş resimde neler yapabileceğini gör', buyuk: 1, kapak: 4, s: [
    ["PDF'in yazısını yerinde değiştir", 'Yazıya tıkla ve yaz. Yazı tipi, boyutu ve satır düzeni korunur.'],
    ["Word'e, Excel'e, PowerPoint'e çevir", 'Yazılar yazı, tablolar tablo olarak gelir. Word, Excel ve resimlerden PDF de yapabilirsin.'],
    ['İşaretle, not bırak, imzala', 'Vurgula, kaşe bas, imzanı at. Karşındaki kişi belgeyi hangi programla açarsa açsın görür.'],
    ['Telefonunla tara, bilgisayarında aç', 'Telefonu bir kez QR kodla bağla. Taradığın belgeyi sen gönderince burada açılır, hesap gerekmez.'],
    ['Aradığın düğmeyi yazarak bul', 'F1 tuşuna bas ve ne yapmak istediğini yaz. Bütün işlemler tek kutudan bulunur.'],
  ] },
  { id: 'ac', t: 'PDF açma ve okuma', c: 'open', kapak: 3, s: [
    ['"PDF aç"a tıkla', 'Dosyayı pencerenin üstüne sürükleyip bırakman da yeter.'],
    ['Sayfalar arasında gez', 'Soldaki küçük resimlere tıkla. Her belge üstte kendi sekmesinde durur.'],
    ['Ctrl+F ile yazı ara', 'Bulunan yerler sayfada işaretlenir, oklarla sonrakine geçersin.'],
  ] },
  { id: 'yazi', t: "PDF'teki yazıyı değiştirme", c: 'edit', kapak: 2, s: [
    ['"Düzenle" sekmesinde "Metni değiştir"e tıkla', 'Değiştirilebilen yazıların çevresinde kesik çizgi çıkar.'],
    ['Değiştireceğin yazıya tıkla ve yaz', 'Yazı tipini, boyutunu ve rengini üstteki çubuktan değiştirebilirsin.'],
    ['Ctrl+S ile kaydet', 'Aslı kalsın istersen "Farklı kaydet"i seç.'],
  ] },
  { id: 'imza', t: 'Belgeyi imzalama', c: 'sign', kapak: 3, s: [
    ['"Koru ve imzala" sekmesinde "İmza at"a tıkla', ''],
    ['İmzanı çiz, yaz ya da fotoğrafını yükle', 'İmzan saklanır, sonraki belgede hazır gelir.'],
    ['Sayfada yerine koy', 'Sürükleyerek taşı, köşesinden büyütüp küçült.'],
  ] },
  { id: 'birlestir', t: "PDF'leri birleştirme", c: 'merge', kapak: 2, s: [
    ['Ana sayfada "Birleştir"e tıkla ve dosyaları seç', 'PDF, Word, Excel ve resimler karışık olabilir.'],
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
  { id: 'telefon', t: 'Telefonla tarayıp bilgisayara gönderme', kapak: 2, s: [
    ['Ana sayfada "Telefonu bağla"ya tıkla', 'Çıkan QR kodu telefonunun kamerasıyla okut. Bunu yalnızca bir kez yaparsın.'],
    ['Telefonda "Tara"ya dokun', 'Telefonu kâğıdın üstünde tut. Kâğıdı kendisi bulup çeker.'],
    ['"Bilgisayara gönder"i seç', 'Belge birkaç saniye içinde bilgisayarında açılır.'],
  ] },
  { id: 'ocr', t: 'Taranmış yazıyı seçilebilir yapma', c: 'ocr', kapak: 3, s: [
    ['"Dönüştür" sekmesinde "Yazıyı tanı"ya tıkla', ''],
    ['Belgenin dilini seç', 'Tanıma bu bilgisayarda yapılır, belge internete gitmez.'],
    ['Artık yazıyı seç, ara, kopyala', 'Sayfanın görünüşü değişmez.'],
  ] },
];
const yol = (id, n) => `rehber/${id}-${n}.webp`;
export const kapakResmi = k => h('img', { src: yol(k.id, k.kapak || 1), alt: '', loading: 'lazy', decoding: 'async', width: 1120, height: 700 });

export function rehber(id) {
  document.querySelector('dialog.rhb')?.close(); let k, n = 0; const d = h('dialog.dlg.rhb', { 'aria-label': 'Resimli rehber' }), kapat = () => d.close();
  const resim = h('img', { alt: '' }), isaret = h('i.isaret'), sahne = h('div.rsahne', {}, h('div.rcer', {}, resim, isaret)), adimlar = h('ol.radim'), baslik = h('h2'), geri = iconBtn('chevron-left', 'Önceki resim', () => git(n - 1)), ileri = iconBtn('chevron-right', 'Sonraki resim', () => git(n + 1)), sayac = h('span.muted'), alt = h('div.ralt');
  const git = i => { if (i < 0 || i >= k.s.length) return; n = i; const [t, p] = k.s[n], y = YER[`${k.id}-${n + 1}`]; resim.src = yol(k.id, n + 1); resim.alt = `${t}. ${p}`; isaret.hidden = !y; if (y) { Object.assign(isaret.style, { left: y[0] + '%', top: y[1] + '%', width: y[2] + '%', height: y[3] + '%' }); isaret.style.animation = 'none'; void isaret.offsetWidth; isaret.style.animation = ''; }
    adimlar.querySelectorAll('button').forEach((b, j) => { b.classList.toggle('on', j === n); j === n ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'); }); geri.disabled = !n; ileri.disabled = n === k.s.length - 1; sayac.textContent = `${n + 1} / ${k.s.length}`; if (k.s[n + 1]) new Image().src = yol(k.id, n + 2); };
  const sec = x => { k = x; baslik.textContent = k.t; adimlar.replaceChildren(...k.s.map(([t, p], i) => h('li', {}, h('button', { type: 'button', onclick: () => git(i) }, h('i', {}, i + 1), h('span', {}, h('b', {}, t), p && h('small', {}, p)))))); const s = KONU[(KONU.indexOf(k) + 1) % KONU.length];
    alt.replaceChildren(...[k.c && btn('play', 'Şimdi dene', () => { kapat(); import('./yardim.js').then(m => m.calistir(k.c)); }, 'primary'), btn('', `Sıradaki: ${s.t}`, () => sec(s))].filter(Boolean)); git(0); };
  d.append(h('header', {}, baslik, iconBtn('x', 'Kapat', kapat)), h('div.rgov', {}, h('div.rsol', {}, sahne, h('div.rdugme', {}, geri, sayac, ileri)), h('div.rsag', {}, adimlar, alt)));
  d.onclick = e => { if (e.target === d) kapat(); }; d.addEventListener('close', () => d.remove()); d.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'ArrowRight') git(n + 1); else if (e.key === 'ArrowLeft') git(n - 1); }); document.body.append(d); d.showModal(); sec(KONU.find(x => x.id === id) || KONU[0]); d.querySelector('.radim button').focus({ focusVisible: false });
}
