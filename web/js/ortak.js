// Dönüştürücülerin ortak işleri: yazı tipi eşleme, liste ve başlık bulma, üst-alt bilgi, sayfalar arası birleştirme
import { walk, layout } from './duzen.js';
import { metrics } from './analiz.js';
export const esc = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '').replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
export const stopErr = () => Object.assign(new Error('Vazgeçildi.'), { quit: true });

// ---------- yazı tipleri ----------
let ctx; const widths = new Map();
const wide = (font, u) => { const k = font + '|' + u; let w = widths.get(k); if (w == null) { ctx ||= document.createElement('canvas').getContext('2d'); ctx.font = font; w = ctx.measureText(u).width / 100; widths.set(k, w); } return w; };
const cssOf = (name, b, i) => `${i ? 'italic ' : ''}${b ? 'bold ' : ''}100px "${name}"`;
const seen = new Map(); export function installed(name) { if (seen.has(name)) return seen.get(name); const T = 'mmmllliWÇğŞ@0189'; ctx ||= document.createElement('canvas').getContext('2d'); let ok = false; for (const g of ['monospace', 'serif']) { ctx.font = `100px ${g}`; const a = ctx.measureText(T).width; ctx.font = `100px "${name}", ${g}`; if (Math.abs(ctx.measureText(T).width - a) > .5) ok = true; } seen.set(name, ok); return ok; }
const CANDS = { sans: ['Arial', 'Calibri'], serif: ['Times New Roman', 'Cambria'], mono: ['Courier New'] };
const strict = !!(window.native || window.MARS_STRICT); // bilgisayarda çalışırken orada olmayan yazı tipi, genişliği en yakın olanla değiştirilir
export async function fonts(pgs) { // PDF'teki her yazı tipi için Office'te karşılığı ve genişlik düzeltmesi -> f.out = {name, w, b, i}
  await Promise.all(['Arial', 'Calibri', 'Times New Roman', 'Cambria', 'Courier New'].flatMap(n => ['', 'bold ', 'italic ', 'italic bold '].map(s => document.fonts.load(`${s}20px "${n}"`).catch(() => {})))); const st = new Map();
  for (const pg of pgs) for (const c of pg.raw?.chars || []) { if (c.sp || !c.f || c.bad || Math.abs(c.a) > .02) continue; let m = st.get(c.f); if (!m) st.set(c.f, m = { n: 0, w: 0, u: new Map() }); if (m.n > 6000) continue; m.n++; m.w += (c.x1 - c.x) / c.s; m.u.set(c.u, (m.u.get(c.u) || 0) + 1); }
  for (const [f, m] of st) { const ratio = name => { let w = 0; const css = cssOf(name, f.b, f.i); for (const [u, n] of m.u) w += wide(css, u) * n; return w ? m.w / w : 1; };
    const here = installed(f.name); if (f.sym || here || f.known && !strict && !/^(Open Sans|Roboto|DejaVu)/.test(f.name)) { f.out = { name: f.name, w: 100 }; const r = here && !f.sym && m.n > 20 ? ratio(f.name) : 1; if (Math.abs(r - 1) > .03 && r > .5 && r < 1.8) f.out.w = Math.round(r * 100); continue; }
    let best = null; for (const n of CANDS[f.cls] || CANDS.sans) { const r = ratio(n), d = Math.abs(Math.log(r)); if (!best || d < best.d) best = { d, n, r }; } f.out = { name: best.n, w: Math.abs(best.r - 1) > .015 && best.r > .5 && best.r < 1.8 ? Math.round(best.r * 100) : 100 }; }
}
export const outFont = f => f?.out || (f ? { name: f.name || 'Arial', w: 100 } : { name: 'Arial', w: 100 });
export const met = p => { let r = p.runs[0], n = -1; for (const q of p.runs) if (!q.va && q.t.trim().length > n) { n = q.t.trim().length; r = q; } return metrics(r ? outFont(r.f).name : 'Arial'); };
export function mainFont(pgs) { const by = new Map(); for (const pg of pgs) walk(pg.items || [], p => { if (p.k === 'p') for (const r of p.runs) { const k = outFont(r.f).name + '|' + (Math.round(r.s * 2) / 2); by.set(k, (by.get(k) || 0) + r.t.length); } }); let best = 'Calibri|11', n = 0; for (const [k, v] of by) if (v > n && !/^(Symbol|Wingdings|Webdings|Segoe UI Symbol)/.test(k)) { n = v; best = k; } const [name, s] = best.split('|'); return { name, s: +s }; }

// ---------- dil ----------
const STOP = { 'tr-TR': /(^|\s)(ve|bir|bu|ile|için|olarak|olan|da|de|gibi|veya|daha|göre|kadar|ise|değil|tarafından)(?=[\s.,;])/gi, 'en-US': /(^|\s)(the|and|of|to|in|is|for|that|with|as|are|was|by|on|be)(?=[\s.,;])/gi, 'de-DE': /(^|\s)(der|die|das|und|ist|nicht|mit|für|von|den|ein|eine|auf|zu|im)(?=[\s.,;])/gi, 'fr-FR': /(^|\s)(le|la|les|des|et|est|une|dans|pour|que|qui|sur|avec|par|du)(?=[\s.,;])/gi, 'es-ES': /(^|\s)(el|los|las|del|que|una|por|con|para|como|más|está|son|se)(?=[\s.,;])/gi, 'it-IT': /(^|\s)(il|che|della|per|una|sono|con|non|gli|nel|dei|alla|questo)(?=[\s.,;])/gi };
export function language(pgs) { let t = ''; for (const pg of pgs) { walk(pg.items || [], p => { if (p.k === 'p' && t.length < 60000) t += ' ' + p.t; }); } let best = 'tr-TR', n = 0; for (const [k, re] of Object.entries(STOP)) { const c = (t.match(re) || []).length + (k === 'tr-TR' ? (t.match(/[ğşıİ]/g) || []).length : 0); if (c > n) { n = c; best = k; } } return best; }

// ---------- listeler ----------
const ROM = { i: 1, v: 5, x: 10, l: 50, c: 100 }, roman = s => { let n = 0, l = 0; for (const ch of [...s.toLowerCase()].reverse()) { const v = ROM[ch]; if (!v) return 0; n += v < l ? -v : v; l = Math.max(l, v); } return n; };
const ALF = 'abcdefghijklmnopqrstuvwxyz';
function parse(t) { const m = /^(\(?)(\d{1,3}|[a-zA-Z]|[ivxlcIVXLC]{1,6})([.)])$/.exec(t); if (!m) return []; const [, pre, v, suf] = m, up = v === v.toUpperCase(), out = []; if (/^\d+$/.test(v)) return [{ pre, suf, type: 'decimal', n: +v }]; if (/^[ivxlc]+$/i.test(v)) out.push({ pre, suf, type: up ? 'upperRoman' : 'lowerRoman', n: roman(v) }); if (v.length === 1) out.push({ pre, suf, type: up ? 'upperLetter' : 'lowerLetter', n: ALF.indexOf(v.toLowerCase()) + 1 }); return out; }
export function lists(flowP) { // art arda gelen 1. 2. 3. ve madde imleri: p.list = {id, type, ch, pre, suf, start}
  const all = [], live = []; let id = 0; const P = flowP.filter(p => p.k === 'p');
  P.forEach((p, i) => { if (!p.mk) return; const m = p.lines[0].tok[0], near2 = q => Math.abs(q.x0 - p.x0) < 6;
    if (!p.mk.num) { const k = `${p.mk.t}|${Math.round(p.x0 / 4)}|${Math.round((p.mk.x - p.x0) / 4)}`; let l = all.find(q => q.k === k); if (!l) all.push(l = { k, id: ++id, type: 'bullet', ch: p.mk.t, f: m.f, c: m.c, s: m.s, il: p.il, hang: p.mk.x - p.x0 }); p.list = l; return; }
    for (const c of parse(p.mk.t)) { let l = live.find(q => q.type === c.type && q.pre === c.pre && q.suf === c.suf && q.last === c.n - 1 && near2(q) && q.b === !!m.b); if (l) { l.last = c.n; l.i = i; p.list = l; return; } }
    for (const c of parse(p.mk.t)) { const nx = P.slice(i + 1, i + 40).find(q => q.mk?.num && Math.abs(q.x0 - p.x0) < 6 && parse(q.mk.t).some(z => z.type === c.type && z.pre === c.pre && z.suf === c.suf)); if (!nx || !parse(nx.mk.t).some(z => z.type === c.type && z.n === c.n + 1)) continue; const l = { id: ++id, type: c.type, pre: c.pre, suf: c.suf, start: c.n, last: c.n, x0: p.x0, b: !!m.b, it: !!m.i, f: m.f, c: m.c, s: m.s, il: p.il, hang: p.mk.x - p.x0, i }; live.push(l); all.push(l); p.list = l; return; } });
  return all;
}

// ---------- sayfadan sayfaya süren paragraf ----------
const firstW = l => { let w = 0; for (const [i, t] of l.tok.entries()) { if (i && !t.j) break; w = t.x1 - l.tok[0].x0; } return w; };
export function continues(a, b) { if (a?.k !== 'p' || b?.k !== 'p' || b.mk || a.tabs.length || b.tabs.length || Math.abs(a.s - b.s) > .3 || a.b !== b.b || a.h || b.h || !['left', 'justify'].includes(a.al) || !['left', 'justify'].includes(b.al) || b.if > 3 || a.n < 2 && b.n < 2) return false; const l = a.lines.at(-1), R = Math.max(...a.lines.map(q => q.x1)), f = b.lines[0]; if (R - l.x1 > firstW(f) + .5 * a.s && !/\p{L}-$/u.test(a.t)) return false; return !/[.!?:;…]["”»')]*$/.test(a.t.trim()) || /^\p{Ll}/u.test(b.t); }

// ---------- üst ve alt bilgi ----------
export function runningParts(pgs, L, R) { // her sayfa için {sig, items, nums} ve sayfa grupları
  const n = pgs.length, side = k => { const x = k === 'head' ? 'headX' : 'footX', P = pgs.map((pg, i) => { const segs = pg[k] || [], ex = pg[x] || []; if (!segs.length && !ex.length) return { sig: '', items: [], figs: [] }; const hr = ex.filter(q => q.kind === 'hrs'), figs = ex.filter(q => q.kind === 'figs' && q.k !== 'under'); const items = layout([...segs, ...hr.map(h => ({ ...h, k: 'hr' }))], L, R, { pitch: 1.2, W: pg.W }); const digits = [...segs].sort((a, b) => a.y - b.y || a.x0 - b.x0).flatMap(s => [...s.t.matchAll(/\d+/g)].map(m => +m[0])); return { sig: [...segs].sort((a, b) => a.y - b.y || a.x0 - b.x0).map(s => s.t.replace(/\d+/g, '#') + '@' + Math.round(s.y / 6)).join('|') + '~' + ex.length, items, figs, digits, y0: Math.min(...segs.map(s => s.y0), ...ex.map(e => e.y0 ?? e.box[1])), y1: Math.max(...segs.map(s => s.y1), ...ex.map(e => e.y1 ?? e.box[3])) }; });
    return P; }; const H = side('head'), F = side('foot'), key = i => H[i].sig + '¦' + F[i].sig, groups = [];
  const kind = (a, b) => { const s = []; for (let i = a; i < b; i++) s.push(key(i)); const same = l => l.every(v => v === l[0]), alt = l => l.length > 2 && same(l.filter((_, i) => i % 2 === 0)) && same(l.filter((_, i) => i % 2)); if (same(s)) return {}; if (same(s.slice(1))) return { title: true }; if (alt(s)) return { alt: true }; if (s.length > 3 && alt(s.slice(1))) return { title: true, alt: true }; return null; };
  for (let a = 0; a < n;) { let b = a + 1, best = {}; for (let e = a + 1; e <= n; e++) { const q = kind(a, e); if (q) { b = e; best = q; } else if (e - b > 3) break; } groups.push({ a, b, ...best }); a = b; }
  for (const g of groups) for (const S of [H, F]) for (let i = g.a; i < g.b; i++) { const q = S[i]; if (!q.digits?.length) continue; const same = []; for (let j = g.a; j < g.b; j++) if (S[j].sig === q.sig) same.push(j); q.fields = q.digits.map((v, k) => { const vals = same.map(j => S[j].digits[k]); if (same.length > 1 && vals.every((x, z) => x - same[z] === vals[0] - same[0])) { g.start ??= vals[0] - same[0] + g.a; return 'PAGE'; } return same.length > 1 && vals.every(x => x === n) && k > 0 ? 'NUMPAGES' : null; }); }
  return { H, F, groups };
}

// ---------- yazı ölçüsü ----------
let lastCss = ''; export const textWidth = (r, t) => { if (!t) return 0; ctx ||= document.createElement('canvas').getContext('2d'); const f = outFont(r.f), css = `${r.i ? 'italic ' : ''}${r.b ? 'bold ' : ''}100px "${f.name}", Arial`; if (css !== lastCss || ctx.font !== lastCss) { ctx.font = css; lastCss = ctx.font; } return ctx.measureText(t.replace(/\u00ad/g, '')).width / 100 * (r.s || 11) * (r.va ? .62 : 1); };
export function wrapCount(runs, W) { // bu yazılar W genişliğinde kaç satır tutar?
  let n = 1, x = 0, sp = 0, wd = 0; const put = () => { if (!wd) return; if (x > 0 && x + sp + wd > W) { n++; x = 0; } else x += sp; if (wd > W && !x) { const k = Math.ceil(wd / W); n += k - 1; x = wd - (k - 1) * W; } else x += wd; wd = sp = 0; };
  for (const r of runs) for (const q of r.t.split(/(\n|\s+)/)) { if (!q) continue; if (q.includes('\n')) { put(); n++; x = sp = 0; } else if (/^\s+$/.test(q)) { put(); sp = textWidth(r, q); } else wd += textWidth(r, q); } put(); return n;
}
export const lineMet = l => { let a = 0, d = 0; for (const t of l.tok) { if (t.va) continue; const [A, D, N] = metrics(outFont(t.f).name), s = t.s || l.s; a = Math.max(a, (N - D) * s); d = Math.max(d, D * s); } return a ? { h: a + d, d } : { h: 1.15 * l.s, d: .21 * l.s }; };
export const wordRoom = (a, b) => { let w = 0; for (const [i, t] of b.tok.entries()) { if (i && !t.j) break; w = t.x1 - b.tok[0].x0; } return a.x1 - a.x0 + .26 * a.s + w; };
const CORE = new Set(['Arial', 'Calibri', 'Times New Roman', 'Cambria', 'Courier New']); export const measurable = f => CORE.has(f) || installed(f);
const half = (s, on) => on ? Math.round((Math.round(s * 10) / 10) * 2) / 2 : s; // Word'de harf boyu yarım puntonun katıdır
export function tight(p, scaled) { // harf arası (punto): satır genişliği aslıyla aynı kalsın
  let real = 0, m = 0, n = 0; for (const l of p.lines) { let q = null; for (const t of l.tok) { if (t.va || t.blank || t.lead || t.box || !t.f) { q = null; continue; } const f = outFont(t.f); if (!measurable(f.name)) return 0; real += t.x1 - t.x0; m += textWidth({ f: t.f, b: t.b, i: t.i, s: half(t.s, scaled) }, t.t) * (scaled ? f.w / 100 : 1); n += t.t.length - 1; if (t.j && q) { real += t.x0 - q.x1; n++; } q = t; } }
  const d = n > 1 ? (real - m) / n : 0; return Math.abs(d) < .015 || scaled && Math.abs(real - m) < .012 * m ? 0 : d; }
export const natural = (l, from = 0, scaled) => { let w = 0, n = 0; for (const [i, t] of l.tok.entries()) { if (i < from) continue; const st = { f: t.f, b: t.b, i: t.i, s: half(t.s, scaled), va: null }, k = scaled ? outFont(t.f).w / 100 : 1; w += textWidth(st, t.t) * k; n += t.t.length; if (i > from && !t.j) { w += textWidth(st, ' ') * k; n++; } } return { w, n }; }; // satırın Office'teki doğal genişliği ve harf sayısı
export const canMeasure = p => p.lines.every(l => l.tok.every(t => t.f && !t.lead && !t.blank && !t.box && measurable(outFont(t.f).name)));
const word1 = l => { const k = l.tok.findIndex((t, i) => i && !t.j); return { ...l, tok: k < 0 ? l.tok : l.tok.slice(0, k) }; };
export function spacingFor(p, avail, step = .05) { // satırlar aslındaki yerden bölünsün diye gereken harf arası (punto): bütün paragraf için tek sayı, olmuyorsa satır satır liste
  const want = tight(p, true); if (p.n < 2 || !canMeasure(p)) return want; const lim = Math.max(.12, .055 * p.s); // Word 2013 ve sonrası, iki yana yaslı satıra bir sözcük daha sığsın diye boşlukları %20'ye kadar daraltır
  const B = p.lines.map((l, i) => { const q = natural(l, !i && p.mk ? 1 : 0, true), av = avail(i), sp = textWidth({ ...l.tok.at(-1), va: null }, ' '), ns = l.tok.filter((t, k) => k && !t.j).length, nx = p.lines[i + 1], up = (av - .35 - q.w) / q.n, top = (av - .35 + .16 * sp * ns - q.w) / q.n; if (!nx) return [-1e9, up, top]; const f = natural(word1(nx), 0, true); return [(av + .35 + .25 * sp * (ns + 1) - q.w - sp - f.w) / (q.n + 1 + f.n), up, top]; });
  const pick = (lo, up, top) => { if (want >= lo && want <= up) return want; const a = Math.ceil(lo / step - 1e-6) * step, b = Math.floor(up / step + 1e-6) * step, c = Math.floor(top / step + 1e-6) * step; return a <= b ? want > up ? b : a : a <= c ? a : b; }, lo = Math.max(...B.map(b => b[0])), up = Math.min(...B.map(b => b[1])), one = pick(lo, up, up); if (one >= lo - 1e-6 && one <= up + 1e-6 && Math.abs(one - want) <= lim) return one;
  return B.map(b => { const v = pick(...b); return Math.abs(v - want) > lim ? want : v; }); }
