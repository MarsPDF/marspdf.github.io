// Belge modeli: kaynaklar, sayfalar, geri alma, sayfa işlemleri
import * as pdfjs from '../vendor/pdfjs/pdf.mjs';
import { PDFDocument, PDFName, PDFString, PDFHexString, PDFArray, PDFDict, PDFRef } from '../vendor/pdf-lib.js';
import { ask } from './ui.js';
const V = new URL('../vendor/', import.meta.url).href;
pdfjs.GlobalWorkerOptions.workerSrc = V + 'pdfjs/pdf.worker.mjs';
export { pdfjs };
export const OWN = PDFName.of('MarsPDFObj');

export { open as openBytes };
const open = (bytes, password) => pdfjs.getDocument({ data: bytes.slice(), password, cMapUrl: V + 'pdfjs/cmaps/', cMapPacked: true, standardFontDataUrl: V + 'pdfjs/standard_fonts/', wasmUrl: V + 'pdfjs/wasm/', iccUrl: V + 'pdfjs/iccs/', isEvalSupported: false, fontExtraProperties: true, verbosity: 0 });
export const entries = x => !x ? [] : x instanceof Map ? [...x] : Object.entries(x); // pdf.js yeni sürümde Map döndürüyor
export async function loadPdf(bytes, password, quiet, ilerle, son) { // quiet: parola sorma, hata ver (toplu işler); ilerle(yazı, oran): onarma sürerken; son: onarılmış hâli açılıyor, bir daha onarma
  const task = open(bytes, password); let quit = false, used = password;
  task.onPassword = async (cb, reason) => { if (quiet) { quit = true; task.destroy(); return; }
    const r = await ask({ title: 'Bu PDF parolalı', text: reason === 2 ? 'Parola yanlış. Tekrar dene.' : 'Açmak için belgenin parolasını yaz.', fields: [{ key: 'p', label: 'Parola', type: 'password' }], ok: 'Aç' });
    if (!r) { quit = true; task.destroy(); } else { used = r.p; cb(r.p); }
  };
  let pdf; try { pdf = await task.promise; if (!son) { await Promise.all(Array.from({ length: pdf.numPages }, (_, i) => pdf.getPage(i + 1))); let kosul = null; if (pdf.numPages === 1 && (await import('./onar.js')).sayfaGizli(bytes)) kosul = o => o.sayfa > 1; else if (supheli(bytes)) { let dolu = 0; for (let i = 1; i <= Math.min(3, pdf.numPages); i++) dolu += (await (await pdf.getPage(i)).getOperatorList().catch(() => null))?.fnArray.length > 2; kosul = o => o.crlf || !dolu && o.neden === 'metin'; }
    if (kosul) { const s = await onarip(bytes, password, quiet, ilerle, kosul); if (s) { task.destroy(); return s; } } } }
  catch (e) { if (e.bozuk) { task.destroy(); throw e; } if (quit && quiet) throw new Error(password ? 'parola yanlış' : 'belge parolalı'); if (quit) return null; if (son) throw new Error('Bu dosya bozuk ya da PDF değil.'); task.destroy(); return onarip(bytes, password, quiet, ilerle); }
  const info = (await pdf.getMetadata().catch(() => null))?.info || {}, src = { bytes, orig: bytes, pdf, info, encrypted: false }; // orig: dosyanın el değmemiş hâli (imzalar bozulmasın)
  if (info.EncryptFilterName) {
    const pm = await pdf.getPermissions(), perm = pm && [...pm], free = !perm || (perm.includes(pdfjs.PermissionFlag.MODIFY_CONTENTS) && perm.includes(pdfjs.PermissionFlag.COPY));
    src.encrypted = !free; src.password = used || '';
    if (free) try { // parolayı bilen kişi düzenleyebilir; kaydederken aynı parola geri konur
      const d = await PDFDocument.load(bytes, { password: used || '', updateMetadata: false }), nb = await plain(d), np = await open(nb).promise; pdf.loadingTask.destroy(); Object.assign(src, { bytes: nb, pdf: np });
    } catch (e) { console.warn('şifre çözme', e); src.encrypted = true; }
  }
  if (entries(info.Custom).some(([k]) => k === 'MarsPDF') && !src.encrypted) try { await takeOwn(src); } catch (e) { console.warn('yorumlar', e); }
  return src;
}
const supheli = b => { let tek = 0, k = 0; const n = Math.min(b.length, 65536); for (let i = b.indexOf(10); i >= 0 && i < n; i = b.indexOf(10, i + 1)) if (b[i - 1] !== 13 && ++tek > 2) break; for (let i = b.indexOf(0xef); i >= 0 && i < n && k < 60; i = b.indexOf(0xef, i + 1)) if (b[i + 1] === 0xbf && b[i + 2] === 0xbd) k++; return tek < 3 || k > 59; }; // açılıyor ama içi aktarılırken bozulmuş olabilir: bütün satır sonları CR LF ya da yazı dosyası gibi kaydedilmiş
async function onarip(bytes, password, quiet, ilerle, kosul) { // açılmayan dosya: sağlam yerleri toplanabiliyorsa onarılmış hâli açılır, asıl dosyaya dokunulmaz
  const { onar, neden } = await import('./onar.js'); let o; try { o = await onar(bytes, { ilerle, ac: b => open(b, password).promise }); } catch (e) { console.warn('onarma', e); o = { neden: 'yok' }; }
  if (kosul && !kosul(o)) return null; if (!o.bytes) throw Object.assign(new Error(neden(o)), { bozuk: o }); const src = await loadPdf(o.bytes, password, quiet, ilerle, true); if (src) src.onarim = { ...o, bytes: undefined }; return src;
}
export async function plain(d) { // eski çapraz başvuru nesneleri kalırsa çözülen dosya yine şifreli sanılıyor
  delete d.context.trailerInfo.Encrypt; for (const [ref, o] of d.context.enumerateIndirectObjects()) { const t = o.dict?.get?.(PDFName.of('Type')); if (t === PDFName.of('XRef') || (o.data && /\/Type\s*\/XRef/.test(new TextDecoder('latin1').decode(o.data.slice(0, 2000))))) d.context.delete(ref); }
  return d.save({ updateFieldAppearances: false }); }
async function takeOwn(src) { // MarsPDF ile eklenen yorumları yeniden düzenlenebilir öğeye çevir
  const d = await PDFDocument.load(src.bytes, { updateMetadata: false }), own = []; let n = 0;
  d.getPages().forEach((p, i) => {
    const a = p.node.Annots(); if (!a) return;
    const mine = new Map(), txt = v => v instanceof PDFHexString || v instanceof PDFString ? v.decodeText() : ''; for (let k = a.size() - 1; k >= 0; k--) { const r = a.get(k), x = d.context.lookup(r), t = x instanceof PDFDict && x.lookup(OWN); if (!(t instanceof PDFHexString || t instanceof PDFString)) continue;
      const s = t.decodeText(); if (s === 'R') { a.remove(k); n++; continue; } const o = JSON.parse(s), rot = p.getRotation().angle; if (o.R !== ((rot % 360) + 360) % 360) continue; (own[i] ||= []).unshift(o.o); if (r instanceof PDFRef) mine.set(r.tag, o.o); a.remove(k); n++; }
    for (let k = a.size() - 1; k >= 0 && mine.size; k--) { const x = d.context.lookup(a.get(k)); if (!(x instanceof PDFDict)) continue; const up = x.get(PDFName.of('IRT')), o = up instanceof PDFRef && mine.get(up.tag), pop = x.get(PDFName.of('Parent')); if (pop instanceof PDFRef && mine.has(pop.tag)) { a.remove(k); continue; } if (!o) continue; // başka programda yazılan yanıtlar
      const st = txt(x.lookup(PDFName.of('State'))); if (st) { if (txt(x.lookup(PDFName.of('StateModel'))) === 'Review') o.state = st === 'None' ? undefined : st; } else (o.replies ||= []).push({ who: txt(x.lookup(PDFName.of('T'))), date: Date.parse(x.lookup(PDFName.of('M'))?.decodeDate?.() ?? '') || undefined, text: txt(x.lookup(PDFName.of('Contents'))) }); a.remove(k); }
  });
  if (!n) return; const nb = await plain(d), np = await open(nb).promise; src.pdf.loadingTask.destroy(); Object.assign(src, { bytes: nb, pdf: np, own });
}

export class Page {
  constructor(o) { Object.assign(this, { src: null, idx: 0, rot: 0, objs: [], w: 595.28, h: 841.89, pdf: null }, o); }
  vp(scale) {
    if (this.pdf) return this.pdf.getViewport({ scale, rotation: (this.pdf.rotate + this.rot) % 360 });
    const { w, h } = this; return { width: w * scale, height: h * scale, convertToPdfPoint: (x, y) => [x / scale, h - y / scale], convertToViewportPoint: (x, y) => [x * scale, (h - y) * scale] };
  }
  get size() { const v = this.vp(1); return [v.width, v.height]; }
  userRect([x, y, w, h]) { const v = this.vp(1), a = v.convertToPdfPoint(x, y), b = v.convertToPdfPoint(x + w, y + h); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; }
  viewRect(r) { const v = this.vp(1), a = v.convertToViewportPoint(r[0], r[1]), b = v.convertToViewportPoint(r[2], r[3]); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])]; }
}

const map = { pt: (H, x, y) => [H - y, x], box: (H, [x, y, w, h]) => [H - y - h, x, h, w] }; // sayfa 90° dönünce
export function rotObj(o, H) {
  if ('cx' in o) { [o.cx, o.cy] = map.pt(H, o.cx, o.cy); o.rot = (o.rot + 90) % 360; }
  else if (o.rects) o.rects = o.rects.map(r => map.box(H, r));
  else if (o.pts) o.pts = o.pts.map(p => map.pt(H, ...p));
  else if ('x1' in o) { [o.x1, o.y1] = map.pt(H, o.x1, o.y1); [o.x2, o.y2] = map.pt(H, o.x2, o.y2); }
  else if (o.type === 'note') { [o.x, o.y] = map.pt(H, o.x, o.y); o.x -= 20; }
  else { [o.x, o.y, o.w, o.h] = map.box(H, [o.x, o.y, o.w, o.h]); if (o.yol) o.yol = o.yol.map(([u, v]) => [1 - v, u]); }
}
export function annotSil(d, idx, nolar) { // dosyadaki yorumları (ve açılır pencerelerini) nesne numarasıyla siler
  const an = d.getPage(idx).node.Annots(); for (let i = (an?.size() || 0) - 1; i >= 0; i--) { const r = an.get(i); if (!(r instanceof PDFRef)) continue; const pop = d.context.lookup(r)?.get?.(PDFName.of('Parent')); if (nolar.includes(r.objectNumber) || pop instanceof PDFRef && nolar.includes(pop.objectNumber)) an.remove(i); } }
export function objBox(o) {
  if ('cx' in o) { const a = o.rot * Math.PI / 180, c = Math.abs(Math.cos(a)), n = Math.abs(Math.sin(a)), W = o.w * c + o.h * n, H = o.w * n + o.h * c; return [o.cx - W / 2, o.cy - H / 2, W, H]; }
  if (o.type === 'note') return [o.x, o.y, 20, 20];
  if ('x1' in o) return [Math.min(o.x1, o.x2), Math.min(o.y1, o.y2), Math.abs(o.x2 - o.x1), Math.abs(o.y2 - o.y1)];
  const c = o.rects ? o.rects.flatMap(r => [[r[0], r[1]], [r[0] + r[2], r[1] + r[3]]]) : o.pts; if (!c) return [o.x, o.y, o.w, o.h];
  const xs = c.map(p => p[0]), ys = c.map(p => p[1]), x = Math.min(...xs), y = Math.min(...ys); return [x, y, Math.max(...xs) - x, Math.max(...ys) - y];
}
export function moveObj(o, dx, dy) {
  if ('cx' in o) { o.cx += dx; o.cy += dy; }
  else if (o.rects) o.rects = o.rects.map(([x, y, w, h]) => [x + dx, y + dy, w, h]);
  else if (o.pts) o.pts = o.pts.map(([x, y]) => [x + dx, y + dy]);
  else if ('x1' in o) { o.x1 += dx; o.x2 += dx; o.y1 += dy; o.y2 += dy; }
  else { o.x += dx; o.y += dy; }
}

let seq = 0; const KEEP = ['forms', 'meta', 'security', 'main', 'marks', 'files', 'clean', 'flat', 'fdata', 'ocg'];
export class Doc {
  constructor(name) { Object.assign(this, { id: ++seq, name, sources: [], main: null, pages: [], forms: {}, meta: {}, security: null, marks: null, files: [], clean: false, flat: false, ocg: null, undo: [], redo: [], dirty: false, sid: 0, sids: 0, saved: 0, path: null, cloud: null, readOnly: false, scroll: 0 }); }
  static async open(name, bytes, extra = {}, password, ilerle) {
    const d = new Doc(name), src = await loadPdf(bytes, password, false, ilerle); if (!src) return null; d.onarim = src.onarim || null;
    d.pages = await d.addSource(src); d.main = 0; d.readOnly = src.encrypted;
    if (src.password !== undefined && !src.encrypted) d.security = src.password ? { user: src.password, owner: src.password } : null;
    d.marks = await readMarks(src.pdf, d).catch(() => null);
    if (extra.dirty) d.saved = -1; return Object.assign(d, extra);
  }
  static marksOf(pdf, d) { return readMarks(pdf, d).catch(() => null); }
  static async blank(name, n = 1) { const d = new Doc(name); for (let i = 0; i < n; i++) d.pages.push(new Page({})); d.marks = []; d.dirty = true; d.saved = -1; return d; }
  async addSource(src) { const s = this.sources.push(src) - 1, l = await Promise.all(Array.from({ length: src.pdf.numPages }, (_, i) => src.pdf.getPage(i + 1))); return l.map((pdf, i) => new Page({ src: s, idx: i, pdf, doc: src.pdf, objs: src.own?.[i] || [] })); }
  snap() { const k = {}; for (const x of KEEP) k[x] = structuredClone(this[x] ?? null); return { k, sid: this.sid, pages: this.pages.map(p => ({ p, src: p.src, pdf: p.pdf, doc: p.doc, idx: p.idx, rot: p.rot, w: p.w, h: p.h, objs: structuredClone(p.objs) })) }; }
  restore(s) { this.sid = s.sid; Object.assign(this, structuredClone(s.k)); this.pages = s.pages.map(({ p, ...x }) => Object.assign(p, x, { objs: structuredClone(x.objs) })); }
  push(s) { this.undo.push(s); if (this.undo.length > 60) this.undo.shift(); this.redo = []; this.sid = ++this.sids; this.dirty = true; this.rev = (this.rev || 0) + 1; }
  change(fn) { const s = this.snap(), r = fn(); this.push(s); return r; }
  step(back) { const from = back ? this.undo : this.redo, to = back ? this.redo : this.undo; if (!from.length) return false; to.push(this.snap()); this.restore(from.pop()); this.dirty = this.sid !== this.saved; this.rev = (this.rev || 0) + 1; return true; }
  rotate(pages, dir) { this.change(() => { for (const p of pages) for (let k = 0; k < (dir > 0 ? 1 : 3); k++) { const H = p.size[1]; p.objs.forEach(o => rotObj(o, H)); if (p.pdf) p.rot = (p.rot + 90) % 360; else [p.w, p.h] = [p.h, p.w]; } }); }
  // Kaynak PDF'i değiştirip yenisini yükler. Dönen işlev change() içinde çağrılınca geçerli olur, böylece geri alınabilir.
  async rewrite(s, fn, check, only) { // only: aynı sayfanın kopyaları varsa yalnızca bu sayfa (ya da bu sayfalar, Set) değişir
    const d = await PDFDocument.load(this.sources[s].bytes, { updateMetadata: false }); await fn(d);
    const bytes = await plain(d), pdf = await open(bytes).promise, src = { bytes, pdf, info: this.sources[s].info };
    if (check && !await check(pdf)) { pdf.loadingTask.destroy(); return null; } return this.adopt(s, src, only);
  }
  async adopt(s, src, only) { // yeni kaynağı eskisinin yerine koyacak işlev
    const { pdf } = src, list = await Promise.all(Array.from({ length: pdf.numPages }, (_, i) => pdf.getPage(i + 1))); src.list = list;
    return () => { const k = this.sources.push(src) - 1; if (this.main === s && !only) this.main = k; for (const p of this.pages) if (p.src === s && (!only || p === only || only.has?.(p))) { p.src = k; p.pdf = list[p.idx]; p.doc = pdf; } };
  }
  destroy() { for (const s of this.sources) s.pdf.loadingTask.destroy(); }
}
async function readMarks(pdf, d) { // yer imleri: {t, p:Page, y, k:[...]}
  const ol = await pdf.getOutline(); if (!ol) return [];
  const walk = l => Promise.all(l.map(async o => { let p = null, y = null; try { const dest = typeof o.dest === 'string' ? await pdf.getDestination(o.dest) : o.dest; if (dest) { p = typeof dest[0] === 'object' ? await pdf.getPageIndex(dest[0]) : dest[0]; if (dest[1]?.name === 'XYZ') y = dest[3]; } } catch {} return { t: o.title, p, y, url: o.url, k: await walk(o.items || []) }; }));
  const m = await walk(ol), fix = l => l.forEach(o => { o.id = d.pages[o.p] ? pid(d.pages[o.p]) : null; delete o.p; fix(o.k); }); fix(m); return m;
}
let pn = 0; export const kimlikAl = (p, id) => { p.id = id; pn = Math.max(pn, id); return p; }, pid = p => p.id ||= ++pn; // yer imleri sayfayı kimliğiyle izler, sıra değişse de bozulmaz
