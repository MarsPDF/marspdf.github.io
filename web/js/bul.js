// Kâğıt bulma: renk kenarları -> doğrular -> dörtgen adayları -> puan. DOM kullanmaz; işçide (worker) ve Node'da da çalışır.
// Girdi küçük bir RGBA karesi (uzun kenarı 320 kadar). Köşeler 0..1 arasında: [sol üst, sağ üst, sağ alt, sol alt].
import AG from './bul-model.js';
const bellek = new Map(), al = (ad, T, n) => { const k = ad + n; let b = bellek.get(k); if (!b) bellek.set(k, b = new T(n)); return b; };
const NT = 90, AD = Math.PI / NT; // açı dilimi, bir dilimin açısı

function duzlemler(d, W, H) { // parlaklık ve iki renk farkı, 3x3 yumuşatılmış
  const n = W * H, out = ['L', 'a', 'b'].map(k => al('P' + k, Float32Array, n)), t = al('tmp', Float32Array, n);
  for (let i = 0, j = 0; i < n; i++, j += 4) { const r = d[j], g = d[j + 1], b = d[j + 2]; out[0][i] = (r + 2 * g + b) / 4; out[1][i] = (r - g) * .8; out[2][i] = (b - g) * .8; }
  for (const A of out) {
    for (let y = 0; y < H; y++) { const s = y * W; t[s] = A[s]; t[s + W - 1] = A[s + W - 1]; for (let x = 1; x < W - 1; x++) { const i = s + x; t[i] = (A[i - 1] + 2 * A[i] + A[i + 1]) / 4; } }
    for (let x = 0; x < W; x++) { A[x] = t[x]; A[n - W + x] = t[n - W + x]; }
    for (let y = 1; y < H - 1; y++) for (let i = y * W, e = i + W; i < e; i++) A[i] = (t[i - W] + 2 * t[i] + t[i + W]) / 4;
  }
  return out;
}
function kutu(A, W, H, r, out) { // (2r+1) karelik ortalama
  const t = al('kutu', Float32Array, W * H);
  for (let y = 0; y < H; y++) { const s = y * W; let q = 0, c = 0; for (let x = 0; x < Math.min(W, r); x++) { q += A[s + x]; c++; } for (let x = 0; x < W; x++) { if (x + r < W) { q += A[s + x + r]; c++; } if (x - r - 1 >= 0) { q -= A[s + x - r - 1]; c--; } t[s + x] = q / c; } }
  for (let x = 0; x < W; x++) { let q = 0, c = 0; for (let y = 0; y < Math.min(H, r); y++) { q += t[y * W + x]; c++; } for (let y = 0; y < H; y++) { if (y + r < H) { q += t[(y + r) * W + x]; c++; } if (y - r - 1 >= 0) { q -= t[(y - r - 1) * W + x]; c--; } out[y * W + x] = q / c; } }
  return out;
}
function kenarlar(P, W, H, o) { // ince kenar noktaları: yazı gibi sık dokular bastırılır, tek başına duran çizgiler kalır
  const n = W * H, M = al('M', Float32Array, n), X = al('gx', Float32Array, n), Y = al('gy', Float32Array, n), S = al('S', Float32Array, n), E = al('E', Float32Array, n), T = al('T', Float32Array, n); M.fill(0); E.fill(0);
  for (let y = 1; y < H - 1; y++) for (let i = y * W + 1, e = i + W - 2; i < e; i++) { let bm = 0, bx = 0, by = 0;
    for (const A of P) { const a = A[i - W - 1], b = A[i - W + 1], c = A[i + W - 1], f = A[i + W + 1], gx = b + 2 * A[i + 1] + f - a - 2 * A[i - 1] - c, gy = c + 2 * A[i + W] + f - a - 2 * A[i - W] - b, m = gx * gx + gy * gy; if (m > bm) { bm = m; bx = gx; by = gy; } }
    M[i] = Math.sqrt(bm) / 4; X[i] = bx; Y[i] = by; }
  const hist = new Uint32Array(256); for (let i = 0; i < n; i++) hist[Math.min(255, M[i] * 8 | 0)]++; let c = 0, med = 0; while (med < 255 && (c += hist[med]) < n / 2) med++; med /= 8;
  const taban = Math.min(o.tMax, Math.max(o.tMin, o.tK * med)); kutu(M, W, H, o.r, S); const px = [], py = [], pt = [], pw = [];
  for (let y = 2; y < H - 2; y++) for (let i = y * W + 2, e = i + W - 4; i < e; i++) { const m = M[i], v = m - o.alfa * S[i]; if (v < taban) continue;
    const gx = X[i], gy = Y[i], ax = Math.abs(gx), ay = Math.abs(gy); let p, q; // eğim yönündeki iki komşu
    if (ax > ay) { const f = ay / ax, s = gx * gy > 0 ? W : -W; p = M[i + 1] * (1 - f) + M[i + 1 + s] * f; q = M[i - 1] * (1 - f) + M[i - 1 - s] * f; } else { const f = ax / ay, s = gx * gy > 0 ? 1 : -1; p = M[i + W] * (1 - f) + M[i + W + s] * f; q = M[i - W] * (1 - f) + M[i - W - s] * f; }
    if (m < p || m <= q) continue; let t = Math.atan2(gy, gx); if (t < 0) t += Math.PI; if (t >= Math.PI) t -= Math.PI; const w = .35 + .65 * Math.min(1, (v - taban) / (o.wK * taban)); E[i] = w; T[i] = t; px.push(i % W); py.push(y); pt.push(t); pw.push(w); }
  return { M, S, E, T, px, py, pt, pw, med, taban };
}
const aci = (a, b) => { let d = Math.abs(a - b) % Math.PI; return d > Math.PI / 2 ? Math.PI - d : d; };
function dogrular(K, W, H, o) { // yönü bilinen noktalarla Hough; bulunan doğrunun noktaları düşülür
  const { px, py, pt, pw } = K, n = px.length, R = Math.hypot(W, H) / 2, dr = 1.5, NR = Math.ceil(2 * R / dr) + 4, A = al('hough', Float32Array, NT * NR), cs = [], sn = []; A.fill(0); for (let k = 0; k < NT; k++) { cs.push(Math.cos(k * AD)); sn.push(Math.sin(k * AD)); }
  const cx = W / 2, cy = H / 2, KW = [1, .85, .55, .25], oy = (i, s) => { const k0 = Math.round(pt[i] / AD), x = px[i] - cx, y = py[i] - cy; for (let d = -3; d <= 3; d++) { const k = ((k0 + d) % NT + NT) % NT, r = (x * cs[k] + y * sn[k] + R) / dr + 1, b = r | 0, f = r - b, w = s * pw[i] * KW[d < 0 ? -d : d]; A[k * NR + b] += w * (1 - f); A[k * NR + b + 1] += w * f; } };
  for (let i = 0; i < n; i++) oy(i, 1); const used = new Uint8Array(n), L = [];
  for (let tur = 0; tur < o.K * 2 && L.length < o.K; tur++) { let bi = 0, bv = 0; for (let i = 0; i < A.length; i++) if (A[i] > bv) { bv = A[i]; bi = i; } if (bv < o.vMin) break;
    let th = (bi / NR | 0) * AD, c = Math.cos(th), s = Math.sin(th), rh = (bi % NR - 1) * dr - R, inn = [];
    for (let g = 0; g < 3; g++) { inn = []; let sw = 0, mx = 0, my = 0; const D = g ? 1.8 : 2.6; for (let i = 0; i < n; i++) if (!used[i]) { const x = px[i] - cx, y = py[i] - cy; if (Math.abs(x * c + y * s - rh) < D && aci(pt[i], th) < .21) { inn.push(i); sw += pw[i]; mx += pw[i] * x; my += pw[i] * y; } }
      if (inn.length < 6) break; mx /= sw; my /= sw; let xx = 0, xy = 0, yy = 0; for (const i of inn) { const x = px[i] - cx - mx, y = py[i] - cy - my, w = pw[i]; xx += w * x * x; xy += w * x * y; yy += w * y * y; } const yon = .5 * Math.atan2(2 * xy, xx - yy) + Math.PI / 2; let t2 = (yon % Math.PI + Math.PI) % Math.PI; if (aci(t2, th) > .2) break; th = t2; c = Math.cos(th); s = Math.sin(th); rh = mx * c + my * s; }
    if (inn.length < 6) { for (let d = -1; d <= 1; d++) { const j = bi + d; if (j >= 0 && j < A.length) A[j] = 0; } continue; } // dağınık noktalar
    let v = 0; for (const i of inn) { used[i] = 1; oy(i, -1); v += pw[i]; } A[bi] = Math.min(A[bi], bv * .5); if (v >= o.vMin * .8) L.push({ th, c, s, rh, v }); }
  return L;
}
function profil(l, P, K, W, H, off) { // doğru boyunca: kenar desteği ve iki yanındaki şeridin rengi, toplamlı dizi olarak
  const N = Math.ceil(Math.hypot(W, H)) + 4, U = new Float32Array(N + 1), Z = [0, 1].map(() => [0, 1, 2, 3, 4].map(() => new Float32Array(N + 1))), G = new Float32Array(N + 1), { E, T, M } = K, { c, s, rh, th } = l, dx = -s, dy = c, ox = W / 2 + c * rh, oy = H / 2 + s * rh, h = N / 2;
  for (let k = 0; k < N; k++) { const t = k - h, x = ox + dx * t, y = oy + dy * t; let u = 0; const inside = x >= 1 && y >= 1 && x < W - 2 && y < H - 2;
    if (inside) for (let d = -2; d <= 2; d++) { const i = Math.round(y + s * d) * W + Math.round(x + c * d); if (E[i] && aci(T[i], th) < .3) { const v = E[i] * (d === 2 || d === -2 ? .7 : 1); if (v > u) u = v; } }
    U[k + 1] = U[k] + (u ? .5 + .5 * u : 0); G[k + 1] = G[k] + (inside ? 1 : 0);
    for (let z = 0; z < 2; z++) { const q = Z[z], sg = z ? 1 : -1; let L = 0, a = 0, b = 0, m = 0, w = 0; for (const f of off) { const X = Math.round(x + c * sg * f), Y = Math.round(y + s * sg * f); if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const i = Y * W + X; L += P[0][i]; a += P[1][i]; b += P[2][i]; m += M[i]; w++; } if (w) { L /= w; a /= w; b /= w; m /= w; } q[0][k + 1] = q[0][k] + L; q[1][k + 1] = q[1][k] + a; q[2][k + 1] = q[2][k] + b; q[3][k + 1] = q[3][k] + m; q[4][k + 1] = q[4][k] + (w ? 1 : 0); } }
  Object.assign(l, { U, Z, G, N, h, ox, oy, dx, dy }); return l;
}
const D45 = Math.PI / 4, ICL = new Float32Array(25), DIS = [[.25, -.1], [.75, -.1], [1.1, .25], [1.1, .75], [.75, 1.1], [.25, 1.1], [-.1, .75], [-.1, .25]];

export const AYAR = { r: 7, alfa: .9, tMin: .6, tMax: 7, tK: .8, wK: 3, vMin: 7, K: 44, off: [3, 5], alan: .035 };

export function adaylar(d, W, H, o = {}) { // bütün dörtgen adayları özellikleriyle
  o = { ...AYAR, ...o }; const P = duzlemler(d, W, H), K = kenarlar(P, W, H, o), L = dogrular(K, W, H, o).map(l => profil(l, P, K, W, H, o.off)), n = L.length, out = [], mg = .06 * Math.max(W, H);
  const hist = new Uint32Array(256); for (let i = 0; i < W * H; i++) hist[Math.max(0, Math.min(255, P[0][i] | 0))]++; let c = 0, beyaz = 255; while (beyaz > 0 && (c += hist[beyaz]) < W * H * .03) beyaz--;
  const X = new Float32Array(n * n * 4); // [x, y, i üzerindeki konum, j üzerindeki konum]
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = L[i], b = L[j], k = (i * n + j) * 4, det = a.c * b.s - a.s * b.c; if (i === j || Math.abs(det) < .5) { X[k] = NaN; continue; } const x = (a.rh * b.s - b.rh * a.s) / det + W / 2, y = (a.c * b.rh - b.c * a.rh) / det + H / 2; X[k] = x < -mg || y < -mg || x > W + mg || y > H + mg ? NaN : x; X[k + 1] = y; X[k + 2] = (x - a.ox) * a.dx + (y - a.oy) * a.dy + a.h; X[k + 3] = (x - b.ox) * b.dx + (y - b.oy) * b.dy + b.h; }
  const cift = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (aci(L[i].th, L[j].th) < .75) cift.push([i, j]);
  const yan = (l, t0, t1) => { if (t0 > t1) [t0, t1] = [t1, t0]; const a = Math.max(0, Math.min(l.N, Math.round(t0))), b = Math.max(0, Math.min(l.N, Math.round(t1))); return [a, Math.max(a + 1, Math.min(l.N, b))]; };
  for (let p = 0; p < cift.length; p++) { const [a, b] = cift[p]; for (let q = p + 1; q < cift.length; q++) { const [e, f] = cift[q]; if (a === e || a === f || b === e || b === f) continue; if (aci(L[a].th, L[e].th) < D45 * .9) continue;
    const k1 = (a * n + e) * 4, k2 = (a * n + f) * 4, k3 = (b * n + f) * 4, k4 = (b * n + e) * 4, x1 = X[k1], x2 = X[k2], x3 = X[k3], x4 = X[k4]; if (!(x1 + x2 + x3 + x4 > -1e9)) continue; const y1 = X[k1 + 1], y2 = X[k2 + 1], y3 = X[k3 + 1], y4 = X[k4 + 1];
    const c1 = (x2 - x1) * (y3 - y2) - (y2 - y1) * (x3 - x2), c2 = (x3 - x2) * (y4 - y3) - (y3 - y2) * (x4 - x3), c3 = (x4 - x3) * (y1 - y4) - (y4 - y3) * (x1 - x4), c4 = (x1 - x4) * (y2 - y1) - (y1 - y4) * (x2 - x1); if (!(c1 > 0 && c2 > 0 && c3 > 0 && c4 > 0 || c1 < 0 && c2 < 0 && c3 < 0 && c4 < 0)) continue;
    const alan = Math.abs((x1 * y2 - x2 * y1) + (x2 * y3 - x3 * y2) + (x3 * y4 - x4 * y3) + (x4 * y1 - x1 * y4)) / 2 / (W * H); if (alan < o.alan) continue;
    const kenar = [[L[a], X[k1 + 2], X[k2 + 2]], [L[f], X[k2 + 3], X[k3 + 3]], [L[b], X[k3 + 2], X[k4 + 2]], [L[e], X[k4 + 3], X[k1 + 3]]], mx = (x1 + x2 + x3 + x4) / 4, my = (y1 + y2 + y3 + y4) / 4;
    let top = 0, des = 0, dis = 0, mi = 9, mi2 = 9, tas = 0, doku = 0, dokd = 0, fark = 0, mfark = 99, isk = 0, iL0 = 999, iL1 = -999, iaT = 0, ibT = 0, iLT = 0, ok = true; const ren = [];
    for (const [l, t0, t1] of kenar) { const [i0, i1] = yan(l, t0, t1), len = Math.abs(t1 - t0); if (len < 12) { ok = false; break; } const s = (l.U[i1] - l.U[i0]) / len, g = Math.min(1, (l.G[i1] - l.G[i0]) / len); top += len; des += s * len; dis += (1 - g) * len; if (s < mi) { mi2 = mi; mi = s; } else if (s < mi2) mi2 = s;
      const e0 = Math.max(0, i0 - 13), e1 = Math.min(l.N, i1 + 13); tas += (l.U[Math.max(0, i0 - 2)] - l.U[e0]) / 11 + (l.U[e1] - l.U[Math.min(l.N, i1 + 2)]) / 11; // köşeden öteye süren çizgi (masa kenarı, karo)
      const z = (mx - l.ox) * l.c + (my - l.oy) * l.s > 0 ? 1 : 0, u0 = i0 + 2, u1 = Math.max(u0 + 1, i1 - 2), I = l.Z[z], O = l.Z[1 - z], ni = Math.max(1, I[4][u1] - I[4][u0]), no = Math.max(1, O[4][u1] - O[4][u0]), iL = (I[0][u1] - I[0][u0]) / ni, ia = (I[1][u1] - I[1][u0]) / ni, ib = (I[2][u1] - I[2][u0]) / ni, oL = (O[0][u1] - O[0][u0]) / no, oa = (O[1][u1] - O[1][u0]) / no, ob = (O[2][u1] - O[2][u0]) / no, dc = Math.hypot(iL - oL, ia - oa, ib - ob);
      doku += (I[3][u1] - I[3][u0]) / ni; dokd += (O[3][u1] - O[3][u0]) / no; fark += Math.min(40, dc); mfark = Math.min(mfark, dc); isk += Math.max(-1, Math.min(1, (iL - oL) / 10)); ren.push(iL, ia, ib); iL0 = Math.min(iL0, iL); iL1 = Math.max(iL1, iL); iLT += iL / 4; iaT += ia / 4; ibT += ib / 4; }
    if (!ok) continue; const S = des / top; if (S < .3) continue; let yay = 0; for (let i = 0; i < 12; i += 3) yay = Math.max(yay, Math.hypot(ren[i] - iLT, ren[i + 1] - iaT, ren[i + 2] - ibT));
    const la = Math.hypot(x2 - x1, y2 - y1), lf = Math.hypot(x3 - x2, y3 - y2), lb = Math.hypot(x4 - x3, y4 - y3), le = Math.hypot(x1 - x4, y1 - y4), cr = (c, u, v) => Math.abs(c) / (u * v), dik = 1 - Math.min(cr(c1, la, lf), cr(c2, lf, lb), cr(c3, lb, le), cr(c4, le, la)), oran = Math.max(Math.abs(Math.log(la / lb)), Math.abs(Math.log(lf / le)));
    let ic = 0, icL = 0, dd = 0, dn = 0; for (let u = 1; u < 6; u++) for (let v = 1; v < 6; v++) { const s = u / 6, t = v / 6, X0 = (x1 * (1 - s) + x2 * s) * (1 - t) + (x4 * (1 - s) + x3 * s) * t, Y0 = (y1 * (1 - s) + y2 * s) * (1 - t) + (y4 * (1 - s) + y3 * s) * t, i = Math.max(0, Math.min(H - 1, Math.round(Y0))) * W + Math.max(0, Math.min(W - 1, Math.round(X0))); ic += K.S[i] / 25; ICL[(u - 1) * 5 + v - 1] = P[0][i]; } // içi yazılı mı, zemini kenardaki kâğıtla aynı mı
    ICL.sort(); icL = ICL[19]; for (const [u, v] of DIS) { const X0 = (x1 * (1 - u) + x2 * u) * (1 - v) + (x4 * (1 - u) + x3 * u) * v, Y0 = (y1 * (1 - u) + y2 * u) * (1 - v) + (y4 * (1 - u) + y3 * u) * v; if (X0 < 0 || Y0 < 0 || X0 > W - 1 || Y0 > H - 1) continue; dd += K.S[Math.round(Y0) * W + Math.round(X0)]; dn++; }
    out.push({ p: [x1, y1, x2, y2, x3, y3, x4, y4], S, alan, dis: dis / top, x: [S, mi, Math.min(1.2, mi2), Math.log(alan), Math.min(3, doku / 4 / (K.med + 1)), Math.min(3, dokd / 4 / (K.med + 1)), Math.min(4, yay / 12), Math.min(2, Math.max(0, mfark) / 12), fark / 4 / 20, isk / 4, Math.min(3, Math.hypot(iaT, ibT) / 25), Math.min(3, (beyaz - iLT) / 40), tas / 8, dik * 2 + oran + 3 * dis / top, Math.min(3, ic / (K.med + 1) / 3), dn ? Math.min(3, dd / dn / (K.med + 1) / 3) : 1, Math.max(-2, Math.min(3, (icL - iLT) / 20)), Math.hypot(mx / W - .5, my / H - .5) * 3] });
  } }
  return { list: out, L, K, P, beyaz };
}
export function ekOzellik(p, r, W, H) { // yan yana kâğıtları ayırmak için ek özellikler: içinden baştan başa geçen çizgi (iki kâğıdın arası), kıyı boyunca iç-dış farkı, içinde görünen masa, en/boy
  const X = [p[0], p[2], p[4], p[6]], Y = [p[1], p[3], p[5], p[7]], { L, P } = r; let al = 0; for (let i = 0; i < 4; i++) { const j = (i + 1) & 3; al += X[i] * Y[j] - X[j] * Y[i]; } const sg = al < 0 ? -1 : 1, mx = (X[0] + X[1] + X[2] + X[3]) / 4, my = (Y[0] + Y[1] + Y[2] + Y[3]) / 4, ex = [], ey = [], el = []; for (let i = 0; i < 4; i++) { const j = (i + 1) & 3; ex.push(X[j] - X[i]); ey.push(Y[j] - Y[i]); el.push(Math.hypot(ex[i], ey[i]) || 1); }
  let gec = 0, gecS = 0, gecU = 0; for (const l of L) { let lo = -1e9, hi = 1e9, bos = false, yakin = 9, yon = 9; for (let i = 0; i < 4; i++) { const c0 = sg * (ex[i] * (l.oy - Y[i]) - ey[i] * (l.ox - X[i])) / el[i], c1 = sg * (ex[i] * l.dy - ey[i] * l.dx) / el[i]; if (Math.abs(c1) < 1e-4) { if (c0 < 0) { bos = true; break; } } else if (c1 > 0) lo = Math.max(lo, -c0 / c1); else hi = Math.min(hi, -c0 / c1); } if (bos || hi - lo < 14) continue;
    const t = (lo + hi) / 2, tx = l.ox + l.dx * t, ty = l.oy + l.dy * t; for (let i = 0; i < 4; i++) { const k = Math.abs(ex[i] * l.dy - ey[i] * l.dx) / el[i]; yon = Math.min(yon, k); if (k > .5) continue; const boy = (el[(i + 1) & 3] + el[(i + 3) & 3]) / 2; yakin = Math.min(yakin, sg * (ex[i] * (ty - Y[i]) - ey[i] * (tx - X[i])) / el[i] / boy); } if (yakin < .1 || yakin > 1 || yon > .3) continue;
    const a = Math.max(0, Math.round(lo + l.h) + 2), b = Math.min(l.N, Math.round(hi + l.h) - 2), n = b - a; if (n < 10) continue; const s = (l.U[b] - l.U[a]) / n, u = Math.max(4, Math.round(n * .13)), e = Math.min(l.U[a + u] - l.U[a], l.U[b] - l.U[b - u]) / u, v = .5 * s + .5 * e; if (v > gec) { gec = v; gecS = s; gecU = e; } }
  let kiyi = 0, enaz = 1, top = 0; const D = [], F = []; let oL = 0, oa = 0, ob = 0, iL = 0, ia = 0, ib = 0, no = 0; for (let i = 0; i < 4; i++) { const nx = -ey[i] / el[i] * sg, ny = ex[i] / el[i] * sg, f = []; for (let k = 0; k < 12; k++) { const t = (k + .7) / 12.4, x = X[i] + ex[i] * t, y = Y[i] + ey[i] * t, x1 = Math.round(x + nx * 4), y1 = Math.round(y + ny * 4), x2 = Math.round(x - nx * 4), y2 = Math.round(y - ny * 4); if (x1 < 0 || y1 < 0 || x2 < 0 || y2 < 0 || x1 >= W || x2 >= W || y1 >= H || y2 >= H) continue; const a = y1 * W + x1, b = y2 * W + x2, v = Math.abs(P[0][a] - P[0][b]) + Math.abs(P[1][a] - P[1][b]) + Math.abs(P[2][a] - P[2][b]); f.push(v); D.push(v); iL += P[0][a]; ia += P[1][a]; ib += P[2][a]; oL += P[0][b]; oa += P[1][b]; ob += P[2][b]; no++; } F.push(f); }
  if (no > 8) { const s = D.sort((a, b) => a - b), es = Math.max(5, s[Math.floor(s.length * .8)] * .35); for (const f of F) { if (f.length < 3) continue; const g = f.filter(v => v > es).length; kiyi += g; top += f.length; enaz = Math.min(enaz, g / f.length); } kiyi /= top || 1; iL /= no; ia /= no; ib /= no; oL /= no; oa /= no; ob /= no; } else { kiyi = enaz = .5; }
  let masa = 0; if (no > 8) for (let u = 1; u < 10; u++) for (let v = 1; v < 10; v++) { const s = u / 10, t = v / 10, x = Math.round((X[0] * (1 - s) + X[1] * s) * (1 - t) + (X[3] * (1 - s) + X[2] * s) * t), y = Math.round((Y[0] * (1 - s) + Y[1] * s) * (1 - t) + (Y[3] * (1 - s) + Y[2] * s) * t); if (x < 0 || y < 0 || x >= W || y >= H) continue; const i = y * W + x; if (Math.abs(P[0][i] - oL) + Math.abs(P[1][i] - oa) + Math.abs(P[2][i] - ob) < .6 * (Math.abs(P[0][i] - iL) + Math.abs(P[1][i] - ia) + Math.abs(P[2][i] - ib))) masa++; }
  const o = Math.log((el[0] + el[2]) / (el[1] + el[3])); return [gec, gecS * gecU, kiyi, enaz, masa / 81, Math.min(.8, Math.abs(Math.abs(o) - .3466))];
}
export const siraya = (p, W, H) => { // saat yönünde, sol üst köşe başta
  let q = [[p[0], p[1]], [p[2], p[3]], [p[4], p[5]], [p[6], p[7]]]; const a = q.reduce((s, [x, y], i) => { const [u, v] = q[(i + 1) % 4]; return s + x * v - u * y; }, 0); if (a < 0) q.reverse(); let b = 0; for (let i = 1; i < 4; i++) if (q[i][0] + q[i][1] < q[b][0] + q[b][1]) b = i; q = [...q.slice(b), ...q.slice(0, b)]; return q.map(([x, y]) => [x / W, y / H]); };
const G1 = new Float32Array(AG.h), G2 = new Float32Array(AG.g);
export function puanla(x) { // küçük ağ: 0'ın üstü "bu bir belge"
  const { d, h, g } = AG; for (let i = 0; i < h; i++) { let v = AG.b[i]; for (let k = 0; k < d; k++) v += AG.a[i * d + k] * x[k]; G1[i] = v > 0 ? v : .05 * v; }
  let o = AG.k; for (let i = 0; i < g; i++) { let v = AG.e[i]; for (let k = 0; k < h; k++) v += AG.c[i * h + k] * G1[k]; o += AG.f[i] * (v > 0 ? v : .05 * v); } return o;
}
const uzak = (a, b) => Math.max(...a.map((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1])));
export function bul(d, W, H, o = {}) { // o.once: önceki karede bulunan köşeler (titremesin diye küçük üstünlük), o.oran: beklenen en/boy (kimlik kartı)
  const r = adaylar(d, W, H, o), once = o.once && o.once.map(([x, y]) => [x * W, y * H]); let en = null, eb = -1e9;
  for (const a of r.list) { let s = puanla(a.x); if (s > eb - 1.5) { const q = siraya(a.p, W, H); if (o.uygun && !o.uygun(q)) continue; if (once && uzak(q.map(([x, y]) => [x * W, y * H]), once) < .025 * Math.max(W, H)) s += .8; if (o.oran) { const e = enBoy(q, W, H), k = Math.abs(Math.log((e < 1 ? 1 / e : e) / o.oran)); s += k < .12 ? .8 : k > .35 ? -2.5 : 0; } if (s > eb) { eb = s; en = { ...a, q }; } } }
  let isik = 0; const { M } = r.K; for (let i = 0; i < W * H; i += 7) isik += d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11; isik /= Math.ceil(W * H / 7);
  if (!en) return { q: null, puan: -9, isik }; const [a, b, c, e] = en.q; let net = 0, n = 0; for (let u = .06; u < .95; u += .04) for (let v = .06; v < .95; v += .03) { const x = (a[0] * (1 - u) + b[0] * u) * (1 - v) + (e[0] * (1 - u) + c[0] * u) * v, y = (a[1] * (1 - u) + b[1] * u) * (1 - v) + (e[1] * (1 - u) + c[1] * u) * v, i = Math.round(y * H) * W + Math.round(x * W); if (i >= 0 && i < W * H) { net += M[i]; n++; } }
  const kiyi = Math.min(...en.q.flatMap(([x, y]) => [x * W, y * H, W - x * W, H - y * H])); // köşelerin karenin kıyısına uzaklığı (piksel)
  return { q: en.q, puan: eb, alan: en.alan, kiyi, isik, net: n ? net / n : 0 };
}
export function enBoy(q, W, H) { // eğik çekilmiş dikdörtgenin gerçek en/boy oranı (telefon kamerasının odak uzaklığıyla)
  const M = q.map(([x, y]) => [x * W - W / 2, y * H - H / 2, 1]), [a, b, d, c] = M, cr = (p, r) => [p[1] * r[2] - p[2] * r[1], p[2] * r[0] - p[0] * r[2], p[0] * r[1] - p[1] * r[0]], dt = (p, r) => p[0] * r[0] + p[1] * r[1] + p[2] * r[2]; // a sol üst, b sağ üst, c sol alt, d sağ alt
  const ad = cr(a, d), k2 = dt(ad, c) / dt(cr(b, d), c), k3 = dt(ad, b) / dt(cr(c, d), b), n2 = b.map((v, i) => k2 * v - a[i]), n3 = c.map((v, i) => k3 * v - a[i]), L = Math.max(W, H); let f = Math.sqrt(-(n2[0] * n3[0] + n2[1] * n3[1]) / (n2[2] * n3[2])); if (!(f > .62 * L && f < 1.5 * L)) f = .85 * L;
  const u = p => Math.hypot(p[0] / f, p[1] / f, p[2]); return u(n2) / u(n3);
}
export function imza(d, W, H, q, w = 30, h = 40) { // düzleştirilmiş küçük resim: aynı sayfa mı, yeni sayfa mı?
  const [a, b, c, e] = q, out = new Float32Array(w * h); let m = 0; for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) { const u = (i + 1) / (w + 1), v = (j + 1) / (h + 1), x = Math.round(((a[0] * (1 - u) + b[0] * u) * (1 - v) + (e[0] * (1 - u) + c[0] * u) * v) * W), y = Math.round(((a[1] * (1 - u) + b[1] * u) * (1 - v) + (e[1] * (1 - u) + c[1] * u) * v) * H); let t = 0, n = 0; for (let Y = y - 1; Y <= y + 1; Y++) for (let X = x - 1; X <= x + 1; X++) if (X >= 0 && Y >= 0 && X < W && Y < H) { const z = (Y * W + X) * 4; t += d[z] * .3 + d[z + 1] * .59 + d[z + 2] * .11; n++; } out[k] = n ? t / n : 0; m += out[k]; }
  m /= out.length; let s = 0; for (let i = 0; i < out.length; i++) { out[i] -= m; s += out[i] ** 2; } s = Math.sqrt(s / out.length) + 2; for (let i = 0; i < out.length; i++) out[i] /= s; return out;
}
export function benzer(a, b, w = 30, h = 40) { let en = -1; for (const dy of [0, -1, 1]) for (const dx of [0, -1, 1]) { let s = 0, n = 0; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { s += a[y * w + x] * b[(y + dy) * w + x + dx]; n++; } en = Math.max(en, s / n); } return en; } // 1: aynı görüntü
