// Taramanın ağır işleri. İşçide (worker) çalışır; tarayıcı desteklemiyorsa aynı işlevler sayfada çağrılır.
import { bul, imza, benzer } from './bul.js';
import { bulCok } from './bul-cok.js';
import { olc, TITREK } from './net-kare.js';
import { temizle, ikiRenk, bitler } from './temizle.js';
import { kagit, incelt, kucult, veri, ortala, bolKitap, process, don, kimlikSayfa, tuval, yonBilgi, TAM, kenarEni } from './imgproc.js';
const yaz = async (c, tip = 'image/jpeg', q = .86) => { const b = c.convertToBlob ? await c.convertToBlob({ type: tip, quality: q }) : await new Promise(r => c.toBlob(r, tip, q)); if (!b) throw new Error('Resim işlenemedi'); return b; };
const ac = async (x, uzun = 4200) => { if (!(x instanceof Blob)) { const c = kucult(x, uzun); x.close?.(); return c; } let b; try { b = await createImageBitmap(x, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(x)); } catch (e) { if (typeof Image === 'undefined') throw e; b = new Image(); b.src = URL.createObjectURL(x); await b.decode(); } const c = kucult(b, uzun, b.naturalWidth || b.width, b.naturalHeight || b.height); b.close?.(); return c; };
const ORAN = { kimlik: 1.586, kart: 1.6 };
const izi = (c, q) => { const k = kucult(c, 320); return imza(veri(k), k.width, k.height, q); };
const ayrinti = (c, q) => { // sayfadaki ince ayrıntı: iki kaynaktaki sayfa aynı büyüklüğe getirilip ölçülür, ışık farkı çıkarılır
  const p = process(c, { corners: q, filter: 'photo', uzun: 1700, duz: false }), f = 1700 / Math.max(p.width, p.height), t = f > 1.01 ? tuval(Math.round(p.width * f), Math.round(p.height * f)) : p; if (t !== p) { const x = t.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(p, 0, 0, t.width, t.height); }
  const o = olc(t, t.width, t.height), d = veri(kucult(p, 160)), l = []; for (let i = 0; i < d.length; i += 4) l.push(d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11); l.sort((a, b) => a - b); return { e: o.e / Math.max(20, l[l.length * .97 | 0] - l[l.length * .03 | 0]) ** 2, w: o.w };
};
const dahaIyi = (a, b) => a.e < b.e * .8 || a.w > TITREK && b.w && b.w < a.w * .75; // b, a'dan belirgin biçimde net mi
function sec(c, k, y, { tur, ipucu, iz }) { // fotoğraf çekilirken sayfa çevrildiyse ya da el oynadıysa kameranın görüntüsünden alınan en net kare daha iyidir
  const uyar = k.found && (!iz || benzer(iz, izi(c, k.corners)) > .6); let t = null; const bak = () => t ||= kagit(y, { tur, ipucu }); if (uyar) return bak().found && dahaIyi(ayrinti(c, k.corners), ayrinti(y, t.corners)) ? t : null;
  return bak().found && (!iz || benzer(iz, izi(y, t.corners)) > .6) ? t : null;
}
const icerle = (q, W, H, sabit) => { // kitap sayfasının dış kenarları kıl payı içeri alınır, cilt kenarı kalır
  const P = q.map(([x, y]) => [x * W, y * H]), pay = .003 * Math.max(W, H), mx = P.reduce((a, p) => a + p[0], 0) / 4, my = P.reduce((a, p) => a + p[1], 0) / 4, k = [0, 1, 2, 3].map(i => { const a = P[i], b = P[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L; if ((mx - a[0]) * nx + (my - a[1]) * ny < 0) { nx = -nx; ny = -ny; } const s = i === sabit ? 0 : pay; return [[a[0] + nx * s, a[1] + ny * s], [b[0] + nx * s, b[1] + ny * s]]; });
  return [0, 1, 2, 3].map(i => { const [a, b] = k[(i + 3) % 4], [c, d] = k[i], z = (a[0] - b[0]) * (c[1] - d[1]) - (a[1] - b[1]) * (c[0] - d[0]); if (Math.abs(z) < 1e-6) return q[i]; const p = a[0] * b[1] - a[1] * b[0], r = c[0] * d[1] - c[1] * d[0]; return [Math.min(1, Math.max(0, (p * (c[0] - d[0]) - (a[0] - b[0]) * r) / z / W)), Math.min(1, Math.max(0, (p * (c[1] - d[1]) - (a[1] - b[1]) * r) / z / H))]; });
};

async function cikti(p, uzun) { // sayfa kaydı -> bitmiş resim
  let o; if (p.tur === 'kimlik') { const yuz = []; for (const f of [p, p.arka].filter(Boolean)) { let c = process(await ac(f.orig), { corners: f.corners, filter: p.filter, par: p.par, kon: p.kon, uzun: 1500, yuvarlak: f.found ? .055 : 0 }); c = don(c, (f.yon || 0) + (c.height > c.width * 1.1 ? 90 : 0)); yuz.push(c); } o = don(kimlikSayfa(yuz, uzun ? 300 * uzun / 3508 : 300, p.koruma, p.filter === 'bw'), p.rot || 0); }
  else o = process(await ac(p.orig, p.dpi ? 1e5 : uzun ? Math.max(1400, uzun * 1.5) : 3600), { ...p, uzun: uzun || 2800 });
  return o;
}
async function bitir(p, yon) { let o = await cikti(p), rot = p.rot || 0, yb = null; if (yon) { yb = yonBilgi(veri(o), o.width, o.height); if (yb.r) { o = don(o, yb.r); rot = (rot + yb.r) % 360; } } const bw = p.mono || p.filter === 'bw', out = bw ? await yaz(o, 'image/png') : await yaz(o, 'image/jpeg', p.dpi ? .9 : .86); return { out, rot, w: o.width, h: o.height, kucuk: await yaz(kucult(o, 420), 'image/jpeg', .8), ...(p.cok ? { yon: yb } : {}) }; }

const orta = q => [0, 1].map(e => q.reduce((a, p) => a + p[e], 0) / 4);
function cokKagit(c, ipucu) { // masadaki kâğıtlar, birbirine değseler de ayrı ayrı; sonra her birinin kenarı büyük resimde inceltilir
  const k = kucult(c, 360), r = bulCok(veri(k), k.width, k.height, { once: ipucu }), b = r.l.length ? kucult(c, 1500) : null, d = b && veri(b); return r.l.map(({ q }) => { const i = incelt(d, b.width, b.height, q), mx = orta(i.q); return { corners: i.q.map(([x, y]) => [x + (mx[0] - x) * .004, y + (mx[1] - y) * .004]), egri: i.egri, found: true }; });
}
async function cokDuzen(l, W, H) { // hepsi aynı yöne bakar: yönünden emin olunamayan sayfa çoğunluğa uyar. Sıra, sayfalar doğru çevrildiğinde soldan sağa, yukarıdan aşağı
  const say = r => l.filter(p => p.rot === r).length, y = say(90) > say(270) ? 90 : say(270) > say(90) ? 270 : 0, yatik = p => { const u = (a, b) => Math.hypot((p.corners[a][0] - p.corners[b][0]) * W, (p.corners[a][1] - p.corners[b][1]) * H); return u(0, 1) + u(3, 2) > u(0, 3) + u(1, 2); }, or = l.find(p => p.rot === y);
  if (y) for (const [i, p] of l.entries()) if (!p.rot && (p.yon.n < 40 || p.yon.yatay < -.3) && yatik(p) === yatik(or)) l[i] = { ...p, ...await bitir({ ...p, rot: y }) };
  const don = ([a, b]) => { a *= W; b *= H; return y === 90 ? [-b, a] : y === 270 ? [b, -a] : [a, b]; }, sat = []; for (const a of l.map(({ yon, ...p }) => { const P = p.corners.map(don), m = orta(P), k = P.map(q => q[1]); return { p, x: m[0], y: m[1], h: Math.max(...k) - Math.min(...k) }; }).sort((a, b) => a.y - b.y)) { const s = sat.at(-1); if (s && a.y - s[0].y < Math.min(a.h, s[0].h) * .5) s.push(a); else sat.push([a]); } return sat.flatMap(s => s.sort((a, b) => a.x - b.x)).map(a => a.p);
}
export const ISLER = {
  canli({ d, w, h, once, tur, ref }) { // kameradan küçük kare: belge nerede, sayfa aynı mı
    d = new Uint8ClampedArray(d); const r = bul(d, w, h, { once, oran: ORAN[tur] || 0, alan: ORAN[tur] ? .025 : .05, K: 36 }); let iz = null, ayni = 0; if (r.q && r.puan > 0) { iz = imza(d, w, h, r.q); if (ref) ayni = benzer(ref, iz); } return { q: r.q, puan: r.puan, alan: r.alan, kiyi: r.kiyi, isik: r.isik, net: r.net, iz, ayni };
  },
  canliCok({ d, w, h, once }) { // birden çok kâğıt: çekmeden önce hangi kâğıtların ayrı ayrı bulunduğu ekranda görünsün
    const r = bulCok(new Uint8ClampedArray(d), w, h, { once }); return { l: r.l.map(x => x.q), isik: r.isik };
  },
  async cek({ resim, yedek, iz, tur = 'belge', ipucu, filter = 'doc' }) { // çekilen fotoğraf -> bir ya da iki sayfa. yedek: çekim anındaki kamera görüntüsü, iz: o görüntüdeki sayfanın izi
    let c = await ac(resim), L = tur === 'coklu' ? cokKagit(c, ipucu) : null; if (L && yedek) { const y = await ac(yedek), M = cokKagit(y, ipucu); if (M.length > L.length || L.length && M.length === L.length && L.slice(0, 2).every((s, i) => dahaIyi(ayrinti(c, s.corners), ayrinti(y, M[i].corners)))) { c = y; L = M; } } let k = tur === 'tahta' || L?.length ? null : kagit(c, { tur, ipucu: L ? null : ipucu }); if (yedek && !L) { const y = await ac(yedek), t = k && sec(c, k, y, { tur, ipucu, iz }); if (t) { c = y; k = t; } } const orig = await yaz(c, 'image/jpeg', .9), W = c.width, H = c.height, ortak = { orig, tur, rot: 0, par: 0, kon: 0, duz: true }; let l;
    if (tur === 'tahta') l = [{ corners: TAM, found: true, filter: 'tahta' }]; else if (L) { l = (L.length ? L : [k]).map(x => ({ corners: x.corners, egri: x.egri || null, found: x.found, filter })); ortak.tur = 'belge'; }
    else { let q = k.corners;
      if (tur === 'kitap') { const Q = q.map(([x, y]) => [x * W, y * H]), u = (a, b) => Math.hypot(Q[a][0] - Q[b][0], Q[a][1] - Q[b][1]); if (u(0, 1) + u(3, 2) < (u(0, 3) + u(1, 2)) * .85) q = [q[3], q[0], q[1], q[2]]; // kitap yan duruyor
        const b = kucult(c, 1500), d = veri(b); l = bolKitap(q, W, H, ortala(c, q)).map((s, i) => { const r = k.found ? incelt(d, b.width, b.height, s, { sabit: i ? 3 : 1 }) : { q: s, egri: null }; return { corners: k.found ? icerle(r.q, W, H, i ? 3 : 1) : r.q, egri: r.egri, found: k.found, filter, cilt: i ? 3 : 1 }; }); }
      else l = [{ corners: q, egri: k.egri, found: k.found, filter: tur === 'kimlik' ? 'photo' : filter }]; }
    const kb = kucult(c, 1600), kd = veri(kb); const out = []; for (const s of l) { const p = { ...ortak, ...s }, en = tur === 'tahta' ? 0 : kenarEni(kd, kb.width, kb.height, s.corners), boy = Math.max(...s.corners.map(([x, y], i) => { const [a, b] = s.corners[(i + 1) % 4]; return Math.hypot((a - x) * W, (b - y) * H); })), kw = tur === 'tahta' ? 0 : olc(c, W, H, [s.corners]).w; p.bulanik = en > 6.2 || kw > TITREK && kw > boy * .001; /* odak dışı ya da elin oynadığı sayfa */ out.push(tur === 'kimlik' ? p : { ...p, ...await bitir(L ? { ...p, cok: 1 } : p, tur === 'belge' || tur === 'kitap' || tur === 'fis' || !!L) }); } return L ? cokDuzen(out, W, H) : out; // yan duran sayfa kendiliğinden çevrilir
  },
  async isle({ p, yon }) { return bitir(p, yon); },
  async onizle({ p, uzun = 1000 }) { const o = await cikti(p, uzun); return { resim: await yaz(o, 'image/jpeg', .85), w: o.width, h: o.height, kutu: o.kutu }; },
  async suzgecler({ p, liste, uzun = 220 }) { const c = await ac(p.orig, 700), o = []; for (const filter of liste) o.push(await yaz(process(c, { ...p, dpi: 0, filter, uzun, leke: null }), 'image/jpeg', .8)); return o; },
  async kenar({ orig, tur }) { return kagit(await ac(orig), { tur }); },
  async temizle({ resim, dpi, uzun, ikili = uzun, ayar, bak }) { // taranmış PDF sayfası -> temiz resim. Siyah beyaz sayfa nokta başına tek bit olarak döner: dosya küçük, yazı keskin
    const en = resim.width, iki = ikiRenk(resim), bw = iki || ayar.gorunum === 'bw'; let c = await ac(resim, iki ? ikili : uzun), z = dpi * c.width / en; if (bw && !iki && !bak && z < 260) { const f = 300 / z, b = tuval(Math.round(c.width * f), Math.round(c.height * f)), x = b.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, b.width, b.height); c = b; z *= f; }
    const r = temizle(c, { ...ayar, gorunum: bw ? 'bw' : ayar.gorunum, dpi: z }), o = { deg: r.deg, leke: r.leke, kara: r.kara, w: r.c.width, h: r.c.height }; return bw && !bak ? { ...o, bit: bitler(r.c) } : { ...o, resim: await yaz(r.c, 'image/jpeg', bak ? .92 : .84) };
  },
};
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { self.onmessage = async e => { const { no, is, veri: v } = e.data; try { postMessage({ no, r: await ISLER[is](v) }); } catch (x) { postMessage({ no, hata: x?.message || String(x) }); } }; postMessage({ hazir: 1 }); }
