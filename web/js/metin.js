// Düz yazı, Markdown ve XML yazıcıları
import { analyze, layout, walk } from './duzen.js';
import { esc, stopErr } from './ortak.js';
import { tree, plainOf } from './agac.js';
import { Pics } from './resim.js';
const flat = t => t.replace(/\u00ad/g, '').replace(/[ \t]*\n[ \t]*/g, ' ').replace(/[ \t]{2,}/g, ' ').trim();
const figLines = (f, W) => { const s = (f.text || []).filter(q => q.deg == null); if (!s.length) return []; const out = []; walk(layout(s, f.box[0], f.box[2], { pitch: 1.2, W }), q => { if (q.k === 'p') out.push((q.mk ? q.mk.t + ' ' : '') + q.t); }); return out; };

export async function toText(pages, { an, words, lines, scans, note, stop, keep = false, numbers = false, running = keep } = {}) { // keep: sütun ve boşlukların yeri korunur
  an ||= await analyze(pages, { words, lines, scans, note, stop }); const P = an.pages, out = [];
  if (keep) P.forEach((pg, i) => { if (stop?.()) throw stopErr(); const S = []; for (const c of pg.raw.chars) void c; const segs = every(pg, running); if (numbers) S.push(`--- Sayfa ${i + 1} ---`); S.push(...grid(segs)); out.push(S.join('\n')); });
  else for (const { no, pg, nodes } of tree(P, { join: !numbers, running })) { const S = []; if (numbers) S.push(`--- Sayfa ${no} ---`); S.push(...textNodes(nodes, '', pg)); out.push(S.join('\n')); }
  return out.map(s => s.replace(/\n{3,}/g, '\n\n').replace(/[ \t]+$/gm, '')).filter((s, i) => s || numbers).join(keep ? '\n\n' : '\n\n') + '\n';
}
const every = (pg, running) => { const o = new Set(pg.segs.filter(s => s.deg == null)); for (const t of pg.tables) for (const c of t.cells) for (const s of c.segs || []) o.add(s); for (const f of pg.figs) for (const s of f.text || []) if (s.deg == null) o.add(s); if (running) for (const s of [...pg.head || [], ...pg.foot || []]) if (s.t) o.add(s); return [...o].filter(s => s.tok && s.t); };
function grid(segs) { // her yazı parçası sayfadaki yerine göre satır ve sütuna oturur
  if (!segs.length) return []; const w = []; for (const s of segs) for (const t of s.tok) if (t.t.length > 2) w.push((t.x1 - t.x0) / t.t.length); w.sort((a, b) => a - b); const cw = Math.max(2, w[Math.floor(w.length * .5)] || 5), L = Math.min(...segs.map(s => s.x0)), rows = [];
  for (const s of [...segs].sort((a, b) => a.y - b.y || a.x0 - b.x0)) { const r = rows.find(q => Math.abs(q.y - s.y) < .45 * Math.min(q.s, s.s)); if (r) r.l.push(s); else rows.push({ y: s.y, s: s.s, l: [s] }); } rows.sort((a, b) => a.y - b.y); const gaps = rows.slice(1).map((r, i) => r.y - rows[i].y).sort((a, b) => a - b), step = Math.max(6, gaps[Math.floor(gaps.length * .4)] || 12), out = [];
  rows.forEach((r, i) => { if (i) for (let k = Math.min(3, Math.round((r.y - rows[i - 1].y) / step) - 1); k > 0; k--) out.push(''); let t = ''; for (const s of r.l.sort((a, b) => a.x0 - b.x0)) { let x = null, line = ''; for (const q of s.tok) { const at = Math.round((q.x0 - L) / cw); if (x == null) { x = at; line = q.t; } else if (!q.j && q.x0 - s.tok[s.tok.indexOf(q) - 1].x1 > 1.6 * s.s) { const pad = at - x - line.length; line += ' '.repeat(Math.max(2, pad)) + q.t; } else line += (q.j ? '' : ' ') + q.t; } t += ' '.repeat(Math.max(t ? 1 : 0, x - t.length)) + line; } out.push(t.replace(/\u00ad/g, '')); }); return out; }
function textNodes(nodes, pad, pg) { const S = [], add = (t, gap) => { if (S.length && gap) S.push(''); S.push(t); };
  for (const n of nodes) { if (n.k === 'h' || n.k === 'p') { const t = n.runs.map(r => r.t).join('').replace(/\u00ad/g, '').split('\n').map(q => pad + q.trim()).join('\n'); if (t.trim()) add(t, n.gap > .35 * (n.p?.s || 10)); }
    else if (n.k === 'ul' || n.k === 'ol') n.items.forEach((li, i) => { add(pad + (n.k === 'ul' ? '• ' : (li.n || n.start + i + '.') + ' ') + flat(plainOf(li.runs)), !i && n.gap > 3); if (li.sub.length) S.push(...textNodes(li.sub, pad + '   ', pg)); });
    else if (n.k === 'table') { const g = cells(n); add(g.map(r => pad + r.map(c => c?.first ? cellText(c.c, pg) : '').join('\t').replace(/\t+$/, '')).join('\n'), true); S.push(''); }
    else if (n.k === 'box') { add('', false); S.push(...textNodes(n.nodes, pad, pg), ''); } else if (n.k === 'cols') { for (const c of n.cols) { S.push('', ...textNodes(c, pad, pg)); } S.push(''); } else if (n.k === 'fig') { const t = figLines(n.f, pg.W); if (t.length) { S.push('', ...t.map(q => pad + q), ''); } } }
  return S; }
const cellText = (c, pg) => flat(textNodes(c.nodes, '', pg).join(' '));
export const cells = n => { const nx = n.t.xs.length - 1, g = n.rows.map(() => Array(nx).fill(null)); n.rows.forEach((r, i) => { for (const c of r) for (let a = 0; a < c.rs; a++) for (let b = 0; b < c.cs; b++) if (g[i + a] && c.c.c0 + b < nx) g[i + a][c.c.c0 + b] = { c, first: !a && !b, top: !a }; }); return g; };

// ---------- Markdown ----------
const mesc = t => t.replace(/([\\`*_[\]<>])/g, '\\$1');
const mrun = runs => { let s = ''; for (const r of runs) { const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(r.t); let t = mesc(m[2]); if (!t) { s += r.t; continue; } if (r.va === 'super') t = `<sup>${t}</sup>`; if (r.va === 'sub') t = `<sub>${t}</sub>`; if (r.st) t = `~~${t}~~`; if (r.b && r.i) t = `***${t}***`; else if (r.b) t = `**${t}**`; else if (r.i) t = `*${t}*`; if (r.link && r.link !== '#') t = `[${t}](${r.link.replace(/[()\s]/g, encodeURIComponent)})`; s += m[1] + t + m[3]; } return s.replace(/\*\*(\s*)\*\*/g, '$1').replace(/[ \t]*\n[ \t]*/g, '  \n'); };
export async function toMarkdown(pages, { an, words, lines, scans, note, stop, images = false, name = 'belge' } = {}) { // images: resimlerle birlikte zip
  an ||= await analyze(pages, { words, lines, scans, note, stop }); const pics = new Pics(), S = [];
  const put = async (nodes, pad, pg) => { const o = []; for (const n of nodes) { if (stop?.()) throw stopErr();
      if (n.k === 'h') o.push('#'.repeat(n.lv) + ' ' + mrun(n.runs.map(r => ({ ...r, b: false }))).replace(/\s*\n/g, ' ').trim());
      else if (n.k === 'p') { const t = mrun(n.runs).trim(); if (t) o.push(t.replace(/^([#+>-]|\d+[.)])(?=\s)/, '\\$1')); }
      else if (n.k === 'ul' || n.k === 'ol') { const l = []; for (const [i, li] of n.items.entries()) { const m = n.k === 'ul' ? '- ' : `${n.start + i}. `; let t = m + mrun(li.runs).replace(/\s*\n/g, ' ').trim(); if (li.sub.length) t += '\n' + (await put(li.sub, '', pg)).join('\n').split('\n').map(q => q ? ' '.repeat(m.length) + q : q).join('\n'); l.push(t); } o.push(l.join('\n')); }
      else if (n.k === 'table') { const g = cells(n), row = async r => '| ' + (await Promise.all(r.map(async c => c && c.first ? (await put(c.c.nodes, '', pg)).join('<br>').replace(/\s*\n/g, '<br>').replace(/\t/g, ' ').replace(/\|/g, '\\|') : ''))).join(' | ') + ' |'; const l = []; for (const r of g) l.push(await row(r)); const al = g[Math.min(g.length - 1, 1)].map((_, k) => { const v = g.slice(1).map(r => r[k]?.c.nodes[0]?.p?.al).filter(Boolean); return v.length && v.filter(a => a === 'right').length > v.length / 2 ? '---:' : v.length && v.filter(a => a === 'center').length > v.length / 2 ? ':---:' : '---'; }); l.splice(1, 0, '| ' + al.join(' | ') + ' |'); o.push(l.join('\n')); }
      else if (n.k === 'box') o.push((await put(n.nodes, '', pg)).join('\n\n').split('\n').map(q => '> ' + q).join('\n')); else if (n.k === 'cols') for (const c of n.cols) o.push(...await put(c, '', pg)); else if (n.k === 'hr') o.push('---');
      else if (n.k === 'fig') { if (images) { const { pic } = await pics.fig(n.page, n.f); o.push(`![](resimler/resim-${pic.no}.${pic.ext})`); } else { const t = figLines(n.f, pg.W); if (t.length) o.push(t.map(mesc).join('  \n')); } } } return o.map(t => pad + t); };
  for (const { pg, nodes } of tree(an.pages)) S.push(...await put(nodes, '', pg)); const md = S.filter(Boolean).join('\n\n') + '\n'; if (!images) return md;
  const { zipSync, strToU8 } = await import('../vendor/office.js'), Z = { [name + '.md']: strToU8(md) }; for (const p of pics.list) Z[`resimler/resim-${p.no}.${p.ext}`] = [p.bytes, { level: 0 }]; return zipSync(Z);
}

// ---------- XML ----------
export async function toXml(pages, { an, words, lines, scans, note, stop } = {}) {
  an ||= await analyze(pages, { words, lines, scans, note, stop }); const r2 = v => +v.toFixed(2), run = r => { const a = [r.b ? ' bold="1"' : '', r.i ? ' italic="1"' : '', r.u ? ' underline="1"' : '', r.va ? ` position="${r.va}"` : '', r.link && r.link !== '#' ? ` href="${esc(r.link)}"` : ''].join(''); return a ? `<span${a}>${esc(r.t)}</span>` : esc(r.t); };
  const box = b => ` x="${r2(b[0])}" y="${r2(b[1])}" width="${r2(b[2] - b[0])}" height="${r2(b[3] - b[1])}"`, pb = p => p ? box([p.x0, p.y0, p.x1, p.y1]) : '';
  const put = (nodes, d) => nodes.map(n => { const T = '  '.repeat(d); if (n.k === 'h') return `${T}<heading level="${n.lv}"${pb(n.p)}>${n.runs.map(run).join('')}</heading>`; if (n.k === 'p') return `${T}<paragraph${pb(n.p)}>${n.runs.map(run).join('')}</paragraph>`; if (n.k === 'hr') return `${T}<line/>`; if (n.k === 'fig') return `${T}<figure${box(n.f.box)}/>`;
    if (n.k === 'ul' || n.k === 'ol') return `${T}<list type="${n.type}">\n${n.items.map(li => `${T}  <item${li.n ? ` label="${esc(li.n)}"` : ''}>${li.runs.map(run).join('')}${li.sub.length ? '\n' + put(li.sub, d + 2) + '\n' + T + '  ' : ''}</item>`).join('\n')}\n${T}</list>`;
    if (n.k === 'table') return `${T}<table columns="${n.t.xs.length - 1}"${box(n.t.box)}>\n${n.rows.map((r, i) => `${T}  <row${i < n.head ? ' header="1"' : ''}>\n${r.map(c => `${T}    <cell${c.cs > 1 ? ` colspan="${c.cs}"` : ''}${c.rs > 1 ? ` rowspan="${c.rs}"` : ''}>${c.nodes.length === 1 && c.nodes[0].k === 'p' ? c.nodes[0].runs.map(run).join('') : c.nodes.length ? '\n' + put(c.nodes, d + 3) + '\n' + T + '    ' : ''}</cell>`).join('\n')}\n${T}  </row>`).join('\n')}\n${T}</table>`;
    if (n.k === 'box') return `${T}<box${box(n.t.box)}>\n${put(n.nodes, d + 1)}\n${T}</box>`; if (n.k === 'cols') return n.cols.map(c => `${T}<section>\n${put(c, d + 1)}\n${T}</section>`).join('\n'); return ''; }).filter(Boolean).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<document pages="${an.pages.length}" generator="MarsPDF">\n${tree(an.pages, { join: false }).map(({ no, pg, nodes }) => `  <page number="${no}" width="${r2(pg.W)}" height="${r2(pg.H)}">\n${put(nodes, 2)}\n  </page>`).join('\n')}\n</document>\n`;
}
