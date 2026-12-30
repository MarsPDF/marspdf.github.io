// Sayfanın içerik akışındaki resim ve çizimleri yerinde değiştirir: taşı, boyutlandır, döndür, sil, resmi değiştir, öne ya da arkaya al.
// Geri kalan içerik bayt bayt aynı kalır; sıra (hangi öğe önde) ve kırpma da korunur.
import { PDFName, PDFDict, PDFArray, PDFRawStream, PDFStream, PDFRef, PDFContentStream, decodePDFRawStream } from '../vendor/pdf-lib.js';
import { ops, pageBytes } from './textops.js';
const N = s => PDFName.of(s), I = [1, 0, 0, 1, 0, 0];
export const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]]; // önce a, sonra b
export const inv = m => { const d = m[0] * m[3] - m[1] * m[2]; if (Math.abs(d) < 1e-12) return null; return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d]; };
export const at = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
export const boxOf = P => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of P) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } return [a, b, c, d]; };
const num = v => { const t = (+v).toFixed(5).replace(/\.?0+$/, ''); return t === '-0' || t === '' ? '0' : t; }, cm = m => m.map(num).join(' ') + ' cm';
const same = m => m.every((v, i) => Math.abs(v - I[i]) < 1e-6);
const TEXT = new Set(['Tj', 'TJ', "'", '"']), DRAW = new Set(['S', 's', 'f', 'F', 'f*', 'B', 'B*', 'b', 'b*']);

const streamOf = (ctx, s) => s instanceof PDFContentStream ? s.getUnencodedContents() : s instanceof PDFRawStream ? decodePDFRawStream(s).decode() : new Uint8Array();
// İçeriği gezer; her resim ve çizim için konum, matris ve içinde bulunduğu q…Q blokları
function scan(ctx, lv, out, deep) {
  let m = lv.m, cur = lv, P = null, ps = -1, cp = null, clip = false; const st = [], b = lv.b; const paint = () => { for (let q = cur; q; q = q.up) q.n++; };
  for (const o of ops(b)) { const a = o.args;
    switch (o.op) {
      case 'q': st.push([m, cur]); cur = { t: 'q', s: o.start, i: o.end, m, n: 0, up: cur, lv }; break;
      case 'Q': if (st.length) { cur.e = o.end; [m, cur] = st.pop(); } else lv.under++; break;
      case 'cm': if (a.length >= 6) m = mul(a.slice(-6), m); break;
      case 'm': case 'l': if (!P) { P = []; ps = o.start; } cp = a.slice(-2); P.push(at(m, ...cp)); break;
      case 'c': if (P) P.push(at(m, a[0], a[1]), at(m, a[2], a[3]), at(m, a[4], a[5])); break; case 'v': case 'y': if (P) P.push(at(m, a[0], a[1]), at(m, a[2], a[3])); break;
      case 're': { if (!P) { P = []; ps = o.start; } const [x, y, w, h] = a.slice(-4); P.push(at(m, x, y), at(m, x + w, y), at(m, x + w, y + h), at(m, x, y + h)); break; }
      case 'W': case 'W*': clip = true; break; case 'n': P = null; clip = false; break;
      case 'BI': paint(); out.push({ k: 'img', inline: true, s: o.start, e: o.end, m, up: cur, lv }); break;
      case 'sh': paint(); break;
      case 'Do': { const r = lv.res?.lookup?.(N('XObject')), ref = r instanceof PDFDict ? r.get(N(o.name)) : null, x = ref && ctx.lookup(ref), sub = x instanceof PDFStream ? x.dict.lookup(N('Subtype')) : null;
        if (sub === N('Image')) { paint(); out.push({ k: 'img', name: o.name, ref, x, s: o.start, e: o.end, m, up: cur, lv }); }
        else if (sub === N('Form') && deep.length < 12 && !deep.includes(x)) { const M = x.dict.lookup(N('Matrix')), own = x.dict.lookup(N('Resources')), f = { t: 'form', x, ref, name: o.name, s: o.start, e: o.end, m, n: 0, up: cur, at: lv, res: own instanceof PDFDict ? own : lv.res, b: streamOf(ctx, x), under: 0, depth: lv.depth + 1, cuts: [] }; f.lv = f; const inner = M instanceof PDFArray && M.size() === 6 ? mul(M.asArray().map(v => v.asNumber?.() ?? ctx.lookup(v).asNumber()), m) : m; f.call = m; f.m = inner; scan(ctx, f, out, [...deep, x]); f.m = m; }
        break; }
      case 'BDC': out.marks?.push({ lv, s: o.start, e: o.end }); break;
      default: if (TEXT.has(o.op)) { paint(); out.text?.push({ lv, op: o.op, s: o.start, e: o.end }); } else if (DRAW.has(o.op)) { paint(); if (P?.length) out.push({ k: 'path', s: ps, e: o.end, m, box: boxOf(P), op: o.op, clip, n: P.length, up: cur, lv }); P = null; clip = false; }
    }
  }
  if (lv.t === 'page') lv.open = st.length;
}
const pageLevel = (ctx, node) => { const lv = { t: 'page', b: pageBytes(ctx, node), res: node.Resources(), m: I, n: 0, up: null, under: 0, open: 0, depth: 0, cuts: [] }; lv.lv = lv; return lv; };
export function objectsOf(doc, page) { const out = [], lv = pageLevel(doc.context, page.node); scan(doc.context, lv, out, []); return out; }

// edit: { match(e), D (sayfa uzayında dönüşüm) , del, swap: {ref, M}|{ref, sub}, alpha, order: 'front'|'back', tint (maske rengi), color, width }
export function editObjects(doc, page, { match, D, del, swap, alpha, order, tint, color, width }) {
  const ctx = doc.context, root = pageLevel(ctx, page.node), all = []; scan(ctx, root, all, []);
  const sel = all.filter(match); if (!sel.length) return 0; const cnt = new Map(); for (const e of sel) for (let q = e.up; q; q = q.up) cnt.set(q, (cnt.get(q) || 0) + 1);
  const cut = (lv, s, e, t) => lv.cuts.push([s, e, t]), done = new Set(), touched = new Set(), lifted = []; let gs = 0;
  // düzeyin kaynak sözlüğü: ilk değişiklikte kopyalanır, başka sayfalar etkilenmez
  const own = lv => { if (lv.own) return lv.own; lv.own = lv.res ? lv.res.clone(ctx) : ctx.obj({}); return lv.own; };
  const sub = (lv, kind) => { const r = own(lv), k = '_' + kind; if (lv[k]) return lv[k]; const d = r.lookup(N(kind)); r.set(N(kind), lv[k] = d instanceof PDFDict ? d.clone(ctx) : ctx.obj({})); return lv[k]; };
  const addRes = (lv, kind, val, pre) => { const d = sub(lv, kind); let i = 1; while (d.has(N(pre + i))) i++; d.set(N(pre + i), val); return pre + i; };
  const alphaOp = lv => { if (alpha == null) return ''; const n = addRes(lv, 'ExtGState', ctx.register(ctx.obj({ Type: 'ExtGState', ca: alpha, CA: alpha })), 'MarsGS'); gs++; return `/${n} gs `; };
  const paintOp = e => color ? (([r, g, b]) => `${r} ${g} ${b} rg ${r} ${g} ${b} RG `)([1, 3, 5].map(i => num(parseInt(color.slice(i, i + 2), 16) / 255))) : '';
  sel.forEach((e, i) => {
    const lv = e.lv, rest = e.inline ? null : e.ref; if (rest) touched.add(rest); for (let q = lv; q.t === 'form'; q = q.at) touched.add(q.ref);
    if (del || swap && i) return cut(lv, e.s, e.e, ''); // grup değiştirilince ilkinin yerine yeni resim gelir, kalanı silinir
    const M = swap ? swap.M ? swap.M : mul(swap.sub, e.m) : e.m;
    if (order && e.k === 'img' && (swap || !e.inline || lv.t === 'page')) { cut(lv, e.s, e.e, ''); const full = D ? mul(M, D) : M, tc = tint && !swap ? tint : null; const body = swap ? `/${addRes(root, 'XObject', swap.ref, 'MarsIm')} Do` : e.inline ? null : `/${addRes(root, 'XObject', e.ref, 'MarsIm')} Do`; lifted.push([`q ${tc ? [1, 3, 5].map(i => num(parseInt(tc.slice(i, i + 2), 16) / 255)).join(' ') + ' rg ' : ''}${alphaOp(root)}${cm(full)} `, body || lv.b.subarray(e.s, e.e), ' Q']); return; }
    let box = null; if (D) for (let q = e.up; q && q.t !== 'page'; q = q.up) if (q.n === cnt.get(q) && (q.t !== 'q' || q.e)) box = q;
    let pre = '', body = null;
    if (D && !same(D)) { if (!box) pre = cm(mul(mul(e.m, D), inv(e.m))) + ' '; else if (!done.has(box)) { done.add(box); const X = mul(mul(box.m, D), inv(box.m)); if (box.t === 'q') cut(box.lv, box.i, box.i, ' ' + cm(X) + ' '); else box.wrap = X; } }
    if (swap) { const n = addRes(lv, 'XObject', swap.ref, 'MarsIm'); body = `${cm(mul(M, inv(e.m)))} /${n} Do`; }
    const g = alphaOp(lv), c = e.k === 'path' ? paintOp(e) : '', w = e.k === 'path' && width != null ? num(width) + ' w ' : ''; if (!pre && !body && !g && !c && !w) return;
    if (body) cut(lv, e.s, e.e, `q ${pre}${g}${body} Q`); else { cut(lv, e.s, e.s, ` q ${pre}${g}${c}${w}`); cut(lv, e.e, e.e, ' Q '); }
  });
  // değişen biçim nesnelerini (Form XObject) kopyalayıp yeni adla çağır; en içtekinden başla
  const levels = new Set(); for (const e of sel) for (let q = e.lv; q; q = q.at) levels.add(q);
  for (const q of done) for (let l = q.lv; l; l = l.at) levels.add(l); for (const e of sel) for (let q = e.up; q; q = q.up) if (q.wrap) levels.add(q);
  for (const lv of [...levels].sort((a, b) => b.depth - a.depth)) { if (lv.t === 'page') continue; let name = lv.name;
    if (lv.cuts.length || lv.own) { const bytes = splice(lv.b, lv.cuts), dict = lv.x.dict.clone(ctx); for (const k of ['Filter', 'DecodeParms', 'Length', 'PieceInfo']) dict.delete(N(k)); if (lv.own) { tidy(lv, bytes); dict.set(N('Resources'), lv.own); } if (D && !lv.wrap) dict.set(N('BBox'), grown(ctx, lv, sel, D)); const s = ctx.flateStream(bytes); for (const [k, v] of dict.entries()) s.dict.set(k, v); name = addRes(lv.at, 'XObject', ctx.register(s), 'MarsFm'); }
    if (name !== lv.name || lv.wrap) cut(lv.at, lv.s, lv.e, lv.wrap ? `q ${cm(lv.wrap)} /${name} Do Q` : `/${name} Do`); }
  let out = splice(root.b, root.cuts);
  if (lifted.length) { const enc = new TextEncoder(), parts = l => l.flatMap(x => x.map(t => typeof t === 'string' ? enc.encode(t) : t)); out = order === 'back' ? join([...parts(lifted), enc.encode('\n'), out]) : join([enc.encode('q '.repeat(1 + root.under)), out, enc.encode('\n' + 'Q '.repeat(1 + root.open)), ...parts(lifted)]); }
  if (root.own) { tidy(root, out); page.node.set(N('Resources'), root.own); }
  page.node.set(N('Contents'), ctx.register(ctx.flateStream(out))); if (del || swap) prune(doc, touched); return sel.length;
}
const join = l => { const out = new Uint8Array(l.reduce((a, x) => a + x.length, 0)); let o = 0; for (const x of l) { out.set(x, o); o += x.length; } return out; };
function splice(b, cuts) { if (!cuts.length) return b; const enc = new TextEncoder(), out = []; let p = 0; for (const [s, e, t] of cuts.map((c, i) => [...c, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[3] - b[3])) { if (s < p) continue; out.push(b.subarray(p, s), enc.encode(t + (t && t.at(-1) !== ' ' ? ' ' : ''))); p = e; } out.push(b.subarray(p)); return join(out); }
function grown(ctx, lv, sel, D) { // taşınan öğe biçim nesnesinin sınırının dışına çıkarsa kesilmesin
  const b = lv.x.dict.lookup(N('BBox')), r = b instanceof PDFArray ? b.asArray().map(v => (v.asNumber ? v : ctx.lookup(v)).asNumber()) : [0, 0, 1, 1], M = lv.x.dict.lookup(N('Matrix')), inner = M instanceof PDFArray && M.size() === 6 ? mul(M.asArray().map(v => (v.asNumber ? v : ctx.lookup(v)).asNumber()), lv.m) : lv.m, back = inv(inner); if (!back) return b;
  const P = [[r[0], r[1]], [r[2], r[3]]]; for (const e of sel) { let q = e.lv; while (q && q !== lv) q = q.at; if (!q) continue; const c = e.box ? [[e.box[0], e.box[1]], [e.box[2], e.box[1]], [e.box[2], e.box[3]], [e.box[0], e.box[3]]] : [[0, 0], [1, 0], [1, 1], [0, 1]].map(u => at(e.m, ...u)); for (const u of c) P.push(at(back, ...at(D, ...u))); } return ctx.obj(boxOf(P).map(v => +v.toFixed(3)));
}
const uses = b => { const s = new Set(); for (const o of ops(b)) if (o.op === 'Do' && o.name) s.add(N(o.name)); return s; };
function tidy(lv, bytes) { const d = lv._XObject; if (!d) return; const u = uses(bytes); for (const k of [...d.keys()]) if (!u.has(k)) d.delete(k); } // artık çağrılmayan resim kaynaklardan da çıksın
function prune(doc, refs) { // silinen resim, çizmeyen başka sayfaların kaynak listesinde kaldıysa oradan da sil (yoksa dosyada kalır)
  const ctx = doc.context, seen = new Set(), tags = new Set([...refs].filter(r => r instanceof PDFRef).map(r => r.tag)); if (!tags.size) return;
  const visit = (res, bytes, d) => { if (!(res instanceof PDFDict) || d > 8) return; const x = res.lookup(N('XObject')); if (!(x instanceof PDFDict)) return; const has = [...x.entries()].filter(([, r]) => r instanceof PDFRef && tags.has(r.tag)); if (has.length) { const e = by.get(x) || new Set(); by.set(x, e); for (const k of uses(bytes())) e.add(k); }
    for (const [, r] of x.entries()) { const s = ctx.lookup(r); if (s instanceof PDFStream && s.dict.lookup(N('Subtype')) === N('Form') && !seen.has(s)) { seen.add(s); visit(s.dict.lookup(N('Resources')), () => streamOf(ctx, s), d + 1); } } }, by = new Map();
  for (const p of doc.getPages()) visit(p.node.Resources(), () => pageBytes(ctx, p.node), 0);
  for (const [x, used] of by) for (const [k, r] of [...x.entries()]) if (r instanceof PDFRef && tags.has(r.tag) && !used.has(k)) x.delete(k);
}
// Tek başına duran JPEG'in kendi baytları (yeniden sıkıştırmadan kaydetmek için)
export function rawJpeg(doc, e) { const d = e.x?.dict; if (!d || !(e.x instanceof PDFRawStream) || d.has(N('SMask')) || d.has(N('Mask')) || d.has(N('Decode'))) return null; let f = d.lookup(N('Filter')); if (f instanceof PDFArray) f = f.size() === 1 ? f.lookup(0) : null; if (f !== N('DCTDecode')) return null; const cs = d.lookup(N('ColorSpace')); if (cs === N('DeviceCMYK') || cs instanceof PDFArray && cs.lookup(0) === N('ICCBased') && cs.lookup(1).dict.lookup(N('N'))?.asNumber() === 4) return null; return e.x.contents; }

// ---------- yazıyı harf harf çıkarma ----------
const WS = new Set([0, 9, 10, 12, 13, 32]), DEL = new Set([40, 41, 60, 62, 91, 93, 123, 125, 47, 37]), ESC = { n: 10, r: 13, t: 9, b: 8, f: 12 };
function operands(b, s, e) { // yazı gösterme işleminin öğeleri: bayt dizileri ve sayılar
  const out = []; let i = s; while (i < e) { const c = b[i]; if (WS.has(c) || c === 91 || c === 93) { i++; continue; } if (c === 37) { while (i < e && b[i] !== 10 && b[i] !== 13) i++; continue; }
    if (c === 40) { const t = []; let d = 1; for (i++; i < e; i++) { let k = b[i]; if (k === 92) { k = b[++i]; const ch = String.fromCharCode(k); if (ESC[ch]) t.push(ESC[ch]); else if (k >= 48 && k <= 55) { let v = k - 48; for (let n = 0; n < 2 && b[i + 1] >= 48 && b[i + 1] <= 55; n++) v = v * 8 + b[++i] - 48; t.push(v & 255); } else if (k === 13) { if (b[i + 1] === 10) i++; } else if (k !== 10) t.push(k); continue; } if (k === 40) d++; else if (k === 41 && !--d) { i++; break; } if (k === 13) { if (b[i + 1] === 10) i++; k = 10; } t.push(k); } out.push(t); continue; }
    if (c === 60) { let h = ''; for (i++; i < e && b[i] !== 62; i++) if (!WS.has(b[i])) h += String.fromCharCode(b[i]); i++; if (h.length % 2) h += '0'; const t = []; for (let k = 0; k < h.length; k += 2) t.push(parseInt(h.slice(k, k + 2), 16) || 0); out.push(t); continue; }
    let t = ''; if (DEL.has(c)) { i++; continue; } while (i < e && !WS.has(b[i]) && !DEL.has(b[i])) t += String.fromCharCode(b[i++]); const v = Number(t); if (!Number.isNaN(v)) out.push(v); else break; }
  return out;
}
const hx = l => '<' + l.map(v => v.toString(16).padStart(2, '0')).join('') + '>';
export function cutText(doc, page, shows, hit, mute) { // mute: ekran okuyucu metinlerini de sil; hit(harf): silinsin mi -> silinen harf sayısı; dosyanın yapısı harflerle eşleşmezse -1
  const ctx = doc.context, root = pageLevel(ctx, page.node), all = []; all.text = []; if (mute) all.marks = []; scan(ctx, root, all, []); if (all.text.length !== shows.length) return -1; let n = 0; const levels = new Set();
  for (const [i, { lv, op, s, e }] of all.text.entries()) { const row = shows[i], gone = row.filter(g => typeof g === 'object' && hit(g)); if (!gone.length) continue; const kill = new Set(gone), parts = operands(lv.b, s, e); let head = ''; if (op === "'") head = 'T* '; else if (op === '"') { const [w, c] = parts.splice(0, 2); head = `${w} Tw ${c} Tc T* `; }
    const lots = [[]], runs = [[]]; for (const g of row) if (typeof g === 'number') { lots.push(g, []); } else lots.at(-1).push(g); for (const q of parts) if (typeof q === 'number') runs.push(q, []); else runs.at(-1).push(...q); if (lots.length !== runs.length) return -1; let out = '', gap = 0, buf = []; const flush = () => { if (buf.length) { if (gap) { out += num(gap) + ' '; gap = 0; } out += hx(buf) + ' '; buf = []; } };
    for (const [k, G] of lots.entries()) { if (typeof G === 'number') { flush(); gap += G; continue; } const B = runs[k]; if (!G.length) { if (B.length) return -1; continue; } const z = B.length / G.length; if (z !== 1 && z !== 2) { if (G.some(g => kill.has(g)) && !G.every(g => kill.has(g))) return -1; if (kill.has(G[0])) { flush(); for (const g of G) gap += g.n; } else buf.push(...B); continue; } G.forEach((g, j) => { if (kill.has(g)) { flush(); gap += g.n; } else { if (gap && buf.length) flush(); if (gap) { out += num(gap) + ' '; gap = 0; } buf.push(...B.slice(j * z, (j + 1) * z)); } }); }
    flush(); if (gap) out += num(gap) + ' '; lv.cuts.push([s, e, `${head}[${out.trim()}] TJ`]); n += gone.length; for (let q = lv; q; q = q.at) levels.add(q); }
  for (const { lv, s, e } of all.marks || []) { const t = String.fromCharCode(...lv.b.subarray(s, Math.min(e, s + 20000))); if (!/\/(ActualText|Alt|E)\b/.test(t)) continue; const id = /\/MCID\s+(\d+)/.exec(t), tag = /^\s*(\/[^\s<\[(\/]+)/.exec(t)?.[1] || '/Span'; lv.cuts.push([s, e, id ? `${tag} <</MCID ${id[1]}>> BDC` : `${tag} BMC`]); for (let q = lv; q; q = q.at) levels.add(q); }
  if (mute) for (const lv of new Set([root, ...all.text.map(x => x.lv)])) { const P = lv.res?.lookup?.(N('Properties')); if (P instanceof PDFDict) for (const k of P.keys()) { const d = P.lookup(k); if (d instanceof PDFDict) for (const z of ['ActualText', 'Alt', 'E']) d.delete(N(z)); } }
  if (!n && !levels.size) return 0; const own = lv => lv.own ||= lv.res ? lv.res.clone(ctx) : ctx.obj({}), put = (lv, ref) => { const r = own(lv); if (!lv._XObject) { const d = r.lookup(N('XObject')); r.set(N('XObject'), lv._XObject = d instanceof PDFDict ? d.clone(ctx) : ctx.obj({})); } let i = 1; while (lv._XObject.has(N('MarsFm' + i))) i++; lv._XObject.set(N('MarsFm' + i), ref); return 'MarsFm' + i; };
  for (const lv of [...levels].sort((a, b) => b.depth - a.depth)) { if (lv.t === 'page') continue; const bytes = splice(lv.b, lv.cuts), dict = lv.x.dict.clone(ctx); for (const k of ['Filter', 'DecodeParms', 'Length', 'PieceInfo']) dict.delete(N(k)); if (lv.own) { tidy(lv, bytes); dict.set(N('Resources'), lv.own); } const s = ctx.flateStream(bytes); for (const [k, v] of dict.entries()) s.dict.set(k, v); lv.at.cuts.push([lv.s, lv.e, `/${put(lv.at, ctx.register(s))} Do`]); }
  const out = splice(root.b, root.cuts); if (root.own) { tidy(root, out); page.node.set(N('Resources'), root.own); } page.node.set(N('Contents'), ctx.register(ctx.flateStream(out))); return n;
}
