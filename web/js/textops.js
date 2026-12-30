// Sayfanın kendi yazısını içerik akışından çıkarır. Baytları korumak için yalnızca ilgili işlemleri keser.
import { PDFArray, PDFRawStream, PDFContentStream, PDFName, decodePDFRawStream } from '../vendor/pdf-lib.js';

const WS = new Set([0, 9, 10, 12, 13, 32]), DEL = new Set([40, 41, 60, 62, 91, 93, 123, 125, 47, 37]);
export function* ops(b) { // {op, args:[sayı|null], names, start, end}
  let i = 0, args = [], name = null, start = -1, depth = 0; const n = b.length;
  while (i < n) {
    const c = b[i];
    if (WS.has(c)) { i++; continue; }
    if (c === 37) { while (i < n && b[i] !== 10 && b[i] !== 13) i++; continue; }
    if (start < 0) start = i;
    if (c === 40) { let d = 0; do { if (b[i] === 92) i++; else if (b[i] === 40) d++; else if (b[i] === 41) d--; i++; } while (d && i < n); if (!depth) args.push(null); continue; }
    if (c === 60 && b[i + 1] !== 60) { while (i < n && b[i] !== 62) i++; i++; if (!depth) args.push(null); continue; }
    if (c === 60 || c === 62) { i += 2; continue; }
    if (c === 91) { depth++; i++; continue; } if (c === 93) { depth--; i++; if (!depth) args.push(null); continue; }
    if (c === 47) { const s = i++; while (i < n && !WS.has(b[i]) && !DEL.has(b[i])) i++; name = String.fromCharCode(...b.subarray(s + 1, i)); if (!depth) args.push(null); continue; }
    if (DEL.has(c)) { i++; continue; }
    const s = i; while (i < n && !WS.has(b[i]) && !DEL.has(b[i])) i++;
    const t = String.fromCharCode(...b.subarray(s, i)), v = Number(t);
    if (!Number.isNaN(v)) { if (!depth) args.push(v); continue; }
    if (depth || t === 'true' || t === 'false' || t === 'null') { if (!depth) args.push(null); continue; }
    if (t === 'BI') { // satır içi resim: EI'ye kadar atla
      while (i < n && !(b[i] === 73 && b[i + 1] === 68 && WS.has(b[i + 2]))) i++; i += 3;
      while (i < n && !(b[i] === 69 && b[i + 1] === 73 && WS.has(b[i - 1]) && (i + 2 >= n || WS.has(b[i + 2])))) i++; i += 2;
    }
    yield { op: t, args, name, start, end: i }; args = []; name = null; start = -1;
  }
}
const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];

export function pageBytes(ctx, node) {
  const c = node.Contents(), parts = [];
  for (const r of c instanceof PDFArray ? c.asArray() : c ? [c] : []) { const s = ctx.lookup(r); if (s instanceof PDFRawStream) parts.push(decodePDFRawStream(s).decode()); else if (s instanceof PDFContentStream) parts.push(s.getUnencodedContents()); parts.push(new Uint8Array([10])); }
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
// rects: PDF kullanıcı uzayında [x0,y0,x1,y1]. Başlangıç noktası içinde kalan yazı işlemlerini siler, silinen sayısını döndürür.
export function removeText(doc, page, rects) {
  const ctx = doc.context, b = pageBytes(ctx, page.node), I = [1, 0, 0, 1, 0, 0];
  let g = { m: I, tl: 0, rise: 0 }, st = [], tm = I, lm = I, after = false, last = false, n = 0; const cuts = [];
  const nl = (x, y) => { lm = tm = mul([1, 0, 0, 1, x, y], lm); after = false; };
  for (const o of ops(b)) {
    const a = o.args;
    switch (o.op) {
      case 'q': st.push({ ...g }); break; case 'Q': if (st.length) g = st.pop(); break;
      case 'cm': if (a.length >= 6) g.m = mul(a, g.m); break;
      case 'BT': tm = lm = I; after = false; break;
      case 'Tm': if (a.length >= 6) { tm = lm = a; after = false; } break;
      case 'Td': nl(a[0], a[1]); break; case 'TD': g.tl = -a[1]; nl(a[0], a[1]); break;
      case 'TL': g.tl = a[0]; break; case 'Ts': g.rise = a[0]; break; case 'T*': nl(0, -g.tl); break;
      case "'": case '"': nl(0, -g.tl); // eslint-disable-line no-fallthrough
      case 'Tj': case 'TJ': {
        const [,,,, x, y] = mul([1, 0, 0, 1, 0, g.rise], mul(tm, g.m)), hit = after ? last : rects.some(r => x >= r[0] - 1.5 && x <= r[2] && y >= r[1] && y <= r[3]);
        after = true; last = hit; if (hit) { n++; cuts.push([o.start, o.end, o.op === "'" ? 'T*' : o.op === '"' ? `${a[0]} Tw ${a[1]} Tc T*` : '']); }
      }
    }
  }
  if (!n) return 0;
  const enc = new TextEncoder(), out = []; let p = 0;
  for (const [s, e, t] of cuts) { out.push(b.subarray(p, s), enc.encode(t + ' ')); p = e; } out.push(b.subarray(p));
  const all = new Uint8Array(out.reduce((x, y) => x + y.length, 0)); let q = 0; for (const x of out) { all.set(x, q); q += x.length; }
  page.node.set(PDFName.of('Contents'), ctx.register(ctx.flateStream(all))); return n;
}
