// Telefon uygulamasının kabuğu: alt gezinme çubuğu, Ana sayfa, Belgeler, Araçlar ve Ayarlar ekranları
import * as IA from './icerikara.js';
import { katla } from './adoner.js';
import { $, h, icon, iconBtn, ask, toast, pickFiles, fmtSize, pdfName, yaprak, satir, indir, DIL, dl } from './ui.js';
import { B, bul, resim, icerik, degis, sil, copten, klasorEkle, klasorAd, klasorSil, tasi, yer, COP_GUN } from './belgelik.js';
import * as YD from './yedek.js';
import * as KL from './kilit.js';
import * as G from './geri.js';
import { cloud } from './cloud.js';
import { CMD } from './commands.js';
import { KAT, YAP } from './telkat.js';
import { LANGS } from './ocr.js';
import { WEB_URL, VERSION } from './config.js';
import * as TA from './telaktar.js';
import { logo as logolu } from './logo.js';
import { ipucu, kapat as ipucuKapat } from './ipucu.js';

let A, nav, ustunde = 0; // A: main.js'in verdiği işler
const S = { ekran: 'ana', klasor: null, ara: null, sec: null, tur: 'hepsi', sira: localStorage.telSira || 'tarih', gor: localStorage.telGor || 'liste' };
const EKRAN = [['ana', 'house', 'Ana sayfa'], ['belgeler', 'folder', 'Belgeler'], null, ['araclar', 'layout-grid', 'Araçlar'], ['ayarlar', 'settings', 'Ayarlar']];
const kucukHarf = t => t.toLocaleLowerCase('tr'), uygulama = () => matchMedia('(display-mode:standalone)').matches || navigator.standalone === true;

export function kur(a) {
  A = a; nav = h('nav.altnav', { 'aria-label': 'Ana menü' }); document.body.append(nav); B.degisti = () => { if (!ustunde++) queueMicrotask(() => { ustunde = 0; yenile(); }); YD.esitle(); };
  parmakIzle(); addEventListener('kurulabilir', yenile); addEventListener('appinstalled', () => { globalThis.kurulum = null; toast('MarsPDF yüklendi. Uygulamalarının arasında bulabilirsin.'); yenile(); });
  const vv = globalThis.visualViewport; if (vv) { const boy = () => { document.documentElement.style.setProperty('--boy', Math.round(vv.height) + 'px'); document.body.classList.toggle('klavye', screen.height - vv.height > 260 && innerWidth < innerHeight * 1.4 && /INPUT|TEXTAREA/.test(document.activeElement?.tagName) || !!document.activeElement?.isContentEditable); if (vv.offsetTop) scrollTo(0, 0); }; vv.addEventListener('resize', boy); boy(); }
}
export const gorunur = v => { if (v && nav.hidden) basik = 0; nav.hidden = !v; if (!v) ipucuKapat(); }; // belge ya da tarama açıkken çubuk gizlenir

// ---------- ekranlar arası geçiş ----------
const temizle = () => { for (const k of ['sekme', 'klasor', 'ara', 'sec']) G.kapandi(k); Object.assign(S, { klasor: null, ara: null, sec: null }); };
export function git(ekran) { ipucuKapat(); const ayni = S.ekran === ekran && !S.klasor && S.ara == null && !S.sec; temizle(); S.ekran = ekran; if (ekran !== 'ana') G.ac('sekme', () => { S.ekran = 'ana'; ciz(); }); ciz(); if (ayni) $('#home .govde')?.scrollTo({ top: 0, behavior: 'smooth' }); }
const klasoreGir = k => { S.klasor = k.id; G.ac('klasor', () => { S.klasor = null; ciz(); }); ciz(); };
const araAc = () => { const evden = S.ekran === 'ana'; if (evden) { ipucuKapat(); temizle(); S.ekran = 'belgeler'; } else if (S.ekran !== 'belgeler') git('belgeler'); S.ara = ''; G.ac('ara', () => { S.ara = null; S.icerik = null; if (evden) S.ekran = 'ana'; ciz(); }); /* ana sayfadan arandıysa geri doğrudan ana sayfaya döner */ ciz(); $('#home .arakutu input')?.focus(); IA.dizinle(() => icerikAra()); };
const secAc = id => { if (S.ekran === 'ana') git('belgeler'); S.sec = new Set(id ? [id] : []); G.ac('sec', () => { S.sec = null; ciz(); }); ciz(); };
const secKapat = () => { S.sec = null; G.kapandi('sec'); ciz(); };
export const ekran = () => S.ekran;
export function yenile() { if (!nav || nav.hidden) return; if (basik) { borc = 1; return; } ciz(true); }
// Arkadan gelen yenileme, parmak ekrandayken ve liste kayarken bekler: yoksa parmağın altındaki düğme değişir, dokunuş boşa gider, kaydırma durur
let basik = 0, borc = 0, birakZ; const birak = ms => { clearTimeout(birakZ); birakZ = setTimeout(() => { basik = 0; if (borc) yenile(); }, ms); };
function parmakIzle() {
  const dinle = (ad, fn, k = globalThis) => k.addEventListener(ad, fn, { capture: true, passive: true });
  dinle('pointerdown', () => { basik = 1; birak(5000); }); dinle('pointerup', () => birak(150)); dinle('pointercancel', () => birak(400)); // kaydırma başlayınca tarayıcı parmağı kendisi izler, "pointercancel" gelir
  dinle('scroll', () => { if (basik) birak(400); }, $('#home')); dinle('click', () => { if (basik) { basik = 0; birak(0); } });
}

function ciz(ayniYer) {
  borc = 0;  const ev = $('#home'), once = ev.querySelector('.govde'), y = ayniYer && once ? once.scrollTop : 0, odak = document.activeElement?.closest?.('.arakutu') && document.activeElement, bas = odak?.selectionStart;
  ev.replaceChildren(...{ ana, belgeler, araclar, ayarlar }[S.ekran]()); const g = ev.querySelector('.govde'); if (y) g.scrollTop = y; else if (!ayniYer) g.classList.add('gir');
  if (odak) { const i = ev.querySelector('.arakutu input'); i?.focus(); i?.setSelectionRange(bas, bas); } g.addEventListener('scroll', () => ev.classList.toggle('kaydi', g.scrollTop > 4), { passive: true }); ev.classList.toggle('kaydi', g.scrollTop > 4); cubuk(); if (S.ekran === 'ana') ipucu('ana', () => nav.querySelector('.tara i')); else if (S.ekran === 'belgeler' && B.belge.length > 2 && !S.sec && S.ara == null) ipucu('belgeler', () => ev.querySelector('.belge'));
}
function cubuk() {
  nav.classList.toggle('secimde', !!S.sec); if (S.sec) { const l = [...S.sec].map(bul).filter(Boolean), n = l.length, d = (ic, ad, fn, on = n > 0) => h('button', { type: 'button', disabled: !on, onclick: fn }, icon(ic, 23), h('span', {}, ad)); return nav.replaceChildren(d('share-2', 'Paylaş', () => paylasCok(l)), d('combine', 'Birleştir', () => birlestir(l), n > 1), d('folder-input', 'Taşı', () => tasiSor(l)), d('download', 'Kaydet', () => kaydetCok(l)), d('trash-2', 'Sil', () => silSor(l))); }
  nav.replaceChildren(...EKRAN.map(e => e ? h('button' + (S.ekran === e[0] ? '.on' : ''), { type: 'button', 'aria-current': S.ekran === e[0] ? 'page' : null, onclick: () => git(e[0]) }, h('i', {}, icon(e[1], 23)), h('span', {}, e[2])) : h('button.tara', { type: 'button', 'aria-label': 'Tara', onclick: () => A.tara({ camera: true }) }, h('i', {}, icon('camera', 28)), h('span', {}, 'Tara'))));
}

// ---------- ortak parçalar ----------
const dug = (ic, ad, fn, cls) => { const b = iconBtn(ic, ad, fn, cls); b.replaceChildren(icon(ic, 23)); return b; };
const ust = ({ sol, baslik, logo }, ...sag) => h('header.ustbar', {}, sol, h('h1' + (logo ? '.lg' : ''), {}, logo ? logolu(32, 16) : baslik), h('span.grow'), sag);
const govde = (...k) => h('div.govde', {}, ...k), bolum = (ad, ...sag) => h('div.bolum', {}, h('h2', {}, ad), h('span.grow'), sag);
const GUN = 864e5; export function gun(t) { const d = new Date(t), s = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }), b = new Date(); b.setHours(0, 0, 0, 0); return t >= +b ? `Bugün ${s}` : t >= b - GUN ? `Dün ${s}` : d.toLocaleDateString('tr-TR', d.getFullYear() === b.getFullYear() ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short', year: 'numeric' }); }
const bilgi = (b, kisa) => [gun(b.zaman), b.n && `${b.n} sayfa`, !kisa && fmtSize(b.boy)].filter(Boolean).map(x => x.replace(/ /g, '\u00a0')).join(' · '); // satır yalnızca noktalardan bölünür
const durum = b => b.pc?.d === 'sira' && !b.pc.sessiz ? TA.durum(b) : A.okunan() === b.id ? ['scan-text', 'Yazılar tanınıyor'] : TA.durum(b) || (b.gonder ? ['cloud-upload', 'Gönderilmeyi bekliyor'] : b.bulut ? ['cloud', 'Drive\'da'] : null);
function kapak(b) { const u = resim(b); return h('span.kapak' + (u ? '' : '.bos'), {}, u ? h('img', { src: u, alt: '', loading: 'lazy', draggable: false }) : icon(b.kilit ? 'lock' : 'file-text', 26)); }
const yazi = (b, kisa) => { const d = durum(b); return h('span.bb', {}, h('b', {}, b.ad), h('small', {}, bilgi(b, kisa)), d && h('small.dur', {}, icon(d[0], 13), d[1])); };
export function basili(e, fn) { // basılı tutma
  let t, x, y; const dur = () => clearTimeout(t); e.addEventListener('pointerdown', q => { if (q.button) return; x = q.clientX; y = q.clientY; dur(); t = setTimeout(() => { navigator.vibrate?.(18); const kes = q => { q.stopImmediatePropagation(); q.preventDefault(); }, birak = () => setTimeout(() => { removeEventListener('click', kes, true); for (const k of ['pointerup', 'pointercancel']) removeEventListener(k, birak, true); }, 90); addEventListener('click', kes, true); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, birak, true); fn(); }, 460); }); e.addEventListener('pointermove', q => { if (Math.hypot(q.clientX - x, q.clientY - y) > 10) dur(); }); // liste yeniden çizilse de parmak kalkınca gelen dokunma belgeyi açmaz
  for (const k of ['pointerup', 'pointercancel', 'pointerleave']) e.addEventListener(k, dur); e.addEventListener('contextmenu', q => q.preventDefault()); return e;
}

// ---------- Ana sayfa ----------
function ana() {
  const son = B.belge.slice(0, 8), Y = A.yarim(), kal = kaldigin(), hizli = [['folder-open', 'PDF aç', A.dosyaAc], ['images', 'Galeriden', A.galeriden], ['id-card', 'Kimlik tara', () => A.tara({ camera: true, tur: 'kimlik' })], ['combine', 'Birleştir', () => birlestir([])]];
  return [ust({ logo: true, baslik: 'MarsPDF' }, dug(TA.pcler().length ? 'monitor' : 'scan-qr-code', TA.pcler().length ? 'Bilgisayarım' : 'Bilgisayara bağlan', () => TA.bilgisayar(), TA.bagliMi() ? 'acikpc' : '')), govde(h('button.aramak', { type: 'button', onclick: araAc }, icon('search', 21), 'Belgelerinde ara'), kurKarti(),
    A.imzaSay() > 0 && h('button.imbek', { type: 'button', onclick: () => A.arac('istekler') }, icon('file-signature', 24), h('span', {}, h('b', {}, 'İmza istekleri'), h('small', {}, `${A.imzaSay()} belge imza bekliyor`)), icon('chevron-right', 20)),
    Y && h('section.yarim', {}, Y.resim ? h('img', { src: Y.resim, alt: '' }) : icon('scan-line', 26), h('div', {}, h('b', {}, 'Yarım kalan tarama'), h('small', {}, `${Y.n} sayfa bekliyor`), h('div.row', {}, h('button.btn.primary.sm', { type: 'button', onclick: () => A.tara() }, 'Devam et'), h('button.btn.sm', { type: 'button', onclick: () => A.tara({ hemen: true }) }, 'PDF yap'), h('button.btn.sm.duz', { type: 'button', onclick: A.yarimSil }, 'Sil')))),
    kal && h('section.kal', {}, h('button.kalk', { type: 'button', 'aria-label': `${kal.b.ad} belgesine devam et`, onclick: () => A.ac(kal.b, { git: kal.s }) }, kapak(kal.b), h('span', {}, h('small', {}, 'Kaldığın yer'), h('b', {}, kal.b.ad), h('small', {}, `${kal.s + 1}. sayfa / ${kal.n}`)), h('i.btn.primary', {}, 'Devam et'))),
    h('div.hizli', {}, hizli.map(([ic, ad, fn]) => h('button', { type: 'button', onclick: fn }, h('i', {}, icon(ic, 24)), h('span', {}, ad)))),
    h('button.nasil', { type: 'button', onclick: async () => (await import('./telrehber.js')).ac() }, h('img', { src: 'icon.svg', alt: '', width: 60, height: 60 }), h('span', {}, h('b', {}, 'Nasıl kullanılır?'), h('small', {}, 'Resimli, kısa anlatım')), icon('chevron-right', 24)),
    bolum('Son belgeler', B.belge.length > 8 && h('button.tumu', { type: 'button', onclick: () => git('belgeler') }, 'Tümü')), son.length ? h('div.sonlar', {}, son.map(b => belge(b, true))) : bosluk('file-scan', 'Henüz belge yok', 'Ortadaki kameraya dokun ve telefonu kâğıdın üstünde tut. MarsPDF belgeyi kendisi bulup çeker.', h('button.btn.duz', { type: 'button', onclick: YD.geriAl }, icon('history', 18), h('span', {}, 'Yedekten geri al'))), B.belge.length > 2 ? YD.kart() || pcKarti() : pcKarti() || YD.kart())];
}
const bosluk = (ic, bas, alt, ...k) => h('div.bosluk', {}, h('i', {}, icon(ic, 34)), h('b', {}, bas), h('p', {}, alt), ...k);
const kaldigin = () => { let l = []; try { l = JSON.parse(localStorage.telKal || '[]'); } catch { /* bozuksa gösterilmez */ } for (const [id, s, n, t] of l) { const b = bul(id); if (b && n > 1 && s > 0 && Date.now() - t < 30 * GUN) return { b, s: Math.min(s, n - 1), n }; } return null; }; // en son okunan, ilk sayfası geçilmiş belge
export function kalYaz(id, s, n) { if (!id) return; let l = []; try { l = JSON.parse(localStorage.telKal || '[]'); } catch { /* baştan başlar */ } l = l.filter(x => x[0] !== id); l.unshift([id, s, n, Date.now()]); localStorage.telKal = JSON.stringify(l.slice(0, 60)); }
const ARA = [['1', '1 saniye'], ['2', '2 saniye'], ['3', '3 saniye'], ['5', '5 saniye'], ['8', '8 saniye']]; // iki otomatik çekim arasında kâğıdı değiştirme süresi
function kurKarti() { // tarayıcıda açıldıysa uygulama olarak yüklemeyi önerir
  if (uygulama() || localStorage.kurGec === '1') return null; const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.standalone === false; if (!globalThis.kurulum && !ios) return null;
  return h('section.kurk', {}, h('img', { src: 'icon.svg', alt: '' }), h('div', {}, h('b', {}, 'Uygulama olarak yükle'), h('small', {}, ios ? 'Paylaş düğmesine, sonra "Ana Ekrana Ekle"ye dokun. Tam ekran açılır, internetsiz de çalışır.' : 'Tam ekran ve internetsiz açılır. WhatsApp\'ta ya da e-postada bir PDF\'i paylaşırken listede MarsPDF de çıkar.'), h('div.row', {}, !ios && h('button.btn.primary.sm', { type: 'button', onclick: yukle }, 'Yükle'), h('button.btn.sm.duz', { type: 'button', onclick: () => { localStorage.kurGec = '1'; ciz(true); } }, 'Şimdi değil'))));
}
function pcKarti() { // henüz hiçbir yolla bağlanılmadıysa bir kez önerir; Google izni bitip yenilenemediyse bekleyenleri söyler
  if (cloud.configured && cloud.known && !cloud.signedIn) { const n = B.belge.filter(b => b.gonder).length; return !n || !navigator.onLine ? null : h('section.kurk.gk', {}, icon('monitor-smartphone', 30), h('div', {}, h('b', {}, `${n} belge gönderilmeyi bekliyor`), h('small', {}, 'Google oturumunun süresi doldu. Yenileyince kendiliğinden gider.'), h('div.row', {}, h('button.btn.gbtn.sm', { type: 'button', onclick: A.giris }, h('img', { src: 'google.svg', alt: '' }), 'Oturumu yenile')))); }
  if (cloud.known || TA.pcler().length || localStorage.gGec === '1') return null;
  return h('section.kurk.gk', {}, icon('monitor-smartphone', 30), h('div', {}, h('b', {}, 'Taradıklarını bilgisayarına gönder'), h('small', {}, 'Bilgisayarındaki MarsPDF\'te "Telefonu bağla"ya tıkla, çıkan QR kodu okut. Google hesabı ve aynı Wi-Fi gerekmez.'), h('div.row', {}, h('button.btn.primary.sm', { type: 'button', onclick: () => TA.okut() }, 'Kodu okut'), cloud.configured && h('button.btn.gbtn.sm', { type: 'button', onclick: A.giris }, h('img', { src: 'google.svg', alt: '' }), 'Google ile bağla'), h('button.btn.sm.duz', { type: 'button', onclick: () => { localStorage.gGec = '1'; ciz(true); } }, 'Şimdi değil'))));
}
async function yukle() { const k = globalThis.kurulum; if (!k) return toast('Tarayıcının menüsünden "Ana ekrana ekle"yi seç.', { ms: 8000 }); k.prompt(); await k.userChoice.catch(() => {}); globalThis.kurulum = null; ciz(true); }

// ---------- Belgeler ----------
function liste() {
  const q = S.ara == null ? '' : kucukHarf(S.ara.trim()), sz = { ad: (a, b) => a.ad.localeCompare(b.ad, 'tr', { numeric: true }), boy: (a, b) => b.boy - a.boy, tarih: (a, b) => b.zaman - a.zaman }[S.sira];
  const adi = b => { const a = katla(b.ad); return katla(q).split(/\s+/).every(w => a.includes(w)); }; return B.belge.filter(b => (q ? adi(b) || S.icerik?.has(b.id) : (b.klasor || null) === S.klasor || S.tur !== 'hepsi' && !S.klasor) && (S.tur === 'hepsi' || (S.tur === 'tarama' ? b.tur === 'tarama' : b.tur !== 'tarama'))).sort(q ? (a, b) => adi(b) - adi(a) || sz(a, b) : sz);
}
let arasi = 0; async function icerikAra() { const q = S.ara || '', n = ++arasi; if (q.trim().length < 2) { if (S.icerik) { S.icerik = null; ciz(true); } return; } const m = await IA.ara(q).catch(e => { console.warn(e); return null; }); if (n !== arasi || S.ara !== q) return; S.icerik = m; ciz(true); }
function belgeler() {
  const l = liste(), K = S.klasor && B.klasor.find(k => k.id === S.klasor), uzak = S.klasor ? [] : A.uzak().filter(f => !S.ara?.trim() || kucukHarf(f.name).includes(kucukHarf(S.ara.trim()))), kl = !S.klasor && S.ara == null && S.tur === 'hepsi' ? B.klasor : [], cip = (k, ad) => h('button' + (S.tur === k ? '.on' : ''), { type: 'button', 'aria-pressed': S.tur === k, onclick: () => { S.tur = k; ciz(); } }, ad);
  const bas = S.sec ? ust({ sol: dug('x', 'Seçimi bırak', secKapat), baslik: S.sec.size ? `${S.sec.size} belge seçildi` : 'Belge seç' }, h('button.metin', { type: 'button', onclick: () => { S.sec = S.sec.size === l.length ? new Set() : new Set(l.map(b => b.id)); ciz(true); } }, S.sec.size === l.length && l.length ? 'Hiçbiri' : 'Hepsi'))
    : S.ara != null ? h('header.ustbar.arakutu', {}, dug('arrow-left', 'Aramayı kapat', G.geri), h('input', { type: 'search', placeholder: 'Adında ve içinde ara', 'aria-label': 'Belgelerin adında ve içinde ara', value: S.ara, enterKeyHint: 'search', oninput: e => { S.ara = e.target.value; ciz(true); icerikAra(); } }), S.ara && dug('x', 'Temizle', () => { S.ara = ''; S.icerik = null; ciz(); $('.arakutu input').focus(); }))
      : ust({ sol: K && dug('arrow-left', 'Geri', G.geri), baslik: K ? K.ad : 'Belgeler' }, dug('search', 'Belge ara', araAc), dug(S.gor === 'kutu' ? 'layout-list' : 'grid-2x2', S.gor === 'kutu' ? 'Liste görünümü' : 'Kutucuk görünümü', () => { S.gor = localStorage.telGor = S.gor === 'kutu' ? 'liste' : 'kutu'; ciz(true); }), dug('ellipsis-vertical', 'Diğer', () => listeMenusu(K)));
  const bosD = S.ara ? bosluk('search', IA.bekleyen() ? 'Henüz bulunamadı' : 'Eşleşen belge yok', IA.bekleyen() ? `${IA.bekleyen()} belgenin yazısı hâlâ hazırlanıyor, bitince sonuçlar burada çıkar.` : 'Başka bir sözle dene. Taranmış belgede arama için yazısının tanınmış olması gerekir.') : K ? bosluk('folder', 'Bu klasör boş', 'Belgeye basılı tut, sonra "Taşı"ya dokunup bu klasörü seç.') : bosluk('file-scan', S.tur === 'tarama' ? 'Henüz tarama yok' : 'Henüz belge yok', 'Tara ile kâğıt çekebilir ya da telefonundaki PDF\'leri buraya alabilirsin.', h('button.btn', { type: 'button', onclick: A.dosyaAc }, icon('folder-open', 18), h('span', {}, 'PDF aç')));
  return [bas, govde(S.ara == null && !S.klasor && h('div.cipler', { role: 'group', 'aria-label': 'Göster' }, cip('hepsi', 'Tümü'), cip('tarama', 'Taramalar'), cip('pdf', 'PDF\'ler')), kl.length ? h('div.klasorler', {}, kl.map(k => basili(h('button', { type: 'button', disabled: !!S.sec, onclick: () => klasoreGir(k) }, icon('folder', 24), h('span', {}, h('b', {}, k.ad), h('small', {}, `${B.belge.filter(b => b.klasor === k.id).length} belge`))), () => klasorSayfasi(k)))) : null,
    l.length || uzak.length ? h('div.belgeler' + (S.gor === 'kutu' ? '.kutu' : ''), {}, l.map(b => belge(b)), uzak.map(uzakBelge)) : !kl.length && bosD, A.bulutHata() && h('p.not', {}, A.bulutHata()))];
}
function belge(b, kisa) {
  const s = kisa ? null : S.sec, on = !!s?.has(b.id), p = S.ara && S.icerik?.get(b.id), isaretle = () => { on ? s.delete(b.id) : s.add(b.id); ciz(true); };
  return h('div.belge' + (on ? '.on' : ''), {}, basili(h('button.bac', { type: 'button', 'aria-label': s ? `${b.ad} seç` : `${b.ad} aç`, 'aria-pressed': s ? on : null, onclick: s ? isaretle : () => p ? A.ac(b, { ara: p.es, sayfa: p.s }) : A.ac(b) }, kapak(b), s && h('i.tik', {}, on && icon('check', 16)), p ? h('span.bb', {}, h('b', {}, b.ad), h('small.parca', {}, h('i', {}, `${p.s + 1}. sayfa${p.kac > 1 ? `, ${p.kac > 98 ? '99+' : p.kac} yerde` : ''}: `), p.once, h('mark', {}, p.es), p.sonra)) : yazi(b, kisa || S.gor === 'kutu')), () => s ? isaretle() : secAc(b.id)), !s && (kisa || S.gor !== 'kutu') && dug('share-2', `${b.ad} belgesini paylaş`, () => paylasCok([b]), 'pay'), !s && dug('ellipsis-vertical', `${b.ad} seçenekleri`, () => belgeSayfasi(b)));
}
const uzakBelge = f => h('div.belge.uzak', {}, h('button.bac', { type: 'button', disabled: !!S.sec, onclick: () => A.uzakAc(f) }, h('span.kapak.bos', {}, icon('cloud', 24)), h('span.bb', {}, h('b', {}, f.name.replace(/\.pdf$/i, '')), h('small', {}, `${gun(+new Date(f.modifiedTime))} · ${fmtSize(+f.size || 0)}`), h('small.dur', {}, icon('cloud', 13), 'Drive\'da, dokununca iner'))));
function listeMenusu(K) {
  const sec = (k, ad) => satir({ tarih: 'clock', ad: 'arrow-down-a-z', boy: 'database' }[k], ad, null, () => { S.sira = localStorage.telSira = k; y.kapat(); ciz(); }, S.sira === k ? 'secili' : ''); const y = yaprak({ baslik: K ? K.ad : 'Belgeler' }, sec('tarih', 'Yeniden eskiye'), sec('ad', 'Ada göre'), sec('boy', 'Boyuta göre'), h('hr'), satir('list-checks', 'Birden çok seç', null, () => { y.kapat(); secAc(); }), satir('folder-open', 'Telefondan PDF al', null, () => { y.kapat(); A.dosyaAc(); }), !K && satir('trash-2', 'Son silinenler', B.cop.length ? `${B.cop.length} belge` : null, () => { y.kapat(); YD.cop(); }),
    K ? [satir('pencil', 'Klasörün adını değiştir', null, () => { y.kapat(); klasorAdSor(K); }), satir('trash-2', 'Klasörü sil', 'İçindeki belgeler silinmez', () => { y.kapat(); klasorSilSor(K); }, 'danger')] : satir('folder-plus', 'Yeni klasör', null, () => { y.kapat(); yeniKlasor(); }));
}
const klasorSayfasi = k => { const y = yaprak({ baslik: k.ad }, satir('pencil', 'Adını değiştir', null, () => { y.kapat(); klasorAdSor(k); }), satir('trash-2', 'Sil', 'İçindeki belgeler silinmez', () => { y.kapat(); klasorSilSor(k); }, 'danger')); };
async function yeniKlasor() { const r = await ask({ title: 'Yeni klasör', fields: [{ key: 'n', label: 'Klasörün adı' }], ok: 'Oluştur', check: v => v.n.trim() ? null : 'Bir ad yaz.' }); return r ? klasorEkle(r.n) : null; }
const klasorAdSor = async k => { const r = await ask({ title: 'Klasörün adı', fields: [{ key: 'n', label: 'Ad', value: k.ad }], ok: 'Kaydet', check: v => v.n.trim() ? null : 'Bir ad yaz.' }); if (r) klasorAd(k.id, r.n); };
const klasorSilSor = async k => { if (!await ask({ title: 'Klasör silinsin mi?', text: `"${k.ad}" klasörü silinir. İçindeki belgeler Belgeler listesinde kalır.`, ok: 'Sil', danger: true })) return; if (S.klasor === k.id) { S.klasor = null; G.kapandi('klasor'); } klasorSil(k.id); };
async function tasiSor(l) {
  const y = yaprak({ baslik: 'Nereye taşınsın?' }, l.some(b => b.klasor) && satir('house', 'Klasör dışına', null, () => tamam(null)), B.klasor.map(k => satir('folder', k.ad, `${B.belge.filter(b => b.klasor === k.id).length} belge`, () => tamam(k))), satir('folder-plus', 'Yeni klasör', null, async () => { y.kapat(); const k = await yeniKlasor(); if (k) tamam(k); }));
  const tamam = async k => { y.kapat(); await tasi(l.map(b => b.id), k?.id ?? null); if (S.sec) secKapat(); toast(k ? `${l.length > 1 ? l.length + ' belge' : 'Belge'} "${k.ad}" klasörüne taşındı.` : 'Klasörden çıkarıldı.'); };
}
async function silSor(l) { // sormadan siler: 30 gün Son silinenler'de durur, bildirimden hemen geri alınır
  if (!l.length) return; const k = l.map(b => b.id), n = l.length; await sil(k); if (S.sec) secKapat();
  toast(`${n > 1 ? n + ' belge' : 'Belge'} silindi. ${COP_GUN} gün Son silinenler'de durur.`, { action: 'Geri al', onaction: async () => { await copten(k); toast(n > 1 ? `${n} belge geri geldi.` : 'Belge geri geldi.', { ms: 2500 }); }, ms: 7000 });
}
const dosyalar = async l => { const o = []; for (const b of l) o.push(new File([await icerik(b.id)], pdfName(b.ad), { type: 'application/pdf' })); return o; };
export function paylasCok(l) { if (!TA.pcler().length && !cloud.known) return paylasUyg(l); const y = yaprak({ baslik: l.length > 1 ? `${l.length} belge` : l[0].ad }, satir('share-2', 'Paylaş', 'WhatsApp, e-posta ve diğerleri', () => { y.kapat(); paylasUyg(l); }), satir('monitor-up', 'Bilgisayara gönder', pcAlt(), () => { y.kapat(); if (S.sec) secKapat(); A.pcye(l); }), drive(l) && satir('cloud-upload', 'Google Drive\'a yükle', null, () => { y.kapat(); if (S.sec) secKapat(); driveYaz(l); })); }
export const drive = l => cloud.known && TA.pcler().length > 0 && l.some(b => b && !b.bulut && !b.gonder); // bilgisayar QR ile de bağlıysa Drive ayrı bir satırdır
const driveYaz = async l => { for (const b of l) if (!b.bulut && !b.gonder) await A.gonder(b); };
async function paylasUyg(l) { const f = await dosyalar(l); if (S.sec) secKapat(); await (await import('./posta.js')).shareFiles(f, l.length > 1 ? `${l.length} belge` : l[0].ad); }
export async function kaydetCok(l) { for (const f of await dosyalar(l)) { indir(f.name, f, f.type); await new Promise(r => setTimeout(r, 350)); } if (S.sec) secKapat(); toast(l.length > 1 ? 'Belgeler telefonunun İndirilenler klasörüne kaydedildi.' : 'Telefonunun İndirilenler klasörüne kaydedildi.'); }
async function birlestir(l) { const o = l.map(b => ({ name: pdfName(b.ad), size: b.boy, get: () => icerik(b.id) })); if (S.sec) secKapat(); (await import('./toplu.js')).combine(o); }

export const gunYaz = s => { const d = new Date(s.y, s.a - 1, s.g), n = new Date(); return d >= new Date(n.getFullYear(), n.getMonth(), n.getDate()) ? `${dl(s.ne)}: ${d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''; }; // belgede bulunan son tarih, ileride değilse boş
export async function takvimeEkle(b) { return (await import('./takvim.js')).belgeden({ ad: b.ad, oneri: b.oneri, bytes: () => icerik(b.id) }); }
// ---------- bir belgenin bütün işlemleri ----------
export function belgeSayfasi(b) {
  const y = yaprak({ bas: h('div.ybelge', {}, kapak(b), yazi(b)) }), is = (ic, ad, alt, fn, cls) => satir(ic, ad, alt, () => { y.kapat(); fn(); }, cls), ac = o => () => A.ac(b, o);
  y.el.querySelector('.yic').append(...[is('share-2', 'Paylaş', 'WhatsApp, e-posta ve diğerleri', () => A.paylas(b)), is('monitor-up', 'Bilgisayara gönder', pcAlt(), () => A.pcye([b])), drive([b]) && is('cloud-upload', 'Google Drive\'a yükle', null, () => driveYaz([b])), is('download', 'Telefona kaydet', null, () => kaydetCok([b])), is('image', 'Resim olarak kaydet', 'Her sayfa ayrı JPEG olur', () => A.resimYap(b)), b.sayfa && is('scan-line', 'Taramayı düzenle', 'Sayfa ekle, kırp, sırala', () => A.yeniden(b)), h('hr'),
    is('pencil', 'Yeniden adlandır', b.oneri && b.oneri !== b.ad ? `Öneri: ${b.oneri}` : null, () => adSor(b)), is('folder-input', 'Klasöre taşı', null, () => tasiSor([b])), is('calendar-plus', 'Takvime ekle', b.son && gunYaz(b.son) || 'Son ödeme, bitiş, duruşma günü', () => takvimeEkle(b)), h('hr'), is('signature', 'Doldur ve imzala', null, ac({ kat: 'imzala' })), is('files', 'Sayfaları düzenle', 'Sırala, döndür, sil, ayır', ac({ kat: 'sayfa' })), is('combine', 'Başka belgeyle birleştir', null, () => birlestir([b])), is('shrink', 'Dosyayı küçült', null, ac({ is: 'compress' })), is('lock', 'Parola koy', null, ac({ is: 'lock' })), is('scan-text', 'Yazıyı tanı', 'Aranabilir ve kopyalanabilir yapar', ac({ is: 'ocr' })), is('printer', 'Yazdır', null, ac({ is: 'print' })), h('hr'), is('trash-2', 'Sil', null, () => silSor([b]), 'danger')].filter(Boolean));
}
export const pcAlt = () => TA.pcler().length === 1 ? TA.pcler()[0].ad : TA.pcler().length ? `${TA.pcler().length} bilgisayar bağlı` : cloud.known ? 'Google Drive ile' : 'QR kodla, Google hesabı gerekmez';
export async function adSor(b) { const ad = await (await import('./adsor.js')).adSec({ ad: b.ad, oneri: b.oneri || null, zaman: b.zaman, haric: b.id }); if (!ad || ad === b.ad) return null; const y = await degis(b.id, { ad }); A.adDegisti(y); return y.ad; }

// ---------- belge seçtirme: araç önce belge isteyince, dosya eklerken ----------
export function secici({ baslik = 'Hangi belge?', cok, haric } = {}) { // -> [belge] | 'telefon' | null
  return new Promise(ok => {
    let sonuc = null; const sec = new Set(), l = B.belge.filter(b => b.id !== haric), tamam = h('button.btn.primary.genis', { type: 'button', hidden: !cok, disabled: true, onclick: () => { sonuc = l.filter(b => sec.has(b.id)); y.kapat(); } }, 'Ekle');
    const sat = b => { const e = h('button.satir.bsec', { type: 'button', 'aria-pressed': cok ? false : null, onclick: () => { if (!cok) { sonuc = [b]; return y.kapat(); } sec.has(b.id) ? sec.delete(b.id) : sec.add(b.id); e.setAttribute('aria-pressed', sec.has(b.id)); tamam.disabled = !sec.size; tamam.textContent = sec.size ? `${sec.size} belge ekle` : 'Ekle'; } }, kapak(b), yazi(b), cok && h('i.tik', {}, icon('check', 16))); return e; };
    const y = yaprak({ baslik, cls: 'uzun', kapaninca: () => ok(sonuc) }, satir('folder-open', 'Telefondan seç', 'İndirilenler, Drive ve diğer klasörler', () => { sonuc = 'telefon'; y.kapat(); }), l.length ? h('h3', {}, 'MarsPDF\'teki belgeler') : null, l.map(sat), tamam);
  });
}
export async function dosyaSec({ accept, multiple }) { // pickFiles yerine: uygulamadaki belgeler ya da telefonun dosya penceresi
  const s = B.belge.length ? await secici({ baslik: multiple ? 'Belge seç' : 'Hangi belge?', cok: multiple }) : 'telefon'; if (!s) return []; return s === 'telefon' ? pickFiles({ accept, multiple, telefondan: true }) : dosyalar(s);
}

// ---------- Araçlar ----------
function araclar() {
  const kutu = id => { if (id === 'fisler') return h('button', { type: 'button', onclick: () => fisler() }, h('i', {}, icon('receipt', 23)), h('span', {}, 'Fişlerim')); const c = CMD[id]; return h('button', { type: 'button', onclick: () => A.arac(id) }, h('i', {}, icon(c.ic, 23)), h('span', {}, c.l)); };
  return [ust({ baslik: 'Araçlar' }, dug('search', 'Araç ara', A.palette)), govde(...[['PDF yap', [...YAP, 'fisler']], ...Object.values(KAT).map(k => [k.uzun || k.ad, k.is])].map(([ad, l]) => h('section.arb', {}, h('h2', {}, ad), h('div.arg', {}, l.filter(id => id === 'fisler' || CMD[id] && !CMD[id].hide?.()).map(kutu)))))];
}
export const fisler = async () => (await import('./fis.js')).liste({ ac: b => A.ac(b), tara: o => A.tara(o) });
export const dene = k => ({ tara: () => A.tara({ camera: true }), duzelt: () => A.tara({ camera: true }), imza: () => aracSec('sign'), yazi: () => aracSec('edit'), imzaiste: () => aracSec('imzaiste'), temiz: () => aracSec('temiz'), silgi: () => aracSec('ink'), takvim: () => aracSec('takvim'), kimlik: () => A.tara({ camera: true, tur: 'kimlik' }), coklu: () => A.tara({ camera: true, tur: 'coklu' }), secme: async () => { const s = await secici({ baslik: 'Hangi belge açılsın?' }); if (s === 'telefon') return A.dosyaAc(); if (s) A.ac(s[0]); }, gonder: async () => { const l = await secici({ baslik: 'Hangi belge gönderilsin?' }); if (l === 'telefon') return A.dosyaAc(); if (l?.length) paylasCok(l); }, bagla: () => TA.bilgisayar(), birlestir: () => birlestir([]), ara: araAc, fis: () => A.tara({ camera: true, tur: 'fis' }), kilit: () => { git('ayarlar'); [...document.querySelectorAll('#home .kume h2')].find(x => x.textContent === 'Belgelerin korunması')?.scrollIntoView({ block: 'start' }); } })[k]?.(); // rehberdeki "Şimdi dene"
export async function aracSec(id) { if (CMD[id].free) return CMD[id].fn(); const s = await secici({ baslik: CMD[id].l }); if (!s) return; if (s === 'telefon') return A.dosyaAc({ is: id }); A.ac(s[0], { is: id }); }

// ---------- Ayarlar ----------
function ayarlar() {
  const ac = (ic, ad, alt, k, v = false, degisti) => { const on = localStorage[k] == null ? v : localStorage[k] === '1'; return h('button.satir', { type: 'button', role: 'switch', 'aria-checked': on, onclick: () => { localStorage[k] = on ? '0' : '1'; degisti?.(!on); ciz(true); } }, icon(ic, 22), h('span', {}, h('b', {}, ad), alt && h('small', {}, alt)), h('i.anahtar')); }, is = (ic, ad, alt, fn) => satir(ic, ad, alt, fn), sec = async (baslik, l, k, v, fn) => { const y = yaprak({ baslik }, l.map(([d, ad]) => satir(d === v ? 'check' : 'circle', ad, null, () => { localStorage[k] = d; y.kapat(); fn?.(); ciz(true); }, d === v ? 'secili' : ''))); };
  const T = [['auto', 'Telefonun ayarı'], ['light', 'Açık'], ['dark', 'Koyu']], t = localStorage.theme || 'auto', dil = localStorage.ocrLang || 'tur+eng', y = h('small', {}, ' '); yer().then(v => { y.textContent = `${B.belge.length} belge, ${fmtSize(v.belge)}${v.cop ? `. Son silinenler: ${fmtSize(v.cop)}` : ''}${v.kalan ? `. Boş yer: ${fmtSize(v.kalan)}` : ''}`; });
  const kume = (ad, ...l) => h('section.kume', {}, h('h2', {}, ad), h('div', {}, l.filter(Boolean)));
  return [ust({ baslik: 'Ayarlar' }), govde(
    cloud.configured && (cloud.known ? kume('Google hesabı', cloud.signedIn ? h('div.satir', {}, icon('cloud', 22), h('span', {}, h('b', {}, cloud.hesap || 'Bağlı'), h('small', {}, 'Google hesabı bağlı'))) : is('refresh-cw', 'Oturumu yenile', cloud.hesap || 'Google oturumunun süresi doldu', A.giris), is('log-out', 'Hesaptan çık', 'Belgelerin Google Drive\'ında kalır', A.cikis)) : kume('Google hesabı', is('cloud', 'Google ile giriş yap', 'Belgelerin Drive\'ında ve bilgisayarında da durur', A.giris))),
    kume('Bilgisayar', ...TA.ayar()),
    kume('Belgelerin korunması', ...YD.ayar(), ...KL.ayar(() => ciz(true))),
    kume('Görünüm ve dil', is('sun-moon', 'Tema', T.find(x => x[0] === t)[1], () => sec('Tema', T, 'theme', t, A.tema)), is('languages', 'Dil / Language', DIL ? 'English (İngilizce)' : 'Türkçe (Turkish)', () => sec('Dil / Language', [['tr', 'Türkçe (Turkish)'], ['en', 'English (İngilizce)']], 'dil', DIL ? 'en' : 'tr', () => { if ((localStorage.dil === 'en') !== !!DIL) setTimeout(() => location.reload(), 250); }))),
    kume('Tarama', ac('scan-line', 'Otomatik çekim', 'Belge sabit durunca kendisi çeker', 'scanOto', true), is('timer', 'Çekimler arası bekleme', ARA.find(x => x[0] === (localStorage.scanAra ?? '3'))?.[1] || '3 saniye', () => sec('Çekimler arası bekleme', ARA, 'scanAra', localStorage.scanAra ?? '3')), ac('crop', 'Çekince kenarları göster', 'Her çekimden sonra köşeleri düzeltebilirsin', 'scanKenar'), ac('scan-text', 'Yazıları kendiliğinden tanı', 'Kaydettiğin taramalarda arama ve kopyalama çalışır', 'scanOcr', true), is('languages', 'Belgelerin dili', LANGS.find(x => x[0] === dil)?.[1] || dil, () => sec('Belgelerin dili', LANGS, 'ocrLang', dil)), is('file-pen', 'Yeni taramaların adı', localStorage.scanAd || dl('Tarama'), async () => { const r = await ask({ title: 'Yeni taramaların adı', text: 'Bu adın yanına tarih eklenir.', fields: [{ key: 'n', label: 'Ad', value: localStorage.scanAd || dl('Tarama') }], ok: 'Kaydet' }); if (r) { localStorage.scanAd = r.n.trim(); ciz(true); } })),
    kume('Belgeler', ac('book-open', 'Kaldığım sayfadan aç', null, 'yerAc', true), is('pencil', 'Yorumlarda görünen ad', localStorage.author || 'Yazılmadı', async () => { const r = await ask({ title: 'Yorumlarda görünen ad', fields: [{ key: 'n', label: 'Adın', value: localStorage.author || '' }], ok: 'Kaydet' }); if (r) { localStorage.author = r.n.trim(); ciz(true); } }), is('sparkles', 'Yapay zekâ anahtarı', 'Belge özetleme ve çeviri için', async () => (await import('./yz.js')).options()), h('div.satir', {}, icon('database', 22), h('span', {}, h('b', {}, 'Kullanılan yer'), y))),
    kume('Uygulama', !uygulama() && is('smartphone', 'Uygulama olarak yükle', 'Diğer uygulamaların Paylaş listesinde de çıkar', yukle), is('share-2', 'Uygulamayı paylaş', WEB_URL.replace(/^https:\/\/|\/$/g, ''), () => navigator.share?.({ title: 'MarsPDF', text: 'Ücretsiz PDF tarayıcı ve düzenleyici', url: WEB_URL }).catch(() => {})), is('book-open-text', 'Nasıl kullanılır?', 'Resimli anlatım', async () => (await import('./telrehber.js')).ac()), is('circle-help', 'Sorular ve yanıtlar', null, () => CMD.help.fn()), is('wand-sparkles', 'Yenilikler', null, () => CMD.news.fn()), is('send', 'Bize yaz', null, () => CMD.feedback.fn()), is('badge-info', 'Hakkında', `Sürüm ${VERSION}, açık kaynak`, () => CMD.about.fn())))];
}
