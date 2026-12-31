// Bilgisayarın ana sayfası: karşılama ve tanıtım, hızlı işlemler, son açılanlar, Drive belgeleri, sürüm alanı resimli ve videolu rehber (telefonunki tel.js'te).
// Sayfa bir kez kurulur; main.js'in home() işlevi yalnızca değişen bölümleri yeniler, resimler ve kaydırma yeri korunur.
import { h, icon, btn, native } from './ui.js';
import { MAIL, MAKER, SOURCE, WEB_URL } from './config.js';
import { kart } from './guncelle.js';
import { KONU, rehber, kapakResmi, sure } from './rehber.js';
import { yazi } from './logo.js';

let S = null; const TANIT = 'tanitim', acik = () => localStorage[TANIT] !== '0', dis = (u, t) => h('a', { href: u, target: '_blank', rel: 'noopener' }, t), yardim = () => import('./yardim.js');
const cizim = s => { const t = document.createElement('template'); t.innerHTML = s; return t.content.firstElementChild; };
// logodaki kum tepeleri ve ay; sağda yüksek, yazının durduğu solda alçak
const AY = '<svg class="ay" viewBox="0 0 620 200" width="620" height="200" aria-hidden="true"><g fill="#ffd0ba"><circle cx="436" cy="74" r="25"/><g class="yil" opacity=".75"><circle cx="124" cy="46" r="1.8"/><circle cx="256" cy="96" r="1.4"/><circle cx="318" cy="38" r="2.2"/><circle cx="500" cy="34" r="1.6"/><circle cx="572" cy="112" r="2"/></g></g></svg>';
const TEPE = '<svg class="tepe" viewBox="0 0 1240 300" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><path d="M0 292c170-8 300-30 452-66s236-82 372-74 196 52 296 30 96-38 120-48V300H0Z" fill="#f0704a"/><path d="M0 298c210-6 366-28 520-54s254-44 376-24 220 22 344-42V300H0Z" fill="#d9492b"/><path d="M120 300c220-10 400-34 560-34s250 26 360 14 160-34 200-50v70Z" fill="#b8361d"/></svg>';

function karsilama() {
  if (!acik()) return h('div.kars.yok');
  const kapat = h('button.kivrik', { type: 'button', title: 'Tanıtımı kapat', 'aria-label': 'Tanıtımı kapat', onclick: () => { localStorage[TANIT] = '0'; yenile(); } }, icon('x', 16));
  return h('section.kars', { 'aria-label': 'MarsPDF tanıtımı' }, h('div.gok', {}, cizim(TEPE), cizim(AY)), kapat, h('div.soz', {}, h('h1', {}, "PDF'ini aç, düzenle, imzala, dönüştür"), h('p', {}, 'MarsPDF ücretsiz ve açık kaynak bir PDF programı. Belgelerin bu bilgisayarda açılır ve işlenir. Sayfa sınırı, filigran ve reklam yok.'),
    h('div.row', {}, h('button.acikd', { type: 'button', onclick: () => rehber('tanit') }, icon('play', 16), h('span', {}, "MarsPDF'i tanı"), sure(KONU[0]) && h('small', {}, sure(KONU[0]))), h('button.acikd.sade', { type: 'button', onclick: () => S.rehber.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, icon('graduation-cap', 17), h('span', {}, 'Nasıl kullanılır?')))));
}
function rehberBolumu() {
  const kk = k => h('button.rk' + (k.buyuk ? '.buyuk' : ''), { type: 'button', onclick: () => rehber(k.id) }, h('span.rr', {}, kapakResmi(k), sure(k) && h('span.rs', { 'aria-label': `Video ${sure(k)}` }, icon('play', 12), sure(k))), h('span.ry', {}, h('b', {}, k.t), h('small', {}, k.a || `${k.s.length} adım`)));
  return h('section.reh', {}, h('div.shead', {}, h('h2', {}, 'Nasıl kullanılır?'), h('span.muted', {}, 'Bir konu seç, kısa videosunu izle ya da adım adım resimlerini gör.')), h('div.rgrid', {}, KONU.map(kk)));
}
function yardimKarti() {
  const q = h('input', { type: 'search', placeholder: 'Örneğin: imza, tablo, parola', 'aria-label': 'Nasıl yapılır, yardımda ara' }), is = (ic, t, fn) => h('button', { type: 'button', onclick: fn }, icon(ic, 17), h('span', {}, t));
  return h('section.kutu.yrd', {}, h('h2', {}, 'Nasıl yapılır?'), h('form', { onsubmit: async e => { e.preventDefault(); (await yardim()).yardimAra(q.value.trim()); } }, q, h('button.ibtn', { type: 'submit', title: 'Yardımda ara', 'aria-label': 'Yardımda ara' }, icon('search', 18))),
    is('book-open-text', 'Kullanım kılavuzu', async () => (await yardim()).help()), is('keyboard', 'Klavye kısayolları', async () => (await yardim()).help('keys')), is('layout-grid', 'Bütün araçlar', async () => (await yardim()).help('tools')), is('send', 'Bize yaz', async () => (await yardim()).feedback()));
}
const altlik = () => h('footer.altlik', {}, yazi(11), h('span', {}, `Ücretsiz ve açık kaynak. ${MAKER} tarafından yapıldı.`), h('span.grow'), !acik() && h('button.link', { type: 'button', onclick: () => { delete localStorage[TANIT]; yenile(); S.kok.scrollTo({ top: 0, behavior: 'smooth' }); } }, 'Tanıtımı göster'), dis(new URL('..', WEB_URL).href, 'İnternet sitesi'), SOURCE && dis(SOURCE, 'Kaynak kod'), h('a', { href: 'mailto:' + MAIL, target: '_blank', rel: 'noopener' }, MAIL));

const koy = (ad, yeni) => { S[ad].replaceWith(yeni); S[ad] = yeni; }, yenile = () => { koy('kars', karsilama()); koy('alt', altlik()); S.sayfa.classList.toggle('kisa', !acik()); };
export function ciz(kok, v) { // v: { eylem, gorev, son, drive } main.js'in hazırladığı bölümler
  if (!S || !kok.contains(S.sayfa)) {
    S = { kok, kars: karsilama(), eylem: v.eylem, gorev: v.gorev, son: v.son, drive: v.drive, surum: native ? kart(() => yardim().then(m => m.help('news'))) : '', rehber: rehberBolumu(), alt: altlik() };
    S.sayfa = h('div.ana' + (acik() ? '' : '.kisa'), {}, S.kars, S.eylem, h('div.iki', {}, h('div.sol', {}, S.gorev, S.son, S.drive), h('aside.yan', {}, S.surum, yardimKarti())), S.rehber, S.alt); kok.replaceChildren(S.sayfa); return;
  }
  for (const ad of ['eylem', 'gorev', 'son', 'drive']) koy(ad, v[ad]);
}

// ---------- son açılanlar: ilk sayfalarının küçük resmiyle ----------
let kapaklar = null, cizen = false, sonAcik = false; const oku = () => { try { return JSON.parse(localStorage.kapaklar) || {}; } catch { return {}; } }, KUTU = new Map(), klasorAdi = p => p.split(/[\\/]/).slice(-2, -1)[0] || p;
const kapakKoy = (k, r) => { const v = kapaklar[r.path]; k.replaceChildren(v?.r ? h('img', { src: v.r, alt: '' }) : v?.k ? icon('lock', 30) : icon('file-text', 34)); };
export const kapaklariUnut = () => { kapaklar = {}; delete localStorage.kapaklar; };
export function sonlar(l, is) { // l: [{ path, name, zaman }], is: { ac, klasor, kapak }
  kapaklar ||= oku(); KUTU.clear(); if (!l.length) return h('section.acilan', {}, h('div.shead', {}, h('h2', {}, 'Bu bilgisayarda son açılanlar')), h('div.birak', {}, icon('file-down', 26), h('span', {}, h('b', {}, 'Açtığın belgeler burada durur'), h('small', {}, "Başlamak için bir PDF'i bu pencereye sürükleyip bırakabilirsin."))));
  const kart = r => { const k = h('span.akp'); KUTU.set(r.path, k); kapakKoy(k, r); return h('li', {}, h('button.akart', { type: 'button', title: r.path, onclick: () => is.ac(r) }, k, h('span.fn', {}, h('b', {}, r.name.replace(/\.pdf$/i, '')), h('small', {}, klasorAdi(r.path)))), h('button.ibtn', { type: 'button', title: 'Klasörünü aç', 'aria-label': 'Klasörünü aç', onclick: () => is.klasor(r) }, icon('folder-open', 18))); };
  const ul = h('ul.acl' + (sonAcik ? '.acik' : ''), {}, l.map(kart)), hepsi = l.length > 4 && h('button.link.hepsi', { type: 'button', onclick: () => { sonAcik = !sonAcik; ul.classList.toggle('acik', sonAcik); hepsi.textContent = sonAcik ? 'Daha az göster' : `Tümü (${l.length})`; } }, sonAcik ? 'Daha az göster' : `Tümü (${l.length})`);
  clearTimeout(sonlar.t); sonlar.t = setTimeout(() => kapakCiz(l, is.kapak), 900); return h('section.acilan', {}, h('div.shead', {}, h('h2', {}, 'Bu bilgisayarda son açılanlar'), h('span.grow'), hepsi), ul);
}
async function kapakCiz(l, kapak) { // küçük resimler boş zamanda, sırayla üretilir ve yalnızca bu bilgisayarda saklanır
  if (cizen) return; cizen = true; let yeni = false; try {
    for (const r of l) { const v = kapaklar[r.path]; if (v && v.z === r.zaman) continue; const b = await native.recentBytes(r.path).catch(() => null), k = b ? await kapak(new Uint8Array(b), 240, 340) : {}; kapaklar[r.path] = { z: r.zaman, k: k.kilit || 0, r: k.kucuk ? await new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(k.kucuk); }) : '' }; yeni = true; const yer = KUTU.get(r.path); if (yer) kapakKoy(yer, r); }
    for (const p of Object.keys(kapaklar)) if (!l.some(r => r.path === p)) { delete kapaklar[p]; yeni = true; } if (yeni) localStorage.kapaklar = JSON.stringify(kapaklar);
  } catch (e) { console.warn('küçük resim', e); } finally { cizen = false; }
}
