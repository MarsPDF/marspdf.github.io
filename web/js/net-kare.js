// Elde tutulan telefonda karelerin netliği birbirini tutmaz: el titrer, mercek netlik arar. Sayfa sabit dururken ve düğmeye basılınca
// art arda gelen karelerdeki yazı bire bir ölçekte ölçülür, en keskin kare alınır. Ayrıca fotoğraf çektirmek yerine bu yapılır: o sırada geçen sürede el oynuyor.
const P = 224, YER = [[], [[.24, .16], [.76, .16], [.5, .34], [.24, .5], [.76, .5], [.5, .66], [.24, .84], [.76, .84]], [[.3, .3], [.7, .3], [.3, .7], [.7, .7]], [[.32, .5], [.68, .3], [.68, .7]], [[.5, .3], [.5, .7]]], ORTA = [[.14, .14], [.86, .14], [.86, .86], [.14, .86]];
export const NET = 1.9, TITREK = 2.7; // çizgi kenarı kaç noktada geçiyor: bunun altı net, üstü titrek
let c = null, x = null; const gen = new Float32Array(4096);
export function olc(k, W, H, alan) { // k: video, resim ya da tuval; alan: sayfaların köşeleri (0..1) -> { e: keskinlik (aynı sayfanın karelerini karşılaştırmak için), w: kenar eni (yazı yoksa 0) }
  // El bir yöne kayınca yalnızca öbür yöndeki çizgiler keskin kalır; o yüzden iki yön ayrı ölçülür, kötü olanı sayılır
  const A = (alan?.length ? alan : [ORTA]).slice(0, 4), l = A.flatMap(q => YER[A.length].map(([u, v]) => [0, 1].map(e => (q[0][e] * (1 - u) + q[1][e] * u) * (1 - v) + (q[3][e] * (1 - u) + q[2][e] * u) * v))), n = l.length, p = Math.min(P, W, H), w = p * 4, w4 = w * 4;
  if (!c) { c = typeof document === 'undefined' ? new OffscreenCanvas(w, p * 2) : document.createElement('canvas'); x = c.getContext('2d', { willReadFrequently: true }); } if (c.width !== w || c.height !== p * 2) { c.width = w; c.height = p * 2; }
  l.forEach(([u, v], i) => x.drawImage(k, Math.round(Math.min(W - p, Math.max(0, u * W - p / 2))), Math.round(Math.min(H - p, Math.max(0, v * H - p / 2))), p, p, i % 4 * p, (i >> 2) * p, p, p));
  const d = x.getImageData(0, 0, w, Math.ceil(n / 4) * p).data; let t = 0; const enler = [[], []];
  for (let i = 0; i < n; i++) { const bas = ((i >> 2) * p * w + i % 4 * p) * 4 + 1; let a = 0, b = 0;
    for (let y = 1; y < p - 1; y++) { let j = bas + y * w4 + 4; for (let s = 1; s < p - 1; s++, j += 4) { const g = d[j + 4] * 2 + d[j + 4 - w4] + d[j + 4 + w4] - d[j - 4] * 2 - d[j - 4 - w4] - d[j - 4 + w4], h = d[j + w4] * 2 + d[j + w4 - 4] + d[j + w4 + 4] - d[j - w4] * 2 - d[j - w4 - 4] - d[j - w4 + 4]; a += g * g; b += h * h; } } t += 2 * a * b / (a + b + 1);
    for (const [e, ad, yan] of [[enler[0], 4, w4], [enler[1], w4, 4]]) for (let s = 1; s < p - 1; s += 3) { const o = bas + s * yan; let once = 0; for (let m = 0; m < p; m++) { const j = o + m * ad; gen[m] = (d[j - yan] + 2 * d[j] + d[j + yan]) / 4; }
      for (let m = 1; m < p; m++) { const yon = Math.sign(gen[m] - gen[m - 1]); if (!yon) { once = m; continue; } once = m - 1; while (m < p && (gen[m] - gen[m - 1]) * yon > .8) m++; const son = m - 1, y = Math.abs(gen[son] - gen[once]); if (y >= 40) { let f = once, g = son; while (Math.abs(gen[f + 1] - gen[once]) < y * .15) f++; while (Math.abs(gen[son] - gen[g - 1]) < y * .15) g--; const u = f + (y * .15 - Math.abs(gen[f] - gen[once])) / (Math.abs(gen[f + 1] - gen[f]) || 1), z = g - (y * .15 - Math.abs(gen[son] - gen[g])) / (Math.abs(gen[g] - gen[g - 1]) || 1); e.push(Math.max(0, z - u)); } if (m > son + 1) m = son + 1; } } }
  const orta = e => e.length < 24 ? 0 : e.sort((a, b) => a - b)[e.length * .3 | 0]; return { e: t / n / (p * p), w: Math.max(orta(enler[0]), orta(enler[1])) };
}
const kare = v => new Promise(r => { const t = setTimeout(r, 140); v.requestVideoFrameCallback ? v.requestVideoFrameCallback(() => { clearTimeout(t); r(); }) : requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); r(); })); });
export async function enNet(v, al, { ilk = null, alan, sure = 450, uzat = 800, dur, titrek } = {}) { // al(): videonun o anki karesi. ilk: sayfa sabit dururken saklanan { resim, e, w }. Hepsi titrekse biraz daha beklenir
  let en = ilk; const t0 = performance.now(), gec = () => performance.now() - t0;
  for (let n = 0; !dur?.() && (n < 2 || gec() < sure || en.w > TITREK && gec() < sure + uzat); n++) { if (n >= 2 && en.w && en.w <= NET && (ilk || n >= 3)) break; if (n > 3 && gec() > sure) titrek?.(); await kare(v); if (!v.videoWidth || dur?.()) break; const o = olc(v, v.videoWidth, v.videoHeight, alan); if (!en || o.e > en.e) { const r = await al(); en?.resim.close?.(); en = { resim: r, ...o }; } } return en;
}
