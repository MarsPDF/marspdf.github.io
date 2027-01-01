// Kalem silgisi: kalemle ve keçeli kalemle çizilenin yalnızca üstünden geçilen yerini siler. Çizgi kesilir, kalan parçalar ayrı çizim olarak durur.
import { h, icon, btn, toast, dl, soz, isTouch } from './ui.js';
import { objBox } from './doc.js';

const KEC = 'silgiBoy', BOYLAR = [[6, 'Küçük', 5], [14, 'Orta', 9], [30, 'Büyük', 14], [60, 'Çok büyük', 20]];
export const boy = () => +localStorage[KEC] || 14, tumden = () => localStorage.silgiTum === '1';

const ara = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], uz = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export function egri(pts, adim = 1.5) { // ekranda görünen yumuşak eğri (bake.js inkPath) üstünde sık noktalar
  const n = pts.length; if (n < 3 || !pts.some((q, i) => i && uz(q, pts[i - 1]) > 2 * adim)) return pts; const out = [pts[0]]; let a = pts[0];
  for (let i = 1; i < n - 1; i++) { const c = pts[i], z = ara(c, pts[i + 1], .5), k = Math.max(1, Math.min(200, Math.ceil((uz(a, c) + uz(c, z)) / adim))); for (let j = 1; j <= k; j++) { const t = j / k; out.push(ara(ara(a, c, t), ara(c, z, t), t)); } a = z; }
  const son = pts[n - 1], k = Math.max(1, Math.min(200, Math.ceil(uz(a, son) / adim))); for (let j = 1; j <= k; j++) out.push(ara(a, son, j / k)); return out;
}
function icte(a, b, c, r) { // a-b parçasının c noktasına r'den yakın bölümü: [başı, sonu] ya da yok
  const dx = b[0] - a[0], dy = b[1] - a[1], fx = a[0] - c[0], fy = a[1] - c[1], A = dx * dx + dy * dy, C = fx * fx + fy * fy - r * r; if (A < 1e-9) return C < 0 ? [0, 1] : null;
  const B = 2 * (fx * dx + fy * dy), D = B * B - 4 * A * C; if (D <= 0) return null; const k = Math.sqrt(D), t0 = Math.max(0, (-B - k) / (2 * A)), t1 = Math.min(1, (-B + k) / (2 * A)); return t1 > t0 ? [t0, t1] : null;
}
function serit(a, b, p, q, r) { // a-b parçasının p-q çizgisine r'den yakın bölümü (kapsül dışbükey: tek aralık)
  const l = [icte(a, b, p, r), icte(a, b, q, r)].filter(Boolean), L = uz(p, q);
  if (L > 1e-6) { const ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L, s = m => (m[0] - p[0]) * ux + (m[1] - p[1]) * uy, v = m => (m[1] - p[1]) * ux - (m[0] - p[0]) * uy; let lo = 0, hi = 1;
    for (const [f0, f1, mn, mx] of [[s(a), s(b), 0, L], [v(a), v(b), -r, r]]) { const d = f1 - f0; if (Math.abs(d) < 1e-9) { if (f0 < mn || f0 > mx) hi = -1; continue; } const x = (mn - f0) / d, y = (mx - f0) / d; lo = Math.max(lo, Math.min(x, y)); hi = Math.min(hi, Math.max(x, y)); } if (hi > lo) l.push([lo, hi]); }
  return l.length ? [Math.min(...l.map(x => x[0])), Math.max(...l.map(x => x[1]))] : null;
}
export function kes(pts, p, q, r) { // çizginin p-q yolundan r'den uzak kalan parçaları; değmediyse null
  if (pts.length < 2) return uz(pts[0], p) < r || serit(pts[0], pts[0], p, q, r) ? [] : null; let degdi = false, acik = [pts[0]]; const out = [], bitir = () => { if (acik?.length > 1) out.push(acik); acik = null; };
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], x = serit(a, b, p, q, r); if (!x) { (acik ||= [a]).push(b); continue; } degdi = true; if (x[0] > 1e-6) (acik ||= [a]).push(ara(a, b, x[0])); bitir(); if (x[1] < 1 - 1e-6) acik = [ara(a, b, x[1]), b]; }
  bitir(); return degdi ? out : null;
}
const boyu = l => l.reduce((t, q, i) => i ? t + uz(q, l[i - 1]) : 0, 0);
export function sil(o, p, q, cap = boy() / 2, hepsi = tumden()) { // bir çizimden silinenler çıkınca kalan çizimler; değmediyse null
  if (o.type !== 'ink' || !o.pts?.length) return null; const w = o.width || 1, r = cap + w / 2, [x, y, W, H] = objBox(o), k = r + 1; if (Math.max(p[0], q[0]) < x - k || Math.min(p[0], q[0]) > x + W + k || Math.max(p[1], q[1]) < y - k || Math.min(p[1], q[1]) > y + H + k) return null;
  const pts = egri(o.pts), l = kes(pts, p, q, r); if (!l) return null; if (hepsi) return []; const kalan = l.filter(s => boyu(s) > Math.max(.8, w * .12)), en = kalan.reduce((m, s) => boyu(s) > boyu(m) ? s : m, kalan[0]), yuvar = s => s.map(([a, b]) => [Math.round(a * 100) / 100, Math.round(b * 100) / 100]); // yorum ve yanıtlar en uzun parçada kalır
  return kalan.map(s => { const n = { ...structuredClone(o), pts: yuvar(s) }; if (s !== en) { delete n.uid; delete n.replies; delete n.state; if (n.note) n.note = ''; } return n; });
}

export function secenek(yenile) { // seçenek çubuğundaki boylar ve "Çizgiyi tümden sil"
  const b = boy(), t = btn('pencil-off', 'Çizgiyi tümden sil', () => { localStorage.silgiTum = tumden() ? '' : '1'; yenile(); }, 'sm' + (tumden() ? ' on' : '')); t.setAttribute('aria-pressed', tumden()); t.title = soz('Dokunduğun çizgi bütünüyle silinir.');
  return [h('span.silboy', { role: 'group', 'aria-label': dl('Silgi boyu') }, BOYLAR.map(([n, ad, c]) => h('button' + (n === b ? '.on' : ''), { type: 'button', title: ad, 'aria-label': ad, 'aria-pressed': n === b, onclick: () => { localStorage[KEC] = n; yenile(); } }, h('i', { style: { width: c + 'px', height: c + 'px' } })))), t];
}
export const bosBilgi = () => toast(dl('Silgi yalnızca kalemle çizileni siler.') + ' ' + dl('Yazıyı ya da resmi kapatmak için "Alanı ört"ü kullan.'), { ms: 6000 });
