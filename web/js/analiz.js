// Sayfa çözümleyici, 1. bölüm: PDF işlemlerini harf, çizgi, dolgu, şekil ve resim listesine çevirir.
// Bütün ölçüler sayfanın 1x görünümündedir: birim punto, başlangıç sol üst köşe, y aşağı doğru artar.
import { pdfjs } from './doc.js';
const { OPS: O } = pdfjs;
export const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
export const pt = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const bbox = P => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of P) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } return [a, b, c, d]; };
const cut = (a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
const PAINT = { [O.stroke]: 's', [O.closeStroke]: 's', [O.fill]: 'f', [O.eoFill]: 'f', [O.fillStroke]: 'fs', [O.eoFillStroke]: 'fs', [O.closeFillStroke]: 'fs', [O.closeEOFillStroke]: 'fs', [O.endPath]: '' };
export const TEXT_OPS = new Set([O.showText, O.showSpacedText, O.nextLineShowText, O.nextLineSetSpacingShowText]);
const PAINTS = new Set([...TEXT_OPS, O.shadingFill, O.paintImageXObject, O.paintInlineImageXObject, O.paintImageMaskXObject, O.paintSolidColorImageMask, O.paintImageXObjectRepeat, O.paintImageMaskXObjectRepeat, O.paintInlineImageXObjectGroup, O.paintImageMaskXObjectGroup]);
export const paints = (l, i) => { const f = l?.fnArray?.[i]; return f === O.constructPath ? l.argsArray[i][0] !== O.endPath : PAINTS.has(f); }; // sayfaya iz bırakan işlem mi
export const IMAGE_OPS = new Set([O.paintImageXObject, O.paintInlineImageXObject, O.paintInlineImageXObjectGroup, O.paintImageXObjectRepeat, O.paintImageMaskXObject, O.paintImageMaskXObjectGroup, O.paintImageMaskXObjectRepeat, O.paintSolidColorImageMask]);

// ---------- yazı tipleri ----------
const FAMILY = [ // [ad kalıbı, Office yazı tipi, sınıf]
  [/^(arial ?mt|arial|helvetica|liberation ?sans|nimbus ?sans|nimbussan|arimo|freesans|tex ?gyre ?heros|cmss|lmsans)/i, 'Arial', 'sans'], [/^(times ?new ?roman|times|liberation ?serif|nimbus ?rom|tinos|freeserif|tex ?gyre ?termes|cmr|cmb|cmti|cmbx|cmsl|lmroman|sfrm|stix|computer ?modern|cmsy|cmmi|cmex|msam|msbm)/i, 'Times New Roman', 'serif'],
  [/^(calibri|carlito)/i, 'Calibri', 'sans'], [/^(cambria|caladea)/i, 'Cambria', 'serif'], [/^(courier|liberation ?mono|nimbus ?mon|cousine|cmtt|lmmono|freemono|sftt)/i, 'Courier New', 'mono'],
];
const KNOWN = { 'segoeui': 'Segoe UI', 'verdana': 'Verdana', 'tahoma': 'Tahoma', 'georgia': 'Georgia', 'garamond': 'Garamond', 'centurygothic': 'Century Gothic', 'century': 'Century', 'trebuchetms': 'Trebuchet MS', 'trebuchet': 'Trebuchet MS', 'comicsansms': 'Comic Sans MS', 'candara': 'Candara', 'corbel': 'Corbel', 'constantia': 'Constantia', 'consolas': 'Consolas', 'bookantiqua': 'Book Antiqua', 'palatinolinotype': 'Palatino Linotype', 'bookmanoldstyle': 'Bookman Old Style', 'franklingothic': 'Franklin Gothic Medium', 'gillsans': 'Gill Sans MT', 'gillsansmt': 'Gill Sans MT', 'impact': 'Impact', 'lucidasans': 'Lucida Sans', 'lucidaconsole': 'Lucida Console', 'microsoftsansserif': 'Microsoft Sans Serif', 'aptos': 'Aptos', 'opensans': 'Open Sans', 'roboto': 'Roboto', 'dejavusans': 'DejaVu Sans', 'dejavuserif': 'DejaVu Serif', 'sylfaen': 'Sylfaen', 'bahnschrift': 'Bahnschrift', 'rockwell': 'Rockwell', 'timesnewroman': 'Times New Roman', 'arialnarrow': 'Arial Narrow', 'arialblack': 'Arial Black' };
export function fontInfo(f) { // PDF yazı tipi -> {name, cls, b, i, sym}
  if (!f) return { name: 'Arial', cls: 'sans', b: false, i: false, known: true }; if (f._mars) return f._mars;
  const raw = (f.name || '').replace(/^[A-Z]{6}\+/, ''), low = raw.toLowerCase();
  const b = !!(f.bold || f.black || /bold|black|heavy|semibold|demi|\bbd\b|cmbx|cmb10|medi(?!um)/i.test(raw)) && !/arial ?black/i.test(raw), i = !!(f.italic || /ital|oblique|kursiv|slant|cmti|cmsl|cmmi|(^|[-,])(it|bi|obl)$/i.test(raw));
  const bare = raw.split(/[,]/)[0].replace(/[-_ ]?(Bold|Italic|Oblique|Regular|Roman|Book|Light|Semi|Demi|Medium|Medi|Black|Heavy|ExtraBold|Cond(ensed)?|Ital|Obl|Regu|BdIt|Bd|It|BI|PSMT|PS|MT|Std|Pro|LT|Normal)+$/g, '').replace(/[-_ ]?(Bold|Italic|Oblique|PSMT|PS|MT|Regular)+$/g, '').replace(/PS$|MT$/, '');
  const key = bare.toLowerCase().replace(/[^a-z]/g, ''); let name, cls, known = true;
  if (/wingdings|webdings|zapfdingbats|symbol(mt)?$|dingbats/i.test(raw)) return f._mars = { name: /wingdings ?3/i.test(raw) ? 'Wingdings 3' : /wingdings ?2/i.test(raw) ? 'Wingdings 2' : /wingdings/i.test(raw) ? 'Wingdings' : /webdings/i.test(raw) ? 'Webdings' : 'Symbol', cls: 'sans', b, i, sym: true, known: true };
  if (KNOWN[key]) name = KNOWN[key]; else for (const [re, n, c] of FAMILY) if (re.test(bare)) { name = n; cls = c; break; }
  const mono = f.isMonospace || /mono|consol|typewriter|courier/i.test(low), serif = f.isSerifFont && !/sans/i.test(low) || /times|serif|roman|georgia|garamond|book|minion|palat|century(?!g)|didot|cambria|constantia/i.test(low) && !/sans|gothic/i.test(low);
  cls ||= mono ? 'mono' : serif ? 'serif' : 'sans';
  if (!name) { known = false; const nice = bare.replace(/([a-zğüşıöç])([A-ZĞÜŞİÖÇ])/g, '$1 $2').replace(/[-_]+/g, ' ').trim(); name = nice.length > 2 && nice.length < 40 && !/^(T|TT|F|C\d|CID|R|Font|Type|Unnamed)[\d_ ]*|\d{3}|^[a-z]+\d/i.test(nice) ? nice : cls === 'mono' ? 'Courier New' : cls === 'serif' ? 'Times New Roman' : 'Arial'; if (['Arial', 'Times New Roman', 'Courier New'].includes(name)) known = true; if (known) return f._mars = { name, cls, b, i, known, vague: !/bold|black|ital|obl|sans|serif|times|arial|cour|helv/i.test(raw) }; }
  return f._mars = { name, cls, b, i, known, vague: !known && !/bold|black|heavy|ital|obl|slant|regular|roman|book|light|medium|semi|demi/i.test(raw), odd: /font|^[a-z]{0,3}\d/i.test(bare) };
}
// Satır yüksekliği ölçüleri (yazı boyutuna oran): [üst, alt, doğal satır aralığı]
const MET = { 'Calibri': [.952, .269, 1.2207], 'Arial': [.905, .212, 1.149], 'Times New Roman': [.891, .216, 1.149], 'Cambria': [.95, .222, 1.172], 'Courier New': [.833, .3, 1.133], 'Verdana': [1.005, .21, 1.215], 'Tahoma': [1, .207, 1.207], 'Georgia': [.917, .219, 1.136], 'Segoe UI': [1.079, .251, 1.33], 'Trebuchet MS': [.939, .222, 1.161], 'Garamond': [.862, .263, 1.125], 'Century Gothic': [1.006, .22, 1.226], 'Consolas': [.743, .257, 1.17], 'Open Sans': [1.069, .293, 1.362], 'Roboto': [.927, .244, 1.172], 'Candara': [.922, .278, 1.22], 'Corbel': [.952, .269, 1.22], 'Aptos': [.939, .282, 1.22], 'Palatino Linotype': [1.05, .283, 1.35], 'Book Antiqua': [.923, .283, 1.25], 'Arial Narrow': [.936, .212, 1.148] };
export const metrics = name => MET[name] || [.93, .23, 1.17];

const LIG = { 'ﬀ': 'ff', 'ﬁ': 'fi', 'ﬂ': 'fl', 'ﬃ': 'ffi', 'ﬄ': 'ffl', 'ﬅ': 'st', 'ﬆ': 'st' };
const SYM = { '\uf0b7': '•', '\uf0a7': '▪', '\uf0d8': '➢', '\uf0fc': '✓', '\uf0fe': '☑', '\uf0a8': '☐', '\uf06f': '☐', '\uf06e': '■', '\uf06c': '●', '\uf0e0': '→', '\uf0e8': '➔', '\uf0b2': '″', '\uf076': '❖', '\uf0ae': '→', '\uf0b0': '°', '\uf0b1': '±', '\uf0a3': '≤', '\uf0b3': '≥', '\uf0b9': '≠', '\uf0d7': '×', '\uf02d': '-', '\uf0ad': '•', '\uf09f': '•', '\uf0a1': '○', '\uf0fb': '✗', '\uf0fd': '☒' };
const uni = g => { let u = g.unicode ?? ''; if (LIG[u]) return LIG[u]; if (SYM[u]) return SYM[u]; if (u === '\u00a0' || u === '\u2007' || u === '\u202f') return ' '; if (u === '\u00ad') return '-'; u = u.replace(/[\u0000-\u0008\u000b-\u001f\u200b\ufeff\ufffe\uffff]/g, ''); return u.length > 1 && /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/.test(u) ? [...u].reverse().join('') : u; }; // sağdan sola bitişik harfler de görünüş sırasında tutulur

const loaded = (store, id) => new Promise(r => { const t = setTimeout(() => r(null), 8000); try { store.get(id, v => { clearTimeout(t); r(v); }); } catch { clearTimeout(t); r(null); } });

// Belgedeki adı anlamsız olan yazı tiplerinin (F1, CairoFont-0-0) harflerini çizip kalın, eğik, tırnaklı mı diye bakar
function sniff(ol, F) {
  const need = Object.entries(F).filter(([, f]) => f && !f._sniff && fontInfo(f).vague && f.loadedName && !f.isType3Font); if (!need.length) return; const got = new Map(need.map(([, f]) => [f, new Map()])); let cur = null; const st = [];
  ol.fnArray.forEach((fn, i) => { const a = ol.argsArray[i]; if (fn === O.save) st.push(cur); else if (fn === O.restore) cur = st.pop() ?? cur; else if (fn === O.setFont) cur = F[a[0]]; else if (TEXT_OPS.has(fn) && got.has(cur)) { const m = got.get(cur); if (m.size < 60) for (const g of a.at(-1)) if (g?.fontChar && g.unicode?.length === 1 && !m.has(g.unicode)) m.set(g.unicode, g); } });
  const c = document.createElement('canvas'); c.width = 260; c.height = 300; const x = c.getContext('2d', { willReadFrequently: true });
  for (const [f, m] of got) { f._sniff = true; const stems = [], serif = [], slant = []; x.font = `200px "${f.loadedName}"`; const w = ['i', 'l', 'm', 'W', 'M', 'w'].map(u => m.get(u)?.width).filter(Boolean);
    for (const u of 'lIiHhnmrdbLTE1pPDFRBKNk') { const g = m.get(u); if (!g) continue; x.fillStyle = '#fff'; x.fillRect(0, 0, 260, 300); x.fillStyle = '#000'; x.fillText(g.fontChar, 40, 220); const d = x.getImageData(0, 0, 260, 300).data, dark = (a, b) => d[(b * 260 + a) * 4] < 128; let t = 300, z = 0; for (let b = 0; b < 300; b++) for (let a = 0; a < 260; a++) if (dark(a, b)) { t = Math.min(t, b); z = Math.max(z, b); } if (z - t < 60) continue;
      const run = b => { let a = 0; while (a < 260 && !dark(a, b)) a++; const s = a; while (a < 260 && dark(a, b)) a++; return [s, a - s]; }, at = k => run(Math.round(z - (z - t) * k)), mid = at(u === 'p' ? .16 : .36); if (!mid[1]) continue; if (!'T1'.includes(u)) stems.push(mid[1] / 200); if ('lIiHhnmr'.includes(u)) { const lo = at(.02); serif.push(lo[1] > 1.45 * mid[1] && lo[0] < mid[0] - 2 ? 1 : 0); } if ('lIHhnmrLEbpPDFRBKNk1'.includes(u)) { const q = 'nmrp1'.includes(u) ? .5 : .8, a = at(.12), b = at(q); slant.push((b[0] - a[0]) / ((z - t) * (q - .12))); } }
    const md = l => l.length ? [...l].sort((a, b) => a - b)[l.length >> 1] : 0, k = f._mars; if (stems.length) k.b = md(stems) > .107; if (slant.length) k.i = md(slant) > .1; const mono = w.length > 2 && Math.max(...w) - Math.min(...w) < 2; if (serif.length && (k.known || k.odd)) { k.cls = mono ? 'mono' : serif.reduce((a, b) => a + b, 0) > serif.length * .4 ? 'serif' : 'sans'; k.name = { mono: 'Courier New', serif: 'Times New Roman', sans: 'Arial' }[k.cls]; k.known = false; } }
}

// Her yazı gösterme işleminin harfleri, sayfadaki yerleri ve ilerlemeleri (yazıyı dosyadan harf harf çıkarmak için)
export async function showsOf(pg, vp, core) { // -> [[sayı | {x, y, s, n}]]; x,y: harfin taban çizgisindeki ortası (görünüm), n: TJ biriminde ilerleme; core istenirse c: harfin gövde kutusu
  const ol = await pg.getOperatorList(), F = {}, ids = new Set(), out = []; ol.fnArray.forEach((fn, i) => { const a = ol.argsArray[i]; if (fn === O.setFont) ids.add(a[0]); else if (fn === O.setGState) for (const [k, v] of a[0]) if (k === 'Font') ids.add(v[0]); }); await Promise.all([...ids].map(async id => { F[id] = await loaded(pg.commonObjs, id); }));
  let st = { m: vp.transform, font: null, fs: 0, dir: 1, cs: 0, ws: 0, hs: 1, ld: 0, rise: 0, tm: [1, 0, 0, 1, 0, 0], x: 0, y: 0, lx: 0, ly: 0 }, skip = 0; const stack = [], masks = [];
  const show = glyphs => { if (skip) return; const f = st.font, row = []; out.push(row); if (!f || !st.fs) { for (const g of glyphs) if (g != null) row.push(typeof g === 'number' ? g : { x: NaN, y: NaN, s: 0, n: 0 }); return; } const mw = (f.fontMatrix?.[0] || .001), v = f.vertical, hs = st.hs * st.dir, T = mul(mul(st.m, st.tm), [hs, 0, 0, st.dir, st.x, st.y + st.rise]), size = Math.hypot(T[2], T[3]) * st.fs, sg = st.fs * st.dir, em = f.isType3Font ? Math.abs((f.fontMatrix?.[3] || .001) * 1000) : 1, eh = st.fs * (em > 3 || em < .3 ? em : 1); let x = 0;
    for (const g of glyphs) { if (typeof g === 'number') { x += (v ? 1 : -1) * g * st.fs / 1000; row.push(g); continue; } if (!g) { row.push({ x: NaN, y: NaN, s: 0, n: 0 }); continue; } const gap = (g.isSpace ? st.ws : 0) + st.cs, w0 = v ? g.vmetric?.[0] ?? -1000 : g.width, w = v ? -w0 * st.fs * mw : w0 * st.fs * mw, q = v ? pt(T, 0, -(x + w / 2)) : pt(T, x + w / 2, 0); row.push({ x: q[0], y: q[1], s: size, n: -(w0 * mw * 1000 + gap * 1000 / sg), u: g.unicode, ...(core ? { c: bbox(v ? [[-.3 * eh, -(x + .1 * w)], [.3 * eh, -(x + .1 * w)], [.3 * eh, -(x + .9 * w)], [-.3 * eh, -(x + .9 * w)]].map(q => pt(T, ...q)) : [[x + .12 * w, -.04 * eh], [x + .88 * w, -.04 * eh], [x + .88 * w, .5 * eh], [x + .12 * w, .5 * eh]].map(q => pt(T, ...q))) } : {}) }); x += v ? w - gap * st.dir : w + gap * st.dir; }
    if (v) st.y -= x; else st.x += x * hs; };
  ol.fnArray.forEach((fn, i) => { const a = ol.argsArray[i]; switch (fn) {
    case O.save: stack.push({ ...st }); break; case O.restore: if (stack.length) st = stack.pop(); break; case O.transform: st.m = mul(st.m, a); break;
    case O.setGState: for (const [k, v] of a[0]) if (k === 'Font') { st.font = F[v[0]]; st.dir = v[1] < 0 ? -1 : 1; st.fs = Math.abs(v[1]); } break; case O.beginText: st.tm = [1, 0, 0, 1, 0, 0]; st.x = st.y = st.lx = st.ly = 0; break;
    case O.setCharSpacing: st.cs = a[0]; break; case O.setWordSpacing: st.ws = a[0]; break; case O.setHScale: st.hs = a[0] / 100; break; case O.setLeading: st.ld = -a[0]; break; case O.setTextRise: st.rise = a[0]; break; case O.setFont: st.font = F[a[0]]; st.dir = a[1] < 0 ? -1 : 1; st.fs = Math.abs(a[1]); break;
    case O.setTextMatrix: { const t = a.length === 1 ? a[0] : a; st.tm = [...t]; st.x = st.y = st.lx = st.ly = 0; break; } case O.moveText: st.x = st.lx += a[0]; st.y = st.ly += a[1]; break; case O.setLeadingMoveText: st.ld = a[1]; st.x = st.lx += a[0]; st.y = st.ly += a[1]; break; case O.nextLine: st.x = st.lx; st.y = st.ly += st.ld; break;
    case O.showText: case O.showSpacedText: show(a[0]); break; case O.nextLineShowText: st.x = st.lx; st.y = st.ly += st.ld; show(a[0]); break; case O.nextLineSetSpacingShowText: st.ws = a[0]; st.cs = a[1]; st.x = st.lx; st.y = st.ly += st.ld; show(a[2]); break;
    case O.paintFormXObjectBegin: stack.push({ ...st }); if (a[0]) st.m = mul(st.m, a[0]); break; case O.beginGroup: stack.push({ ...st }); masks.push(!!a[0]?.smask); if (a[0]?.smask) skip++; break; case O.paintFormXObjectEnd: if (stack.length) st = stack.pop(); break; case O.endGroup: if (stack.length) st = stack.pop(); if (masks.pop()) skip--; break;
    case O.beginAnnotation: skip++; stack.push({ ...st }); break; case O.endAnnotation: skip--; if (stack.length) st = stack.pop(); break; } });
  return out;
}

// ---------- işlemleri oku ----------
export async function read(p) {
  const [W, H] = p.size, out = { W, H, chars: [], lines: [], fills: [], art: [], imgs: [], links: [], shades: 0, complex: 0, lost: 0, rows: null, raw: new Map() };
  if (!p.pdf) return out;
  const pg = p.pdf, vp = p.vp(1), ol = await pg.getOperatorList(), F = {}, oc = p.doc ? await p.doc.getOptionalContentConfig().catch(() => null) : null;
  const ids = new Set(); ol.fnArray.forEach((fn, i) => { const a = ol.argsArray[i]; if (fn === O.setFont) ids.add(a[0]); else if (fn === O.setGState) for (const [k, v] of a[0]) if (k === 'Font') ids.add(v[0]); });
  await Promise.all([...ids].map(async id => { F[id] = await loaded(pg.commonObjs, id); })); try { sniff(ol, F); } catch (e) { console.warn('yazı tipi', e); }
  const base = vp.transform, blank = m => ({ m, fc: '#000000', sc: '#000000', lw: 1, fa: 1, sa: 1, font: null, fs: 0, dir: 1, cs: 0, ws: 0, hs: 1, ld: 0, rise: 0, mode: 0, tm: [1, 0, 0, 1, 0, 0], x: 0, y: 0, lx: 0, ly: 0, clip: [0, 0, W, H], odd: false, dash: false, pf: false, sm: false });
  let st = blank(base), pend = false; const stack = [], hide = [], tags = [], masks = []; let hidden = 0, ann = 0;
  const box = (P, extra = 0) => { const b = bbox(P); return cut([b[0] - extra, b[1] - extra, b[2] + extra, b[3] + extra], st.clip); };

  const show = (glyphs, o) => {
    const f = st.font; if (!f || !st.fs) return; const adv = st.fs * (f.fontMatrix?.[0] || .001), v = f.vertical, hs = st.hs * st.dir, T = mul(mul(st.m, st.tm), [hs, 0, 0, st.dir, st.x, st.y + st.rise]);
    const em = f.isType3Font ? Math.abs((f.fontMatrix?.[3] || .001) * 1000) : 1, size = Math.hypot(T[2], T[3]) * st.fs * (em > 3 || em < .3 ? em : 1), ang = Math.atan2(T[1], T[0]), inv = st.mode === 3 || st.mode === 7 || (st.fa === 0 && st.mode === 0), c = st.mode === 1 || st.mode === 5 ? st.sc : st.fc, info = fontInfo(f), fat = st.mode === 2, lean = Math.abs(T[0] * T[2] + T[1] * T[3]) > .1 * Math.hypot(T[0], T[1]) * Math.hypot(T[2], T[3]); let x = 0;
    for (const g of glyphs) {
      if (typeof g === 'number') { x += (v ? 1 : -1) * g * st.fs / 1000; continue; } if (!g) continue;
      const gap = (g.isSpace ? st.ws : 0) + st.cs, w = v ? -(g.vmetric?.[0] ?? -1000) * adv : g.width * adv, u = uni(g); if (!u && !hidden && !inv && w > .1 * size && g.unicode !== '\u00ad') out.lost++; // harfin karşılığı dosyada yok
      if (!v && !hidden) { const a = pt(T, x, 0), b = pt(T, x + w, 0); if (u && a[0] > -W && a[0] < 2 * W) out.chars.push({ u, x: a[0], y: a[1], x1: b[0], y1: b[1], s: size, a: ang, f: info, c, inv, fat, lean, o, sp: /^\s+$/.test(u), mc: tags.at(-1)?.id ?? null, art: tags.some(t => t.t === 'Artifact'), out: a[0] > st.clip[2] + 1 || b[0] < st.clip[0] - 1 || a[1] - size > st.clip[3] || a[1] < st.clip[1] - 1, bad: !!u && /[\ue000-\uf8ff\ufffd]/.test(u) && !info.sym }); }
      x += v ? w - gap * st.dir : w + gap * st.dir;
    }
    if (v) st.y -= x; else st.x += x * hs;
  };

  const path = (kind, d, o) => { // yolu parçalara ayır: çizgi, dikdörtgen dolgu ya da serbest şekil
    const subs = []; let cur = null; const m = st.m, sc = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;
    for (let i = 0; i < d.length;) { const k = d[i++];
      if (k === 0) { subs.push(cur = { p: [pt(m, d[i], d[i + 1])], z: false, q: false, d: [] }); cur.d.push(['M', ...cur.p[0]]); i += 2; continue; }
      if (!cur) { i += [2, 2, 6, 4, 0][k]; continue; }
      if (cur.z && k !== 4) { const s = cur.p[0]; subs.push(cur = { p: [s], z: false, q: false, d: [['M', ...s]] }); }
      if (k === 1) { const q = pt(m, d[i], d[i + 1]); cur.p.push(q); cur.d.push(['L', ...q]); i += 2; }
      else if (k === 2) { const a = pt(m, d[i], d[i + 1]), b = pt(m, d[i + 2], d[i + 3]), c = pt(m, d[i + 4], d[i + 5]); cur.p.push(a, b, c); cur.d.push(['C', ...a, ...b, ...c]); cur.q = true; i += 6; }
      else if (k === 3) { const s = cur.d.at(-1).slice(-2), a = pt(m, d[i], d[i + 1]), c = pt(m, d[i + 2], d[i + 3]), t = (u, w) => u + (w - u) * 2 / 3; cur.p.push(a, c); cur.d.push(['C', t(s[0], a[0]), t(s[1], a[1]), t(c[0], a[0]), t(c[1], a[1]), ...c]); cur.q = true; i += 4; }
      else if (k === 4) { cur.z = true; cur.d.push(['Z']); } }
    const rect = s => { if (s.q) return null; const q = s.p.filter((a, i) => !i || Math.hypot(a[0] - s.p[i - 1][0], a[1] - s.p[i - 1][1]) > .01); if (q.length > 4 && Math.hypot(q[0][0] - q.at(-1)[0], q[0][1] - q.at(-1)[1]) < .05) q.pop(); if (q.length !== 4) return null; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; if (Math.abs(a[0] - b[0]) > .35 && Math.abs(a[1] - b[1]) > .35) return null; } return bbox(q); };
    if (pend) { const b = bbox(subs.flatMap(s => s.p)); if (subs.length) { st.clip = cut(st.clip, b); if (subs.length > 1 || !rect(subs[0])) st.odd = true; } pend = false; }
    if (!kind || hidden) return; const fill = kind.includes('f') && st.fa > .02, stroke = kind.includes('s') && st.sa > .02 && st.sc; if (!fill && !stroke) return; out.raw.set(o, bbox(subs.flatMap(s => s.p)));
    const lw = Math.max(.1, st.lw * sc), line = (a, b, w, c, fl) => { let q = box([a, b]); if (q[2] < q[0] - .01 || q[3] < q[1] - .01) return; const h = Math.abs(a[0] - b[0]) >= Math.abs(a[1] - b[1]); out.lines.push({ h, x0: q[0], y0: q[1], x1: q[2], y1: q[3], w, c, dash: st.dash, o, fl }); };
    const flatFill = !st.pf && st.fc, rs = subs.map(rect);
    if (fill && flatFill && rs.length === 2 && rs[0] && rs[1]) { const [a, b] = (rs[0][2] - rs[0][0]) > (rs[1][2] - rs[1][0]) ? rs : [rs[1], rs[0]], g = [b[0] - a[0], b[1] - a[1], a[2] - b[2], a[3] - b[3]]; if (g.every(v => v >= -.05 && v < 6) && Math.max(...g) > .05) { // iç içe iki dikdörtgen: çerçeve
      line([a[0], a[1] + g[1] / 2], [a[2], a[1] + g[1] / 2], g[1], st.fc); line([a[0], a[3] - g[3] / 2], [a[2], a[3] - g[3] / 2], g[3], st.fc); line([a[0] + g[0] / 2, a[1]], [a[0] + g[0] / 2, a[3]], g[0], st.fc); line([a[2] - g[2] / 2, a[1]], [a[2] - g[2] / 2, a[3]], g[2], st.fc); return; } }
    const rest = []; subs.forEach((s, i) => { const r = rs[i], n = s.p.length; if (n < 2) return;
      if (r) { const q = cut(r, st.clip), w = q[2] - q[0], h = q[3] - q[1]; if (w < -.01 || h < -.01) return; let used = false;
        if (fill) { if (!flatFill) { rest.push(s); return; } const t = Math.min(w, h), L = Math.max(w, h); if (t <= 1.7 && L >= 1.7 || t <= 5 && L / Math.max(t, .1) >= 14) { const mid = h <= w; line(mid ? [q[0], (q[1] + q[3]) / 2] : [(q[0] + q[2]) / 2, q[1]], mid ? [q[2], (q[1] + q[3]) / 2] : [(q[0] + q[2]) / 2, q[3]], t, st.fc, true); } else if (t > .3) out.fills.push({ x0: q[0], y0: q[1], x1: q[2], y1: q[3], c: st.fc, a: st.fa, o }); used = true; }
        if (stroke) { line([r[0], r[1]], [r[2], r[1]], lw, st.sc); line([r[0], r[3]], [r[2], r[3]], lw, st.sc); line([r[0], r[1]], [r[0], r[3]], lw, st.sc); line([r[2], r[1]], [r[2], r[3]], lw, st.sc); used = true; } if (used) return; }
      if (!fill && !s.q) { const P = s.z ? [...s.p, s.p[0]] : s.p; if (P.every((a, i) => !i || Math.abs(a[0] - P[i - 1][0]) < .35 || Math.abs(a[1] - P[i - 1][1]) < .35)) { for (let i = 1; i < P.length; i++) if (Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) > .2) line(P[i - 1], P[i], lw, st.sc); return; } }
      rest.push(s); });
    if (rest.length) { const b = box(rest.flatMap(s => s.p), stroke ? lw / 2 : 0); if (b[2] > b[0] && b[3] > b[1]) out.art.push({ x0: b[0], y0: b[1], x1: b[2], y1: b[3], d: rest.flatMap(s => s.d), fill: fill ? flatFill || null : null, pat: fill && !flatFill, stroke: stroke || null, lw, fa: st.fa, sa: st.sa, curve: rest.some(s => s.q), n: rest.reduce((a, s) => a + s.p.length, 0), odd: st.odd, o }); }
  };
  const image = (a, o, m = st.m, mask = false) => { if (hidden) return; const P = [[0, 0], [1, 0], [1, 1], [0, 1]].map(q => pt(m, ...q)), b = bbox(P), q = cut(b, st.clip); if (q[2] - q[0] < .5 || q[3] - q[1] < .5) return; out.imgs.push({ x0: q[0], y0: q[1], x1: q[2], y1: q[3], full: b, m, id: typeof a === 'string' ? a : a?.data ? (typeof a.data === 'string' ? a.data : null) : null, data: typeof a === 'string' ? null : a, mask: mask ? st.fc || '#000000' : null, a: st.fa, clipped: q.some((v, i) => Math.abs(v - b[i]) > .6) || st.odd, flip: m[0] * m[3] - m[1] * m[2] > 0, an: ann > 0, skew: Math.abs(m[1]) > .01 * Math.abs(m[0]) || Math.abs(m[2]) > .01 * Math.abs(m[3]), o }); };

  const fn = ol.fnArray, ar = ol.argsArray;
  for (let i = 0; i < fn.length; i++) { const a = ar[i];
    switch (fn[i]) {
      case O.save: stack.push({ ...st }); break; case O.restore: if (stack.length) st = stack.pop(); pend = false; break;
      case O.transform: st.m = mul(st.m, a); break;
      case O.setLineWidth: st.lw = a[0]; break; case O.setDash: st.dash = (a[0]?.length || 0) > 0 && a[0].some(v => v > 0); break;
      case O.setGState: for (const [k, v] of a[0]) { if (k === 'LW') st.lw = v; else if (k === 'CA') st.sa = v; else if (k === 'ca') st.fa = v; else if (k === 'D') st.dash = (v?.[0]?.length || 0) > 0; else if (k === 'SMask') { st.sm = !!v; if (v) out.complex++; } else if (k === 'Font') { st.font = F[v[0]]; st.dir = v[1] < 0 ? -1 : 1; st.fs = Math.abs(v[1]); } } break;
      case O.setFillRGBColor: case O.setFillGray: case O.setFillCMYKColor: st.fc = typeof a[0] === 'string' ? a[0] : '#000000'; st.pf = false; break; case O.setStrokeRGBColor: case O.setStrokeGray: case O.setStrokeCMYKColor: st.sc = typeof a[0] === 'string' ? a[0] : '#000000'; break;
      case O.setFillColorN: st.pf = true; st.fc = null; break; case O.setStrokeColorN: st.sc = '#808080'; break; case O.setFillTransparent: st.fc = null; st.pf = false; break; case O.setStrokeTransparent: st.sc = null; break;
      case O.beginText: st.tm = [1, 0, 0, 1, 0, 0]; st.x = st.y = st.lx = st.ly = 0; break;
      case O.setCharSpacing: st.cs = a[0]; break; case O.setWordSpacing: st.ws = a[0]; break; case O.setHScale: st.hs = a[0] / 100; break; case O.setLeading: st.ld = -a[0]; break; case O.setTextRise: st.rise = a[0]; break; case O.setTextRenderingMode: st.mode = a[0]; break;
      case O.setFont: st.font = F[a[0]]; st.dir = a[1] < 0 ? -1 : 1; st.fs = Math.abs(a[1]); break;
      case O.setTextMatrix: { const t = a.length === 1 ? a[0] : a; st.tm = [...t]; st.x = st.y = st.lx = st.ly = 0; break; }
      case O.moveText: st.x = st.lx += a[0]; st.y = st.ly += a[1]; break; case O.setLeadingMoveText: st.ld = a[1]; st.x = st.lx += a[0]; st.y = st.ly += a[1]; break; case O.nextLine: st.x = st.lx; st.y = st.ly += st.ld; break;
      case O.showText: case O.showSpacedText: show(a[0], i); break; case O.nextLineShowText: st.x = st.lx; st.y = st.ly += st.ld; show(a[0], i); break; case O.nextLineSetSpacingShowText: st.ws = a[0]; st.cs = a[1]; st.x = st.lx; st.y = st.ly += st.ld; show(a[2], i); break;
      case O.clip: case O.eoClip: pend = true; break;
      case O.constructPath: { const d = a[1]?.[0]; if (d?.length) path(PAINT[a[0]] ?? '', d, i); else pend = false; break; }
      case O.shadingFill: if (!hidden) { out.shades++; out.art.push({ x0: st.clip[0], y0: st.clip[1], x1: st.clip[2], y1: st.clip[3], d: [], pat: true, shade: true, n: 9, curve: true, o: i }); } break;
      case O.paintImageXObject: image(a[0], i); break; case O.paintInlineImageXObject: image(a[0], i); break; case O.paintImageMaskXObject: image(a[0], i, st.m, true); break;
      case O.paintSolidColorImageMask: { const q = box([[0, 0], [1, 1], [0, 1], [1, 0]].map(c => pt(st.m, ...c))); if (q[2] > q[0] && q[3] > q[1] && st.fc) out.fills.push({ x0: q[0], y0: q[1], x1: q[2], y1: q[3], c: st.fc, a: st.fa, o: i }); break; }
      case O.paintImageXObjectRepeat: { const [id, sx, sy, pos] = a; for (let k = 0; k < pos.length; k += 2) image(id, i, mul(st.m, [sx, 0, 0, sy, pos[k], pos[k + 1]])); break; }
      case O.paintImageMaskXObjectRepeat: { const [im, sx, kx, ky, sy, pos] = a; for (let k = 0; k < pos.length; k += 2) image(im, i, mul(st.m, [sx, kx, ky, sy, pos[k], pos[k + 1]]), true); break; }
      case O.paintInlineImageXObjectGroup: case O.paintImageMaskXObjectGroup: out.complex++; break;
      case O.paintFormXObjectBegin: stack.push({ ...st }); if (a[0]) st.m = mul(st.m, a[0]); if (a[1]) { const [x, y, X, Y] = a[1]; st.clip = cut(st.clip, bbox([[x, y], [X, y], [X, Y], [x, Y]].map(q => pt(st.m, ...q)))); } break;
      case O.beginGroup: { const g = a[0] || {}; stack.push({ ...st }); masks.push(!!g.smask); if (g.smask) hidden++; if (g.bbox) { const [x, y, X, Y] = g.bbox, m = g.matrix ? mul(st.m, g.matrix) : st.m; st.clip = cut(st.clip, bbox([[x, y], [X, y], [X, Y], [x, Y]].map(q => pt(m, ...q)))); } break; }
      case O.paintFormXObjectEnd: if (stack.length) st = stack.pop(); break; case O.endGroup: if (stack.length) st = stack.pop(); if (masks.pop()) hidden--; break;
      case O.beginAnnotation: { ann++; out.annAt ??= i; stack.push({ ...st }); const [, r, t, m] = a; st = blank(mul(mul(base, t), m)); if (r) st.clip = cut(st.clip, bbox([[r[0], r[1]], [r[2], r[3]]].map(q => pt(base, ...q)))); break; } case O.endAnnotation: ann--; if (stack.length) st = stack.pop(); break;
      case O.beginMarkedContent: tags.push({ t: a?.[0]?.name || a?.[0] }); hide.push(false); break;
      case O.beginMarkedContentProps: { const t = a[0]?.name || a[0]; tags.push({ t, id: typeof a[1] === 'number' ? a[1] : tags.at(-1)?.id }); let off = false; if (t === 'OC' && oc) try { off = !oc.isVisible(a[1]); } catch {} hide.push(off); if (off) hidden++; break; }
      case O.endMarkedContent: tags.pop(); if (hide.pop()) hidden--; break;
    }
  }
  // üstüne sonradan opak kutu boyanmış yazı görünmez: alma. Resmin altında kalan yazı ise taranmış sayfanın metin katmanıdır
  const cover = out.fills.filter(f => f.a > .97 && (f.x1 - f.x0) * (f.y1 - f.y0) > 24).sort((a, b) => a.o - b.o), first = out.chars[0]?.o ?? 1e9; if (cover.length * out.chars.length < 8e6) for (const f of cover) if (f.o > first) for (const c of out.chars) if (c.o < f.o && !c.hid) { const x = (c.x + c.x1) / 2, y = (c.y + c.y1) / 2 - .3 * c.s; if (x > f.x0 && x < f.x1 && y > f.y0 && y < f.y1) c.hid = true; } if (out.chars.some(c => c.hid)) out.chars = out.chars.filter(c => !c.hid);
  for (const i of out.imgs) if (i.a > .97 && !i.mask && (i.x1 - i.x0) * (i.y1 - i.y0) > .5 * W * H) for (const c of out.chars) if (c.o < i.o) c.inv = true;
  for (const a of await pg.getAnnotations().catch(() => [])) if (a.subtype === 'Link' && (a.url || a.dest) && a.rect) { const [x, y, w, h] = p.viewRect(a.rect); out.links.push({ x0: x, y0: y, x1: x + w, y1: y + h, url: a.url && /^(https?|mailto|tel|ftp):/i.test(a.url) ? a.url : null, dest: a.dest }); }
  return out;
}

// ---------- harflerin kesin yeri: arama işareti, vurgu ve karartma harfin üstüne tam otursun (yazı öğesinin enini harf sayısına bölmek geniş ve dar harflerde kayar)
const HARF = new WeakMap();
export function harfler(p) { if (!p.pdf) return Promise.resolve([]); const k = p.vp(1).transform.join(), o = HARF.get(p.pdf); if (o?.k === k) return o.v; const v = read(p).then(r => r.chars.filter(c => !c.sp && c.u && Math.abs(c.a) < .035)).catch(e => { console.warn('harf yerleri', e); return []; }); HARF.set(p.pdf, { k, v }); return v; }
const duzle = u => u.normalize('NFKC');
export function aralik(H, g, a, z) { // g: {t: yazı, b: [x, y, en, boy]}, a-z: harf aralığı -> [x, y, en, boy]; yazı harflerle birebir eşleşmezse null
  if (g.h === undefined) { const [x, y, w, h] = g.b, o = Array(g.t.length).fill(null); let k = 0, son = null; const bos = () => { while (k < g.t.length && /[\s\u00ad]/.test(g.t[k])) k++; };
    g.h = o; for (const c of H.filter(c => { const m = (c.x + c.x1) / 2; return m > x - .5 && m < x + w + .5 && c.y > y + h * .3 && c.y < y + h * 1.2; }).sort((m, n) => m.x - n.x)) {
      if (son && son.u === c.u && Math.abs(c.x - son.x) < .08 * c.s) continue; son = c; const u = duzle(c.u), n = u.length; for (let i = 0; i < n; i++) { bos(); if (k >= g.t.length || duzle(g.t[k]) !== u[i]) { g.h = null; break; } o[k++] = [c.x + (c.x1 - c.x) * i / n, c.x + (c.x1 - c.x) * (i + 1) / n]; } if (!g.h) break; }
    bos(); if (k < g.t.length) g.h = null; }
  if (!g.h) return null; const l = g.h.slice(a, z).filter(Boolean); return l.length ? [l[0][0], g.b[1], l.at(-1)[1] - l[0][0], g.b[3]] : null; }
export function gerilmis(H, [A, B]) { // iki satırlık paragraf iki yana yaslı mı: sözcük araları üst satırda belirgin genişse {evet}, eşitse {hayır}, okunamazsa null
  const ara = l => { const b = l.base, s = l.size, C = H.filter(c => Math.abs(c.y - b) < .25 * s && c.x > l.x - 1 && c.x1 < l.r + 1).sort((m, n) => m.x - n.x), g = []; for (let i = 1; i < C.length; i++) { const d = (C[i].x - C[i - 1].x1) / s; if (d > .12) g.push(d); } g.sort((m, n) => m - n); return g.length ? g[g.length >> 1] : null; }, a = ara(A), b = ara(B); return a && b ? a > b * 1.1 : null; }
