// "Nesne düzenle": sayfanın kendi resimlerine ve çizimlerine tıklayıp taşı, boyutlandır, döndür, kırp, değiştir, sil.
import { h, btn, iconBtn, toast, ask, icon, pickFiles, toImage, downloadBytes, busy } from './ui.js';
import { read, paints } from './analiz.js';
import { render, embedded, canvas, encode } from './resim.js';
import { editObjects, objectsOf, rawJpeg, mul, inv, at } from './nesne.js';
import { handles, pull, cropFrame, pullCrop } from './cerceve.js';
import { PDFDocument } from '../vendor/pdf-lib.js';
import { ed, el, views, overlay, props, layoutPages, quick, repaint, drag, atPage, shapeOf, setTool, add, refreshPage, select } from './editor.js';
const NS = 'http://www.w3.org/2000/svg', svg = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); return e; };
const cache = new WeakMap(), area = b => (b[2] - b[0]) * (b[3] - b[1]), un = (a, b) => a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : [...b];

// ---------- sayfadaki nesneler ----------
export async function objsOf(p) { const c = cache.get(p); if (c && c.pdf === p.pdf && c.rot === p.rot) return c; if (!p.pdf) return { items: [], pdf: null }; const { pdf, rot } = p, moved = () => p.pdf !== pdf || p.rot !== rot; let r; try { r = await read(p); } catch (e) { if (!moved()) throw e; } if (moved()) return objsOf(p); const o = { pdf, rot, r, items: group(r) }; cache.set(p, o); return o; }
export const cached = p => { const c = cache.get(p); return c && c.pdf === p.pdf && c.rot === p.rot ? c : null; };
function group(r) {
  const out = [], page = r.W * r.H, im = r.imgs.filter(i => !i.an && i.x1 - i.x0 > 3 && i.y1 - i.y0 > 3 && !(i.id && String(i.id).startsWith('mask')));
  const up = im.map((_, i) => i), root = i => up[i] === i ? i : up[i] = root(up[i]), near = (a, b, t = .8) => Math.abs(a - b) < t; // şeritlere bölünmüş ya da üst üste konmuş parçalar tek resimdir
  for (let i = 0; i < im.length; i++) for (let j = i + 1; j < Math.min(im.length, i + 400); j++) { const a = im[i], b = im[j]; if (near(a.x0, b.x0) && near(a.x1, b.x1) && (near(a.y0, b.y0) && near(a.y1, b.y1) || near(a.y1, b.y0, 1.2) || near(b.y1, a.y0, 1.2)) || near(a.y0, b.y0) && near(a.y1, b.y1) && (near(a.x1, b.x0, 1.2) || near(b.x1, a.x0, 1.2))) up[root(j)] = root(i); }
  const by = new Map(); im.forEach((x, i) => { const k = root(i); by.set(k, [...(by.get(k) || []), x]); }); for (const l of by.values()) { let b = null; for (const x of l) b = un(b, [x.x0, x.y0, x.x1, x.y1]); out.push({ kind: 'img', imgs: l, ops: new Set(l.map(x => x.o)), box: b, o: l[0].o }); }
  const one = new Map(), put = (x, art) => { if (x.o >= (r.annAt ?? 1e9)) return; const q = one.get(x.o) || { b: null, art: false }; q.b = un(q.b, [x.x0, x.y0, x.x1, x.y1]); q.art ||= art; one.set(x.o, q); }; r.fills.forEach(x => { if (r.raw.has(x.o)) put(x, false); }); r.lines.forEach(x => { if (r.raw.has(x.o)) put(x, false); }); r.art.forEach(x => { if (!x.shade && r.raw.has(x.o)) put(x, x.curve || x.n > 5); });
  const L = [...one].map(([o, q]) => ({ o, b: q.b, art: q.art, ops: new Set([o]) })), arts = L.filter(q => q.art); let groups = []; if (arts.length < 1500) for (const a of arts) { let g = { b: [...a.b], ops: new Set(a.ops), art: true }; groups = groups.filter(q => { const hit = q.b[0] < g.b[2] + 2 && q.b[2] > g.b[0] - 2 && q.b[1] < g.b[3] + 2 && q.b[3] > g.b[1] - 2; if (hit) { g.b = un(g.b, q.b); q.ops.forEach(o => g.ops.add(o)); } return !hit; }); groups.push(g); }
  for (const q of L) { if (q.art) continue; const g = groups.find(g => g.art && q.b[0] >= g.b[0] - 1.5 && q.b[2] <= g.b[2] + 1.5 && q.b[1] >= g.b[1] - 1.5 && q.b[3] <= g.b[3] + 1.5 && area(q.b) < .9 * area(g.b)); if (g) q.ops.forEach(o => g.ops.add(o)); else groups.push(q); }
  for (const i of out) i.raw = []; for (const g of groups) out.push({ kind: 'art', imgs: [], raw: [...g.ops].map(o => r.raw.get(o)), ops: g.ops, box: g.b, o: Math.min(...g.ops), back: area(g.b) > .8 * page }); return out;
}
const hitAll = (p, P) => { const c = cached(p); if (!c) return []; const t = 3.5 / ed.scale; return c.items.filter(i => !i.back && P[0] >= i.box[0] - t && P[0] <= i.box[2] + t && P[1] >= i.box[1] - t && P[1] <= i.box[3] + t).sort((a, b) => area(a.box) + (a.kind === 'img' ? 0 : 30) - area(b.box)); };
export const objAt = (p, P) => hitAll(p, P)[0] || null;
export const imageAt = (p, P) => hitAll(p, P).find(i => i.kind === 'img') || null;
export function drawObjs(p, g) { // araç açıkken: resimlerin çevresi kesik çizgili, üstüne gelinen çizim vurgulu
  const c = cached(p), k = 1 / ed.scale; if (!c) { if (p.pdf && !p._oq) { p._oq = objsOf(p).then(() => { p._oq = null; if (ed.tool === 'obj') overlay(p); }, e => { p._oq = null; console.warn(e); }); } return; }
  for (const i of c.items) if (i.kind === 'img' && !(ed.im?.p === p && ed.im.item === i)) { const [a, b, x, y] = i.box; g.append(svg('rect', { x: a - 1, y: b - 1, width: x - a + 2, height: y - b + 2, class: 'blk im', 'stroke-width': k })); }
  const hov = svg('rect', { class: 'blk hov', 'stroke-width': 1.4 * k, visibility: 'hidden' }); g.append(hov);
  g.onpointermove = e => { if (ed.im || e.buttons) return hov.setAttribute('visibility', 'hidden'); const i = objAt(p, atPage(e, g)); g.style.cursor = i ? 'pointer' : 'crosshair'; if (!i) return hov.setAttribute('visibility', 'hidden'); const [a, b, x, y] = i.box; for (const [n, v] of [['x', a - 1.5], ['y', b - 1.5], ['width', x - a + 3], ['height', y - b + 3], ['visibility', 'visible']]) hov.setAttribute(n, v); };
}

// ---------- düzenleme oturumu ----------
function frameOf(item) { // {cx,cy,w,h,rot}: resim eğikse çerçeve de eğik durur
  const i = item.imgs.length === 1 && item.imgs[0], m = i?.m; if (i && !i.clipped && Math.abs(m[0] * m[2] + m[1] * m[3]) < .02 * Math.hypot(m[0], m[1]) * Math.hypot(m[2], m[3])) { let a = Math.atan2(m[1], m[0]) * 180 / Math.PI, w = Math.hypot(m[0], m[1]), H = Math.hypot(m[2], m[3]), t = ((a % 90) + 90) % 90; if (t > 45) t -= 90; const turn = Math.round((a - t) / 90); if (turn % 2) [w, H] = [H, w]; const [cx, cy] = at(m, .5, .5); return { cx, cy, w, h: H, rot: Math.abs(t) < .05 ? 0 : (t + 360) % 360 }; }
  const [a, b, c, d] = item.box; return { cx: (a + c) / 2, cy: (b + d) / 2, w: Math.max(1, c - a), h: Math.max(1, d - b), rot: 0 }; }
async function picture(p, item, f, dpi = 0) { // yalnızca seçilen nesneler, saydam zeminde ve düz duruşta
  const k = dpi ? dpi / 72 : Math.min(4, Math.max(1.5, ed.scale * (devicePixelRatio || 1))), q = await render(p, { dpi: k * 72, bg: 'rgba(0,0,0,0)', only: (i, l) => item.ops.has(i) || !paints(l, i) }), c = canvas(f.w * q.k, f.h * q.k), x = c.getContext('2d'); x.translate(c.width / 2, c.height / 2); x.rotate(-f.rot * Math.PI / 180); x.drawImage(q.c, -f.cx * q.k, -f.cy * q.k); return c; }
const blobUrl = c => new Promise(r => c.toBlob(b => r(URL.createObjectURL(b))));
export async function start(p, item) {
  if (ed.doc.readOnly) return; const f = frameOf(item), my = ed.im = { p, item, f0: f, o: { type: 'image', src: null, opacity: 1, ...f }, order: null };
  overlay(p); props(); try { const c = await picture(p, item, f); if (ed.im !== my) return; my.o.src = await blobUrl(c); const i = new Image(); i.src = my.o.src; await i.decode().catch(() => {}); } catch (e) { console.error(e); }
  if (ed.im !== my) return; overlay(p); repaint(p); return my;
}
export const hidden = p => ed.im?.p === p && ed.im.o.src ? ed.im.item.ops : null; // çizilirken atlanacak işlemler
const Rm = (deg, sx = 1, sy = 1) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [c * sx, s * sx, -s * sy, c * sy, 0, 0]; };
const viewMove = (f, o) => mul(mul([1, 0, 0, 1, -f.cx, -f.cy], mul(Rm(-f.rot), [(o.fx || 1) * o.w / f.w, 0, 0, (o.fy || 1) * o.h / f.h, 0, 0])), mul(Rm(o.rot), [1, 0, 0, 1, o.cx, o.cy]));
const changed = s => { const { f0: f, o } = s; return Math.abs(f.cx - o.cx) + Math.abs(f.cy - o.cy) + Math.abs(f.w - o.w) + Math.abs(f.h - o.h) > .02 || Math.abs(f.rot - o.rot) > .01 || (o.fx || 1) < 0 || (o.fy || 1) < 0 || o.opacity < .999 || !!s.order || !!s.color; };
const frameMatrix = f => mul([f.w, 0, 0, -f.h, -f.w / 2, f.h / 2], mul(Rm(f.rot), [1, 0, 0, 1, f.cx, f.cy])); // birim kareyi görünüm koordinatındaki çerçeveye oturtur
export function matcher(p, item) { // görünümdeki nesne -> içerik akışındaki işlem
  const T = p.vp(1).transform, boxes = item.raw, near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < Math.max(.06, Math.abs(b[i]) * 4e-4));
  return e => { if (e.k === 'img') { if (!item.imgs.length) return false; const m = mul(e.m, T); return item.imgs.some(i => near(m, i.m)); } if (!boxes.length) return false; const P = [[e.box[0], e.box[1]], [e.box[2], e.box[1]], [e.box[2], e.box[3]], [e.box[0], e.box[3]]].map(q => at(T, ...q)), b = [Math.min(...P.map(q => q[0])), Math.min(...P.map(q => q[1])), Math.max(...P.map(q => q[0])), Math.max(...P.map(q => q[1]))]; return boxes.some(q => near(b, q)); };
}
async function apply(p, item, fn, msg = 'Değiştiriliyor…') { // fn(doc) -> editObjects ayarları
  const { doc } = ed, v = views.get(p), tag = h('div.saving', {}, msg); v?.append(tag); let n = 0; const shared = doc.pages.filter(q => q.src === p.src && q.idx === p.idx).length > 1;
  const job = (async () => { const a = await doc.rewrite(p.src, async d => { const opt = await fn(d); n = editObjects(d, d.getPage(p.idx), { match: matcher(p, item), ...opt }); }, () => n > 0, shared ? p : null); if (!a) throw new Error('bu PDF\'in yapısı bu nesneyi değiştirmeye izin vermiyor'); doc.change(a); })().catch(e => { console.error(e); toast('Değiştirilemedi: ' + e.message, { error: true }); }).finally(() => { tag.remove(); if (ed.busy === job) ed.busy = null; layoutPages(); repaint(p); props(); quick(); }); ed.busy = job; return job;
}
const toUser = (p, Dv) => { const T = p.vp(1).transform; return mul(mul(T, Dv), inv(T)); };
function close(s) { ed.im = null; if (s.o.src) setTimeout(() => URL.revokeObjectURL(s.o.src), 4000); }
export function cancel() { const s = ed.im; if (!s) return; close(s); overlay(s.p); repaint(s.p); props(); }
export function commit() { const s = ed.im; if (!s) return ed.busy; if (!changed(s)) { cancel(); return ed.busy; } const { p, item, f0, o } = s; close(s); overlay(p); props();
  return apply(p, item, () => ({ D: toUser(p, viewMove(f0, o)), alpha: o.opacity < .999 ? o.opacity : null, order: s.order, tint: item.imgs[0]?.mask, color: s.color || null })); }
export function remove() { const s = ed.im; if (!s) return; const { p, item } = s; close(s); overlay(p); props(); return apply(p, item, () => ({ del: true }), 'Siliniyor…').then(() => toast(item.kind === 'img' ? 'Resim dosyadan silindi.' : 'Çizim silindi.', { ms: 2500 })); }
const embed = async (d, c, alpha) => { const e = await encode(c, { alpha, jpeg: alpha ? false : undefined }); return e.ext === 'png' ? (await d.embedPng(e.bytes)) : (await d.embedJpg(e.bytes)); };
async function swap(s, c, alpha, M) { // resmi yeni görüntüyle değiştir; M: görünümde birim kare matrisi
  const { p, item, f0, o } = s; close(s); overlay(p); props(); const moved = mul(M, viewMove(f0, o)); return apply(p, item, async d => { const im = await embed(d, c, alpha); await im.embed(); return { swap: { ref: im.ref, M: mul(moved, inv(p.vp(1).transform)) }, alpha: o.opacity < .999 ? o.opacity : null, order: s.order }; }); }
async function pixels(s) { // resmin kendi çözünürlüğündeki hâli, görünümdeki duruşuyla
  const { p, item, f0 } = s, i = item.imgs.length === 1 && item.imgs[0]; if (i && !i.mask && !i.clipped && !i.skew) { const e = await embedded(p, i).catch(() => null); if (e) { let { c } = e; if (i.m[0] < 0 || i.m[3] > 0) { const q = canvas(c.width, c.height), x = q.getContext('2d'); x.translate(i.m[0] < 0 ? c.width : 0, i.m[3] > 0 ? c.height : 0); x.scale(i.m[0] < 0 ? -1 : 1, i.m[3] > 0 ? -1 : 1); x.drawImage(c, 0, 0); c = q; } return { c, alpha: e.alpha }; } }
  return { c: await picture(p, item, f0, 300), alpha: true }; }

// ---------- resim araçları: hem sayfanın kendi resmi hem sonradan eklenen resim için ----------
export async function fileCanvas(f, max = 4000) { const im = await toImage(f), W = im.width || im.naturalWidth, H = im.height || im.naturalHeight, k = Math.min(1, max / Math.max(W, H)), c = canvas(W * k, H * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return { c, alpha: /png|webp|gif|svg/.test(f.type) && clear(c) }; }
const clear = c => { const s = canvas(Math.min(80, c.width), Math.min(80, c.height)), x = s.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, s.width, s.height); const d = x.getImageData(0, 0, s.width, s.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true; return false; };
const srcCanvas = async src => { const i = new Image(); i.src = src; await i.decode(); const c = canvas(i.naturalWidth, i.naturalHeight); c.getContext('2d').drawImage(i, 0, 0); return c; }, toSrc = (c, alpha) => alpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', .93);
const part = (c, r) => { const x = Math.round(r.l * c.width), y = Math.round(r.t * c.height), q = canvas(Math.max(1, Math.round((r.r - r.l) * c.width)), Math.max(1, Math.round((r.b - r.t) * c.height))); q.getContext('2d').drawImage(c, -x, -y); return q; };
const inner = (f, r) => { const a = f.rot * Math.PI / 180, dx = ((r.l + r.r) / 2 - .5) * f.w, dy = ((r.t + r.b) / 2 - .5) * f.h; return { cx: f.cx + dx * Math.cos(a) - dy * Math.sin(a), cy: f.cy + dx * Math.sin(a) + dy * Math.cos(a), w: f.w * (r.r - r.l), h: f.h * (r.b - r.t), rot: f.rot }; };
const fitIn = (f, W, H) => { const k = Math.min(f.w / W, f.h / H); return { ...f, w: W * k, h: H * k }; };
const cur = () => ed.im ? { s: ed.im, o: ed.im.o, p: ed.im.p } : ed.sel ? { o: ed.sel.p.objs[ed.sel.i], p: ed.sel.p } : null;
const touch = (x, fn) => { if (x.s) { fn(); overlay(x.p); props(); } else { ed.doc.change(fn); refreshPage(x.p); } };
export async function replaceImage() { const x = cur(); if (!x) return; const [f] = await pickFiles({ accept: 'image/*' }); if (!f) return; let q; try { q = await fileCanvas(f); } catch { return toast('Bu resim açılamadı.', { error: true }); }
  if (x.s) return swap(x.s, q.c, q.alpha, frameMatrix(fitIn(x.s.f0, q.c.width, q.c.height))); touch(x, () => { Object.assign(x.o, fitIn(x.o, q.c.width, q.c.height), { src: toSrc(q.c, q.alpha) }); }); }
export function cropStart() { const x = cur(); if (!x) return; ed.crop = { x, r: { l: 0, t: 0, r: 1, b: 1 } }; overlay(x.p); props(); }
export function cropEnd(ok) { const c = ed.crop; if (!c) return; ed.crop = null; const { x, r } = c, full = r.l < .002 && r.t < .002 && r.r > .998 && r.b > .998; if (!ok || full) { overlay(x.p); return props(); }
  return (async () => { if (x.s) { const q = await pixels(x.s); return swap(x.s, part(q.c, r), q.alpha, frameMatrix(inner(x.s.f0, r))); } const sc = await srcCanvas(x.o.src), rr = { l: x.o.fx < 0 ? 1 - r.r : r.l, r: x.o.fx < 0 ? 1 - r.l : r.r, t: x.o.fy < 0 ? 1 - r.b : r.t, b: x.o.fy < 0 ? 1 - r.t : r.b }; touch(x, () => { Object.assign(x.o, inner(x.o, r), { src: toSrc(part(sc, rr), x.o.src.startsWith('data:image/png')) }); }); })().catch(e => { console.error(e); toast('Kırpılamadı: ' + e.message, { error: true }); }); }
export async function adjust() { // parlaklık, karşıtlık, renk
  const x = cur(); if (!x) return; const q = x.s ? await pixels(x.s) : { c: await srcCanvas(x.o.src), alpha: x.o.src.startsWith('data:image/png') }, k = Math.min(1, 460 / q.c.width, 300 / q.c.height), v = canvas(q.c.width * k, q.c.height * k); v.className = 'imgprev';
  const F = r => `brightness(${r.b / 100}) contrast(${r.c / 100}) saturate(${r.g === 'gri' ? 0 : r.s / 100})${r.g === 'sepya' ? ' sepia(.75)' : ''}${r.g === 'ters' ? ' invert(1)' : ''}`, draw = r => { const g = v.getContext('2d'); g.clearRect(0, 0, v.width, v.height); g.filter = F(r); g.drawImage(q.c, 0, 0, v.width, v.height); if (r.g === 'sb') mono(v); };
  const mono = c => { const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height); for (let i = 0; i < d.data.length; i += 4) { const l = d.data[i] * .3 + d.data[i + 1] * .59 + d.data[i + 2] * .11 > 128 ? 255 : 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = l; } g.putImageData(d, 0, 0); };
  const r = await ask({ title: 'Resmi ayarla', wide: true, body: h('div.prevbox', {}, v), fields: [{ key: 'b', label: 'Parlaklık', type: 'range', min: 20, max: 220, value: 100, half: 1 }, { key: 'c', label: 'Karşıtlık', type: 'range', min: 20, max: 260, value: 100, half: 1 }, { key: 's', label: 'Renk canlılığı', type: 'range', min: 0, max: 250, value: 100, half: 1 }, { key: 'g', label: 'Görünüm', type: 'select', half: 1, options: [['', 'Renkli'], ['gri', 'Gri'], ['sb', 'Siyah beyaz'], ['sepya', 'Eski fotoğraf'], ['ters', 'Renkleri ters çevir']] }], ok: 'Uygula', onchange: draw, onopen: a => draw(a.read()) }); if (!r || +r.b === 100 && +r.c === 100 && +r.s === 100 && !r.g) return;
  const c = canvas(q.c.width, q.c.height), g = c.getContext('2d'); g.filter = F(r); g.drawImage(q.c, 0, 0); if (r.g === 'sb') mono(c); if (x.s) return swap(x.s, c, q.alpha, frameMatrix(x.s.f0)); touch(x, () => { x.o.src = toSrc(c, q.alpha); }); }
export async function saveImage(x = cur()) { if (!x) return; try { let b = null, ext = 'png'; const base = ed.doc.name.replace(/\.pdf$/i, '') + ' - resim'; if (x.s) { const i = x.s.item; if (i.kind === 'img' && i.imgs.length === 1) { const d = await PDFDocument.load(ed.doc.sources[x.p.src].bytes, { updateMetadata: false }), e = objectsOf(d, d.getPage(x.p.idx)).find(matcher(x.p, i)); b = e && rawJpeg(d, e); if (b) ext = 'jpg'; } if (!b) { const q = await pixels(x.s), e = await encode(q.c, { alpha: q.alpha }); b = e.bytes; ext = e.ext === 'jpeg' ? 'jpg' : 'png'; } } else { b = new Uint8Array(await (await fetch(x.o.src)).arrayBuffer()); ext = x.o.src.startsWith('data:image/png') ? 'png' : 'jpg'; } downloadBytes(`${base}.${ext}`, b, ext === 'png' ? 'image/png' : 'image/jpeg'); } catch (e) { toast('Kaydedilemedi: ' + e.message, { error: true }); } }
export async function copyImage(x = cur()) { if (!x) return; try { const c = x.s ? (await pixels(x.s)).c : await srcCanvas(x.o.src); await navigator.clipboard.write([new ClipboardItem({ 'image/png': new Promise(r => c.toBlob(r, 'image/png')) })]); toast('Resim kopyalandı.', { ms: 1800 }); } catch { toast('Resim kopyalanamadı.', { error: true }); } }
const turn = d => { const x = cur(); touch(x, () => { x.o.rot = ((x.o.rot + d) % 360 + 360) % 360; }); }, flipBy = k => { const x = cur(); touch(x, () => { x.o[k] = -(x.o[k] || 1); }); };
const MM = 25.4 / 72, size = (o, k, v) => { const f = v / MM / o[k]; o.w *= f; o.h *= f; };

const loose = (p, item) => { const f = frameOf(item); return { p, o: { ...f }, s: { p, item, f0: f, o: { opacity: 1, ...f } } }; };
export const menuFor = (p, item, w) => [w && ['square-mouse-pointer', 'Resmi düzenle', async () => { setTool('obj'); await objsOf(p); start(p, item); }], w && ['image', 'Resmi değiştir', async () => { setTool('obj'); await start(p, item); replaceImage(); }], ['download', 'Resmi kaydet', () => saveImage(loose(p, item))], ['copy', 'Resmi kopyala', () => copyImage(loose(p, item))], w && ['trash-2', 'Resmi sil', () => apply(p, item, () => ({ del: true }), 'Siliniyor…').then(() => toast('Resim dosyadan silindi.', { ms: 2500 })), 'danger']]; // sağ tık
export function tools(num, tog) { // özellik çubuğu
  if (ed.crop) return [h('b', {}, 'Kırp'), h('span.hint', {}, 'Kalacak bölümü köşelerden ayarla.'), h('span.grow'), h('button.btn.sm', { type: 'button', onclick: () => cropEnd(false) }, 'Vazgeç'), h('button.btn.sm.primary', { type: 'button', onclick: () => cropEnd(true) }, icon('check', 16), h('span', {}, 'Kırp'))];
  const x = cur(), s = x.s, img = !s || s.item.kind === 'img', out = [h('b', {}, img ? 'Resim' : 'Çizim')], b = (ic, l, fn) => tog(ic, l, 0, fn);
  if (img) out.push(btn('image', 'Değiştir', replaceImage, 'sm'), b('crop', 'Kırp', cropStart), b('sliders-horizontal', 'Parlaklık, karşıtlık ve renk', adjust));
  out.push(h('i.sep'), b('rotate-ccw', 'Sola döndür', () => turn(-90)), b('rotate-cw', 'Sağa döndür', () => turn(90)), b('flip-horizontal', 'Yatay çevir', () => flipBy('fx')), b('flip-vertical', 'Dikey çevir', () => flipBy('fy')), h('i.sep'), num('En (mm)', x.o.w * MM, 1, 2000, 1, v => touch(x, () => size(x.o, 'w', v))), num('Boy (mm)', x.o.h * MM, 1, 2000, 1, v => touch(x, () => size(x.o, 'h', v))), num('Saydamlık %', Math.round((1 - (x.o.opacity ?? 1)) * 100), 0, 95, 5, v => touch(x, () => { x.o.opacity = 1 - v / 100; })));
  if (s) { if (!img) out.push(h('label', {}, 'Renk', h('input', { type: 'color', value: s.color || '#111111', onchange: e => { s.color = e.target.value; props(); } }))); else out.push(b('bring-to-front', 'En öne getir', () => { s.order = 'front'; commit(); }), b('send-to-back', 'En arkaya gönder', () => { s.order = 'back'; commit(); })); }
  if (img) out.push(h('i.sep'), b('download', 'Resmi kaydet', () => saveImage()), b('copy', 'Resmi kopyala', () => copyImage())); return out;
}

// ---------- işaretçi ----------
const slide = (p, e, move, up) => drag(views.get(p), e, move, up); // çizim yenilense de konum doğru kalsın diye sayfanın kendisine göre
export function down(e, p, g, P) { // nesne aracı; true = ilgilenildi
  const s = ed.im;
  if (ed.crop) { const id = e.target._c; if (id && ed.crop.x.p === p) { e.preventDefault(); const c = ed.crop, r0 = { ...c.r }; slide(p, e, q => { c.r = pullCrop(c.x.o, r0, id, P, q); overlay(p); }, () => {}); } return true; }
  if (s) { const h0 = e.target._h, mine = e.target.closest('.nat'); if (s.p === p && (h0 || mine)) { e.preventDefault(); const o0 = structuredClone(s.o); slide(p, e, (q, ev) => { if (h0) pull(s.o, o0, h0, q, ev.shiftKey); else { s.o.cx = o0.cx + q[0] - P[0]; s.o.cy = o0.cy + q[1] - P[1]; if (ev.shiftKey) Math.abs(q[0] - P[0]) > Math.abs(q[1] - P[1]) ? s.o.cy = o0.cy : s.o.cx = o0.cx; } overlay(p); }, () => { overlay(p); props(); }); return true; }
    const j = commit(); if (ed.tool !== 'obj') return true; e.preventDefault(); if (j) { j.then(async () => { await objsOf(p); const i = objAt(p, P); if (i && !ed.im && ed.tool === 'obj') start(p, i); }); return true; } }
  if (ed.tool !== 'obj') return false; e.preventDefault(); const i = objAt(p, P);
  if (i) { let D = [0, 0]; start(p, i); slide(p, e, q => { D = [q[0] - P[0], q[1] - P[1]]; const c = ed.im; if (c?.item === i && Math.hypot(...D) * ed.scale > 3) { c.o.cx = c.f0.cx + D[0]; c.o.cy = c.f0.cy + D[1]; overlay(p); } }, () => { overlay(p); props(); }); return true; }
  const r = svg('rect', { class: 'blk hov', 'stroke-width': 1.4 / ed.scale }); g.append(r); let b = null; // boş yerden sürükle: içindekilerin hepsini seç
  slide(p, e, q => { b = [Math.min(P[0], q[0]), Math.min(P[1], q[1]), Math.max(P[0], q[0]), Math.max(P[1], q[1])]; for (const [n, v] of [['x', b[0]], ['y', b[1]], ['width', b[2] - b[0]], ['height', b[3] - b[1]]]) r.setAttribute(n, v); }, async () => { r.remove(); if (!b || b[2] - b[0] < 4) return; const c = await objsOf(p), l = c.items.filter(i => !i.back && i.box[0] >= b[0] - 1 && i.box[1] >= b[1] - 1 && i.box[2] <= b[2] + 1 && i.box[3] <= b[3] + 1); if (!l.length) return toast('Bu alanda resim ya da çizim yok. Yazı için "Metni değiştir"i kullan.'); const use = l; start(p, { kind: use.every(i => i.kind === 'img') ? 'img' : use.some(i => i.kind === 'img') ? 'mix' : 'art', imgs: use.flatMap(i => i.imgs), raw: use.flatMap(i => i.raw), ops: new Set(use.flatMap(i => [...i.ops])), box: use.reduce((a, i) => un(a, i.box), null), o: use[0].o }); }); return true;
}
export function key(k, e) { // true = tuş kullanıldı
  if (ed.crop) { if (k === 'escape') cropEnd(false); else if (k === 'enter') cropEnd(true); else return false; return true; } const s = ed.im; if (!s) return false;
  if (k === 'escape') cancel(); else if (k === 'enter') commit(); else if (k === 'delete' || k === 'backspace') remove(); else if (k.startsWith('arrow')) { const d = e.shiftKey ? 10 : 1; s.o.cx += k === 'arrowleft' ? -d : k === 'arrowright' ? d : 0; s.o.cy += k === 'arrowup' ? -d : k === 'arrowdown' ? d : 0; overlay(s.p); } else return false; return true;
}
export function draw(p, g) { const k = 1 / ed.scale; if (ed.crop?.x.p === p) { if (ed.im?.p === p && ed.im.o.src) { const n = shapeOf(ed.im.o); g.append(n); } return cropFrame(g, ed.crop.x.o, ed.crop.r, k); } const s = ed.im; if (s?.p !== p) return; const n = shapeOf(s.o); n.classList.add('nat'); g.append(n); handles(g, s.o, k); }
