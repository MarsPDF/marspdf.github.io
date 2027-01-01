// Telefonda belge ekranı: üstte ad ve kaydet, ortada önizleme, altta düzenleme menüleri. Sayfaların kendisi editor.js'te; burada yalnızca telefon düzeni ve dokunuşlar var.
import { $, h, icon, iconBtn, ask, toast, yaprak, satir, soz, dl } from './ui.js';
import { ed, el, kanca, views, fit, setScale, setTool, run, goto, undo, setPanel, setNight, commitText, markSel, editing, closeFind, deselect, svgFor, drag } from './editor.js';
import { CMD, TOOLNAME, movePages, contextFor, karartSor } from './commands.js';
import { KAT, katOf } from './telkat.js';
import { pcAlt, drive, kalYaz } from './tel.js';
import { ipucu, kapat as ipucuKapat } from './ipucu.js';
import { bul } from './belgelik.js';
import { siralanir } from './surukle.js';
import * as G from './geri.js';
import { secim, yaziSecme } from './telsecim.js';

let A; const U = {}, T = { kat: null, izgara: null, kay: {} }; // izgara: 'git' sayfaya gitme, 'sec' sayfa düzenleme
const dug = (ic, ad, fn, cls) => { const b = iconBtn(ic, ad, fn, cls); b.replaceChildren(icon(ic, 23)); return b; }, belge = () => bul(ed.doc?.bid);
const yazar = (e, ...l) => l.some(t => [t, dl(t)].includes(e.textContent.trim())), // düğmenin yazısı, arayüz İngilizce olsa da
  metinMi = e => !!e?.closest?.('.textLayer');

export function kur(a) {
  A = a; const E = $('#editor'), W = $('.work', E);
  U.ust = h('header.ustbar.dust'); U.serit = h('div.dserit', { hidden: true }); U.nav = h('nav.dnav', { 'aria-label': 'Düzenleme menüleri' }); U.secim = h('div.dserit.dsecim', { hidden: true }); U.hap = h('button.dhap', { type: 'button', 'aria-label': 'Sayfalar', onclick: () => izgaraAc('git') }); U.izgara = h('div.dizgara', { hidden: true });
  E.prepend(U.ust); U.ust.after(el.find); W.after(el.props, U.serit, U.secim, U.nav); W.append(U.hap, U.izgara); el.props.hidden = true;
  Object.assign(kanca, { ribbon: () => { serit(); cubuk(); ust(); }, dugme: ust, status: sayfaNo, props: secenek, panel, izgara: p => { if (T.izgara) sayfalar(p); }, git: () => { if (ed.panel) setPanel(null, true); if (T.izgara === 'git') izgaraKapat(); }, bul: v => { E.classList.toggle('araniyor', v); v ? G.acik('bul') || G.ac('bul', () => closeFind()) : G.kapandi('bul'); }, yaklas, goster });
  siralanir(U.izgara, { sec: '.dsy', olur: () => T.izgara === 'sec' && !ed.doc.readOnly, grup: t => ed.picked.has(t._p) ? [...U.izgara.querySelectorAll('.dsy')].filter(q => ed.picked.has(q._p)) : [t], birak: (l, hedef, sonra) => { movePages(l.map(q => q._p), hedef._p, sonra); toast(l.length > 1 ? `${l.length} sayfa taşındı.` : 'Sayfa taşındı.', { action: 'Geri al', onaction: () => undo(true), ms: 4000 }); } });
  dokunuslar(); yaziSecimi(); formlar(); globalThis.visualViewport?.addEventListener('resize', () => { const i = alan(document.activeElement); if (i) setTimeout(alanGorunur, 60, i); else if (el.scroller.querySelector('.tedit')) setTimeout(imlec, 60); }); el.scroller.addEventListener('input', e => { if (e.target.closest('.tedit')) imlec(); });
}
function goster(d) { T.kat = null; T.kay = {}; T.izgara = null; U.izgara.hidden = true; U.izgara.replaceChildren(); secim.birak(); U.secim.hidden = true; $('#editor').classList.remove('sade', 'secili'); if (d) { ust(); cubuk(); serit(); if (!d.readOnly) ipucu('belge', () => U.nav.children[1], 1400); } else ipucuKapat(); }

// ---------- üst çubuk ----------
function ust() {
  const d = ed.doc; if (!d) return; const ger = d.undo.length || d.redo.length, gy = () => { const u = dug('undo-2', 'Geri al', () => undo(true), 'u'), r = dug('redo-2', 'Yinele', () => undo(false), 'r'); u.disabled = !d.undo.length; r.disabled = !d.redo.length; return ger ? [u, r] : []; };
  if (U.kip) { const { ad, vaz, bitti } = U.kip; return U.ust.replaceChildren(vaz ? dug('x', 'Vazgeç', () => vaz.click()) : dug('arrow-left', 'Geri', G.geri), h('b.kipad', {}, ad), ...(vaz ? [] : gy()), h('button.btn.primary.sm.bitti', { type: 'button', onclick: () => bitti ? bitti.click() : (setTool('select'), deselect()) }, 'Bitti')); }
  if (T.izgara) { const n = ed.picked.size, hep = n === d.pages.length, sec = T.izgara === 'sec' && !d.readOnly; return U.ust.replaceChildren(dug('arrow-left', 'Geri', G.geri), h('b.kipad', {}, sec && n ? `${n} seçili` : `${d.pages.length} sayfa`), ...(sec ? gy() : []), sec ? h('button.metin', { type: 'button', onclick: () => { ed.picked.clear(); if (!hep) d.pages.forEach(p => ed.picked.add(p)); sayfalar(); ust(); } }, hep ? 'Hiçbiri' : 'Hepsi') : '', sec && d.dirty ? kaydet() : ''); }
  U.ust.replaceChildren(dug('arrow-left', 'Belgeyi kapat', G.geri), h('button.dad', { type: 'button', 'aria-label': `Belgenin adı: ${ad(d)}. Değiştir`, disabled: !d.bid, onclick: adDegis }, h('b', {}, ad(d)), d.readOnly ? h('small', {}, 'Yalnızca okunur') : A.okunan() === d.bid && d.bid ? h('small', {}, 'Yazılar tanınıyor…') : d.dirty ? h('small', {}, 'Kaydedilmedi') : h('small', {}, `${d.pages.length} sayfa`)),
    ...gy(), ...(d.dirty && !d.readOnly ? [kaydet()] : [dug('search', 'Belgede ara', () => run('find'))]), dug('ellipsis-vertical', 'Diğer', digerMenu));
}
const ad = d => d.name.replace(/\.pdf$/i, ''), kaydet = () => h('button.btn.primary.sm', { type: 'button', onclick: () => run('save') }, 'Kaydet');
async function adDegis() { const b = belge(); if (b) { const y = await (await import('./tel.js')).adSor(b); if (y) ust(); } }
export const baslik = ust, bosta = () => ed.tool === 'select' && !ed.sel && !editing() && !T.izgara && !T.kat && !ed.panel && el.find.hidden && !$('dialog[open]') && !secim.var; // yazı tanıma bitince belge sessizce yenilenebilir mi

// ---------- alt menüler ----------
function cubuk() {
  const d = ed.doc; if (!d) return; const kay = U.nav.scrollLeft, b = belge(), k = (id, ic, adi, fn, on) => h('button' + (on ? '.on' : ''), { type: 'button', 'aria-pressed': on, onclick: fn }, h('i', {}, icon(ic, 23)), h('span', {}, adi));
  const ucu = ['duzenle', 'imzala', 'sayfa'], oteki = T.kat && !ucu.includes(T.kat) ? KAT[T.kat] : null; void b; void kay;
  U.nav.replaceChildren(...ucu.map(id => k(id, KAT[id].ic, KAT[id].ad, () => katAc(id === T.kat ? null : id), T.kat === id)), oteki ? k('oteki', oteki.ic, oteki.ad, () => katAc(null), true) : k('tumu', 'layout-grid', 'Tümü', () => A.palette(), false), h('button.btn.primary.gon', { type: 'button', onclick: paylasMenusu }, icon('send', 20), h('span', {}, 'Gönder')));
}
export function katAc(id) { ipucuKapat(); // alt menüden bir küme: araçları hemen üstünde açılır
  if (editing()) commitText(); if (ed.tool !== 'select') setTool('select'); deselect(); if (T.izgara === 'git') izgaraKapat(); const once = T.kat; T.kat = id; if (id && !once) G.ac('kat', () => { T.kat = null; tazele(); }); if (!id && once) G.kapandi('kat'); tazele();
  U.nav.querySelector('.on')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
}
function tazele() { const s = T.kat === 'sayfa'; if (s !== (T.izgara === 'sec')) { T.izgara = s ? 'sec' : null; U.izgara.hidden = !s; if (s) { ed.picked.clear(); U.izgara.replaceChildren(); sayfalar(); yerineGel(); } else { ed.picked.clear(); U.izgara.replaceChildren(); } } serit(); cubuk(); ust(); sayfaNo(); }
function serit() {
  const d = ed.doc, k = T.kat && KAT[T.kat]; U.serit.hidden = !k; $('#editor').classList.toggle('aracta', ed.tool !== 'select'); if (!k || !d) return; const ayni = U.serit.dataset.k === T.kat, kay = ayni ? U.serit.scrollLeft : T.kay[T.kat] || 0; if (!ayni) U.serit.dataset.k = T.kat;
  U.serit.replaceChildren(...k.is.filter(id => CMD[id] && !CMD[id].hide?.()).map(id => { const c = CMD[id], on = c.tool ? ed.tool === id : c.on?.(); return h('button.tool' + (on ? '.on' : ''), { type: 'button', disabled: !!c.off?.() || d.readOnly && (c.w || c.tool && id !== 'snap'), 'aria-pressed': c.tool || c.on ? !!on : null, onclick: () => { T.kay[T.kat] = U.serit.scrollLeft; run(id); } }, icon(c.ic, 23), h('span', {}, c.l)); })); U.serit.scrollLeft = kay;
}
export async function calistir(id) { const k = katOf(id); if (k && k !== T.kat) katAc(k); if (CMD[id].tool) { if (ed.tool !== id) run(id); } else run(id); }

// Seçenekler: araç açıkken ipucu ve renk, seçili öğede işlemler, yazı yazarken yazı tipi. "Bitti" ve "Vazgeç" üst çubuğa çıkar
function secenek(l, yazi) {
  const duz = editing(), sec = !!ed.sel && !!ed.sel.p.objs[ed.sel.i], acik = ed.tool !== 'select' || sec || duz || !!ed.crop, metni = e => e.textContent.trim(), dgm = l.filter(e => e.matches('.btn') && yazar(e, 'Bitir', 'Bitti', 'Vazgeç')), adi = l.find(e => e.matches('b')), ipucu = l.find(e => e.matches('.hint')), sekil = l.find(e => e.matches('.sekiller')), kalan = l.filter(e => !dgm.includes(e) && e !== adi && e !== ipucu && e !== sekil && !e.matches('.grow'));
  U.kip = ed.tool !== 'select' || duz || ed.crop ? { ad: yazi ? 'Yazıyı düzenle' : ed.tool !== 'select' && !ed.crop && !ed.im && CMD[ed.tool]?.l || adi && metni(adi) || TOOLNAME[ed.tool] || 'Düzenle', vaz: duz && dgm.find(e => yazar(e, 'Vazgeç')), bitti: duz && dgm.find(e => yazar(e, 'Bitti')) } : null;
  el.props.replaceChildren(...[ipucu && !sec && !duz && h('p.ipucu', {}, soz(ipucu.textContent)), sec && !U.kip && adi && h('p.ipucu', {}, h('b', {}, metni(adi)), ' seçili. Sürükleyip taşıyabilirsin.'), sekil && h('div.sekilsatir', {}, sekil), kalan.length && h('div.psatir', {}, kalan)].filter(Boolean)); el.props.hidden = !acik || !el.props.children.length; $('#editor').classList.toggle('yaziyor', yazi);
  if (acik && !G.acik('arac')) G.ac('arac', () => { if (ed.crop || editing()) { undo(true); return false; } if (ed.sel) { deselect(); return ed.tool === 'select' ? undefined : false; } setTool('select'); }); else if (!acik) G.kapandi('arac');
  ust(); sayfaNo();
}

// ---------- sayfa göstergesi ve sayfa ızgarası ----------
let hapT; function sayfaNo() { const d = ed.doc; if (!d) return; clearTimeout(sayfaNo.t); sayfaNo.t = setTimeout(() => { if (ed.doc === d) kalYaz(d.bid, ed.cur, d.pages.length); }, 900); U.hap.hidden = d.pages.length < 2 || !!T.izgara || !!ed.panel; U.hap.replaceChildren(h('span', {}, `${Math.min(ed.cur + 1, d.pages.length)} / ${d.pages.length}`), icon('chevron-up', 15)); U.hap.classList.remove('soluk'); clearTimeout(hapT); hapT = setTimeout(() => U.hap.classList.add('soluk'), 2500); }
function izgaraAc(kip) { T.izgara = kip; U.izgara.hidden = false; U.izgara.replaceChildren(); sayfalar(); yerineGel(); G.ac('izgara', () => { izgaraKapat(true); }); serit(); ust(); sayfaNo(); }
function izgaraKapat(geri) { T.izgara = null; U.izgara.hidden = true; U.izgara.replaceChildren(); if (!geri) G.kapandi('izgara'); ust(); sayfaNo(); }
const yerineGel = () => { const t = U.izgara.children[ed.cur + (U.izgara.firstChild?.matches('p') ? 1 : 0)]; t?.scrollIntoView({ block: 'center' }); };
const io = new IntersectionObserver(l => l.forEach(e => { const t = e.target; if (e.isIntersecting) boya(t); else if (t._b) { t._b = null; t._is?.cancel(); t.querySelector('canvas')?.remove(); } }), { rootMargin: '500px 0px' });
async function boya(t) { const p = t._p; if (t._b === t._key || !p.pdf) return; const k = t._b = t._key; try { const vp = p.vp(170 * Math.min(devicePixelRatio || 1, 2.5) / p.size[0]), c = h('canvas', { width: Math.max(1, vp.width | 0), height: Math.max(1, vp.height | 0) }); await (t._is = p.pdf.render({ canvas: c, viewport: vp, background: '#fff' })).promise; if (t._b !== k) return; t.querySelector('canvas')?.remove(); t.firstChild.prepend(c); } catch (e) { if (t._b === k) t._b = null; } }
function sayfalar() {
  const d = ed.doc, sec = T.izgara === 'sec' && !d.readOnly, eski = new Map([...U.izgara.querySelectorAll('.dsy')].map(t => [t._p, t])); U.izgara.classList.toggle('sec', sec);
  U.izgara.replaceChildren(...(sec ? [h('p.ipucu', {}, d.pages.length > 1 ? 'Dokunup seç. Basılı tutup sürükleyerek yerini değiştir.' : 'Aşağıdaki işlemler bu sayfaya uygulanır.')] : []), ...d.pages.map((p, i) => {
    let t = eski.get(p); const [w, hh] = p.size, key = `${p.rot}|${w}|${hh}|${p.src}|${p.idx}|${p.pdf ? 1 : 0}|${p.rev || 0}`; if (!t) { t = h('button.dsy', { type: 'button' }, h('div.tp'), h('span.no'), h('i.tik', {}, icon('check', 16))); t._p = p; t.onclick = () => dokunuldu(p); }
    if (t._key !== key) { t._key = key; t._b = null; t.firstChild.style.aspectRatio = `${w} / ${hh}`; } t.querySelector('.ov')?.remove(); t.firstChild.append(svgFor(p)); t.children[1].textContent = i + 1; const on = sec && ed.picked.has(p); t.classList.toggle('on', on); t.classList.toggle('cur', i === ed.cur); t.setAttribute('aria-label', `Sayfa ${i + 1}`); if (sec) t.setAttribute('aria-pressed', on); else t.removeAttribute('aria-pressed'); io.unobserve(t); io.observe(t); return t; }));
}
function dokunuldu(p) {
  if (T.izgara === 'git' || ed.doc.readOnly) { goto(p, 0); if (T.izgara === 'sec') katAc(null); return; }
  ed.picked.has(p) ? ed.picked.delete(p) : ed.picked.add(p); ed.cur = ed.doc.pages.indexOf(p); sayfalar(); ust();
}
// ---------- yan paneller tam ekran açılır ----------
function panel(k) { if (k && !G.acik('panel')) G.ac('panel', () => setPanel(null, true)); else if (!k) G.kapandi('panel'); if (k) { const b = el.panel.querySelector('.phead .ibtn'); if (b) b.replaceChildren(icon('arrow-left', 23)); } $('#editor').classList.toggle('panelde', !!k); sayfaNo(); }

// ---------- menüler ----------
export async function paylasMenusu() {
  await commitText(); if (!await karartSor(ed.doc)) return;
  const d = ed.doc, n = d.pages.length, P = () => import('./posta.js'), y = yaprak({ baslik: 'Paylaş' }, ...[['share-2', 'PDF gönder', 'WhatsApp, e-posta ve diğerleri', async () => (await P()).gonder('pdf')], ['monitor-up', 'Bilgisayara gönder', pcAlt(), () => A.pcye()], drive([belge()]) && ['cloud-upload', 'Google Drive\'a yükle', null, () => A.drive()], !d.readOnly && ['shrink', 'Küçültüp gönder', 'Resimler sıkışır, e-posta sınırına takılmaz', async () => (await P()).gonder('small')], ['image', 'Resim olarak gönder', n > 1 ? 'Her sayfa ayrı bir JPEG olur' : 'Sayfa JPEG olur', async () => (await P()).gonder('resim')], n > 1 && !d.readOnly && ['file', 'Yalnızca bu sayfayı gönder', `Sayfa ${ed.cur + 1}`, async () => (await P()).gonder('page')], null, ['download', 'Telefona kaydet', 'İndirilenler klasörüne PDF olarak', () => A.indir()], ['printer', 'Yazdır', null, () => run('print')]].filter(x => x !== false && x !== undefined).map(x => x ? satir(x[0], x[1], x[2], () => { y.kapat(); x[3](); }) : h('hr')));
}
function digerMenu() {
  const d = ed.doc, b = belge(), is = (ic, adi, alt, fn, cls) => satir(ic, adi, alt, () => { y.kapat(); fn(); }, cls), pn = [['marks', 'table-of-contents', 'İçindekiler'], ['notes', 'message-square-text', 'Yorumlar'], ['clips', 'paperclip', 'Ekler'], (d.signed || ed.panel === 'signs') && ['signs', 'badge-check', 'İmzalar'], d._layers && ['layers', 'layers', 'Katmanlar']].filter(Boolean);
  const y = yaprak({ baslik: ad(d) }, h('div.dkutu', {}, pn.map(([k, ic, adi]) => h('button', { type: 'button', onclick: () => { y.kapat(); setPanel(k, true); } }, h('i', {}, icon(ic, 22)), h('span', {}, adi)))), is('share-2', 'Paylaş', 'WhatsApp, e-posta ve diğerleri', paylasMenusu), is('book-open-text', 'Rahat oku', 'Yazı tek sütuna akar, harfleri büyütebilirsin', () => run('rahat')), is('search', 'Belgede ara', null, () => run('find')), b?.sayfa && is('scan-line', 'Taramayı düzenle', 'Sayfa ekle, kırp, sırala', () => A.yeniden(b)), b && is('pencil', 'Yeniden adlandır', null, adDegis), is('copy-plus', 'Kopyasını kaydet', 'Bu hâliyle ayrı bir belge olur', () => A.kopya()), is('download', 'Telefona kaydet', 'İndirilenler klasörüne PDF olarak', () => A.indir()), is('printer', 'Yazdır', null, () => run('print')), h('hr'),
    is(ed.night ? 'sun' : 'moon', ed.night ? 'Gece modunu kapat' : 'Gece modu', 'Sayfalar koyu görünür, dosya değişmez', () => setNight(!ed.night)), is('maximize-2', 'Tam ekran oku', 'Menüler gizlenir, dokununca geri gelir', sadeAc), is('info', 'Belge bilgileri', null, () => run('info')));
}
function sadeAc() { $('#editor').classList.add('sade'); G.ac('sade', sadeKapat); }
const sadeKapat = () => { $('#editor').classList.remove('sade'); };

// ---------- dokunuşlar: iki parmakla yakınlaştırma ve kaydırma, iki kez dokunma ----------
const fitS = () => { const d = ed.doc, W = el.scroller.clientWidth - 16; return Math.min(W / Math.max(...d.pages.map(p => p.size[0])), 3); };
const yerBul = (x, y) => { let e = null, m = 1e9; for (const [p, v] of views) { const r = v.getBoundingClientRect(), u = Math.max(r.top - y, y - r.bottom, 0); if (u < m) { m = u; e = { p, u: (x - r.left) / r.width, w: (y - r.top) / r.height }; } } return e; };
const yerineKoy = (q, x, y) => { const v = q && views.get(q.p); if (!v) return; const r = v.getBoundingClientRect(); el.scroller.scrollLeft += r.left + q.u * r.width - x; el.scroller.scrollTop += r.top + q.w * r.height - y; };
function olcek(s, q, x, y) { const f = fitS(); if (s < f * 1.06 && s > f * .9) { if (!ed.doc.fit) fit('w'); } else { ed.doc.fit = null; setScale(Math.max(f * .45, s)); } yerineKoy(q, x, y); }
function dokunuslar() {
  const s = el.scroller; let z = null; const orta = t => { const a = t[0], b = t[1]; return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) }; };
  s.addEventListener('touchstart', e => { if (e.touches.length !== 2) return; e.preventDefault(); drag.birak?.(); getSelection().removeAllRanges(); const m = orta(e.touches), r = s.getBoundingClientRect(); z = { ...m, k: 1, mx: m.x, my: m.y, q: yerBul(m.x, m.y) }; s.style.transformOrigin = `${m.x - r.left}px ${m.y - r.top}px`; s.classList.add('yakinda'); }, { passive: false });
  s.addEventListener('touchmove', e => { if (T.izgara) return; if (!z || e.touches.length < 2) { if (drag.birak && e.cancelable) e.preventDefault(); return; } e.preventDefault(); const m = orta(e.touches), f = fitS(); z.k = Math.min(5, Math.max(f * .45, ed.scale * m.d / z.d)) / ed.scale; z.mx = m.x; z.my = m.y; s.style.transform = `translate(${m.x - z.x}px,${m.y - z.y}px) scale(${z.k})`; }, { passive: false });
  const son = e => { if (!z || e.touches.length > 1) return; const q = z; z = null; s.style.transform = ''; s.classList.remove('yakinda'); if (Math.abs(q.k - 1) > .02) olcek(ed.scale * q.k, q.q, q.mx, q.my); else yerineKoy(q.q, q.mx, q.my); }; s.addEventListener('touchend', son); s.addEventListener('touchcancel', son);
  let o = null; s.addEventListener('pointerup', e => { // iki kez dokununca yakınlaşır, yeniden dokununca eski hâline döner; tam ekranda tek dokunuş menüleri getirir
    if (e.pointerType === 'mouse' || z || ed.tool !== 'select' || editing() || e.target.closest('.obj,.lnk,.old,.forms,.tedit,.handle')) { o = null; return; } const t = Date.now(); if (o && t - o.t < 320 && Math.hypot(e.clientX - o.x, e.clientY - o.y) < 32) { const q = yerBul(e.clientX, e.clientY), f = fitS(); o = null; clearTimeout(dokunuslar.t); getSelection().removeAllRanges(); return olcek(ed.scale > f * 1.15 ? f : f * 2.2, q, e.clientX, e.clientY); }
    if (basildi && t - basildi.t < 350 && Math.hypot(e.clientX - basildi.x, e.clientY - basildi.y) < 12) { o = { t, x: e.clientX, y: e.clientY }; if ($('#editor').classList.contains('sade')) dokunuslar.t = setTimeout(() => { if (G.acik('sade')) { sadeKapat(); G.kapandi('sade'); } }, 330); } else o = null; }); let basildi = null; s.addEventListener('pointerdown', e => { basildi = { t: Date.now(), x: e.clientX, y: e.clientY }; }, true);
}
async function yaklas(p, b) { // dokunulan paragraf okunacak büyüklüğe gelir
  const s = el.scroller, punto = b.lines[0].size, hedef = Math.min(2.4, Math.max(ed.scale, 14 / punto, Math.min((s.clientWidth - 20) / (b.r - b.x + 6), 17 / punto))); if (hedef > ed.scale * 1.05) { ed.doc.fit = null; setScale(hedef); } const v = views.get(p), k = ed.scale, sol = v.offsetLeft + b.x * k; s.scrollTop = Math.max(0, v.offsetTop + b.y * k - s.clientHeight * .22); s.scrollLeft = Math.max(0, sol - 12);
}
// Form alanı: dokununca okunacak büyüklüğe gelir, klavyedeki "İleri" sıradaki alana geçer
const alan = e => e?.closest?.('.forms') && !/^(checkbox|radio)$/.test(e.type) ? e : null;
function alanaYaklas(i) {
  const s = el.scroller, k = ed.scale, punto = parseFloat(i.style.fontSize) / k, en = i.offsetWidth / k, hedef = Math.min(3, Math.max(k, 12 / punto, Math.min(15 / punto, (s.clientWidth - 28) / en))); const buyut = hedef > k * 1.05; if (buyut) { ed.doc.fit = null; setScale(hedef); } alanGorunur(i, buyut);
}
function alanGorunur(i, yatay) { // sığıyorsa sağa yaslanır, soldaki etiketi de görünür
  const s = el.scroller, w = s.getBoundingClientRect(), r = i.getBoundingClientRect(); if (r.top < w.top + 30 || r.bottom > w.bottom - 60) s.scrollTop += r.top - w.top - s.clientHeight * .3; if (yatay === true || r.left < w.left + 6 || r.right > w.right - 6) s.scrollLeft += r.width < w.width - 28 ? r.right - w.right + 14 : r.left - w.left - 14;
}
function formlar() {
  const s = el.scroller; s.addEventListener('focusin', e => { const i = alan(e.target); if (!i) return; if (i.tagName === 'INPUT') i.enterKeyHint = 'next'; alanaYaklas(i); });
  s.addEventListener('keydown', e => { const i = alan(e.target); if (e.key !== 'Enter' || i?.tagName !== 'INPUT') return; e.preventDefault(); const l = [...s.querySelectorAll('.forms > :is(input, select, textarea):not(:disabled)')].filter(alan), n = l[l.indexOf(i) + 1]; if (n) n.focus({ preventScroll: true }); else i.blur(); });
}
function imlec() { // yazarken imleç klavyenin ve menünün arkasında kalmasın
  const q = getSelection(), t = el.scroller.querySelector('.tedit'); if (!t || !q.rangeCount || !t.contains(q.anchorNode)) return; let r = q.getRangeAt(0).getBoundingClientRect(); if (!r.height) r = (q.anchorNode.nodeType === 3 ? q.anchorNode.parentElement : q.anchorNode).getBoundingClientRect(); const s = el.scroller, w = s.getBoundingClientRect(); if (r.bottom > w.bottom - 26) s.scrollTop += r.bottom - w.bottom + 60; else if (r.top < w.top + 16) s.scrollTop -= w.top + 40 - r.top; if (r.right > w.right - 14) s.scrollLeft += r.right - w.right + 60; else if (r.left < w.left + 8) s.scrollLeft -= w.left + 40 - r.left;
}

// ---------- seçilen yazı: alt çubukta işlemler (seçmenin kendisi telsecim.js) ----------
const kopyala = t => navigator.clipboard.writeText(t).catch(() => { const a = h('textarea', { value: t, style: { position: 'fixed', opacity: 0 } }); document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); });
function yaziSecimi() {
  let zam; const bak = () => {
    const t = ed.doc && !$('#editor').hidden && ed.tool === 'select' && secim.var ? secim.metin() : ''; if (!t.trim()) { if (!U.secim.hidden) { U.secim.hidden = true; $('#editor').classList.remove('secili'); } return; } document.dispatchEvent(new CustomEvent('yazisecimi', { detail: { t: t.trim(), p: secim.sayfa() } }));
    const ro = ed.doc.readOnly, k = (ic, adi, fn) => h('button.tool', { type: 'button', onclick: fn }, icon(ic, 23), h('span', {}, adi));
    U.secim.replaceChildren(k('copy', 'Kopyala', async () => { await kopyala(t); secim.birak(); toast('Kopyalandı.', { ms: 1500 }); }), ...(ro ? [] : [k('highlighter', 'Vurgula', () => markSel('hl')), k('underline', 'Altını çiz', () => markSel('ul')), k('strikethrough', 'Üstünü çiz', () => markSel('st')), k('message-square', 'Yorum', async () => { const n = await ask({ title: 'Yorum ekle', fields: [{ key: 't', label: 'Yorum', type: 'textarea' }], ok: 'Ekle' }); if (n?.t.trim()) markSel('hl', n.t.trim()); })]), k('share-2', 'Paylaş', () => navigator.share?.({ text: t }).catch(() => {})),
      k('ellipsis', 'Diğer', () => { const p = secim.sayfa() || ed.doc.pages[ed.cur], y = yaprak({ baslik: 'Seçili yazı' }, [['text-select', 'Sayfadaki bütün yazıyı seç', () => secim.hepsi()], ...contextFor(p, null, [0, 0], t).filter(Boolean).filter(x => !['Kopyala', 'Vurgula', 'Altını çiz', 'Üstünü çiz'].includes(x[1]))].map(([ic, adi, fn, cls]) => satir(ic, adi, null, () => { y.kapat(); fn(); }, cls))); })); if (U.secim.hidden) requestAnimationFrame(() => { U.secim.scrollLeft = 0; }); ipucuKapat(); U.secim.hidden = false; $('#editor').classList.add('secili');
  }; yaziSecme(() => { clearTimeout(zam); if (!secim.suruyor) zam = setTimeout(bak, 60); }); kanca.secim = secim;
}
