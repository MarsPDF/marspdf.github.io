// Telefondaki belgelerin içinde arama: her belgenin yazısı bir kez çıkarılır ve telefonda saklanır, arama oradan yapılır. İnternet gerekmez.
import * as store from './store.js';
import { openBytes } from './doc.js';
import { B, bul, icerik, degis } from './belgelik.js';
import { katla, adOner, sayfaSatir } from './adoner.js';
import { sonTarihler } from './sontarih.js';

const SURUM = 1, SAYFA = 400, bellek = new Map(); let yuklendi = null, isler = null, kalan = 0, haber = new Set(); export const OTOAD = /^(?:Tarama|Kimlik|Kitap|Kartvizit|Tahta|Fiş|Belge)(?: (?:\d\d\.\d\d\.\d{4}(?: \d\d\.\d\d)?|\d{1,2} \p{L}{3} \d{4}))?(?: \(\d+\))?$/u; // kendiliğinden verilen tarama adı
export const bekleyen = () => kalan;
const guncel = b => { const y = bellek.get(b.id); return y && y.v === SURUM && y.oz === b.oz; };
const yukle = () => yuklendi ||= store.all('yazi').then(l => { for (const y of l) if (bul(y.id)) bellek.set(y.id, y); else if (!B.cop.some(b => b.id === y.id)) store.del('yazi', y.id).catch(() => {}); }).catch(e => { console.warn('yazı dizini', e); });
async function cikar(b) { // bir belgenin yazısı -> {s: [sayfa yazıları], oneri, son: en önemli ileri tarih}
  let g; try { g = openBytes(await icerik(b.id)); let kilit = false; g.onPassword = () => { kilit = true; g.destroy(); }; const pdf = await g.promise.catch(e => { if (kilit) return null; throw e; }); if (!pdf) return { s: [] }; const s = [], L = []; let oneri = null; for (let i = 1; i <= Math.min(SAYFA, pdf.numPages); i++) { const p = await pdf.getPage(i), y = await sayfaSatir(p); if (i === 1) oneri = adOner(y.satir); if (i <= 40) L.push(y.satir); s.push(y.metin); p.cleanup(); if (i % 8 === 0) await new Promise(r => setTimeout(r, 0)); } const t = sonTarihler(L).son[0]; return { s, oneri, son: t && t.puan >= 7 ? { y: t.y, a: t.a, g: t.g, s: t.s, ne: t.ne } : null }; } finally { g?.destroy().catch?.(() => {}); }
}
export function dizinle(f) { // yazısı alınmamış ya da değişmiş belgeler, sırayla. f: her belgeden sonra
  if (f) haber.add(f); return isler ||= (async () => { await yukle(); for (;;) { const l = B.belge.filter(b => !guncel(b) && !b.kilit && !b.bozuk && !b.oku); kalan = l.length; const b = l[0]; if (!b) break; let y = { s: [] }; try { y = await cikar(b); } catch (e) { console.warn('belgenin yazısı alınamadı', b.ad, e.message); } const k = { id: b.id, oz: b.oz, v: SURUM, s: y.s }; bellek.set(b.id, k); await store.put('yazi', k).catch(() => {}); const x = bul(b.id); if (x && ((y.oneri || null) !== (x.oneri || null) || JSON.stringify(y.son || null) !== JSON.stringify(x.son || null))) await degis(b.id, { oneri: y.oneri || null, son: y.son || null }); for (const f of haber) f(b, y); } })().catch(e => console.warn('dizin', e)).finally(() => { isler = null; kalan = 0; });
}
export async function ara(q) { // -> Map(belge kimliği -> {s: sayfa (0'dan), once, es, sonra, kac})
  await yukle(); const soz = katla(q.trim()).split(/\s+/).filter(Boolean), tam = soz.join(' '), out = new Map(); if (!soz.length || tam.length < 2) return out;
  for (const b of B.belge) { const y = bellek.get(b.id); if (!y?.s.length) continue; const k = y.k ||= y.s.map(katla); let s = k.findIndex(t => t.includes(tam)), ne = tam; if (s < 0) { if (!soz.every(w => k.some(t => t.includes(w)))) continue; s = k.findIndex(t => soz.every(w => t.includes(w))); ne = soz.slice().sort((a, c) => c.length - a.length)[0]; if (s < 0) s = k.findIndex(t => t.includes(ne)); }
    const i = k[s].indexOf(ne), t = y.s[s], bas = Math.max(0, i - 34), a = bas ? t.indexOf(' ', bas) + 1 : 0, son = Math.min(t.length, i + ne.length + 70); let kac = 0; for (const x of k) for (let j = x.indexOf(ne); j >= 0 && kac < 99; j = x.indexOf(ne, j + ne.length)) kac++; const o = a > 0 && a <= i ? a : bas; out.set(b.id, { s, once: (o ? '…' : '') + t.slice(o, i), es: t.slice(i, i + ne.length), sonra: t.slice(i + ne.length, son) + (son < t.length ? '…' : ''), kac }); }
  return out;
}
export const metni = async id => { await yukle(); return bellek.get(id)?.s || null; };
