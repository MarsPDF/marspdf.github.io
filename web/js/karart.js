// Kalıcı karartma: işaretli yerin altındaki yazı harf harf, resim nokta nokta dosyadan çıkar; sayfa resme dönüşmez.
// Karmaşık çizim içeren ya da denetimden geçmeyen sayfa eskisi gibi resme çevrilir.
import { PDFDocument, PDFName, PDFDict, PDFArray, PDFString, PDFHexString } from '../vendor/pdf-lib.js';
import { ask, toast } from './ui.js';
import { ed, refreshAll, setTool, toCanvas, segments } from './editor.js';
import { Doc, Page, loadPdf, openBytes, plain, objBox } from './doc.js';
import { bake, paint, pruneFields, mute, COMMENTS } from './bake.js';
import { read, showsOf } from './analiz.js';
import { cutText, editObjects, objectsOf, mul, at, inv, boxOf } from './nesne.js';
import { embedded, canvas, encode, oneBit } from './resim.js';
import { fitText } from './text.js';

const N = s => PDFName.of(s), I = [1, 0, 0, 1, 0, 0], over = (a, b, e = 0) => a[0] < b[2] - e && a[2] > b[0] + e && a[1] < b[3] - e && a[3] > b[1] + e, within = (a, b) => { const e = Math.min(a[2] - a[0], a[3] - a[1]) < 1 ? -.5 : .8; return a[0] >= b[0] - e && a[1] >= b[1] - e && a[2] <= b[2] + e && a[3] <= b[3] + e; };
const touch = (a, R) => R.some(r => a[0] <= r[2] && a[2] >= r[0] && a[1] <= r[3] && a[3] >= r[1]), box = r => [r[0], r[1], r[0] + r[2], r[1] + r[3]], near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < Math.max(.06, Math.abs(b[i]) * 4e-4)), quad = m => [[0, 0], [1, 0], [1, 1], [0, 1]].map(q => at(m, ...q));
const share = (a, R) => { const s = (a[2] - a[0]) * (a[3] - a[1]); return s ? Math.max(...R.map(r => Math.max(0, Math.min(a[2], r[2]) - Math.max(a[0], r[0])) * Math.max(0, Math.min(a[3], r[3]) - Math.max(a[1], r[1])))) / s : 1; };
const marks = p => p.objs.filter(o => o.type === 'redact').map(o => box([o.x, o.y, o.w, o.h]));
const wordBox = w => [w[1] + .1 * w[3], w[2] + .2 * w[4], w[1] + .9 * w[3], w[2] + .8 * w[4]];

function sort(p, R) { // sayfaya sonradan eklenenler: dokunulmayan kalır, kutuya değen sayfaya işlenip onunla birlikte karartılır
  const stay = [], melt = []; for (const o of p.objs) { if (o.type === 'redact') continue; if (!R.some(r => over(box(objBox(o)), r))) { stay.push(o); continue; }
    if (o.type === 'ocr' && !o.rot) { const words = o.words.filter(w => !touch(wordBox(w), R)); if (words.length) stay.push({ ...o, words }); }
    else if (o.rects) { const rects = o.rects.filter(q => !R.some(r => over(box(q), r))); if (rects.length) stay.push({ ...o, rects }); }
    else if (!['note', 'link', 'field'].includes(o.type)) melt.push(o); } return [stay, melt];
}
async function stencil(p, i, b) { // kalıp resmi (tek renkli maske) saydam zeminde çizer
  const k = Math.min(4.2, Math.sqrt(24e6 / ((b[2] - b[0]) * (b[3] - b[1]) || 1))), vp = p.vp(k), full = canvas(vp.width, vp.height); await p.pdf.render({ canvas: full, viewport: vp, background: 'rgba(0,0,0,0)', annotationMode: 0, operationsFilter: q => q === i.o }).promise;
  const c = canvas((b[2] - b[0]) * k, (b[3] - b[1]) * k); c.getContext('2d').drawImage(full, -b[0] * k, -b[1] * k); return c;
}
async function scrub(doc, p, R, color) { // -> {names, text, n} ya da null: bu sayfa güvenle temizlenemiyor
  const page = doc.getPage(p.idx), ctx = doc.context, T = p.vp(1).transform, A = await read(p), shows = await showsOf(p.pdf, p.vp(1), true); if (A.complex) return null;
  // 1) yazılar
  let text = ''; const hit = g => { const y = g.c && touch(g.c, R); if (y) text += g.u || ''; else if (text && !/\s$/.test(text)) text += ' '; return y; }; if (cutText(doc, page, shows, hit, true) < 0) return null;
  // 2) çizimler: kutunun içinde kalan silinir, düz çizgi ve zemin kalır; karmaşık bir çizimin ortasına denk gelirse vazgeç
  const kill = [...A.raw.values()].filter(b => R.some(r => within(b, r))); for (const a of A.art) { const b = [a.x0, a.y0, a.x1, a.y1], raw = A.raw.get(a.o); if (!R.some(r => over(b, r, .3)) || raw && kill.includes(raw)) continue; if (raw && !a.pat && near(raw, b) && Math.max(b[2] - b[0], b[3] - b[1]) < 60 && share(b, R) > .3) { kill.push(raw); continue; } if (a.pat || a.n > 24) return null; }
  if (kill.length) { let odd = false; editObjects(doc, page, { del: true, match: e => { if (e.k !== 'path') return false; const b = boxOf([[e.box[0], e.box[1]], [e.box[2], e.box[1]], [e.box[2], e.box[3]], [e.box[0], e.box[3]]].map(q => at(T, ...q))); if (!kill.some(k => near(b, k))) return false; if (e.clip) odd = true; return !e.clip; } }); if (odd) return null; }
  // 3) resimler: kutunun altındaki noktalar boyanır, tümü kutudaysa silinir
  const plan = [], used = new Set(); objectsOf(doc, page).filter(e => e.k === 'img').forEach((e, k) => { const m = mul(e.m, T), i = A.imgs.find(i => !used.has(i) && near(m, i.m)), b = boxOf(quad(m)); if (i) used.add(i); if (R.some(r => over(b, r, .05))) plan.push({ k, m, b, i }); });
  for (const { k, m, b, i } of plan.reverse()) { let c = -1; const match = e => e.k === 'img' && ++c === k; if (!i || R.some(r => within(b, r))) { editObjects(doc, page, { match, del: true }); continue; }
    let pic, alpha = true, put = { sub: I }, V; if (i.mask) { pic = await stencil(p, i, b); V = [1 / (b[2] - b[0]), 0, 0, -1 / (b[3] - b[1]), -b[0] / (b[2] - b[0]), 1 + b[1] / (b[3] - b[1])]; put = { M: mul([b[2] - b[0], 0, 0, b[1] - b[3], b[0], b[3]], inv(T)) }; } else { const e = await embedded(p, i); V = inv(m); if (!e || !V) return null; ({ c: pic, alpha } = e); }
    const x = pic.getContext('2d'); if (i.mask) x.globalCompositeOperation = 'destination-out'; x.fillStyle = x.strokeStyle = i.mask ? '#000' : color; for (const r of R) { x.beginPath(); for (const q of [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]) { const [u, v] = at(V, ...q); x.lineTo(u * pic.width, (1 - v) * pic.height); } x.closePath(); x.fill(); x.lineWidth = 1; x.stroke(); }
    let ref = alpha ? null : oneBit(ctx, pic); if (!ref) { const e = await encode(pic, { alpha }), im = e.ext === 'png' ? await doc.embedPng(e.bytes) : await doc.embedJpg(e.bytes); await im.embed(); ({ ref } = im); } editObjects(doc, page, { match, swap: { ref, ...put } }); }
  // 4) bağlantı, form alanı ve başka programın yorumları
  const an = page.node.Annots(), dead = new Set(), names = [], get = r => { const d = ctx.lookup(r); return d instanceof PDFDict ? d : null; }; if (an) { const all = an.asArray(); for (const r of all) { const d = get(r), q = d?.lookup(N('Rect')); if (!(q instanceof PDFArray) || d.lookup(N('Subtype')) === N('Popup')) continue; const v = box(p.viewRect(q.asArray().map(z => (z.asNumber ? z : ctx.lookup(z)).asNumber()))); if (R.some(z => over(v, z, .5))) dead.add(r); }
    for (let more = dead.size > 0; more;) { more = false; for (const r of all) { const d = get(r); if (d && !dead.has(r) && (dead.has(d.get(N('IRT'))) || d.lookup(N('Subtype')) === N('Popup') && dead.has(d.get(N('Parent'))))) { dead.add(r); more = true; } } }
    for (const r of dead) { let d = get(r); if (d.lookup(N('Subtype')) !== N('Widget')) continue; const n = []; for (; d; d = d.lookup(N('Parent'))) { const t = d.lookup(N('T')); if (t instanceof PDFString || t instanceof PDFHexString) n.unshift(t.decodeText()); } names.push(n.join('.')); }
    for (let k = an.size() - 1; k >= 0; k--) if (dead.has(an.get(k))) an.remove(k); if (dead.size) { pruneFields(doc, dead); const af = doc.catalog.lookup(N('AcroForm')); if (names.length && af instanceof PDFDict) af.delete(N('XFA')); } }
  // 5) aynı bilginin saklandığı görünmeyen yerler: küçük resim, program verisi, erişilebilirlik yazıları
  for (const k of ['Thumb', 'PieceInfo', 'Metadata']) page.node.delete(N(k)); mute(doc, r => r === page.ref); return { names, text, n: shows.length };
}
async function picture(p, k) { const vp = p.vp(k), c = canvas(vp.width, vp.height); await p.pdf.render({ canvas: c, viewport: vp, background: '#fff', annotationMode: 0 }).promise; return c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height); }
async function proven(a, z, R, n, color) { // kutuda harf kalmamış, kutunun dışı değişmemiş, kutu boyanmış olmalı
  const s = await showsOf(z.pdf, z.vp(1), true); if (s.slice(0, n).some(l => l.some(g => g.c && touch(g.c, R)))) return false; const [W, H] = a.size, k = Math.min(1.25, Math.sqrt(2e6 / (W * H))), A = await picture(a, k), Z = await picture(z, k); let bad = 0, all = 0;
  const m = new Uint8Array(A.width * A.height); for (const r of R) for (let y = Math.max(0, Math.floor(r[1] * k - 2)); y < Math.min(A.height, r[3] * k + 2); y++) m.fill(1, y * A.width + Math.max(0, Math.floor(r[0] * k - 2)), y * A.width + Math.min(A.width, Math.ceil(r[2] * k + 2)));
  for (let i = 0, j = 0; i < m.length; i++, j += 4) if (!m[i]) { all++; if (Math.max(Math.abs(A.data[j] - Z.data[j]), Math.abs(A.data[j + 1] - Z.data[j + 1]), Math.abs(A.data[j + 2] - Z.data[j + 2])) > 60) bad++; } if (bad > Math.max(12, all * .001)) { console.info('karartma denetimi', bad, all); return false; }
  const c = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)); return R.every(r => { if (r[2] - r[0] < 4 || r[3] - r[1] < 4) return true; const j = (Math.min(Z.height - 1, Math.max(0, Math.round((r[1] + 1.6) * k))) * Z.width + Math.min(Z.width - 1, Math.max(0, Math.round((r[0] + 1.6) * k)))) * 4; return c.every((v, q) => Math.abs(v - Z.data[j + q]) < 40); });
}
const cover = (R, { color, label }) => R.flatMap(([x, y, X, Y]) => { const out = [{ type: 'white', x, y, w: X - x, h: Y - y, color }]; if (label) { const o = { type: 'text', align: 'center', rot: 0, cx: (x + X) / 2, cy: (y + Y) / 2, runs: [{ t: label, s: 10, c: color === '#000000' ? '#ffffff' : '#000000', f: 'sans', b: true }] }; fitText(o); const s = Math.min(14, 10 * Math.min((X - x - 3) / o.w, (Y - y) * .92 / o.h)); if (s >= 3.5) { o.runs[0].s = s; fitText(o); out.push(o); } } return out; });

export async function redactPages(d, list, opt = {}, b) { // -> {apply, flat: resme çevrilen sayfa sayısı, text, names}
  const o = { color: '#000000', label: '', ...opt }, groups = new Map(), bad = [], todo = [], names = new Set(); let text = '', k = 0; const say = () => b?.set(`Karartılıyor: ${Math.min(list.length, ++k)} / ${list.length}`, k / (list.length + 1));
  for (const p of list) { if (p.src == null) { bad.push(p); continue; } const twin = d.pages.some(q => q !== p && q.src === p.src && q.idx === p.idx), key = twin ? p : p.src; groups.set(key, [...(groups.get(key) || []), p]); }
  for (const [key, ps] of groups) { const s = ps[0].src, only = key === ps[0] ? key : null, stay = new Map(), melt = new Map(); let tmp = null; try { for (const p of ps) { const [a, z] = sort(p, marks(p)); stay.set(p, a); if (z.length) melt.set(p, z); }
      let { bytes, pdf } = d.sources[s]; if (melt.size) { const q = await PDFDocument.load(bytes, { updateMetadata: false }); for (const [p, l] of melt) await paint(q, q.getPage(p.idx), p, l); await q.flush(); bytes = await plain(q); pdf = tmp = await openBytes(bytes).promise; }
      const q = await PDFDocument.load(bytes, { updateMetadata: false }), done = []; for (const p of ps) { say(); const R = marks(p), v = new Page({ src: s, idx: p.idx, rot: p.rot, pdf: tmp ? await tmp.getPage(p.idx + 1) : p.pdf, doc: pdf }); let r = null; try { r = await scrub(q, v, R, o.color); } catch (e) { console.warn('karartma', e); } if (!r) { bad.push(p); continue; } await paint(q, q.getPage(p.idx), v, cover(R, o)); done.push([p, v, R, r]); }
      if (!done.length) continue; await q.flush(); const nb = await plain(q), np = await openBytes(nb).promise, ok = []; for (const [p, v, R, r] of done) { const z = new Page({ src: s, idx: p.idx, rot: p.rot, pdf: await np.getPage(p.idx + 1), doc: np }); if (await proven(v, z, R, r.n, o.color).catch(() => false)) { ok.push(p); r.names.forEach(n => names.add(n)); text += ' ' + r.text; } else bad.push(p); }
      if (!ok.length) { np.loadingTask.destroy(); continue; } const put = await d.adopt(s, { bytes: nb, pdf: np, info: d.sources[s].info }, only); todo.push(() => { put(); ok.forEach(p => { p.objs = stay.get(p); }); }); } finally { tmp?.loadingTask.destroy(); } }
  if (bad.length) todo.push(await raster(d, bad, o, b)); return { flat: bad.length, text, names: [...names], apply: () => { todo.forEach(f => f()); names.forEach(n => { delete d.forms[n]; }); d.clean = true; } };
}
async function raster(d, list, { color, label }, b) { // son çare: sayfa resme döner, kalan yazılar aranabilir katman olarak eklenir
  const made = [], out = await PDFDocument.create(), hit = (r, bs) => bs.some(o => over(box(r), o));
  for (const [n, p] of list.entries()) { b?.set(`Sayfa resme çevriliyor: ${n + 1} / ${list.length}`); const R = marks(p), stay = p.objs.filter(o => COMMENTS.has(o.type) && !hit(objBox(o), R)), body = new Page({ ...p, objs: p.objs.filter(o => o.type !== 'redact' && !stay.includes(o)) }); const { bytes } = await bake(d, [body], { flatten: true, plain: true }), src = await loadPdf(bytes), t = new Doc(''); src.own = null; t.pages = await t.addSource(src); const [q] = t.pages, c = await toCanvas(q, 200), x = c.getContext('2d'), k = c.width / q.size[0]; x.fillStyle = color; for (const r of R) x.fillRect(Math.floor(r[0] * k), Math.floor(r[1] * k), Math.ceil((r[2] - r[0]) * k), Math.ceil((r[3] - r[1]) * k));
    const words = []; for (const g of await segments(q)) { const m = g.t.length || 1; for (const z of g.t.matchAll(/\S+/g)) { const w = g.v ? g.b : [g.b[0] + g.b[2] * z.index / m, g.b[1], g.b[2] * z[0].length / m, g.b[3]]; if (!touch(wordBox([z[0], ...w]), R)) words.push([z[0], ...w]); } }
    const im = await out.embedJpg(await (await new Promise(r => c.toBlob(r, 'image/jpeg', .88))).arrayBuffer()), [W, H] = q.size, pg = out.addPage([W, H]); pg.drawImage(im, { x: 0, y: 0, width: W, height: H }); if (label) await paint(out, pg, new Page({ w: W, h: H }), cover(R, { color, label })); t.destroy(); made.push([p, [...(words.length ? [{ type: 'ocr', words, w: W, h: H, cx: W / 2, cy: H / 2, rot: 0 }] : []), ...stay]]); }
  await out.flush(); const src = await loadPdf(await out.save()), pages = await d.addSource(src); return () => made.forEach(([p, objs], i) => { Object.assign(p, { src: pages[i].src, idx: i, pdf: pages[i].pdf, doc: pages[i].doc, rot: 0, objs }); });
}
const fold = t => t.replace(/[İIı]/g, 'i').toLowerCase();
export async function redactApply(guard) {
  const d = ed.doc, list = d.pages.filter(p => p.objs.some(o => o.type === 'redact')); if (!list.length) return toast('Önce "Karart" ile gizlenecek yerleri işaretle.'); const L = (() => { try { return JSON.parse(localStorage.karartma || '{}'); } catch { return {}; } })();
  const r = await ask({ title: 'Karartma kalıcı olsun mu?', text: `${list.length} sayfada işaretli yerlerin altındaki yazı ve resim dosyadan silinir. Sayfanın geri kalanı olduğu gibi kalır.\n\nKaydettikten sonra geri alınamaz.`, fields: [{ key: 'c', label: 'Kutunun rengi', type: 'select', value: L.c || '#000000', options: [['#000000', 'Siyah'], ['#ffffff', 'Beyaz'], ['#9a9a9a', 'Gri']], adv: 1 }, { key: 't', label: 'Kutunun üstüne yaz (isteğe bağlı)', value: L.t || '', placeholder: 'Örneğin: GİZLİ', adv: 1 }], ok: 'Kalıcı uygula', danger: true }); if (!r) return; localStorage.karartma = JSON.stringify(r);
  await guard('Karartılıyor…', async b => { const x = await redactPages(d, list, { color: r.c, label: r.t.trim() }, b); d.change(x.apply); setTool('select'); refreshAll();
    const words = new Set(fold(x.text).split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 3)), titles = []; const walk = l => l?.forEach(m => { if (fold(m.t).split(/[^\p{L}\p{N}]+/u).some(w => words.has(w))) titles.push(m.t); walk(m.k); }); walk(d.marks);
    toast('Karartıldı. Belgedeki gizli bilgiler de (yazar, ekler) kaydederken silinecek.' + (x.flat ? ` ${x.flat} sayfa, içindeki karmaşık çizimler yüzünden resme çevrildi; yazıları yine aranabilir.` : '') + (titles.length ? ` Dikkat: "İçindekiler" bölümünde karartılan sözcükler geçiyor olabilir: ${titles.slice(0, 2).join(', ')}.` : ''), { ms: titles.length ? 16000 : 9000 }); }, 'Karartılamadı: ');
}
