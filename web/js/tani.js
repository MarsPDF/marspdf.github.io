// Yazı tanıma motoru: işçileri yönetir, sayfanın yönünü ve eğimini bulur, satırları okutur
const cekirdek = () => navigator.hardwareConcurrency || 4, dar = () => matchMedia('(pointer:coarse)').matches;
export const DILLER = { tur: 'çÇğĞıİöÖşŞüÜâÂîÎûÛ', eng: '', deu: 'äÄöÖüÜß', fra: 'àÀâÂæÆçÇéÉèÈêÊëËîÎïÏôÔœŒùÙûÛüÜÿŸ', spa: 'áÁéÉíÍñÑóÓúÚüÜ¿¡', ita: 'àÀèÈéÉìÌîÎòÒùÙ' };
const ORTAK = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 !"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~£§©®°±²³·»«½¼¾€₺™–—‘’“”•…‰←↑→↓≤≥≠≈×÷√Ω■□▪▫▲►▼○●★☆☐☑☒✓✔✘';
export const bilir = lang => lang.split('+').every(l => l in DILLER), harfleri = lang => ORTAK + lang.split('+').map(l => DILLER[l] || '').join('');
const SOZLUK = ['tur', 'eng', 'deu', 'fra', 'spa', 'ita'];
export const dosyalar = (lang = 'tur+eng') => ['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort.wasm.gz', 'bul.gz', 'oku.gz', ...SOZLUK.filter(l => lang.split('+').includes(l)).map(l => `soz-${l}.gz`)].map(f => new URL('../vendor/tani/' + f, import.meta.url).href);
export function uygun() { try { return typeof DecompressionStream !== 'undefined' && WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch { return false; } }
function isci() {
  const w = new Worker(new URL('./tani-is.js', import.meta.url), { type: 'module' }), bek = new Map(); let no = 0, bitti = null; const son = m => { bitti = m; for (const [, j] of bek.values()) j(new Error(m)); bek.clear(); };
  w.onmessage = ({ data }) => { const b = bek.get(data.no); bek.delete(data.no); if (b) data.hata ? b[1](new Error(data.hata)) : b[0](data.r); }; w.onerror = e => { e.preventDefault?.(); son('Yazı tanıma açılamadı: ' + (e.message || 'dosya eksik')); };
  return { is: (is, v, ak = []) => bitti ? Promise.reject(new Error(bitti)) : new Promise((r, j) => { bek.set(++no, [r, j]); w.postMessage({ no, is, v }, ak); }), kapat() { son('kapandı'); w.terminate(); } };
}
export async function motor(lang = 'tur+eng', n = 0, sayfaSayisi = 1) { // n işçi; tek sayfada satırlar işçilere bölünür, çok sayfada her sayfa bir işçiye düşer
  n ||= Math.max(1, Math.min(dar() ? 2 : 4, cekirdek() - 1)); const hepsi = Array.from({ length: n }, isci), bos = [...hepsi], bek = [], harf = harfleri(lang), soz = lang.split('+').filter(l => SOZLUK.includes(l)); await hepsi[0].is('hazirla', { ne: ['bul', 'oku'] }); if (n > 1) hepsi.slice(1).forEach(w => w.is('hazirla', { ne: ['oku'] }).catch(() => {}));
  const al = () => new Promise(r => { bek.push(r); dagit(); }), dagit = () => { while (bek.length && bos.length) bek.shift()(bos.pop()); }, ver = w => { bos.push(w); dagit(); };
  return {
    lang, n, kapat: () => hepsi.forEach(w => w.kapat()),
    async sayfa(c, is) { // is(s): s.bul(ayar), s.oku(dörtgenler, sade)
      const k = sayfaSayisi > 1 ? 1 : n, ws = []; for (let i = 0; i < k; i++) ws.push(await al());
      try { const im = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height); await Promise.all(ws.map((w, i) => { const d = i < ws.length - 1 ? im.data.slice().buffer : im.data.buffer; return w.is('sayfa', { d, w: c.width, h: c.height }, [d]); }));
        return await is({ bul: a => ws[0].is('bul', a || {}), async oku(q, sade = false) { if (!q.length) return []; const N = ws.length, en = q.map((o, i) => [i, Math.hypot(o[1][0] - o[0][0], o[1][1] - o[0][1]) / Math.max(1, Math.hypot(o[3][0] - o[0][0], o[3][1] - o[0][1]))]).sort((a, b) => b[1] - a[1]), pay = Array.from({ length: N }, () => ({ l: [], y: 0 })); for (const [i, e] of en) { const p = pay.reduce((a, b) => b.y < a.y ? b : a); p.l.push(i); p.y += Math.max(2, e); } const out = Array(q.length); await Promise.all(pay.map(async (p, i) => { if (!p.l.length) return; (await ws[i].is('oku', { q: p.l.map(j => q[j]), harfler: harf, soz, sade })).forEach((r, j) => { out[p.l[j]] = r; }); })); return out; } }); } finally { ws.forEach(ver); }
    }
  };
}

// ---------- sayfa ----------
const boy = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), ortanca = l => { if (!l.length) return null; const s = [...l].sort((a, b) => a[0] - b[0]), t = s.reduce((n, q) => n + q[1], 0); let n = 0; for (const q of s) if ((n += q[1]) >= t / 2) return q[0]; return s.at(-1)[0]; };
const cevir = (q, r) => r === 90 ? [q[3], q[0], q[1], q[2]] : r === 180 ? [q[2], q[3], q[0], q[1]] : r === 270 ? [q[1], q[2], q[3], q[0]] : q, deger = l => l.reduce((n, o) => n + o.p * o.p * Math.min(12, o.t.replace(/[^\p{L}\d]/gu, '').length), 0);
export async function dizi(s, { don = true } = {}) { // sayfanın yönü, eğimi ve satırları -> {rot, deg, l: [{q, t, p, s, yan}]}; q'lar verilen görüntünün noktaları
  const K = await s.bul(), en = q => boy(q[0], q[1]), yuk = q => boy(q[0], q[3]), dik = K.filter(o => yuk(o.q) > 1.5 * en(o.q)), yat = K.filter(o => yuk(o.q) <= 1.5 * en(o.q)), uzun = (l, f) => l.reduce((n, o) => n + f(o.q), 0), yan = uzun(dik, yuk) > uzun(yat.filter(o => en(o.q) > 1.5 * yuk(o.q)), en); let rot = 0;
  const dene = async (l, r) => { const o = await s.oku(l.map(o => cevir(o.q, r)), true); return deger(o); }, sec = l => l.map(o => [o, Math.max(en(o.q), yuk(o.q)) / Math.max(1, Math.min(en(o.q), yuk(o.q)))]).filter(o => o[1] > 1.8).sort((a, b) => (b[1] < 14) - (a[1] < 14) || b[1] - a[1]).slice(0, 10).map(o => o[0]);
  if (don && yan) { const l = sec(dik); if (l.length) { const a = await dene(l, 90), b = await dene(l, 270); rot = a >= b ? 90 : 270; } } else if (don && yat.length > 1) { const l = sec(yat); if (l.length) { const a = await dene(l, 0), t = l.length; if (a < 4.2 * t) { const b = await dene(l, 180); if (b > 1.25 * a) rot = 180; } } }
  const asil = yan && rot ? dik : yat, ote = yan && rot ? yat.filter(o => en(o.q) > 1.5 * yuk(o.q)) : dik.filter(o => yuk(o.q) > 2.2 * en(o.q)), tek = yan && rot ? yat.filter(o => en(o.q) <= 1.5 * yuk(o.q)) : dik.filter(o => yuk(o.q) <= 2.2 * en(o.q)), L = [...asil, ...tek].map(o => ({ q: cevir(o.q, rot), kp: o.p })), Y = ote.map(o => ({ q: o.q, kp: o.p })); (await s.oku(L.map(o => o.q))).forEach((r, i) => Object.assign(L[i], r));
  if (Y.length) { const [r1, r2] = yan && rot ? [rot + 90, rot + 270].map(v => v % 360) : [90, 270], a = await s.oku(Y.map(o => cevir(o.q, r1))), b = await s.oku(Y.map(o => cevir(o.q, r2))), ilk = deger(a) >= deger(b); Y.forEach((o, i) => { const f = v => v.p * v.p * Math.min(6, v.t.length), bir = Math.abs(f(a[i]) - f(b[i])) < .35 * Math.max(f(a[i]), f(b[i])) ? ilk : f(a[i]) > f(b[i]), r = bir ? r1 : r2; Object.assign(o, bir ? a[i] : b[i]); o.q = cevir(o.q, r); o.yan = (r - rot + 360) % 360; }); }
  const deg = ortanca(L.filter(o => o.p > .5 && en(o.q) > 4 * yuk(o.q)).map(o => { const g = Math.atan2(o.q[1][1] - o.q[0][1], o.q[1][0] - o.q[0][0]) * 180 / Math.PI; return [((g + rot + 540) % 360) - 180, en(o.q)]; })); return { rot, deg, n: L.length, l: [...L, ...Y].filter(o => o.t) };
}
