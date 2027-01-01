// Sekmeyi ayrı pencereye alma: belge kaynakları, sayfaları, kaydedilmemiş değişiklikleri ve geri alma adımlarıyla öbür pencereye taşınır. Aynı belge iki pencerede birden durmaz.
import { Doc, Page, openBytes, pid, kimlikAl } from './doc.js';
const UZUN = 3000, ALAN = ['name', 'path', 'cloud', 'dirty', 'saved', 'sid', 'sids', 'rev', 'rec', 'recRev', 'recAt', 'readOnly', 'scroll', 'scale', 'fit', '_okSign', '_karartSor'], duz = v => v && typeof v === 'object' && !ArrayBuffer.isView(v) && !(v instanceof ArrayBuffer) && !(v instanceof Date) && !(v instanceof Map) && !(v instanceof Set);
function katla(v, M) { // uzun yazılar (resimlerin içeriği) her geri alma adımında yinelenmesin
  if (typeof v === 'string') { if (v.length < UZUN) return v; if (!M.has(v)) M.set(v, M.size); return { $uzun: M.get(v) }; } if (!duz(v)) return v; return Array.isArray(v) ? v.map(x => katla(x, M)) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, katla(x, M)])); }
const acik = (v, L) => !duz(v) ? v : Array.isArray(v) ? v.map(x => acik(x, L)) : '$uzun' in v ? L[v.$uzun] : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, acik(x, L)]));

export function paket(d) { // belge -> öbür pencereye yollanabilen düz veri
  const S = new Map(), no = p => { if (!S.has(p)) S.set(p, S.size); return S.get(p); }, M = new Map(), ayni = new Map(), kul = new Set(), ek = new Map(), bir = (o, K) => { const m = katla(o, M), s = JSON.stringify(m); if (!K.has(s)) K.set(s, m); return K.get(s); }; // birbirinin aynısı olan adımlar tek kez yazılır
  const dosyalar = l => l?.map?.(f => { const b = Object.values(f || {}).find(ArrayBuffer.isView), k = b && `${f.name}|${b.length}|${b[0]}|${b.at?.(-1)}|${b[b.length >> 1]}`; if (!k) return f; if (!ek.has(k)) ek.set(k, f); return ek.get(k); }) ?? l;
  const kare = s => { if (s.k.main != null) kul.add(s.k.main); return { sid: s.sid, k: { ...bir({ ...s.k, files: null }, ayni), files: dosyalar(s.k.files) }, pages: s.pages.map(({ p, src, idx, rot, w, h, objs }) => { if (src != null) kul.add(src); return { p: no(p), src, idx, rot, w, h, objs: bir(objs, ayni) }; }) }; };
  const simdi = kare(d.snap()), undo = d.undo.map(kare), redo = d.redo.map(kare), alan = Object.fromEntries(ALAN.filter(k => d[k] !== undefined).map(k => [k, d[k]]));
  return { alan, simdi, undo, redo, uzun: [...M.keys()], kimlik: [...S].map(([p]) => pid(p)), sources: d.sources.map((s, i) => kul.has(i) ? { bytes: s.bytes, orig: s.orig === s.bytes ? 1 : s.orig, info: JSON.parse(JSON.stringify(s.info || {})), encrypted: s.encrypted, password: s.password } : null) };
}
export async function ac(v) { // düz veri -> bu pencerede açık belge
  const d = new Doc(v.alan.name); for (const s of v.sources) { if (!s) { d.sources.push({ bytes: null, info: {}, pdf: { loadingTask: { destroy() {} } } }); continue; } const bytes = new Uint8Array(s.bytes), pdf = await openBytes(bytes, s.encrypted ? s.password : undefined).promise, list = await Promise.all(Array.from({ length: pdf.numPages }, (_, i) => pdf.getPage(i + 1))); d.sources.push({ ...s, bytes, orig: s.orig === 1 ? bytes : s.orig && new Uint8Array(s.orig), pdf, list }); }
  const P = v.kimlik.map(id => kimlikAl(new Page({}), id)), kare = s => ({ sid: s.sid, k: acik(s.k, v.uzun), pages: s.pages.map(x => { const c = x.src == null ? null : d.sources[x.src]; return { p: P[x.p], src: x.src, pdf: c ? c.list[x.idx] : null, doc: c ? c.pdf : undefined, idx: x.idx, rot: x.rot, w: x.w, h: x.h, objs: acik(x.objs, v.uzun) }; }) });
  d.restore(kare(v.simdi)); d.undo = v.undo.map(kare); d.redo = v.redo.map(kare); return Object.assign(d, v.alan);
}
