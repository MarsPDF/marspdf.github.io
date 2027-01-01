// Ekrandaki değişiklikleri gerçek PDF'e işler. Görünüm koordinatları: sol üst köşe başlangıç, birim = PDF noktası.
import { PDFDocument, PDFPage, PDFName, PDFNumber, PDFString, PDFHexString, PDFRef, PDFDict, PDFArray, PDFStream, PDFTextField, PDFCheckBox, PDFRadioGroup, PDFDropdown, PDFOptionList,
  rgb, degrees, TextAlignment, LineCapStyle, BlendMode, TextRenderingMode, setTextRenderingMode, setCharacterSqueeze, pushGraphicsState, popGraphicsState, concatTransformationMatrix, drawObject, beginText, endText, setFontAndSize, setTextMatrix, showText } from '../vendor/pdf-lib.js';
import fontkit from '../vendor/fontkit.js';
import { objBox, OWN, pid } from './doc.js';
import { pageBytes } from './textops.js';
import { layout, fontFileOf, css } from './text.js';
import { sekilli, sekilD } from './sekil.js';
import { scriptsFor, specOf, show } from './hesap.js';

const raw = {}; const fontFile = k => raw[k] ||= fetch(new URL(`../vendor/fonts/${k}.ttf`, import.meta.url)).then(r => r.arrayBuffer());
export const hex = c => rgb(...[1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255));
export const N = s => PDFName.of(s);
export const COMMENTS = new Set(['hl', 'ul', 'st', 'sq', 'ink', 'rect', 'ellipse', 'line', 'arrow', 'poly', 'area', 'dist', 'note', 'stamp']);

export function pageMatrix(vp) { const H = vp.height, o = vp.convertToPdfPoint(0, H), x = vp.convertToPdfPoint(1, H), y = vp.convertToPdfPoint(0, H - 1); return [x[0] - o[0], x[1] - o[1], y[0] - o[0], y[1] - o[1], o[0], o[1]]; }

export function dropUnreachable(doc) { // silinen içerik dosyada kalmasın
  const ctx = doc.context, seen = new Set(), stack = Object.values(ctx.trailerInfo).filter(Boolean);
  while (stack.length) { const o = stack.pop();
    if (o instanceof PDFRef) { if (seen.has(o.tag)) continue; seen.add(o.tag); const t = ctx.lookup(o); if (t) stack.push(t); }
    else if (o instanceof PDFDict) stack.push(...o.values()); else if (o instanceof PDFArray) stack.push(...o.asArray()); else if (o instanceof PDFStream) stack.push(o.dict); }
  for (const [ref] of ctx.enumerateIndirectObjects()) if (!seen.has(ref.tag)) ctx.delete(ref);
}
export function pruneFields(doc, gone) { // silinen sayfadaki form alanları ve içine yazılanlar da gitsin
  const af = doc.catalog.lookup(N('AcroForm')); if (!(af instanceof PDFDict) || !gone.size) return;
  const ctx = doc.context, prune = arr => { if (!(arr instanceof PDFArray)) return 0;
    for (let i = arr.size() - 1; i >= 0; i--) { const r = arr.get(i), kids = !gone.has(r) && ctx.lookup(r)?.lookup?.(N('Kids')); if (gone.has(r) || (kids && prune(kids) === 0)) arr.remove(i); } return arr.size(); };
  prune(af.lookup(N('Fields')));
}
async function fillForms(out, forms, font, warn) {
  const names = Object.keys(forms || {}); if (!names.length) return; const form = out.getForm();
  for (const n of names) try {
    const f = form.getField(n), v = forms[n];
    let raw = null, text = ''; if (f instanceof PDFTextField) { const m = f.getMaxLength(), S = specOf(scriptsIn(f.acroField.dict)), t = S ? show(S, String(v)) : String(v); f.setText(text = m ? t.slice(0, m) : t); if (t !== String(v)) raw = String(v); }
    else if (f instanceof PDFCheckBox || f instanceof PDFRadioGroup) f.acroField.setValue(N(v || 'Off'));
    else if (f instanceof PDFDropdown || f instanceof PDFOptionList) { v ? f.select(v) : f.clear(); text = String(v || ''); }
    if (!(f instanceof PDFCheckBox || f instanceof PDFRadioGroup)) await look(out, f, text, font); if (raw != null) f.acroField.dict.set(N('V'), PDFHexString.fromText(raw));
  } catch (e) { console.warn('form', n, e); warn.push(n); }
}

function kit(out) { const fonts = {}, images = new Map(); return { font: (b, f, i) => { const k = fontFileOf({ b, f, i }); return fonts[k] ||= fontFile(k).then(x => out.embedFont(x, { subset: true, features: { liga: false, clig: false, kern: false } })); },
  image: async src => { if (!images.has(src)) { const b = await (await fetch(src)).arrayBuffer(); images.set(src, src.startsWith('data:image/png') ? await out.embedPng(b) : await out.embedJpg(b)); } return images.get(src); } }; }
export async function paint(out, pg, p, objs) { // öğeleri var olan sayfanın üstüne işler
  out.registerFontkit(fontkit); const { font, image } = kit(out), vp = p.vp(1); pg.pushOperators(pushGraphicsState(), concatTransformationMatrix(...pageMatrix(vp))); for (const o of objs) await draw(pg, o, vp.height, font, image); pg.pushOperators(popGraphicsState()); }
export async function formOf(out, objs, W, H, Matrix) { // öğeleri tek bir biçim nesnesine çizer (imza görünümü); out'a yazı tipi alt kümesi de gömülür
  out.registerFontkit(fontkit); const ctx = out.context, { font, image } = kit(out), tmp = PDFPage.create(out); for (const o of objs) await draw(tmp, o, H, font, image); const ref = ctx.register(ctx.flateStream(pageBytes(ctx, tmp.node), { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, W, H], ...(Matrix ? { Matrix } : {}), Resources: tmp.node.Resources() })); ctx.delete(tmp.ref); return ref; }
export async function bake(doc, pages = doc.pages, opt = {}) {
  const warn = [], M = doc.main, main = M != null ? doc.sources[M] : null, part = pages !== doc.pages;
  const out = main ? await PDFDocument.load(main.bytes, { updateMetadata: false }) : await PDFDocument.create(); out.registerFontkit(fontkit);
  const { font, image } = kit(out);
  if (main && Object.keys(doc.forms).length) await fillForms(out, doc.forms, await out.embedFont(await fontFile('LiberationSans-Regular'), { subset: false }), warn);

  // 1) sayfa sırası
  const orig = main ? out.getPages() : [], used = new Set(), list = [], copies = new Map();
  for (const p of pages) {
    if (p.src == null) { list.push(null); continue; }
    if (p.src === M && !used.has(p.idx)) { used.add(p.idx); list.push(orig[p.idx]); continue; }
    if (!copies.has(p.src)) copies.set(p.src, []); copies.get(p.src).push([p.idx, list.length]); list.push(undefined);
  }
  for (const [s, arr] of copies) { const from = await PDFDocument.load(doc.sources[s].bytes, { updateMetadata: false }); for (const [idx, at] of arr) list[at] = (await out.copyPages(from, [idx]))[0]; }
  if (!(list.length === orig.length && list.every((p, i) => p && p === orig[i]))) {
    for (let i = orig.length - 1; i >= 0; i--) out.removePage(i);
    list.forEach((p, i) => { if (p) { out.context.assign(p.ref, p.node); out.insertPage(i, p); } else list[i] = out.insertPage(i, [pages[i].w, pages[i].h]); });
    const gone = new Set(); orig.forEach((p, i) => { if (!used.has(i)) { p.node.Annots()?.asArray().forEach(r => gone.add(r)); out.context.delete(p.ref); } }); pruneFields(out, gone);
  }

  // 2) döndürme, eklenen öğeler
  for (let i = 0; i < pages.length; i++) {
    const p = pages[i], pg = list[i], vp = p.vp(1), H = vp.height;
    if (p.src != null && p.rot) pg.setRotation(degrees((((pg.getRotation().angle + p.rot) % 360) + 360) % 360));
    const keep = !opt.notes || opt.notes === 'all' ? null : opt.notes === 'stamp' ? t => t === 'stamp' : () => false, objs = keep ? p.objs.filter(o => !COMMENTS.has(o.type) || keep(o.type)) : p.objs; if (keep) dropNotes(pg, keep('stamp')); if (opt.notes === 'form') pg.node.delete(N('Contents')); // yazdırırken yorumsuz ya da yalnızca doldurulanlar
    const com = objs.filter(o => COMMENTS.has(o.type)), rest = objs.filter(o => !COMMENTS.has(o.type)), flat = opt.flatten || doc.flat;
    const body = flat ? objs.filter(o => o.type !== 'note') : rest, R = p.src != null ? (((p.pdf.rotate + p.rot) % 360) + 360) % 360 : 0;
    if (body.some(o => !['field', 'link', 'redact'].includes(o.type))) {
      pg.pushOperators(pushGraphicsState(), concatTransformationMatrix(...pageMatrix(vp)));
      for (const o of body) await draw(pg, o, H, font, image);
      pg.pushOperators(popGraphicsState());
    }
    for (const o of rest) if (o.type === 'field') await addField(out, pg, p, o, await (out._formFont ||= fontFile('LiberationSans-Regular').then(x => out.embedFont(x, { subset: false }))), R); else if (o.type === 'link') addLink(out, pg, p, o, pages, list);
    for (const o of flat ? com.filter(o => o.type === 'note') : com) await comment(out, pg, p, o, vp, R, font, image);
  }
  // 3) belge düzeyi
  if (doc.marks && !part) writeMarks(out, doc.marks, pages, list); const lay = opt.plain && opt.layers || doc.ocg; if (lay) writeLayers(out, lay);
  for (const f of part ? [] : doc.files) await out.attach(f.bytes, f.name, { mimeType: f.type || 'application/octet-stream' });
  const m = doc.meta; out.setTitle(m.title ?? (out.getTitle() || doc.name.replace(/\.pdf$/i, '')));
  if (m.author != null) out.setAuthor(m.author); if (m.subject != null) out.setSubject(m.subject); if (m.keywords != null) out.setKeywords([m.keywords]);
  if (!main) { out.setProducer('MarsPDF'); out.setCreator('MarsPDF'); } out.setModificationDate(new Date());
  if (doc.clean) sanitize(out);
  const infoRef = out.context.trailerInfo.Info, info = infoRef && out.context.lookup(infoRef); if (info instanceof PDFDict) info.set(N('MarsPDF'), PDFString.of('2'));
  if (doc.flat) try { await flattenAll(out); } catch (e) { console.warn(e); warn.push('form düzleştirme'); }
  await out.flush(); dropUnreachable(out);
  if (doc.security && !opt.plain) out.encrypt({ userPassword: doc.security.user || undefined, ownerPassword: doc.security.owner || doc.security.user, permissions: doc.security.perms || { printing: 'highResolution', modifying: true, copying: true, annotating: true, fillingForms: true, contentAccessibility: true, documentAssembly: true } });
  return { bytes: await out.save({ updateFieldAppearances: false }), warn };
}
function dropNotes(pg, stamps) { const a = pg.node.Annots(); if (!a) return; for (let i = a.size() - 1; i >= 0; i--) { const x = a.lookup(i), t = x instanceof PDFDict && x.lookup(N('Subtype')); if (t && t !== N('Widget') && t !== N('Link') && !(stamps && t === N('Stamp'))) a.remove(i); } }
export async function flattenAll(doc) { // form alanları ve bütün yorumlar sayfanın değişmez parçası olur
  const ctx = doc.context, nums = a => a instanceof PDFArray ? a.asArray().map(v => ctx.lookup(v)?.asNumber?.() ?? 0) : null;
  if (doc.catalog.lookup(N('AcroForm'))) { let font; for (const f of doc.getForm().getFields()) try { if (f.needsAppearancesUpdate?.() && f.updateAppearances) { font ||= (doc.registerFontkit(fontkit), await doc.embedFont(await fontFile('LiberationSans-Regular'), { subset: true })); f.updateAppearances(font); } } catch (e) { console.warn('görünüm', e); } }
  for (const pg of doc.getPages()) { const a = pg.node.Annots(); if (!a) continue; const stay = [], ops = [];
    for (let i = 0; i < a.size(); i++) { const x = a.lookup(i); if (!(x instanceof PDFDict)) continue; const t = x.lookup(N('Subtype')), F = x.lookup(N('F'))?.asNumber?.() || 0; if (t === N('Link')) { stay.push(a.get(i)); continue; } if (t === N('Popup') || F & 34) continue;
      const ap = x.lookup(N('AP')); if (!(ap instanceof PDFDict)) continue; let ref = ap.get(N('N')), n = ctx.lookup(ref); if (n instanceof PDFDict) { const st = x.lookup(N('AS')); ref = st && n.get(st); n = ref && ctx.lookup(ref); } if (!(n instanceof PDFStream) || !(ref instanceof PDFRef)) continue;
      const B = nums(n.dict.lookup(N('BBox'))), R = nums(x.lookup(N('Rect'))), M = nums(n.dict.lookup(N('Matrix'))) || [1, 0, 0, 1, 0, 0]; if (B?.length !== 4 || R?.length !== 4) continue; const P = [[B[0], B[1]], [B[2], B[1]], [B[0], B[3]], [B[2], B[3]]].map(([u, v]) => [M[0] * u + M[2] * v + M[4], M[1] * u + M[3] * v + M[5]]), X = P.map(q => q[0]), Y = P.map(q => q[1]), x0 = Math.min(...X), y0 = Math.min(...Y), bw = Math.max(...X) - x0, bh = Math.max(...Y) - y0, r0 = Math.min(R[0], R[2]), s0 = Math.min(R[1], R[3]); if (!bw || !bh) continue;
      const sx = Math.abs(R[2] - R[0]) / bw, sy = Math.abs(R[3] - R[1]) / bh; n.dict.set(N('Type'), N('XObject')); n.dict.set(N('Subtype'), N('Form')); ops.push(pushGraphicsState(), concatTransformationMatrix(sx, 0, 0, sy, r0 - x0 * sx, s0 - y0 * sy), drawObject(pg.node.newXObject('Yor', ref)), popGraphicsState()); }
    if (ops.length) pg.pushOperators(...ops); if (stay.length) pg.node.set(N('Annots'), ctx.obj(stay)); else pg.node.delete(N('Annots')); }
  doc.catalog.delete(N('AcroForm'));
}
export function mute(doc, which) { // yapı ağacında bu sayfaya ait okunacak metinleri siler
  const root = doc.catalog.lookup(N('StructTreeRoot')); if (!(root instanceof PDFDict)) return; const seen = new Set(), st = [[root.lookup(N('K')), null]];
  while (st.length) { const [e, up] = st.pop(); if (e instanceof PDFArray) { for (let i = 0; i < e.size(); i++) st.push([e.lookup(i), up]); continue; } if (!(e instanceof PDFDict) || seen.has(e)) continue; seen.add(e); const pg = e.get(N('Pg')) || up; if (pg && which(pg)) for (const k of ['ActualText', 'Alt', 'E', 'T']) e.delete(N(k)); st.push([e.lookup(N('K')), pg]); }
}
function sanitize(out) { // görünmeyen bilgileri sil: yazar, program, XMP, ekler, betikler
  const c = out.catalog, names = c.lookup(N('Names')); for (const k of ['Metadata', 'OpenAction', 'AA', 'PieceInfo']) c.delete(N(k));
  if (names instanceof PDFDict) for (const k of ['EmbeddedFiles', 'JavaScript']) names.delete(N(k));
  const r = out.context.trailerInfo.Info, i = r && out.context.lookup(r); if (i instanceof PDFDict) for (const k of i.keys()) i.delete(k);
  for (const p of out.getPages()) for (const k of ['Metadata', 'PieceInfo', 'AA', 'Thumb']) p.node.delete(N(k));
  const here = new Set(out.getPages().map(p => p.ref)); mute(out, r => !here.has(r)); // çıkarılmış sayfaların okunacak metinleri
}
function writeLayers(out, state) { // {'12R': görünür mü}
  const oc = out.catalog.lookup(N('OCProperties')); if (!(oc instanceof PDFDict)) return; const all = oc.lookup(N('OCGs')), ctx = out.context; if (!(all instanceof PDFArray)) return; let D = oc.lookup(N('D')); if (!(D instanceof PDFDict)) oc.set(N('D'), D = ctx.obj({})); const on = [], off = []; for (const r of all.asArray()) if (r instanceof PDFRef) (state[`${r.objectNumber}R${r.generationNumber || ''}`] === false ? off : on).push(r); D.set(N('BaseState'), N('ON')); D.set(N('ON'), ctx.obj(on)); D.set(N('OFF'), ctx.obj(off));
}
function writeMarks(out, marks, pages, list) {
  const ctx = out.context, at = id => pages.findIndex(p => pid(p) === id), ok = l => l.filter(m => m.url || at(m.id) >= 0 || ok(m.k).length); 
  if (!ok(marks).length) { out.catalog.delete(N('Outlines')); return; }
  const build = (l, parent) => { const items = ok(l), refs = items.map(() => ctx.nextRef()); let total = items.length;
    items.forEach((m, i) => { const d = ctx.obj({ Title: PDFHexString.fromText(m.t), Parent: parent }); if (i) d.set(N('Prev'), refs[i - 1]); if (refs[i + 1]) d.set(N('Next'), refs[i + 1]); const k = at(m.id);
      if (m.url) d.set(N('A'), ctx.obj({ S: 'URI', URI: PDFString.of(m.url) })); else if (k >= 0) d.set(N('Dest'), ctx.obj([list[k].ref, N('XYZ'), null, m.y ?? null, null]));
      if (ok(m.k).length) { const s = build(m.k, refs[i]); d.set(N('First'), s.first); d.set(N('Last'), s.last); d.set(N('Count'), PDFNumber.of(s.total)); total += s.total; } ctx.assign(refs[i], d); });
    return { first: refs[0], last: refs[refs.length - 1], total }; };
  const root = ctx.nextRef(), r = build(marks, root); ctx.assign(root, ctx.obj({ Type: 'Outlines', First: r.first, Last: r.last, Count: r.total })); out.catalog.set(N('Outlines'), root);
}
function addLink(out, pg, p, o, pages, list) {
  const d = { Type: 'Annot', Subtype: 'Link', Rect: p.userRect([o.x, o.y, o.w, o.h]), Border: [0, 0, 0], F: 4 }, k = pages.findIndex(q => pid(q) === o.page);
  if (o.url) d.A = { S: 'URI', URI: PDFString.of(o.url) }; else if (k >= 0) d.Dest = o.py != null ? [list[k].ref, N('XYZ'), null, o.py, null] : [list[k].ref, N('Fit')]; else return; pg.node.addAnnot(out.context.register(out.context.obj(d)));
}
async function faceFor(out, t, font) { return [...t].every(c => /\s/.test(c) || has(font, c)) ? font : out._extraFont ||= fontFile('DejaVuSans').then(x => out.embedFont(x, { subset: true })); }
async function look(out, f, t, font) { // görünümü yazar; yazı tipinde olmayan işaretler (₺ gibi) yedek yazı tipiyle çizilir
  const g = await faceFor(out, t, font), D = f.acroField.dict; f.updateAppearances(g); if (g === font) return; const da = f.acroField.getDefaultAppearance(); if (da) D.set(N('DA'), PDFString.of(da.replace(/\/\S+(\s+[\d.]+\s+Tf)/, `/${font.name}$1`))); }
async function addField(out, pg, p, o, font, R) {
  const form = out.getForm(), ctx = out.context, [x0, y0, x1, y1] = p.userRect([o.x, o.y, o.w, o.h]), side = R % 180, w = side ? y1 - y0 : x1 - x0, h = side ? x1 - x0 : y1 - y0;
  const at = { x: R === 90 || R === 180 ? x1 : x0, y: R === 180 || R === 270 ? y1 : y0, width: w, height: h, font, textColor: o.color ? hex(o.color) : rgb(.05, .1, .3), ...(o.bare ? { borderWidth: 0, borderColor: undefined, backgroundColor: undefined } : { borderWidth: 1, borderColor: rgb(.45, .5, .55), backgroundColor: rgb(1, 1, 1) }), ...(R ? { rotate: degrees(R) } : {}) };
  const free = n => { let k = n, i = 2; const has = t => { try { return form.getFields().some(f => f.getName() === t); } catch { return false; } }; while (has(k)) k = `${n}_${i++}`; return k; }, tail = f => { if (o.tip) f.acroField.dict.set(N('TU'), PDFHexString.fromText(o.tip)); if (o.lock) f.enableReadOnly(); };
  if (o.kind === 'radio') { const name = o.name; let g; try { g = form.getRadioGroup(name); } catch { g = form.createRadioGroup(name); } g.addOptionToPage(o.value || 'Seçenek', pg, at); if (o.on) g.select(o.value || 'Seçenek'); tail(g); return; }
  const f = { text: 'createTextField', multi: 'createTextField', check: 'createCheckBox', drop: 'createDropdown' }[o.kind], q = form[f](free(o.name)), text = o.kind === 'text' || o.kind === 'multi', js = scriptsFor(o), S = specOf(js);
  if (o.kind === 'multi') q.enableMultiline(); if (o.kind === 'drop') { q.addOptions(o.options); if (o.def && o.options.includes(o.def)) q.select(o.def); } if (o.required) q.enableRequired(); if (text && (o.comb || o.max)) q.setMaxLength(o.comb || o.max); if (text && o.comb) q.enableCombing(); if (text && o.align) q.setAlignment({ center: TextAlignment.Center, right: TextAlignment.Right }[o.align] ?? TextAlignment.Left); if (text && o.def) q.setText(cut(show(S, o.def), o)); q.addToPage(pg, at); const fs = o.size || (o.comb ? Math.max(4, Math.round(Math.min(h * .8, w / o.comb * 1.3) * 10) / 10) : 0); if (text && fs) q.setFontSize(fs); if (text && (fs || o.def)) await look(out, q, o.def ? cut(show(S, o.def), o) : '', font); if (text && o.def && show(S, o.def) !== o.def) q.acroField.dict.set(N('V'), PDFHexString.fromText(o.def)); if (o.kind === 'check' && o.on) q.check(); tail(q);
  if (js.K || js.F || js.C) { const A = ctx.obj({}); for (const k of ['K', 'F', 'C']) if (js[k]) A.set(N(k), ctx.obj({ S: 'JavaScript', JS: PDFString.of(js[k].replace(/([\\()])/g, '\\$1')) })); q.acroField.dict.set(N('AA'), A); if (js.C) { const af = form.acroForm.dict; let co = af.lookup(N('CO')); if (!(co instanceof PDFArray)) af.set(N('CO'), co = ctx.obj([])); co.push(q.ref); } }
}
const cut = (t, o) => o.comb || o.max ? t.slice(0, o.comb || o.max) : t;
export function scriptsIn(dict) { // PDF'teki alanın betikleri -> {K, F, C}
  const out = {}; for (let d = dict, n = 0; d instanceof PDFDict && n++ < 6; d = d.lookup(N('Parent'))) { const A = d.lookup(N('AA')); if (!(A instanceof PDFDict)) continue; for (const k of ['K', 'F', 'C']) { const x = A.lookup(N(k)), j = x instanceof PDFDict && x.lookup(N('JS')); if (j && !out[k]) out[k] = j.decodeText ? j.decodeText() : j instanceof PDFStream ? new TextDecoder('latin1').decode(j.getContents()) : ''; } } return out; }

// ---------- yorumlar: başka programlarda da yorum olarak görünür, MarsPDF'te yeniden düzenlenebilir ----------
const SUB = { hl: 'Highlight', ul: 'Underline', st: 'StrikeOut', sq: 'Squiggly', ink: 'Ink', rect: 'Square', ellipse: 'Circle', line: 'Line', arrow: 'Line', dist: 'Line', poly: 'Polygon', area: 'Polygon', note: 'Text', stamp: 'Stamp' };
export function replyAnnot(ctx, e, ref, rect, own) { // yoruma yanıt (IRT) ya da durum kaydı
  const d = ctx.obj({ Type: 'Annot', Subtype: 'Text', Rect: [...rect], F: e.state ? 30 : 28, IRT: ref, RT: 'R', Name: 'Comment' }); d.set(N('Contents'), PDFHexString.fromText(e.text || '')); if (e.who) d.set(N('T'), PDFHexString.fromText(e.who)); const t = PDFString.fromDate(new Date(e.date || Date.now())); d.set(N('M'), t); d.set(N('CreationDate'), t);
  if (e.state) { d.set(N('State'), PDFString.of(e.state)); d.set(N('StateModel'), PDFString.of('Review')); } if (own) d.set(OWN, PDFString.of('R')); return ctx.register(d); }
async function comment(out, pg, p, o, vp, R, font, image) {
  const ctx = out.context, H = vp.height, u = (x, y) => vp.convertToPdfPoint(x, y), pad = o.type === 'note' ? 0 : 4 + (o.width || 0) * 4 + (o.type === 'dist' || o.type === 'area' ? 70 : 0), b = objBox(o), box = [b[0] - pad, b[1] - pad, b[2] + pad * 2, b[3] + pad * 2];
  const d = ctx.obj({ Type: 'Annot', Subtype: SUB[o.type], Rect: p.userRect(box), F: 4, C: o.color ? [1, 3, 5].map(i => parseInt(o.color.slice(i, i + 2), 16) / 255) : [1, .82, .25] });
  d.set(N('Contents'), PDFHexString.fromText(o.note || (o.type === 'stamp' ? o.text : ''))); d.set(OWN, PDFHexString.fromText(JSON.stringify({ R, o })));
  if (o.author) d.set(N('T'), PDFHexString.fromText(o.author)); if (o.date) d.set(N('M'), PDFString.fromDate(new Date(o.date)));
  if (o.rects) d.set(N('QuadPoints'), ctx.obj(o.rects.flatMap(([x, y, w, h]) => [u(x, y), u(x + w, y), u(x, y + h), u(x + w, y + h)].flat())));
  if (o.type === 'ink') d.set(N('InkList'), ctx.obj([o.pts.flatMap(q => u(...q))])); else if (o.pts) d.set(N('Vertices'), ctx.obj(o.pts.flatMap(q => u(...q))));
  if ('x1' in o) { d.set(N('L'), ctx.obj([...u(o.x1, o.y1), ...u(o.x2, o.y2)])); if (o.type === 'arrow') d.set(N('LE'), ctx.obj(['None', 'OpenArrow'])); }
  if (o.width) d.set(N('BS'), ctx.obj({ W: o.width })); if (o.type === 'note') d.set(N('Name'), N('Comment'));
  const tmp = PDFPage.create(out); await draw(tmp, o, H, font, image);
  d.set(N('AP'), ctx.obj({ N: ctx.register(ctx.flateStream(pageBytes(ctx, tmp.node), { Type: 'XObject', Subtype: 'Form', BBox: [box[0], H - box[1] - box[3], box[0] + box[2], H - box[1]], Matrix: pageMatrix(vp), Resources: tmp.node.Resources() })) }));
  ctx.delete(tmp.ref); const ref = ctx.register(d), rect = p.userRect(box); pg.node.addAnnot(ref); for (const r of o.replies || []) pg.node.addAnnot(replyAnnot(ctx, r, ref, rect, true)); if (o.state) pg.node.addAnnot(replyAnnot(ctx, { who: o.author, state: o.state }, ref, rect, true));
}

// Yazı tipinde bulunmayan harfler: önce öbür yazı tiplerimize bakılır, onlarda da yoksa ekrandaki görüntüsü (seçilebilir kalacak biçimde) konur
const has = (f, c) => f.embedder.font.hasGlyphForCodePoint(c.codePointAt(0)), SEG = globalThis.Intl?.Segmenter ? new Intl.Segmenter('tr', { granularity: 'grapheme' }) : null; let gc;
async function pieces(t, r, font) { const f0 = await font(r.b, r.f, r.i), wide = (t, f) => { gc ||= document.createElement('canvas').getContext('2d'); gc.font = css({ ...r, f }, 100); return gc.measureText(t).width * r.s / 100; }; if ([...t].every(c => has(f0, c))) return [{ t, font: f0, w: 0 }];
  const out = []; for (const c of SEG ? [...SEG.segment(t)].map(x => x.segment) : [...t]) { let q = [...c].every(x => has(f0, x)) ? { font: f0, fam: r.f } : null; for (const fam of ['yedek', 'sans', 'carlito', 'mono', 'serif', 'caladea']) { if (q) break; const f = await font(r.b, fam, r.i); if ([...c].every(x => has(f, x))) q = { font: f, fam }; } q ||= { img: 1, fam: r.f }; const l = out.at(-1); if (l && l.font === q.font && l.img === q.img) l.t += c; else out.push({ ...q, t: c }); } for (const q of out) q.w = q.img ? wide(q.t, r.f) : q.font.widthOfTextAtSize(q.t, r.s); return out; }
function glyphs(t, r, w) { const k = Math.max(4, Math.min(24, 300 / r.s)), p = r.s * .35, W = w + p * 2, H = r.s * 1.7, c = document.createElement('canvas'); c.width = Math.ceil(W * k); c.height = Math.ceil(H * k); const x = c.getContext('2d'); x.scale(k, k); x.font = css(r, r.s); x.fillStyle = r.c; x.textBaseline = 'alphabetic'; x.fillText(t, p, r.s * 1.25); return { src: c.toDataURL('image/png'), l: p, d: H - r.s * 1.25, w: c.width / k, h: c.height / k }; }
function blind(pg, t, x, y, size, w) { // çizimi olmayan yazı tipi: görünmez katmanda Arapça gibi yazılar da aranabilsin
  const ctx = pg.doc.context, key = N('MPKor'), hexOf = n => n.toString(16).padStart(4, '0').toUpperCase(); let b = pg.doc._blind; if (!b) { const pages = Array.from({ length: 256 }, (_, i) => `<${hexOf(i << 8)}> <${hexOf(i << 8 | 255)}> <${hexOf(i << 8)}>`), blocks = []; for (let i = 0; i < 256; i += 100) { const l = pages.slice(i, i + 100); blocks.push(`${l.length} beginbfrange\n${l.join('\n')}\nendbfrange`); }
    const cmap = ctx.register(ctx.flateStream(`/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${blocks.join('\n')}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`)), desc = ctx.register(ctx.obj({ Type: 'FontDescriptor', FontName: 'GlyphLessFont', Flags: 5, FontBBox: [0, 0, 500, 1000], ItalicAngle: 0, Ascent: 900, Descent: -100, CapHeight: 900, StemV: 80 })), cid = ctx.register(ctx.obj({ Type: 'Font', Subtype: 'CIDFontType2', BaseFont: 'GlyphLessFont', CIDSystemInfo: { Registry: PDFString.of('Adobe'), Ordering: PDFString.of('Identity'), Supplement: 0 }, FontDescriptor: desc, DW: 500, CIDToGIDMap: 'Identity' }));
    b = pg.doc._blind = ctx.register(ctx.obj({ Type: 'Font', Subtype: 'Type0', BaseFont: 'GlyphLessFont', Encoding: 'Identity-H', DescendantFonts: [cid], ToUnicode: cmap })); }
  pg.node.setFontDictionary(key, b); const s = (/[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/.test(t) ? [...t].reverse().join('') : t) + ' '; pg.pushOperators(beginText(), setCharacterSqueeze(100 * w / (t.length * .5 * size)), setFontAndSize('MPKor', size), setTextMatrix(1, 0, 0, 1, x, y), showText(PDFHexString.of([...Array(s.length).keys()].map(i => hexOf(s.charCodeAt(i))).join(''))), endText()); }
async function draw(pg, o, H, font, image) {
  const color = o.color && hex(o.color), op = o.opacity ?? 1;
  const line = (a, b, t = o.width) => pg.drawLine({ start: { x: a[0], y: H - a[1] }, end: { x: b[0], y: H - b[1] }, thickness: t, color, lineCap: LineCapStyle.Round });
  const box = async fn => { const a = -o.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), hw = o.w / 2, hh = o.h / 2, X = o.cx, Y = H - o.cy;
    pg.pushOperators(pushGraphicsState(), concatTransformationMatrix(c, s, -s, c, X - c * hw + s * hh, Y - s * hw - c * hh)); await fn(); pg.pushOperators(popGraphicsState()); };
  const label = async () => { const L = measure(o), f = await font(true), w = f.widthOfTextAtSize(L.t, 9); pg.drawRectangle({ x: L.x - w / 2 - 3, y: H - L.y - 6, width: w + 6, height: 13, color: rgb(1, 1, 1), opacity: .9 }); pg.drawText(L.t, { x: L.x - w / 2, y: H - L.y - 3, size: 9, font: f, color }); };
  switch (o.type) {
    case 'text': case 'stamp': return box(async () => {
      if (o.fill) pg.drawRectangle({ x: 1, y: 1, width: o.w - 2, height: o.h - 2, color: hex(o.fill) });
      if (o.type === 'stamp' || o.frame) pg.drawRectangle({ x: 1, y: 1, width: o.w - 2, height: o.h - 2, borderColor: color, borderWidth: o.type === 'stamp' ? 2 : 1, borderOpacity: op });
      const L = layout(o); for (const f of L.frags) { if (!f.t.trim()) continue; let x = f.x; for (const q of await pieces(f.t.replace(/\t/g, '    '), f.r, font)) { const at = { x, y: o.h - f.y, size: f.r.s, font: q.font, color: hex(f.r.c), opacity: op }; if (q.img) { const g = glyphs(q.t, f.r, q.w); pg.drawImage(await image(g.src), { x: x - g.l * (o.hs || 1), y: at.y - g.d, width: g.w * (o.hs || 1), height: g.h, opacity: op }); const say = q.t.replace(/[\u{10000}-\u{10ffff}\ufe0f\u200d]/gu, '').trim(); if (say) { pg.pushOperators(pushGraphicsState(), setTextRenderingMode(TextRenderingMode.Invisible)); blind(pg, say, x, at.y, f.r.s, q.w * (o.hs || 1)); pg.pushOperators(popGraphicsState()); } } else { if (o.hs) pg.pushOperators(pushGraphicsState(), setCharacterSqueeze(o.hs * 100)); pg.drawText(q.t, at); if (o.hs) pg.pushOperators(popGraphicsState()); } x += q.w * (o.hs || 1); }
        if (f.r.u) pg.drawLine({ start: { x: f.x, y: o.h - f.y - f.r.s * .12 }, end: { x: f.x + f.w, y: o.h - f.y - f.r.s * .12 }, thickness: f.r.s * .06, color: hex(f.r.c) }); } });
    case 'image': return box(async () => { if (o.fx < 0 || o.fy < 0) pg.pushOperators(concatTransformationMatrix(o.fx < 0 ? -1 : 1, 0, 0, o.fy < 0 ? -1 : 1, o.fx < 0 ? o.w : 0, o.fy < 0 ? o.h : 0)); pg.drawImage(await image(o.src), { x: 0, y: 0, width: o.w, height: o.h, opacity: op }); });
    case 'ocr': return box(async () => { const f = await font(false); pg.pushOperators(setTextRenderingMode(TextRenderingMode.Invisible));
      for (const [t, x, y, w, hh] of o.words) { const size = Math.max(1, hh * 0.9); if (![...t].every(c => has(f, c))) { blind(pg, t, x, o.h - y - hh * 0.8, size, w); continue; } const tw = f.widthOfTextAtSize(t, size) || 1; pg.pushOperators(setCharacterSqueeze(100 * w / tw)); pg.drawText(t + ' ', { x, y: o.h - y - hh * 0.8, size, font: f }); } });
    case 'mark': return box(async () => pg.drawSvgPath(markPath(o), { x: 0, y: o.h, ...(o.k === 'dot' ? { color } : { borderColor: color, borderWidth: markWidth(o), borderLineCap: LineCapStyle.Round }) }));
    case 'hl': for (const [x, y, w, h] of o.rects) pg.drawRectangle({ x, y: H - y - h, width: w, height: h, color, blendMode: BlendMode.Multiply }); return;
    case 'ul': case 'st': for (const [x, y, w, h] of o.rects) { const Y = y + h * (o.type === 'ul' ? 0.96 : 0.48); line([x, Y], [x + w, Y], Math.max(0.8, h * 0.07)); } return;
    case 'sq': for (const r of o.rects) pg.drawSvgPath(wavy(r), { x: 0, y: H, borderColor: color, borderWidth: Math.max(0.7, r[3] * 0.06) }); return;
    case 'white': if (sekilli(o)) pg.drawSvgPath(sekilD(o), { x: 0, y: H, color }); else pg.drawRectangle({ x: o.x, y: H - o.y - o.h, width: o.w, height: o.h, color }); return;
    case 'rect': pg.drawRectangle({ x: o.x, y: H - o.y - o.h, width: o.w, height: o.h, borderColor: color, borderWidth: o.width }); return;
    case 'ellipse': pg.drawEllipse({ x: o.x + o.w / 2, y: H - o.y - o.h / 2, xScale: o.w / 2, yScale: o.h / 2, borderColor: color, borderWidth: o.width }); return;
    case 'line': case 'arrow': case 'dist': for (const s of lineSegs(o)) line(s[0], s[1]); if (o.type === 'dist') await label(); return;
    case 'poly': case 'area': o.pts.forEach((q, i) => line(q, o.pts[(i + 1) % o.pts.length])); if (o.type === 'area') await label(); return;
    case 'ink': pg.drawSvgPath(inkPath(o.pts), { x: 0, y: H, borderColor: color, borderWidth: o.width, borderLineCap: LineCapStyle.Round, borderOpacity: op }); return;
    case 'note': pg.drawSvgPath('M1 1h18v13l-5 5H1z', { x: o.x, y: H - o.y, color: rgb(1, .82, .25), borderColor: rgb(.48, .36, 0), borderWidth: 1 }); line([o.x + 5, o.y + 6], [o.x + 15, o.y + 6], 1); line([o.x + 5, o.y + 10], [o.x + 12, o.y + 10], 1);
  }
}
const cm = v => v.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }), K = 2.54 / 72;
export function measure(o) {
  if (o.type === 'dist') return { t: cm(Math.hypot(o.x2 - o.x1, o.y2 - o.y1) * K * (o.ratio || 1)) + ' cm', x: (o.x1 + o.x2) / 2, y: (o.y1 + o.y2) / 2 };
  const a = Math.abs(o.pts.reduce((s, p, i) => { const q = o.pts[(i + 1) % o.pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2, n = o.pts.length;
  return { t: cm(a * K * K * (o.ratio || 1) ** 2) + ' cm²', x: o.pts.reduce((s, p) => s + p[0], 0) / n, y: o.pts.reduce((s, p) => s + p[1], 0) / n };
}
export function lineSegs(o) {
  const a = [o.x1, o.y1], b = [o.x2, o.y2], segs = [[a, b]], t = Math.atan2(b[1] - a[1], b[0] - a[0]), n = 6 + o.width * 3;
  if (o.type === 'arrow') for (const d of [2.6, -2.6]) segs.push([b, [b[0] + n * Math.cos(t + d), b[1] + n * Math.sin(t + d)]]);
  if (o.type === 'dist') for (const e of [a, b]) segs.push([[e[0] + 5 * Math.sin(t), e[1] - 5 * Math.cos(t)], [e[0] - 5 * Math.sin(t), e[1] + 5 * Math.cos(t)]]);
  return segs;
}
export function wavy([x, y, w, h]) { const Y = y + h * 0.95, s = Math.max(1.5, h * 0.12); let d = `M ${x} ${Y}`; for (let i = 1; i * s <= w; i++) d += ` L ${(x + i * s).toFixed(2)} ${(Y + (i % 2 ? -s * .6 : s * .3)).toFixed(2)}`; return d; }
export function markPath(o) { // 0..w, 0..h kutusunda çizim yolu
  const { w, h: H } = o, p = (x, y) => `${(x * w).toFixed(2)} ${(y * H).toFixed(2)}`, oval = r => { const k = r * .5523, a = .5 - r, b = .5 + r; return `M${p(a, .5)}C${p(a, .5 - k)} ${p(.5 - k, a)} ${p(.5, a)}C${p(.5 + k, a)} ${p(b, .5 - k)} ${p(b, .5)}C${p(b, .5 + k)} ${p(.5 + k, b)} ${p(.5, b)}C${p(.5 - k, b)} ${p(a, .5 + k)} ${p(a, .5)}`; };
  return { tick: `M${p(.1, .55)}L${p(.38, .84)}L${p(.9, .16)}`, cross: `M${p(.14, .14)}L${p(.86, .86)}M${p(.86, .14)}L${p(.14, .86)}`, dot: oval(.3), ring: oval(.43), dash: `M${p(.05, .5)}L${p(.95, .5)}` }[o.k] || '';
}
export const markWidth = o => Math.max(.6, Math.min(o.w, o.h) * (o.k === 'ring' ? .08 : .13));
export function inkPath(pts) {
  const f = n => n.toFixed(2); if (pts.length < 3) { const e = pts[pts.length - 1]; return `M ${f(pts[0][0])} ${f(pts[0][1])} L ${f(e[0] + 0.1)} ${f(e[1])}`; }
  let d = `M ${f(pts[0][0])} ${f(pts[0][1])}`; for (let i = 1; i < pts.length - 1; i++) d += ` Q ${f(pts[i][0])} ${f(pts[i][1])} ${f((pts[i][0] + pts[i + 1][0]) / 2)} ${f((pts[i][1] + pts[i + 1][1]) / 2)}`;
  const e = pts[pts.length - 1]; return d + ` L ${f(e[0])} ${f(e[1])}`;
}
