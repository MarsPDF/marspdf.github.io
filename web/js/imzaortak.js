// Bağlantıyla imza isteme: gönderenin programı ile imzalayanın sayfasının ortak işleri. Belge şifrelenip Google Firestore'daki geçici depoya konur. Anahtar yalnızca bağlantının # işaretinden sonrasındadır, tarayıcı orayı hiçbir sunucuya yollamaz.
// k/<oda>: p gönderenin künyesi (belge, not, doldurulacak yerler), t imzalayanın haberi. d/<belge>, d/<yanıt>: şifreli parçalar. İmzalayan belgeyi geri yollamaz, yalnızca imzasını ve yazdıklarını yollar;
// gönderenin programı bunları kendi yolladığı belgenin üstüne işler. Böylece belgenin içeriği karşı tarafta değiştirilemez.
import { WEB_URL } from './config.js';
import { B, hafta, tekrar } from './depo.js';
import { metin, cozucu, rast, hex, adres64, adres64Coz, sha, turet, kilitle, coz, kapa, ac } from './sifre.js';

const PARCA = 585 * 1024, GUN = 864e5; export const SINIR = 30 * 1048576, SURE = 30 * GUN, adres = g => new URL('../imza/#' + g, WEB_URL).href;
const hata = (m, ek) => Object.assign(new Error(m), ek);
async function uclu(n, is) { let j = 0, ilk = null; await Promise.all([0, 1, 2].map(async () => { while (j < n && !ilk) { const i = j++; try { await is(i); } catch (e) { ilk ||= e; } } })); if (ilk) throw ilk; } // aynı anda üç parça
async function koy(k, id, b, ilerle = () => {}, dur) { const n = Math.max(1, Math.ceil(b.length / PARCA)); let bitti = 0; await uclu(n, async i => { if (dur?.()) throw hata('Durduruldu.', { quit: true }); const s = await kilitle(k, b.subarray(i * PARCA, (i + 1) * PARCA), `${id}/${i}`); await tekrar(() => B.parcaYaz(id, i, s), dur); ilerle(++bitti / n); }); return n; }
async function al(k, id, n, ilerle = () => {}) { if (!/^[0-9a-f]{32}$/.test(id) || !(n > 0 && n <= 100)) throw hata('Bağlantı bozuk.', { yok: true }); const l = []; let bitti = 0; await uclu(n, async i => { const s = await tekrar(() => B.parcaOku(id, i)); if (s == null) throw hata('Belge artık depoda yok.', { yok: true }); l[i] = await coz(k, s, `${id}/${i}`); ilerle(++bitti / n); }); const o = new Uint8Array(l.reduce((t, x) => t + x.length, 0)); let y = 0; for (const x of l) { o.set(x, y); y += x.length; } return o; }

// ---------- gönderen ----------
export async function olustur(bytes, bilgi, ilerle, dur) { // bilgi: { ad, kim, kime, not, alan: [{ s, t, x, y, w, h }], alt } -> listede saklanacak kayıt
  const gizli = rast(16), { oda, k } = await turet(gizli), id = hex(rast(16)), h = hafta(), t = Date.now(), i = { g: adres64(gizli), oda, id, h, t, son: t + SURE, ozet: await sha(bytes), boy: bytes.length };
  try { await B.kayit(h, id, oda); await B.kayit(h, oda); i.n = await koy(k, id, bytes, ilerle, dur); const p = await kapa(k, { v: 1, ...bilgi, id, n: i.n, boy: i.boy, ozet: i.ozet, t, son: i.son }, oda + '/p'); if (p.length > 12000) throw hata('Mesaj ya da doldurulacak yerler çok fazla. Biraz azalt.'); await tekrar(() => B.yaz(oda, 'p', p)); } catch (e) { sil(i).catch(() => {}); throw e; } return i;
}
export async function bak(i) { // isteğin depodaki son hâli -> { d: 'bekliyor' | 'acti' | 'imza' | 'red' | 'yok', z, … }
  const v = await B.oku(i.oda); if (!v.p) return { d: 'yok' }; if (!v.t) return { d: 'bekliyor' }; const { k } = await turet(adres64Coz(i.g)); return ac(k, v.t, i.oda + '/t').catch(() => ({ d: 'bekliyor' }));
}
export async function sonuc(i, y, ilerle) { // imzalandı -> yolladığımız belgenin kendisi ve imzalayanın koydukları. Depodaki belge bizim yolladığımız değilse imza işlenmez
  const { k } = await turet(adres64Coz(i.g)), r = JSON.parse(cozucu.decode(await al(k, y.id, y.n))), bytes = await al(k, i.id, i.n, ilerle); if (await sha(bytes) !== i.ozet || r.ozet !== i.ozet) throw hata('Depodaki belge senin yolladığınla aynı değil.', { kalici: true }); return { bytes, yanit: r };
}
export const sil = (i, y) => Promise.all([B.bitir({ id: i.id, h: i.h, n: i.n }), y?.id && B.bitir({ id: y.id, h: y.h, n: y.n }), B.sil(i.oda), B.kayitSil(i.h, i.oda)]); // isteğin depodaki bütün izleri

// ---------- imzalayan ----------
export async function bul(g) { // bağlantıdaki gizli sayı -> { k, oda, o: künye, t: önceki haber } ya da kapanmışsa null
  const { oda, k } = await turet(adres64Coz(g)), v = await B.oku(oda); if (!v.p) return null; const o = await ac(k, v.p, oda + '/p'); if (Date.now() > o.son) return null; return { k, oda, o, t: v.t ? await ac(k, v.t, oda + '/t').catch(() => null) : null };
}
export async function belge(x, ilerle) { const b = await al(x.k, x.o.id, x.o.n, ilerle); if (await sha(b) !== x.o.ozet) throw hata('Belge bozuk geldi. Gönderenden yeni bağlantı iste.'); return b; }
export const haber = async (x, o) => tekrar(async () => B.yaz(x.oda, 't', await kapa(x.k, { ...o, z: Date.now() }, x.oda + '/t')));
export async function yanitla(x, yanit, ilerle) { // imza depoya, haberi odaya
  if (!(await B.oku(x.oda)).p) throw hata('Gönderen bu isteği geri çekmiş.', { yok: true }); const id = hex(rast(16)), h = hafta(); await B.kayit(h, id, x.oda); await B.kayit(h, x.oda); const n = await koy(x.k, id, metin.encode(JSON.stringify({ ...yanit, v: 1, ozet: x.o.ozet, z: Date.now() })), ilerle); await haber(x, { d: 'imza', ad: yanit.ad, id, n, h });
}
export const yanitAl = async x => JSON.parse(cozucu.decode(await al(x.k, x.t.id, x.t.n))); // daha önce gönderilmiş imza (bağlantı yeniden açılınca)
