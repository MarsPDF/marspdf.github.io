// "Metni değiştir" kutuları: sayfanın tablo hücreleri ve sütunları çözülür, yazı parçaları onlara göre ayrılır
import { prepare, flow } from './duzen.js'; import { read } from './analiz.js';
const bare = t => t.normalize('NFKC').replace(/\s/g, ''), over = (a, b, c, d) => Math.min(b, d) - Math.max(a, c), rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;

const places = str => { const pos = []; for (let n = 0; n < str.length;) { const ch = String.fromCodePoint(str.codePointAt(n)), u = bare(ch); for (let q = 0; q < u.length; q++) pos.push(n); n += ch.length; } return pos; }; // boşluksuz yazının her harfi asıl yazının neresinde

export function inherit(items, old) { // sayfadan yalnızca yazı çıkarıldıysa kalan parçalar eski hücrelerinde kalır; başka bir değişiklik varsa null
  const R = new Map(), out = []; for (const o of old) if (Math.abs(o.a) < .02 && o.str.trim()) { const k = Math.round(o.base); R.has(k) ? R.get(k).push(o) : R.set(k, [o]); }
  for (const i of items) {
    if (Math.abs(i.a) >= .02 || !i.str.trim()) { out.push(i); continue; } const S = bare(i.str), k = Math.round(i.base), x0 = i.box[0], x1 = x0 + i.box[2], L = [k - 1, k, k + 1].flatMap(q => R.get(q) || []).filter(o => Math.abs(o.base - i.base) < .4 && Math.abs(o.size - i.size) < .4 && o.box[0] < x1 - .3 && o.box[0] + o.box[2] > x0 + .3).sort((a, b) => a.box[0] - b.box[0]), one = L.find(o => o.box[0] < x0 + .6 && o.box[0] + o.box[2] > x1 - .6 && bare(o.str).includes(S));
    if (one) { out.push(Object.assign(i, { cell: one.cell, col: one.col, par: one.par, just: one.just, gx: one.gx })); continue; }
    const pos = places(i.str), mine = []; let at = 0; for (const o of L) { const t = bare(o.str); if (!S.startsWith(t, at)) continue; mine.push([o, at]); at += t.length; } if (!mine.length || at !== S.length || pos.length !== at) return null;
    mine.forEach(([o, a], n) => { const b = mine[n + 1]?.[1]; out.push({ ...i, str: i.str.slice(n ? pos[a] : 0, b == null ? undefined : pos[b]).trimEnd(), eol: i.eol && b == null, box: [...o.box], cell: o.cell, col: o.col, par: o.par, just: o.just, gx: o.gx }); });
  } return out;
}

export async function regions(p, items) { // -> {items: hücre sınırlarından bölünmüş parçalar (cell, col, par; just: iki yana yaslı paragraf), sep(üst, alt): iki satırın arasında çizgi ya da renk değişimi var mı}
  const raw = await read(p), pg = flow(await prepare(p, null, { raw })), T = new Map(), C = new Map(), rows = (m, i) => { const l = []; for (let k = Math.floor(i.base - .3 * i.size); k <= Math.ceil(i.base + .3 * i.size); k++) if (m.has(k)) l.push(...m.get(k)); return l.filter(t => Math.abs(t.y - i.base) < .3 * i.size); }, put = (m, t) => { const k = Math.round(t.y); m.has(k) ? m.get(k).push(t) : m.set(k, [t]); }; let no = 0;
  const visit = (list, cell, col) => { for (const i of list) { const n = ++no; if (i.k === 'p') { for (const l of i.lines) for (const t of l.tok) put(T, { t: t.t, x0: t.x0, x1: t.x1, y: t.y, cell, col, par: n, just: i.al === 'justify' && !l.tabs }); } else if (i.k === 't') i.t.cells.forEach((c, k) => visit(c.items || [], `${cell}/${n}.${k}`, col)); else if (i.k === 'cols') i.cols.forEach((c, k) => visit(c, cell, `${col}/${n}.${k}`)); } }; visit(pg.items, '', '');
  raw.chars.forEach((c, n) => { if (!c.sp && Math.abs(c.a) < .035) put(C, { c, n, y: c.y }); });
  const glyphs = i => { // parçanın harfleri ve yerleri; harfler belgede yazıldıkları sırayla aranır
    const S = bare(i.str); if (!S || RTL.test(S)) return null; const pos = places(i.str); if (pos.length !== S.length) return null;
    let J = ''; const at = []; for (const { c } of rows(C, i).sort((a, b) => a.n - b.n)) { const u = bare(c.u); for (let q = 0; q < u.length; q++) at.push(c); J += u; }
    let k = -1, d = 2; for (let q = J.indexOf(S); q >= 0; q = J.indexOf(S, q + 1)) { const e = Math.abs(at[q].x - i.box[0]); if (e < d) { d = e; k = q; } } return k < 0 ? null : pos.map((n, q) => ({ x: at[k + q].x, x1: at[k + q].x1, u: S[q], n })); };
  const key = t => t.cell + '|' + t.col, out = [], give = (i, t) => { out.push(Object.assign(i, { cell: t.cell, col: t.col, par: t.par, just: t.just })); };
  for (const i of items) {
    if (Math.abs(i.a) >= .02 || !i.str.trim()) { out.push(i); continue; } const x0 = i.box[0], x1 = x0 + i.box[2], N = rows(T, i).map(t => ({ t, w: over(t.x0, t.x1, x0, x1) })).filter(q => q.w > .25 * Math.min(q.t.x1 - q.t.x0, x1 - x0)).sort((a, b) => a.t.x0 - b.t.x0); if (!N.length) { out.push(i); continue; }
    const top = () => N.reduce((a, b) => b.w > a.w ? b : a).t; if (N.every(q => key(q.t) === key(N[0].t))) { give(i, top()); continue; } const G = glyphs(i); if (!G) { give(i, top()); continue; }
    const own = N.map(({ t }) => ({ t, k: G.findIndex(g => Math.abs(g.x - t.x0) < .3 && bare(t.t).startsWith(g.u)) })).filter(q => q.k >= 0).sort((a, b) => a.k - b.k), cuts = own.filter((q, n) => !n || key(q.t) !== key(own[n - 1].t)); if (cuts.length < 2) { give(i, own[0]?.t || top()); continue; }
    cuts.forEach(({ t, k }, n) => { const a = n ? k : 0, b = cuts[n + 1]?.k ?? G.length, g = G.slice(a, b), X = g[0].x, E = Math.max(...g.map(q => q.x1)), s = i.str.slice(n ? G[a].n : 0, b < G.length ? G[b].n : undefined).trimEnd(); out.push({ ...i, str: s, eol: i.eol && b === G.length, box: [X, i.box[1], E - X, i.box[3]], cell: t.cell, col: t.col, par: t.par, just: t.just }); });
  }
  const lines = new Map(); for (const i of out) if (Math.abs(i.a) < .02 && i.str.trim()) { const k = Math.round(i.base); lines.has(k) ? lines.get(k).push(i) : lines.set(k, [i]); } // üst üste binen yazılarda hangi harfin kime ait olduğu yerinden bilinir (gx)
  for (const l of lines.values()) { l.sort((a, b) => a.box[0] - b.box[0]); for (let n = 1; n < l.length; n++) if (l[n].box[0] < l[n - 1].box[0] + l[n - 1].box[2] - .8 && bare(l[n].str) !== bare(l[n - 1].str)) for (const i of [l[n - 1], l[n]]) i.gx ||= glyphs(i)?.map(g => (g.x + g.x1) / 2); }
  const fills = pg.fills.filter(f => f.y1 - f.y0 > 5 && f.x1 - f.x0 > 12), tint = l => { const y = l.base - .35 * l.size; let c = null; for (const f of fills) if (f.x0 < l.x - .3 * l.size && f.x1 > l.r + .3 * l.size && f.y0 < y - .3 * l.size && f.y1 > y + .3 * l.size) c = f.c; return rgb(/^#[\da-f]{6}/i.test(c || '') ? c : '#ffffff'); };
  const sep = (a, b) => { const w = Math.min(a.r - a.x, b.r - b.x), A = tint(a), B = tint(b); return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]) > 24 || pg.hrs.some(h => h.y0 > a.base && h.y1 < b.base - .3 * b.size && over(h.x0, h.x1, Math.max(a.x, b.x), Math.min(a.r, b.r)) > .6 * w); };
  return { items: out, sep };
}
