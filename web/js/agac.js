// Belge ağacı: çözümlenen sayfaları başlık, paragraf, iç içe liste, tablo, resim düğümlerine çevirir (HTML, EPUB, Markdown, XML ve düz yazı bunu kullanır)
import { walk, layout } from './duzen.js';
import { lists, continues } from './ortak.js';
const clean = r => ({ ...r, t: r.t.replace(/\u00ad/g, '') });
const topOf = i => i.k === 'p' ? i.y0 : i.k === 't' ? i.t.box[1] : i.k === 'fig' ? i.f.box[1] : i.k === 'cols' ? Math.min(...i.cols.flat().map(topOf)) : i.y0;
const botOf = i => i.k === 'p' ? i.ye + .22 * i.s : i.k === 't' ? i.t.box[3] : i.k === 'fig' ? i.f.box[3] : i.k === 'cols' ? Math.max(...i.cols.flat().map(botOf)) : i.y1;
export const plainOf = runs => runs.map(r => r.t).join('');
export function tree(pgs, { join = true, running = false } = {}) { // -> [{no, pg, nodes}]
  const all = []; for (const pg of pgs) walk(pg.items || [], i => { if (i.k === 'p') all.push(i); }); lists(all);
  const nodes = (items, pg, box) => { const out = []; let st = [], y = null; // st: açık listeler
    items.forEach((it, ix) => { const gap = y == null ? 0 : Math.max(0, topOf(it) - y); y = Math.max(y ?? 0, botOf(it));
      if (it.k === 'p') { const runs = it.runs.map(clean).filter(r => r.t); if (it.list) { while (st.length && it.x0 < st.at(-1).x - 4) st.pop(); let top = st.at(-1); const item = { k: 'li', p: it, runs, sub: [], gap, n: it.mk?.num ? it.mk.t : null };
            if (top && Math.abs(top.x - it.x0) <= 4 && top.id === it.list.id) { top.node.items.push(item); return; } if (top && Math.abs(top.x - it.x0) <= 4) { st.pop(); top = st.at(-1); }
            const node = { k: it.list.type === 'bullet' ? 'ul' : 'ol', type: it.list.type, pre: it.list.pre || '', suf: it.list.suf || '', ch: it.list.ch, start: num(it), items: [item], gap, x: it.x0 }; (top ? top.node.items.at(-1).sub : out).push(node); st.push({ node, x: it.x0, id: it.list.id }); return; }
        const own = st.findLast(s => it.x0 > s.x + 5 && items.slice(ix + 1).some(q => q.k === 'p' && q.list?.id === s.id)), mk = it.mk ? [{ ...runs[0], t: it.mk.t + ' ', link: null }] : [], n = { k: it.h ? 'h' : 'p', lv: it.h, p: it, runs: [...mk, ...runs], gap, box };
        if (own && !it.h) { st = st.slice(0, st.indexOf(own) + 1); own.node.items.at(-1).sub.push(n); } else { st = []; out.push(n); } return; }
      if (it.k === 'hr') { if (!it.taken) { st = []; out.push({ k: 'hr', hr: it, gap }); } return; } st = [];
      if (it.k === 'fig') out.push({ k: 'fig', f: it.f, page: pg.p, gap, box });
      else if (it.k === 't') out.push(table(it.t, pg, gap));
      else if (it.k === 'cols') { if (it.text) it.cols.forEach((c, i) => out.push(...nodes(c, pg, it.bs[i]))); else out.push({ k: 'cols', bs: it.bs, cols: it.cols.map((c, i) => nodes(c, pg, it.bs[i])), gap }); } });
    return out; };
  const table = (t, pg, gap) => { if (t.cells.length === 1) return { k: 'box', t, cell: t.cells[0], nodes: nodes(t.cells[0].items || [], pg, [t.box[0], t.box[2]]), gap };
    const ny = t.ys.length - 1, rows = Array.from({ length: ny }, () => []); for (const c of [...t.cells].sort((a, b) => a.r0 - b.r0 || a.c0 - b.c0)) { const n = nodes(c.items || [], pg, [c.x0, c.x1]); for (const r of c.rot || []) n.push({ k: 'p', turn: r.deg, runs: [{ t: r.t, f: r.tok[0].f, s: r.s, b: r.tok[0].b, i: r.tok[0].i, c: r.tok[0].c }], gap: 0 }); rows[Math.min(c.r0, ny - 1)].push({ c, cs: c.c1 - c.c0, rs: c.r1 - c.r0, nodes: n }); }
    return { k: 'table', t, rows, head: t.head || 0, gap }; };
  const num = it => { const s = it.mk?.t.replace(/[().]/g, '') || '1', l = it.list; if (/^\d+$/.test(s)) return +s; if (/Letter/.test(l.type)) return s.toLowerCase().charCodeAt(0) - 96; const R = { i: 1, v: 5, x: 10, l: 50, c: 100 }; let n = 0, m = 0; for (const c of [...s.toLowerCase()].reverse()) { const v = R[c] || 0; n += v < m ? -v : v; m = Math.max(m, v); } return n || 1; };
  const out = pgs.map((pg, i) => { let items = [...(pg.items || [])]; for (const f of pg.figs || []) if (f.float && !f.inner) { const at = items.findIndex(q => topOf(q) >= f.box[1] - 2); items.splice(at < 0 ? items.length : at, 0, { k: 'fig', f }); }
    if (running) { const L = pg.L, R = pg.R; if (pg.head?.length) items = [...layout(pg.head.filter(s => s.deg == null), L, R, { pitch: 1.2, W: pg.W }), ...items]; if (pg.foot?.length) items.push(...layout(pg.foot.filter(s => s.deg == null), L, R, { pitch: 1.2, W: pg.W })); }
    return { no: i + 1, pg, nodes: nodes(items, pg, [pg.L, pg.R]) }; });
  if (join) for (let i = 1; i < out.length; i++) { let j = i - 1; while (j >= 0 && !out[j].nodes.length) j--; if (j < 0) continue; const a = out[j].nodes.at(-1), b = out[i].nodes[0]; if (a?.k === 'p' && b?.k === 'p' && a.p && b.p && continues(a.p, b.p)) { const l = a.runs.at(-1); if (/\p{L}-$/u.test(l.t) && /^\p{Ll}/u.test(plainOf(b.runs))) l.t = l.t.slice(0, -1); else if (!/\s$/.test(l.t)) l.t += ' '; a.runs = glue([...a.runs, ...b.runs]); out[i].nodes.shift(); } }
  return out;
}
export const glue = runs => { const o = []; for (const r of runs) { const l = o.at(-1); if (l && l.f === r.f && l.s === r.s && l.b === r.b && l.i === r.i && l.c === r.c && l.u === r.u && l.st === r.st && l.va === r.va && l.link === r.link) l.t += r.t; else o.push({ ...r }); } return o; };
export function each(nodes, fn) { for (const n of nodes) { fn(n); if (n.items) for (const li of n.items) { fn(li); each(li.sub, fn); } if (n.rows) for (const r of n.rows) for (const c of r) each(c.nodes, fn); if (n.cols) for (const c of n.cols) each(c, fn); if (n.nodes) each(n.nodes, fn); } }
