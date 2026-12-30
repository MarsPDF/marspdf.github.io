// Tarama görüntü işleme: kağıt kenarı bulma, perspektif düzeltme, belge filtresi
export function findPaper(canvas) { // köşeler 0..1 [sol üst, sağ üst, sağ alt, sol alt]
  const W = 240, H = Math.max(40, Math.round(canvas.height * W / canvas.width)), c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }); x.filter = 'blur(1.5px)'; x.drawImage(canvas, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data, n = W * H, g = new Uint8Array(n), hist = new Array(256).fill(0);
  for (let i = 0; i < n; i++) { const r = d[i * 4], a = d[i * 4 + 1], b = d[i * 4 + 2]; g[i] = Math.max(0, Math.min(r, a, b) * 0.6 + (r + a + b) / 3 * 0.4); hist[g[i]]++; } // renkli zemini kağıttan ayırır
  let sum = 0, sb = 0, wb = 0, best = 0, th = 128; hist.forEach((v, i) => { sum += v * i; });
  for (let i = 0; i < 256; i++) { wb += hist[i]; if (!wb || wb === n) continue; sb += i * hist[i]; const q = wb * (n - wb) * (sb / wb - (sum - sb) / (n - wb)) ** 2; if (q > best) { best = q; th = i; } }
  const seen = new Uint8Array(n); let big = null;
  for (let s = 0; s < n; s++) if (!seen[s] && g[s] > th) {
    const st = [s], px = []; seen[s] = 1;
    while (st.length) { const i = st.pop(), X = i % W; px.push(i); for (const j of [X ? i - 1 : -1, X < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < n && !seen[j] && g[j] > th) { seen[j] = 1; st.push(j); } }
    if (!big || px.length > big.length) big = px;
  }
  const full = [[0, 0], [1, 0], [1, 1], [0, 1]]; if (!big || big.length < n * 0.15) return { corners: full, found: false };
  const f = [p => p[0] + p[1], p => p[1] - p[0], p => -p[0] - p[1], p => p[0] - p[1]], q = f.map(() => [Infinity, null]);
  for (const i of big) { const p = [i % W, i / W | 0]; f.forEach((fn, k) => { const v = fn(p); if (v < q[k][0]) q[k] = [v, p]; }); }
  const m = q.map(a => a[1]), area = Math.abs(m.reduce((a, p, i) => { const r = m[(i + 1) % 4]; return a + p[0] * r[1] - r[0] * p[1]; }, 0)) / 2;
  if (area < n * 0.15 || big.length < area * 0.7 || area > n * 0.97) return { corners: full, found: false };
  return { corners: m.map(p => [(p[0] + 0.5) / W, (p[1] + 0.5) / H]), found: true };
}
function solve(src, dst) { // dst -> src homografi
  const A = []; for (let i = 0; i < 4; i++) { const [x, y] = dst[i], [u, v] = src[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); }
  for (let i = 0; i < 8; i++) { let p = i; for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]];
    for (let r = 0; r < 8; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let k = i; k < 9; k++) A[r][k] -= f * A[i][k]; } }
  return A.map((r, i) => r[8] / r[i]);
}
const FULL = '[[0,0],[1,0],[1,1],[0,1]]';
export function process(canvas, { corners, filter = 'doc', rot = 0, dpi }) {
  if (dpi && filter === 'photo' && JSON.stringify(corners) === FULL) { if (!rot) return canvas; const z = document.createElement('canvas'), s = rot % 180; z.width = s ? canvas.height : canvas.width; z.height = s ? canvas.width : canvas.height; const x = z.getContext('2d'); x.translate(z.width / 2, z.height / 2); x.rotate(rot * Math.PI / 180); x.drawImage(canvas, -canvas.width / 2, -canvas.height / 2); return z; } // tarayıcıdan gelen sayfa: her noktası korunur
  const w = canvas.width, h = canvas.height, P = corners.map(([x, y]) => [x * w, y * h]), L = (a, b) => Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]);
  let W = Math.max(L(0, 1), L(3, 2)), H = Math.max(L(0, 3), L(1, 2)); const r = H / W;
  if (!dpi) for (const t of [Math.SQRT2, 1 / Math.SQRT2]) if (Math.abs(r / t - 1) < 0.09) { if (t > 1) H = W * t; else W = H / t; } // A4'e yakınsa tam A4 oranı
  const f = Math.min(1, (dpi ? 1e5 : 2800) / Math.max(W, H)); W = Math.max(8, Math.round(W * f)); H = Math.max(8, Math.round(H * f));
  const s = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data, o = document.createElement('canvas'); o.width = W; o.height = H;
  const oc = o.getContext('2d'), im = oc.createImageData(W, H), d = im.data, [a, b, c, e, g, k, m, n] = solve(P, [[0, 0], [W, 0], [W, H], [0, H]]);
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
    const z = m * x + n * y + 1, u = Math.min(w - 1.001, Math.max(0, (a * x + b * y + c) / z)), v = Math.min(h - 1.001, Math.max(0, (e * x + g * y + k) / z));
    const U = u | 0, V = v | 0, fu = u - U, fv = v - V, q = (V * w + U) * 4, q2 = q + w * 4;
    for (let t = 0; t < 3; t++) d[i + t] = (s[q + t] * (1 - fu) + s[q + 4 + t] * fu) * (1 - fv) + (s[q2 + t] * (1 - fu) + s[q2 + 4 + t] * fu) * fv;
    d[i + 3] = 255;
  }
  if (filter !== 'photo') enhance(d, W, H, filter);
  oc.putImageData(im, 0, 0);
  if (!rot) return o;
  const z = document.createElement('canvas'); z.width = rot % 180 ? H : W; z.height = rot % 180 ? W : H;
  const zx = z.getContext('2d'); zx.translate(z.width / 2, z.height / 2); zx.rotate(rot * Math.PI / 180); zx.drawImage(o, -W / 2, -H / 2); return z;
}
function enhance(d, W, H, filter) { // gölgeyi zemine bölerek siler: zemin = karo içindeki parlak değer
  const S = Math.max(16, Math.round(Math.max(W, H) / 40)), gw = Math.ceil(W / S) + 1, gh = Math.ceil(H / S) + 1; let bg = new Float32Array(gw * gh);
  const lum = i => d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
    const v = []; for (let y = Math.max(0, (gy - 1) * S); y < Math.min(H, (gy + 1) * S); y += 4) for (let x = Math.max(0, (gx - 1) * S); x < Math.min(W, (gx + 1) * S); x += 4) v.push(lum((y * W + x) * 4));
    v.sort((a, b) => a - b); bg[gy * gw + gx] = Math.max(50, v[(v.length * 0.85) | 0] || 255);
  }
  const mx = new Float32Array(bg.length), sm = new Float32Array(bg.length); // koyu resim alanlarını zemin sanma, sonra yumuşat
  const nb = (A, gx, gy, fn) => { for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const X = gx + x, Y = gy + y; if (X >= 0 && Y >= 0 && X < gw && Y < gh) fn(A[Y * gw + X]); } };
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let m = 0; nb(bg, x, y, v => { m = Math.max(m, v); }); mx[y * gw + x] = m; }
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let t = 0, n = 0; nb(mx, x, y, v => { t += v; n++; }); sm[y * gw + x] = t / n; }
  for (let y = 0, i = 0; y < H; y++) { const fy = y / S, Y = fy | 0, ty = fy - Y;
    for (let x = 0; x < W; x++, i += 4) { const fx = x / S, X = fx | 0, tx = fx - X, p = Y * gw + X;
      const b = (sm[p] * (1 - tx) + sm[p + 1] * tx) * (1 - ty) + (sm[p + gw] * (1 - tx) + sm[p + gw + 1] * tx) * ty;
      const curve = v => { v = v / b; v = (v - 0.25) / 0.68; return v <= 0 ? 0 : v >= 1 ? 255 : v * 255; };
      if (filter === 'doc') { d[i] = curve(d[i]); d[i + 1] = curve(d[i + 1]); d[i + 2] = curve(d[i + 2]); }
      else { const v = lum(i) / b, t = Math.max(0, Math.min(1, (v - 0.55) / 0.25)); d[i] = d[i + 1] = d[i + 2] = t * 255; }
    } }
}
