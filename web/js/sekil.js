// Alan seçen bütün araçların ortak şekilleri: dikdörtgen, kare, elips, daire, köşe köşe çokgen ve elle çizilen serbest alan.
// Öğede x, y, w, h her zaman çevreleyen kutudur. Şekil ya `sekil: 'elips'` ya da `yol` (kutuya oranlı köşeler, 0-1) ile anlatılır; böylece taşıma, boyutlandırma ve geri alma olduğu gibi çalışır.

export const kutusu = l => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, y] of l) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } return [a, b, c - a, d - b]; };
export const sinirla = ([x, y], [W, H]) => [Math.min(W, Math.max(0, x)), Math.min(H, Math.max(0, y))];
export function surukle(P, q, { oran = 0, sinir } = {}) { // P'den q'ya sürüklenen kutu; oran: en / boy (1 = kare), sinir: sayfanın boyu
  const sx = q[0] < P[0] ? -1 : 1, sy = q[1] < P[1] ? -1 : 1; let w = Math.abs(q[0] - P[0]), b = Math.abs(q[1] - P[1]);
  if (oran) { if (w / oran > b) b = w / oran; else w = b * oran; if (sinir) { const k = Math.min(1, (sx < 0 ? P[0] : sinir[0] - P[0]) / (w || 1), (sy < 0 ? P[1] : sinir[1] - P[1]) / (b || 1)); w *= k; b *= k; } } return [sx < 0 ? P[0] - w : P[0], sy < 0 ? P[1] - b : P[1], w, b];
}
export const elipsNokta = ([x, y, w, b], n = 72, es = false) => { const k = es ? Math.sqrt(2 * Math.PI / n / Math.sin(2 * Math.PI / n)) : 1; return Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI; return [x + w / 2 * (1 + k * Math.cos(a)), y + b / 2 * (1 + k * Math.sin(a))]; }); }; // es: köşeli çizilen elipsin alanı gerçeğiyle aynı olsun
export const kose = ([x, y, w, b]) => [[x, y], [x + w, y], [x + w, y + b], [x, y + b]], oranla = (l, [x, y, w, b]) => l.map(([p, q]) => [+((p - x) / (w || 1)).toFixed(5), +((q - y) / (b || 1)).toFixed(5)]);
export const sekilli = o => !!o.yol || o.sekil === 'elips', noktalar = o => o.yol ? o.yol.map(([u, v]) => [o.x + u * o.w, o.y + v * o.h]) : o.sekil === 'elips' ? elipsNokta([o.x, o.y, o.w, o.h]) : kose([o.x, o.y, o.w, o.h]);
const n2 = v => Math.round(v * 100) / 100, K = .5523;
export const yolD = (l, acik) => 'M' + l.map(q => `${n2(q[0])} ${n2(q[1])}`).join('L') + (acik ? '' : 'Z');
export function sekilD(o) { // öğenin çizgisi (SVG yolu)
  const { x, y, w, h: b } = o; if (o.yol) return yolD(noktalar(o)); if (o.sekil !== 'elips') return yolD(kose([x, y, w, b])); const a = w / 2, c = b / 2, X = x + a, Y = y + c, p = (...v) => v.map(n2).join(' ');
  return `M${p(X + a, Y)}C${p(X + a, Y + c * K, X + a * K, Y + c, X, Y + c)}C${p(X - a * K, Y + c, X - a, Y + c * K, X - a, Y)}C${p(X - a, Y - c * K, X - a * K, Y - c, X, Y - c)}C${p(X + a * K, Y - c, X + a, Y - c * K, X + a, Y)}Z`;
}
export function seyrelt(l, tol) { // elle çizilen çizginin gereksiz noktaları atılır (Douglas-Peucker)
  if (l.length < 4) return l; const tut = new Uint8Array(l.length), is = [[0, l.length - 1]]; tut[0] = tut[l.length - 1] = 1;
  while (is.length) { const [a, z] = is.pop(), [x0, y0] = l[a], dx = l[z][0] - x0, dy = l[z][1] - y0, u = Math.hypot(dx, dy); let en = tol, k = -1; for (let i = a + 1; i < z; i++) { const ex = l[i][0] - x0, ey = l[i][1] - y0, d = u < 1e-6 ? Math.hypot(ex, ey) : Math.abs(ex * dy - ey * dx) / u; if (d > en) { en = d; k = i; } } if (k > 0) { tut[k] = 1; is.push([a, k], [k, z]); } } return l.filter((_, i) => tut[i]);
}
export const alani = l => Math.abs(l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;

// ---------- şeklin içi: kutular [x0, y0, x1, y1] ----------
export function icinde(l, x, y) { // kendini kesen çizgide de bütün ilmekler içeridir (sarma sayısı)
  let n = 0; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const [a, b] = l[j], [c, d] = l[i], s = (c - a) * (y - b) - (x - a) * (d - b); if (b <= y) { if (d > y && s > 0) n++; } else if (d <= y && s < 0) n--; } return n !== 0;
}
function keser([a, b], [c, d], [x0, y0, x1, y1]) { // doğru parçası kutuya değiyor mu (Liang-Barsky)
  let t0 = 0, t1 = 1; const dx = c - a, dy = d - b; for (const [p, q] of [[-dx, a - x0], [dx, x1 - a], [-dy, b - y0], [dy, y1 - b]]) { if (!p) { if (q < 0) return false; continue; } const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } } return true;
}
export function degiyor(l, r) { // şekil kutuya değiyor mu
  const [x, y, w, b] = l.kutu ||= kutusu(l); if (r[0] > x + w || r[2] < x || r[1] > y + b || r[3] < y) return false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (keser(l[j], l[i], r)) return true; return icinde(l, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2);
}
export function kapsar(l, r, e = 0) { // kutunun tamamı şeklin içinde mi; e: kenarda hoş görülecek taşma
  const k = [Math.min(r[0] + e, r[2]), Math.min(r[1] + e, r[3]), Math.max(r[2] - e, r[0]), Math.max(r[3] - e, r[1])]; if (k[0] > k[2]) k[0] = k[2] = (r[0] + r[2]) / 2; if (k[1] > k[3]) k[1] = k[3] = (r[1] + r[3]) / 2;
  if (!icinde(l, (k[0] + k[2]) / 2, (k[1] + k[3]) / 2)) return false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (keser(l[j], l[i], k)) return false; return true;
}
export const payi = (l, r, n = 9) => { let k = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (icinde(l, r[0] + (i + .5) / n * (r[2] - r[0]), r[1] + (j + .5) / n * (r[3] - r[1]))) k++; return k / n / n; }; // kutunun ne kadarı şeklin içinde
const seritler = (l, Y) => { const X = []; for (let a = 0, j = l.length - 1; a < l.length; j = a++) { const [p, q] = l[j], [r, s] = l[a]; if (q <= Y !== s <= Y) X.push(p + (Y - q) / (s - q) * (r - p)); } X.sort((p, q) => p - q); const S = []; for (let k = 0; k + 1 < X.length; k++) { if (!icinde(l, (X[k] + X[k + 1]) / 2, Y)) continue; const z = S.at(-1); if (z && X[k] - z[1] < .01) z[1] = X[k + 1]; else S.push([X[k], X[k + 1]]); } return S; }; // Y'den geçen yatay çizginin şeklin içinde kalan parçaları
export function genisYer(l) { // şeklin en geniş yatay şeridi: [x0, x1, y]; üstüne yazılacak yazı ve örnek nokta buradan seçilir. Birkaç punto üstü ve altı da içeride kalır
  const [, y, , b] = kutusu(l), pay = Math.min(6, b * .2); let en = [0, 0, y], puan = -1; for (let i = 1; i < 20; i++) { const Y = y + b * i / 20, ust = seritler(l, Y - pay), alt = seritler(l, Y + pay); for (let [a, c] of seritler(l, Y)) { for (const S of [ust, alt]) { const o = S.map(([p, q]) => [Math.max(a, p), Math.min(c, q)]).sort((p, q) => q[1] - q[0] - p[1] + p[0])[0]; if (o) [a, c] = o; else c = a; } const g = (c - a) * (1 - .6 * Math.abs(i / 20 - .5)); if (g > puan) { puan = g; en = [a, c, Y]; } } } return en;
}
export const patika = (x, l, k = 1, dx = 0, dy = 0) => { x.beginPath(); l.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo']((a - dx) * k, (b - dy) * k)); x.closePath(); }; // tuvale şeklin çizgisi
