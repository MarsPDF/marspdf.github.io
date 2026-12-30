import { $, h, icon, btn, iconBtn, toast, ask, busy, pickFiles, toImage, isTouch, pdfName, native } from './ui.js';
import { findPaper, process } from './imgproc.js';
import * as store from './store.js';
import { oneBit } from './resim.js';
import * as O from '../vendor/pdf-lib.js';
const { PDFDocument } = O;
let pages = [], root, onDone, title, into;
const FILTERS = [['doc', 'Belge'], ['bw', 'Siyah beyaz'], ['photo', 'Fotoğraf']];
const stamp = () => 'Tarama ' + new Date().toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(/[:]/g, '.');
export const pendingScan = () => store.all('scan').then(x => x.length, () => 0);

export async function startScan(done, { files, camera, device, doc } = {}) { // doc: açık belgenin adı, tarama onun sonuna eklenebilir
  root = $('#scan'); onDone = done; into = doc || null; title = stamp(); pages = (await store.all('scan').catch(() => [])).sort((a, b) => a.n - b.n); draw();
  if (files) await addFiles(files); else if (camera) await shoot(); else if (device) { await fromDevice(); if (!pages.length) leave(); }
}
async function fromDevice() { // bilgisayara bağlı tarayıcı
  const T = await import('./tarayici.js'), o = await T.pickScan({ more: pages.length > 0 }); if (!o) return; try { const r = await T.runScan(o, async (c, dpi, mono) => { const p = { id: Date.now() + '-' + Math.random().toString(36).slice(2), n: Date.now() + pages.length, orig: mono ? await png(c) : await jpg(c, 0.93), corners: [[0, 0], [1, 0], [1, 1], [0, 1]], found: true, filter: 'photo', rot: 0, dpi, mono }; await render(p, c); pages.push(p); await store.put('scan', p).catch(() => {}); draw(); });
    draw(); if (r.warn) toast(r.warn, { error: true }); else if (!r.n) toast(r.blank ? 'Taranan sayfalar boş görünüyordu, eklenmedi. Boş sayfa atlamayı kapatıp yeniden deneyebilirsin.' : 'Sayfa taranmadı.', { ms: 8000 }); else if (r.blank) toast(`${r.blank} boş sayfa atlandı.`); } catch (e) { console.error(e); toast(e.message, { error: true }); }
}
export const shoot = async () => addFiles(await pickFiles({ accept: 'image/*', capture: true }));
async function decode(blob, max = 3600) {
  const im = await toImage(blob), W = im.width || im.naturalWidth, H = im.height || im.naturalHeight, f = Math.min(1, max / Math.max(W, H));
  const c = h('canvas', { width: Math.round(W * f), height: Math.round(H * f) }); c.getContext('2d', { willReadFrequently: true }).drawImage(im, 0, 0, c.width, c.height); im.close?.(); return c;
}
const png = c => new Promise((r, j) => c.toBlob(b => b ? r(b) : j(new Error('Resim işlenemedi')), 'image/png'));
const jpg = (c, q = 0.85) => new Promise((r, j) => c.toBlob(b => b ? r(b) : j(new Error('Resim işlenemedi')), 'image/jpeg', q));
async function addFiles(files) {
  if (!files.length) return; const b = busy('Kenarlar bulunuyor…'); let bad = 0;
  for (const f of files) {
    try {
      const c = await decode(f), orig = await jpg(c, 0.9), { corners, found } = findPaper(c), p = { id: Date.now() + '-' + Math.random().toString(36).slice(2), n: Date.now() + pages.length, orig, corners, found, filter: 'doc', rot: 0 };
      await render(p, c); pages.push(p); await store.put('scan', p).catch(() => {});
    } catch (e) { console.error(e); bad++; }
  }
  b.done(); draw(); if (bad) toast(`${bad} resim açılamadı.`, { error: true });
}
async function render(p, c) { const o = process(c || await decode(p.orig, p.dpi ? 1e5 : undefined), p); p.out = p.mono || p.filter === 'bw' ? await png(o) : await jpg(o, p.dpi ? 0.9 : 0.85); p.w = o.width; p.h = o.height; if (p.url) URL.revokeObjectURL(p.url); p.url = null; }
const url = p => p.url ||= URL.createObjectURL(p.out);
const save = p => { const { url, ...x } = p; return store.put('scan', x).catch(() => {}); };

function draw() {
  root.replaceChildren(h('div.bar', {}, iconBtn('x', 'Taramayı kapat', leave), h('strong', {}, pages.length ? `${pages.length} sayfa` : 'Yeni tarama'), h('span.grow'), pages.length ? h('button.btn.primary', { type: 'button', onclick: finish }, icon('check', 18), h('span', {}, 'Bitir')) : ''),
    pages.length ? h('div.sgrid', {}, pages.map((p, i) => h('figure', {}, h('button.simg', { type: 'button', 'aria-label': `Sayfa ${i + 1} düzenle`, onclick: () => edit(p) }, h('img', { src: url(p), alt: '' })),
      h('figcaption', {}, h('span', {}, String(i + 1)), iconBtn('chevron-left', 'Öne al', () => swap(i, -1)), iconBtn('chevron-right', 'Arkaya al', () => swap(i, 1)), iconBtn('crop', 'Kenarları düzelt', () => edit(p)), iconBtn('trash-2', 'Sil', async () => { pages.splice(i, 1); await store.del('scan', p.id); draw(); })))))
      : h('div.empty', {}, icon('scan-line', 48), h('p', {}, native ? 'Tarayıcıdan sayfa al ya da çektiğin fotoğrafları seç.' : 'Kâğıdı koyu bir zemine koy, dört köşesi görünsün. Kenarları kendim bulurum.')),
    h('div.sbar', {}, native && h('button.btn.primary.big', { type: 'button', onclick: fromDevice }, icon('scan-line', 22), h('span', {}, pages.length ? 'Tarayıcıdan ekle' : 'Tarayıcıdan tara')), isTouch && h('button.btn.primary.big', { type: 'button', onclick: shoot }, icon('camera', 22), h('span', {}, pages.length ? 'Sayfa ekle' : 'Fotoğraf çek')),
      h('button.btn.big', { type: 'button', onclick: async () => addFiles(await pickFiles({ accept: 'image/*', multiple: true })) }, icon('images', 22), h('span', {}, isTouch ? 'Galeriden' : 'Resim seç'))));
}
function swap(i, d) { const j = i + d; if (j < 0 || j >= pages.length) return; [pages[i], pages[j]] = [pages[j], pages[i]]; const n = pages.map(p => p.n).sort((a, b) => a - b); pages.forEach((p, k) => { p.n = n[k]; save(p); }); draw(); }
async function leave() {
  if (pages.length) { const r = await ask({ title: 'Tarama bitmedi', text: 'Sayfalar bu cihazda bekleyebilir ya da silinebilir.', ok: 'Beklesin', cancel: 'Taramaya dön', extra: [['del', 'Sil']] }); if (!r) return; if (r.button === 'del') { await store.clear('scan'); } }
  pages = []; onDone(null);
}
async function edit(p) { // köşe ve filtre
  const c = await decode(p.orig, 1600), u = URL.createObjectURL(await jpg(c)); let q = structuredClone(p.corners), filter = p.filter, rot = p.rot;
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), poly = document.createElementNS(NS, 'polygon'); svg.setAttribute('viewBox', '0 0 1 1'); svg.setAttribute('preserveAspectRatio', 'none'); svg.append(poly);
  const wrap = h('div.cropimg', {}, h('img', { src: u, alt: 'Taranan sayfa', draggable: false }), svg), dots = q.map((_, i) => h('button.dot', { type: 'button', 'aria-label': `${i + 1}. köşe` })); wrap.append(...dots);
  const upd = () => { poly.setAttribute('points', q.map(a => a.join(',')).join(' ')); dots.forEach((d, i) => { d.style.left = q[i][0] * 100 + '%'; d.style.top = q[i][1] * 100 + '%'; }); };
  dots.forEach((d, i) => { d.onpointerdown = e => { e.preventDefault(); d.setPointerCapture(e.pointerId); d.onpointermove = m => { const r = wrap.getBoundingClientRect(); q[i] = [Math.min(1, Math.max(0, (m.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (m.clientY - r.top) / r.height))]; upd(); }; };
    d.onpointerup = d.onpointercancel = () => { d.onpointermove = null; }; d.onkeydown = e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (k) { e.preventDefault(); q[i] = q[i].map((v, a) => Math.min(1, Math.max(0, v + k[a] * 0.005))); upd(); } }; }); upd();
  const seg = h('div.seg', { role: 'group', 'aria-label': 'Görünüm' }), segs = () => seg.replaceChildren(...FILTERS.map(([k, l]) => h('button' + (k === filter ? '.on' : ''), { type: 'button', 'aria-pressed': k === filter, onclick: () => { filter = k; segs(); } }, l))); segs();
  const rl = h('span', {}, rot ? `${rot}°` : 'Döndür');
  root.replaceChildren(h('div.bar', {}, iconBtn('x', 'Vazgeç', () => { URL.revokeObjectURL(u); draw(); }), h('strong', {}, 'Köşeleri kağıda oturt'), h('span.grow'), h('button.btn.primary', { type: 'button', onclick: async () => { const b = busy('İşleniyor…'); try { Object.assign(p, { corners: q, filter, rot }); await render(p); await save(p); } finally { b.done(); URL.revokeObjectURL(u); draw(); } } }, 'Uygula')),
    h('div.crop', {}, wrap), h('div.sbar.col', {}, seg, h('div.row', {}, h('button.btn', { type: 'button', onclick: () => { q = [[0, 0], [1, 0], [1, 1], [0, 1]]; upd(); } }, icon('maximize', 18), h('span', {}, 'Tüm resim')), h('button.btn', { type: 'button', onclick: () => { rot = (rot + 90) % 360; rl.textContent = rot ? `${rot}°` : 'Döndür'; } }, icon('rotate-cw', 18), rl))));
}
async function finish() {
  const r = await ask({ title: 'Taramayı bitir', fields: [into && { key: 'k', type: 'cards', label: 'Taranan sayfalar', options: [['new', 'Yeni belge olsun', '', 'file-plus'], ['add', 'Açık belgenin sonuna eklensin', into, 'file-down']] }, { key: 'n', label: 'Belge adı', value: title, show: v => v.k !== 'add' }, { key: 'o', label: 'Yazıları tanı (arama ve kopyalama için)', type: 'checkbox', value: (localStorage.scanOcr ?? (native ? '1' : '')) === '1', hint: native ? '' : 'Telefonda sayfa başına yarım dakika kadar sürebilir.' }], ok: into ? 'Bitir' : 'PDF yap' }); if (!r) return; localStorage.scanOcr = r.o ? '1' : ''; const b = busy('PDF hazırlanıyor…');
  try {
    const d = await PDFDocument.create();
    for (const [i, p] of pages.entries()) { b.set(pages.length > 3 ? `PDF hazırlanıyor… ${i + 1} / ${pages.length}` : null); let W, H; const land = p.w > p.h, r2 = Math.max(p.w, p.h) / Math.min(p.w, p.h), a4 = Math.abs(r2 / Math.SQRT2 - 1) < 0.02, L = 841.89; if (p.dpi) { W = p.w / p.dpi * 72; H = p.h / p.dpi * 72; const s = land ? [L, 595.28] : [595.28, L]; if (Math.abs(W / s[0] - 1) < .015 && Math.abs(H / s[1] - 1) < .015) [W, H] = s; } else { const S = a4 ? 595.28 : L / r2; [W, H] = land ? [L, S] : [S, L]; }
      const g = d.addPage([W, H]); if (p.mono || p.filter === 'bw') { const ref = oneBit(d.context, await decode(p.out, 1e5), true), nm = g.node.newXObject('Im', ref); g.pushOperators(...draw1(nm, W, H)); } else g.drawImage(await d.embedJpg(await p.out.arrayBuffer()), { x: 0, y: 0, width: W, height: H }); }
    d.setTitle(r.k === 'add' ? '' : r.n); d.setCreator('MarsPDF'); d.setProducer('MarsPDF'); const bytes = await d.save(); b.done(); pages.forEach(p => p.url && URL.revokeObjectURL(p.url)); pages = [];
    await onDone({ name: pdfName(r.n || title), bytes, ocr: r.o, add: r.k === 'add' }); await store.clear('scan');
  } catch (e) { console.error(e); b.done(); toast('PDF hazırlanamadı: ' + e.message, { error: true }); }
}
const draw1 = (n, w, hh) => [O.pushGraphicsState(), O.concatTransformationMatrix(w, 0, 0, hh, 0, 0), O.drawObject(n), O.popGraphicsState()];
