// Zengin yazı düzeni: ekrandaki ve PDF'teki satırlar aynı hesapla yerleşir.
export const FAMS = { sans: ['MP Sans', 'LiberationSans', 'Arial'], carlito: ['MP Carlito', 'Carlito', 'Calibri'], serif: ['MP Serif', 'LiberationSerif', 'Times New Roman'], caladea: ['MP Caladea', 'Caladea', 'Cambria'], mono: ['MP Mono', 'LiberationMono', 'Courier New'] };
export const ASC = 0.93, LH = 1.2;
const EXTRA = ['MP Yedek', 'DejaVuSans']; // öteki yazı tiplerinde bulunmayan ₺, ✓, ok ve matematik işaretleri için
export const fontFileOf = r => r.f === 'yedek' ? EXTRA[1] + (r.b ? '-Bold' : '') : FAMS[r.f || 'sans'][1] + '-' + (r.b ? r.i ? 'BoldItalic' : 'Bold' : r.i ? 'Italic' : 'Regular');
export const css = (r, px) => `${r.i ? 'italic ' : ''}${r.b ? 700 : 400} ${px}px "${FAMS[r.f] ? FAMS[r.f][0] : r.f === 'yedek' ? EXTRA[0] : FAMS.sans[0]}", "${EXTRA[0]}"`; export const cssFam = f => `"${FAMS[f || 'sans'][0]}", "${EXTRA[0]}", sans-serif`;
export async function loadFamilies(fams = ['sans'], all = false) { await Promise.all([...[0, 1].map(b => document.fonts.load(`${b ? 700 : 400} 20px "${EXTRA[0]}"`, '₺✓')), ...fams.flatMap(f => (all ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0], [1, 0]]).map(([b, i]) => document.fonts.load(css({ f, b, i }, 20), 'aşğİ')))]).catch(() => {}); }
export function registerFonts(base) { for (const [, [name, file]] of Object.entries(FAMS)) for (const [v, w, st] of [['Regular', 400, 'normal'], ['Bold', 700, 'normal'], ['Italic', 400, 'italic'], ['BoldItalic', 700, 'italic']]) document.fonts.add(new FontFace(name, `url(${base}${file}-${v}.ttf)`, { weight: w, style: st })); for (const [v, w] of [['', 400], ['-Bold', 700]]) for (const style of ['normal', 'italic']) document.fonts.add(new FontFace(EXTRA[0], `url(${base}${EXTRA[1]}${v}.ttf)`, { weight: w, style })); }
const mc = document.createElement('canvas').getContext('2d'); mc.fontKerning = 'none';
export const width = (t, r) => { mc.font = css(r, 100); return mc.measureText(t).width * r.s / 100; };
export const runsOf = o => o.runs || [{ t: o.text, b: o.bold, i: o.italic, f: o.font, s: o.size, c: o.color }];
export const plainOf = o => runsOf(o).map(r => r.t).join('');

export function layout(o) { // -> {frags:[{x,y,t,w,r}], w, h}; y = taban çizgisi
  const hs = o.hs || 1, lh = o.lh || LH, pad = o.type === 'stamp' || o.frame ? (o.size || 12) * 0.5 : 0, W = o.ww ? o.ww - pad * 2 : 0, paras = [[]];
  for (const r of runsOf(o)) r.t.split('\n').forEach((t, i) => { if (i) paras.push([]); for (const m of t.matchAll(/\s+|\S+/g)) paras[paras.length - 1].push({ t: m[0], sp: /^\s/.test(m[0]), r, w: width(m[0], r) * hs }); if (!t && i >= 0) paras[paras.length - 1].dflt = r; });
  const lines = []; let lastR = runsOf(o)[0];
  for (const ps of paras) {
    let line = [], x = 0, i = 0; const flush = end => { while (!end && line.length && line[line.length - 1].sp) line.pop(); lines.push({ it: line, end, r: line[0]?.r || ps.dflt || lastR }); line = []; x = 0; };
    while (i < ps.length) {
      if (ps[i].sp) { if (line.length || !W || i === 0) { line.push(ps[i]); x += ps[i].w; } i++; continue; }
      let k = i, w = 0; while (k < ps.length && !ps[k].sp) w += ps[k++].w; // birden çok biçimli sözcük bölünmez
      if (W && x + w > W + 0.6 && line.some(q => !q.sp)) flush(false);
      if (W && w > W) { for (; i < k; i++) { let t = ''; for (const ch of ps[i].t) { const cw = width(t + ch, ps[i].r) * hs; if (x + cw > W && (t || line.length)) { if (t) line.push({ ...ps[i], t, w: width(t, ps[i].r) * hs }); flush(false); t = ''; } t += ch; } line.push({ ...ps[i], t, w: width(t, ps[i].r) * hs }); x += line[line.length - 1].w; } continue; }
      for (; i < k; i++) { line.push(ps[i]); x += ps[i].w; }
    }
    if (line.length) lastR = line[line.length - 1].r; flush(true);
  }
  const wide = l => l.it.reduce((a, q) => a + q.w, 0), full = W || Math.max(4, ...lines.map(wide)), frags = []; let y = pad, prev = 0;
  lines.forEach((l, n) => {
    const s = Math.max(l.r?.s || 0, ...l.it.map(q => q.r.s)); y += n ? lh * s : ASC * s; prev = s; const lw = wide(l), gaps = l.it.filter(q => q.sp).length;
    const extra = o.align === 'justify' && !l.end && gaps ? (full - lw) / gaps : 0; let x = pad + (o.align === 'center' ? (full - lw) / 2 : o.align === 'right' ? full - lw : 0), cur = null;
    for (const q of l.it) { if (cur && cur.r === q.r && !extra) { cur.t += q.t; cur.w += q.w; } else frags.push(cur = { x, y, t: q.t, w: q.w, r: q.r }); x += q.w + (q.sp ? extra : 0); }
  });
  return { frags, w: full + pad * 2, h: y + prev * (LH - ASC) + pad, lines: lines.length };
}
export function fitText(o) { const l = layout(o); o.w = o.ww || l.w; o.h = l.h; return o; }

// ---------- sayfadaki yazıdan paragraf blokları ----------
export function blocksOf(items, sep) { // parçaların tablo hücresi (cell), sütunu (col) ve paragrafı (par) biliniyorsa ona göre ayırır
  const cell = i => i.cell || '', apart = (a, b) => cell(a) !== cell(b) || (a.col || '') !== (b.col || '');
  const flat = items.filter(i => Math.abs(i.a) < 0.02 && i.str.trim()).sort((a, b) => a.base - b.base || a.box[0] - b.box[0]), rows = [];
  for (const i of flat) { const r = rows.findLast(r => Math.abs(r.base - i.base) < Math.min(r.size, i.size) * 0.3); if (r) { r.it.push(i); r.size = Math.max(r.size, i.size); } else rows.push({ base: i.base, size: i.size, it: [i] }); }
  const segs = []; for (const r of rows) { r.it.sort((a, b) => a.box[0] - b.box[0]); let cur = null; const mine = []; for (const i of r.it) { const gap = cur ? i.box[0] - cur.r : 0; if (!cur || apart(cur.it.at(-1), i) || gap > (i.just && cur.it.at(-1).par === i.par ? 4 : 1.1) * r.size || gap < -r.size * 2) mine.push(cur = { it: [], x: i.box[0], r: 0, base: r.base, size: 0 }); cur.it.push(i); cur.r = Math.max(cur.r, i.box[0] + i.box[2]); cur.size = Math.max(cur.size, i.size); } mine.forEach(m => { m.multi = mine.length > 1; m.par = m.it[0].par; m.solo = !!m.par && mine.every(q => q === m || q.it.every(i => i.par !== m.par)); }); segs.push(...mine); }
  const blocks = []; for (const s of segs) { s.bold = s.it.every(i => i.b); s.cell = cell(s.it[0]);
    const b = blocks.find(b => { const l = b.lines[b.lines.length - 1], dy = s.base - l.base, ov = Math.min(l.r, s.r) - Math.max(l.x, s.x), one = s.solo && l.solo && l.par === s.par; if (dy < s.size * 0.7 || dy > s.size * 2 || Math.abs(l.size / s.size - 1) > 0.12 || l.bold !== s.bold && !one || ov <= 0 || l.cell !== s.cell || sep?.(l, s)) return false;
      if ((l.multi || s.multi) && !one && Math.min(l.r - l.x, s.r - s.x) < 14 * s.size) return false; if (b.pitch && Math.abs(dy / b.pitch - 1) > 0.12) return false;
      const c = Math.abs((l.x + l.r) / 2 - (s.x + s.r) / 2) < 2, L = Math.abs(l.x - s.x) < s.size * 2.6, R = Math.abs(l.r - s.r) < 2; return L || c || R; });
    if (b) { b.pitch ||= s.base - b.lines[0].base; b.lines.push(s); } else blocks.push({ lines: [s], pitch: 0 }); }
  for (const b of blocks) { b.x = Math.min(...b.lines.map(l => l.x)); b.r = Math.max(...b.lines.map(l => l.r)); b.y = b.lines[0].base - b.lines[0].size * ASC; b.b = b.lines[b.lines.length - 1].base + b.lines[0].size * 0.27; }
  return blocks;
}
const gaps = l => { let s = 0, n = 0; l.it.forEach((i, k) => { const g = k ? i.box[0] - l.it[k - 1].box[0] - l.it[k - 1].box[2] : 0; if (g > i.size * .13) { s += g; n++; } }); return n ? s / n : 0; };
export function blockText(b, style, gergin = null) { // blok -> düzenlenebilir yazı öğesi; style(item) = {b,i,f,c}; gergin: iki satırlık paragrafta sözcük araları gerilmiş mi (bilinmiyorsa null)
  const L = b.lines, n = L.length, near = (k, list) => { const v = list.map(k), m = Math.max(...v) - Math.min(...v); return m < 1.6; }, first = L[0]; let align = 'left';
  const body = n > 2 ? L.slice(1) : L; if (n > 1) { if (near(l => l.x, body)) align = n > 2 && near(l => l.r, L.slice(0, -1)) ? 'justify' : 'left'; else if (near(l => (l.x + l.r) / 2, L)) align = 'center'; else if (near(l => l.r, L)) align = 'right'; }
  const stretch = l => l.it.reduce((a, i) => a + i.box[2], 0) / (l.it.reduce((a, i) => a + width(i.str, { ...style(i), s: i.size }), 0) || 1);
  if (n === 2 && align === 'left' && Math.abs(L[0].x - L[1].x) < 1.6 && L[1].r < L[0].r - first.size && (gergin ?? (stretch(L[0]) / stretch(L[1]) > 1.02 || (gaps(L[1]) && gaps(L[0]) > 1.15 * gaps(L[1]))))) align = 'justify'; // iki satırlık paragrafta sözcük aralarının gerilmesinden anlaşılır; aralar okunamadıysa satırın eninden (harf aralıkları tek başına yüzde 1,5'e kadar oynatır)
  const runs = [], add = (t, st) => { const p = runs[runs.length - 1]; if (p && ['b', 'i', 'f', 's', 'c'].every(k => p[k] === st[k])) p.t += t; else runs.push({ ...st, t }); }; let meas = 0, real = 0;
  L.forEach((l, li) => {
    if (align === 'justify' && li === n - 1) meas = real = 0; // iki yana yaslı satırların boşlukları gerilmiştir, ölçüyü son satır verir
    let end = null, lastSt = null;
    for (const i of l.it) { const st = { ...style(i), s: Math.round(i.size * 100) / 100 }, gap = end == null ? 0 : i.box[0] - end; if (end != null && gap > i.size * 0.13 && !/\s$/.test(runs[runs.length - 1].t) && !/^\s/.test(i.str)) add(' ', lastSt); add(i.str, st); meas += width(i.str, st); real += i.box[2]; end = i.box[0] + i.box[2]; lastSt = st; }
    const nx = L[li + 1]; if (!nx) return; const q = runs[runs.length - 1]; q.t = q.t.replace(/\s+$/, ''); const w0 = nx.it.map(i => i.str).join('').trim().split(/\s/)[0], room = b.r - l.r; // sonraki sözcük sığardıysa satır bilerek bölünmüş
    const hard = align !== 'center' && align !== 'right' && room > width(w0, { ...lastSt }) + lastSt.s * 0.35 || (nx.x - b.x > lastSt.s * 0.9 && align !== 'center' && align !== 'right') || /^([•▪◦●\-–]|\(?\d{1,2}[.)])\s/.test(nx.it.map(i => i.str).join('').trim() + ' ') || ((align === 'center' || align === 'right') && room > width(w0, lastSt) * 1.2 + 4);
    if (hard) add('\n', lastSt); else if (/\p{L}-$/u.test(q.t) && /^\p{Ll}/u.test(w0)) q.t = q.t.slice(0, -1); else add(' ', lastSt);
  });
  const q = runs[runs.length - 1]; q.t = q.t.replace(/\s+$/, ''); const hs = meas ? real / meas : 1;
  const o = { type: 'text', runs: runs.filter(r => r.t), align, lh: n > 1 ? Math.round((L[n - 1].base - first.base) / (n - 1) / first.size * 1000) / 1000 : LH, ww: n > 1 ? b.r - b.x + 1.5 : null, rot: 0, size: first.size, color: runs[0].c };
  if (Math.abs(hs - 1) > 0.004 && hs > 0.75 && hs < 1.3) o.hs = Math.round(hs * 10000) / 10000;
  fitText(o); const top = first.base - ASC * Math.max(...first.it.map(i => i.size)); o.cx = b.x + o.w / 2; o.cy = top + o.h / 2; return o;
}
export function replaceIn(runs, a, b, t) { let p = 0, put = false; const out = []; for (const r of runs) { const s = p, e = p + r.t.length; p = e; if (e <= a || s >= b) { out.push(r); continue; } const x = r.t.slice(0, Math.max(0, a - s)), y = r.t.slice(Math.min(r.t.length, b - s)); out.push({ ...r, t: x + (put ? '' : t) + y }); put = true; } return out.filter(r => r.t); }
