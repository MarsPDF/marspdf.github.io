// Taramanın ağır işleri. İşçide (worker) çalışır; tarayıcı desteklemiyorsa aynı işlevler sayfada çağrılır.
import { bul, imza, benzer } from './bul.js';
import { kagit, incelt, kucult, veri, ortala, bolKitap, process, don, kimlikSayfa, netlik, yonBul, TAM, kenarEni } from './imgproc.js';
const yaz = async (c, tip = 'image/jpeg', q = .86) => { const b = c.convertToBlob ? await c.convertToBlob({ type: tip, quality: q }) : await new Promise(r => c.toBlob(r, tip, q)); if (!b) throw new Error('Resim işlenemedi'); return b; };
const ac = async (x, uzun = 3600) => { if (!(x instanceof Blob)) { const c = kucult(x, uzun); x.close?.(); return c; } let b; try { b = await createImageBitmap(x, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(x)); } catch (e) { if (typeof Image === 'undefined') throw e; b = new Image(); b.src = URL.createObjectURL(x); await b.decode(); } const c = kucult(b, uzun, b.naturalWidth || b.width, b.naturalHeight || b.height); b.close?.(); return c; };
const ORAN = { kimlik: 1.586, kart: 1.6 };
const izi = (c, q) => { const k = kucult(c, 320); return imza(veri(k), k.width, k.height, q); };
function sec(c, k, y, { tur, ipucu, iz }) { // fotoğraf çekilirken sayfa çevrildiyse ya da el titrediyse çekim anındaki görüntü daha iyidir
  const uyar = k.found && (!iz || benzer(iz, izi(c, k.corners)) > .6); let t = null; const bak = () => t ||= kagit(y, { tur, ipucu }); if (uyar) { const a = kucult(c, 1200), b = kucult(y, 1200), n = netlik(veri(a), a.width, a.height, k.corners); if (n > 260) return null; const m = netlik(veri(b), b.width, b.height, bak().corners); return t.found && n < m * .35 ? t : null; }
  return bak().found && (!iz || benzer(iz, izi(y, t.corners)) > .6) ? t : null;
}
const icerle = (q, W, H, sabit) => { // kitap sayfasının dış kenarları kıl payı içeri alınır, cilt kenarı kalır
  const P = q.map(([x, y]) => [x * W, y * H]), pay = .003 * Math.max(W, H), mx = P.reduce((a, p) => a + p[0], 0) / 4, my = P.reduce((a, p) => a + p[1], 0) / 4, k = [0, 1, 2, 3].map(i => { const a = P[i], b = P[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L; if ((mx - a[0]) * nx + (my - a[1]) * ny < 0) { nx = -nx; ny = -ny; } const s = i === sabit ? 0 : pay; return [[a[0] + nx * s, a[1] + ny * s], [b[0] + nx * s, b[1] + ny * s]]; });
  return [0, 1, 2, 3].map(i => { const [a, b] = k[(i + 3) % 4], [c, d] = k[i], z = (a[0] - b[0]) * (c[1] - d[1]) - (a[1] - b[1]) * (c[0] - d[0]); if (Math.abs(z) < 1e-6) return q[i]; const p = a[0] * b[1] - a[1] * b[0], r = c[0] * d[1] - c[1] * d[0]; return [Math.min(1, Math.max(0, (p * (c[0] - d[0]) - (a[0] - b[0]) * r) / z / W)), Math.min(1, Math.max(0, (p * (c[1] - d[1]) - (a[1] - b[1]) * r) / z / H))]; });
};

async function cikti(p, uzun) { // sayfa kaydı -> bitmiş resim
  let o; if (p.tur === 'kimlik') { const yuz = []; for (const f of [p, p.arka].filter(Boolean)) { let c = process(await ac(f.orig), { corners: f.corners, filter: p.filter, par: p.par, kon: p.kon, uzun: 1500, yuvarlak: f.found ? .055 : 0 }); c = don(c, (f.yon || 0) + (c.height > c.width * 1.1 ? 90 : 0)); yuz.push(c); } o = don(kimlikSayfa(yuz, uzun ? 300 * uzun / 3508 : 300), p.rot || 0); }
  else o = process(await ac(p.orig, p.dpi ? 1e5 : uzun ? Math.max(1400, uzun * 1.5) : 3600), { ...p, uzun: uzun || 2800 });
  return o;
}
async function bitir(p, yon) { let o = await cikti(p), rot = p.rot || 0; if (yon) { const r = yonBul(veri(o), o.width, o.height); if (r) { o = don(o, r); rot = (rot + r) % 360; } } const bw = p.mono || p.filter === 'bw', out = bw ? await yaz(o, 'image/png') : await yaz(o, 'image/jpeg', p.dpi ? .9 : .86); return { out, rot, w: o.width, h: o.height, kucuk: await yaz(kucult(o, 420), 'image/jpeg', .8) }; }

const icinde = (q, [x, y]) => { let s = 0; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], v = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); if (v) { if (s && Math.sign(v) !== s) return false; s = Math.sign(v); } } return true; }, orta = q => [0, 1].map(e => q.reduce((a, p) => a + p[e], 0) / 4);
function cevreli(d, W, H, q) { // dörtgenin içi ile dışı bütün kıyı boyunca farklı mı? Birkaç kâğıdı birden saran dörtgende kıyının yarısı masadır
  const m = orta(q), l = [], renk = ([x, y]) => { const X = Math.round(x * W), Y = Math.round(y * H); if (X < 0 || Y < 0 || X >= W || Y >= H) return null; const i = (Y * W + X) * 4; return [d[i], d[i + 1], d[i + 2]]; }, uz = ([x, y], k) => { const u = (x - m[0]) * W, v = (y - m[1]) * H, n = Math.hypot(u, v) || 1; return [x + u / n * k / W, y + v / n * k / H]; };
  for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; for (let t = .06; t < .95; t += .04) { const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], ic = renk(uz(p, -5)), dis = renk(uz(p, 5)); if (ic && dis) l.push(Math.abs(ic[0] - dis[0]) + Math.abs(ic[1] - dis[1]) + Math.abs(ic[2] - dis[2])); } }
  if (l.length < 24) return 1; const s = [...l].sort((x, y) => x - y), u = s[Math.floor(s.length * .8)]; return u < 12 ? 0 : l.filter(v => v > u * .35).length / l.length;
}
function cokKagit(c) { // masadaki kâğıtlar: en belirgini bulunur, sonra ona değmeyen en belirgini... Sıra: yukarıdan aşağı, soldan sağa
  const k = kucult(c, 360), d = veri(k), W = k.width, H = k.height, buyuk = kucult(c, 1500), bd = veri(buyuk), out = [], uygun = q => { const m = orta(q); return !out.some(o => icinde(q, o.m) || icinde(o.corners, m) || q.some(p => icinde(o.ic, p)) || o.ic.some(p => icinde(q, p))) && cevreli(d, W, H, q) > .74; };
  for (let n = 0; n < 12; n++) { const r = bul(d, W, H, { alan: .012, K: 60, uygun }); if (!r.q || r.puan < (out.length ? .5 : -.4)) break; const m = orta(r.q), i = incelt(bd, buyuk.width, buyuk.height, r.q), y = r.q.map(p => p[1]); out.push({ corners: i.q, egri: i.egri, found: true, m, ic: r.q.map(p => [m[0] + (p[0] - m[0]) * .9, m[1] + (p[1] - m[1]) * .9]), h: Math.max(...y) - Math.min(...y) }); }
  const l = out.sort((p, q) => p.m[1] - q.m[1]), sat = []; for (const o of l) { const s = sat.at(-1); if (s && o.m[1] - s[0].m[1] < s[0].h * .5) s.push(o); else sat.push([o]); } return sat.flatMap(s => s.sort((p, q) => p.m[0] - q.m[0]));
}
export const ISLER = {
  canli({ d, w, h, once, tur, ref }) { // kameradan küçük kare: belge nerede, sayfa aynı mı
    d = new Uint8ClampedArray(d); const r = bul(d, w, h, { once, oran: ORAN[tur] || 0, alan: ORAN[tur] ? .025 : .05, K: 36 }); let iz = null, ayni = 0; if (r.q && r.puan > 0) { iz = imza(d, w, h, r.q); if (ref) ayni = benzer(ref, iz); } return { q: r.q, puan: r.puan, alan: r.alan, kiyi: r.kiyi, isik: r.isik, net: r.net, iz, ayni };
  },
  async cek({ resim, yedek, iz, tur = 'belge', ipucu, filter = 'doc' }) { // çekilen fotoğraf -> bir ya da iki sayfa. yedek: çekim anındaki kamera görüntüsü, iz: o görüntüdeki sayfanın izi
    let c = await ac(resim), k = tur === 'tahta' ? null : kagit(c, { tur, ipucu }); if (yedek) { const y = await ac(yedek), t = k && sec(c, k, y, { tur, ipucu, iz }); if (t) { c = y; k = t; } } const orig = await yaz(c, 'image/jpeg', .9), W = c.width, H = c.height, ortak = { orig, tur, rot: 0, par: 0, kon: 0, duz: true }; let l;
    if (tur === 'tahta') l = [{ corners: TAM, found: true, filter: 'tahta' }]; else if (tur === 'coklu') { const L = cokKagit(c); l = (L.length ? L : [k]).map(x => ({ corners: x.corners, egri: x.egri || null, found: x.found, filter })); ortak.tur = 'belge'; }
    else { let q = k.corners;
      if (tur === 'kitap') { const Q = q.map(([x, y]) => [x * W, y * H]), u = (a, b) => Math.hypot(Q[a][0] - Q[b][0], Q[a][1] - Q[b][1]); if (u(0, 1) + u(3, 2) < (u(0, 3) + u(1, 2)) * .85) q = [q[3], q[0], q[1], q[2]]; // kitap yan duruyor
        const b = kucult(c, 1500), d = veri(b); l = bolKitap(q, W, H, ortala(c, q)).map((s, i) => { const r = k.found ? incelt(d, b.width, b.height, s, { sabit: i ? 3 : 1 }) : { q: s, egri: null }; return { corners: k.found ? icerle(r.q, W, H, i ? 3 : 1) : r.q, egri: r.egri, found: k.found, filter, cilt: i ? 3 : 1 }; }); }
      else l = [{ corners: q, egri: k.egri, found: k.found, filter: tur === 'kimlik' ? 'photo' : filter }]; }
    const kb = kucult(c, 1600), kd = veri(kb); const out = []; for (const s of l) { const p = { ...ortak, ...s }, en = tur === 'tahta' ? 0 : kenarEni(kd, kb.width, kb.height, s.corners); p.bulanik = en > 6.2; out.push(tur === 'kimlik' ? p : { ...p, ...await bitir(p, tur === 'belge' || tur === 'kitap' || tur === 'fis' || tur === 'coklu') }); } return out; // yan duran sayfa kendiliğinden çevrilir
  },
  async isle({ p, yon }) { return bitir(p, yon); },
  async onizle({ p, uzun = 1000 }) { const o = await cikti(p, uzun); return { resim: await yaz(o, 'image/jpeg', .85), w: o.width, h: o.height }; },
  async suzgecler({ p, liste, uzun = 220 }) { const c = await ac(p.orig, 700), o = []; for (const filter of liste) o.push(await yaz(process(c, { ...p, dpi: 0, filter, uzun, leke: null }), 'image/jpeg', .8)); return o; },
  async kenar({ orig, tur }) { return kagit(await ac(orig), { tur }); },
};
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { self.onmessage = async e => { const { no, is, veri: v } = e.data; try { postMessage({ no, r: await ISLER[is](v) }); } catch (x) { postMessage({ no, hata: x?.message || String(x) }); } }; postMessage({ hazir: 1 }); }
