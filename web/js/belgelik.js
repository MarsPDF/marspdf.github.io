// Telefondaki belgelik: listedeki belgeler, kapak resimleri, klasörler ve arka planda yazı tanıma sırası.
// Bilgiler 'belge', dosyaların kendisi 'icerik' deposunda durur; liste çizilirken dosyalar belleğe alınmaz.
import * as store from './store.js';
import { openBytes } from './doc.js';

export const B = { belge: [], klasor: [], degisti: () => {} };
export const bul = id => B.belge.find(b => b.id === id);
const temizAd = ad => (ad || '').replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').trim() || 'Belge';
const ozetle = async b => { try { return [...new Uint8Array(await crypto.subtle.digest('SHA-1', b))].slice(0, 10).map(x => x.toString(16).padStart(2, '0')).join(''); } catch { return null; } };
const sirala = () => B.belge.sort((a, b) => b.zaman - a.zaman);

export async function yukle() { [B.belge, B.klasor] = await Promise.all([store.all('belge'), store.all('klasor')]); sirala(); B.klasor.sort((a, b) => a.ad.localeCompare(b.ad, 'tr', { numeric: true })); }

// ---------- kapak: ilk sayfanın küçük resmi ----------
export async function kapak(bytes, en = 420, boy = 600) { // -> {n, kucuk, kilit}
  let g, kilit = false; try {
    g = openBytes(bytes); g.onPassword = () => { kilit = true; g.destroy(); }; const pdf = await g.promise, p = await pdf.getPage(1), v = p.getViewport({ scale: 1 }), vp = p.getViewport({ scale: Math.min(en / v.width, boy / v.height) }), c = document.createElement('canvas'); c.width = Math.max(1, vp.width | 0); c.height = Math.max(1, vp.height | 0);
    await p.render({ canvas: c, viewport: vp, background: '#fff' }).promise; const kucuk = await new Promise(r => c.toBlob(r, 'image/jpeg', .82)); c.width = c.height = 0; return { n: pdf.numPages, kucuk, kilit: 0 };
  } catch (e) { if (!kilit) console.warn('kapak', e); return { n: null, kucuk: null, kilit: kilit ? 1 : 0, bozuk: kilit ? 0 : 1 }; } finally { g?.destroy().catch?.(() => {}); }
}
const adres = new Map(); export function resim(b) { // kapağın adresi, aynı resim için bir kez üretilir
  if (!b.kucuk) return null; const v = adres.get(b.id); if (v?.[0] === b.kucuk) return v[1]; if (v) setTimeout(() => URL.revokeObjectURL(v[1]), 4000); const u = URL.createObjectURL(b.kucuk); adres.set(b.id, [b.kucuk, u]); return u;
}
export async function kapaklar() { // eski sürümden gelen kapaksız belgeler
  for (const b of B.belge.filter(b => !b.kucuk && !b.kilit && !b.bozuk)) { const y = await icerik(b.id).catch(() => null); if (!y) continue; await degis(b.id, await kapak(y)); }
}

// ---------- belgeler ----------
export const icerik = async id => { const x = await store.get('icerik', id); if (!x) throw new Error('Belgenin içeriği bu telefonda bulunamadı.'); return x.bytes; };
export async function ekle(ad, bytes, v = {}) { // aynı dosya ikinci kez gelirse yenisi eklenmez, eskisi öne alınır
  const oz = await ozetle(bytes), es = v.tur !== 'tarama' && !v.yeni && oz && B.belge.find(b => b.oz === oz && b.boy === bytes.length); if (es) { await degis(es.id, { zaman: Date.now() }); return { ...es, eski: true }; } delete v.yeni;
  const b = { id: Date.now() + Math.random(), ad: temizAd(ad), zaman: Date.now(), boy: bytes.length, tur: 'pdf', klasor: null, oz, ...v }; await store.put('icerik', { id: b.id, bytes }); Object.assign(b, await kapak(bytes)); await store.put('belge', b); B.belge.unshift(b); B.degisti(); return b;
}
export async function yaz(id, bytes, v = {}) { // belgenin yeni hâli
  const b = bul(id); if (!b) return null; await store.put('icerik', { id, bytes }); Object.assign(b, { boy: bytes.length, zaman: Date.now(), oz: await ozetle(bytes) }, await kapak(bytes), v); await store.put('belge', b); sirala(); B.degisti(); return b;
}
export async function degis(id, v) { const b = bul(id); if (!b) return null; Object.assign(b, v); if (v.ad) b.ad = temizAd(v.ad); await store.put('belge', b); if (v.zaman) sirala(); B.degisti(); return b; }
export async function sil(idler) { for (const id of idler) { await store.del('belge', id); await store.del('icerik', id); await store.del('sayfa', id).catch(() => {}); const v = adres.get(id); if (v) { URL.revokeObjectURL(v[1]); adres.delete(id); } } B.belge = B.belge.filter(b => !idler.includes(b.id)); B.degisti(); }

// ---------- klasörler ----------
export async function klasorEkle(ad) { const k = { id: Date.now() + Math.random(), ad: ad.trim(), zaman: Date.now() }; await store.put('klasor', k); B.klasor.push(k); B.klasor.sort((a, b) => a.ad.localeCompare(b.ad, 'tr', { numeric: true })); B.degisti(); return k; }
export async function klasorAd(id, ad) { const k = B.klasor.find(k => k.id === id); if (!k) return; k.ad = ad.trim(); await store.put('klasor', k); B.degisti(); }
export async function klasorSil(id) { for (const b of B.belge.filter(b => b.klasor === id)) await store.put('belge', Object.assign(b, { klasor: null })); await store.del('klasor', id); B.klasor = B.klasor.filter(k => k.id !== id); B.degisti(); } // içindeki belgeler silinmez
export async function tasi(idler, klasor) { for (const id of idler) { const b = bul(id); if (b) await store.put('belge', Object.assign(b, { klasor })); } B.degisti(); }

// ---------- depo ----------
export const yer = async () => { const t = B.belge.reduce((n, b) => n + (b.boy || 0) + (b.kucuk?.size || 0), 0); let kalan = null; try { const e = await navigator.storage.estimate(); kalan = e.quota - e.usage; } catch { } return { belge: t, kalan }; };
