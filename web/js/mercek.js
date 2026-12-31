// Telefonun arka kamerasını olabildiğince geniş açar. DOM kurmaz; ekranı kamera.js yapar.
// Android'de Chrome birden çok arka kamera görünce en yüksek numaralısını seçebiliyor (yakın ya da makro mercek) ve istenen boyuta uydurmak için görüntünün kenarlarını kesebiliyor.
// Ana kamera en küçük numaralı arka kameradır. 4:3 görüntü algılayıcının tamamıdır, 16:9 onun kesilmiş hâlidir.
const md = () => navigator.mediaDevices, oku = () => { try { return JSON.parse(localStorage.kamGenis || 'null') || {}; } catch { return {}; } }, sus = a => a?.getTracks().forEach(t => t.stop()), bekle = ms => new Promise(r => setTimeout(r, ms));
export async function arkalar() { // [{ id, no }] ana kamera başta. Adlar yalnızca izin verildikten sonra okunur; numarasız adlarda (iPhone) seçim tarayıcıya kalır
  return (await md().enumerateDevices()).map(d => ({ id: d.deviceId, no: d.kind === 'videoinput' ? +(/camera2?\s+(\d+),\s*facing back(?!.*infrared)/i.exec(d.label)?.[1] ?? -1) : -1 })).filter(d => d.id && d.no >= 0).sort((a, b) => a.no - b.no);
}
export const tamBoy = () => localStorage.kamBoy !== 'orta' && !(navigator.deviceMemory < 4); // sayfa kameranın görüntüsünden alınır, o yüzden telefon kaldırıyorsa algılayıcının tamamı istenir
async function iste(id, foto) { // önce kesilmemiş 4:3, olmazsa kesilmemiş başka boy, o da olmazsa ne verirse
  const [en, boy] = !foto ? [3840, 2880] : tamBoy() ? [4096, 3072] : [2560, 1920], b = { width: { ideal: en }, height: { ideal: boy } }, kim = id ? { deviceId: { exact: id } } : { facingMode: { ideal: 'environment' } }; let hata = null;
  for (const v of [{ ...(id ? kim : { facingMode: { exact: 'environment' } }), ...b, aspectRatio: { min: 1.3, max: 1.36 }, resizeMode: { exact: 'none' } }, { ...kim, ...b, resizeMode: { ideal: 'none' } }]) try { return await md().getUserMedia({ audio: false, video: v }); } catch (e) { hata = e; if (!/constrain/i.test(e?.name + (e?.message || ''))) throw e; } throw hata;
}
const boyu = async a => { const s = a.getVideoTracks()[0].getSettings?.() || {}; return Math.max(s.width || 0, s.height || 0); };
export async function arkaKamera({ foto, genis } = {}) { // foto: tarayıcı ayrıca tam boy fotoğraf çekebiliyor mu. genis: bulunmuş geniş açılı kamera istenir
  const g = oku(), sec = l => genis && l.find(m => m.id === g.id) || l[0], hangi = () => akis.getVideoTracks()[0].getSettings?.().deviceId; let l = await arkalar().catch(() => []), akis; const once = !!l.length, id = sec(l)?.id || (genis ? g.id : localStorage.kamAna) || null; // adlar henüz okunamıyorsa geçen seferki kamera
  try { akis = await iste(id, foto); } catch (e) { if (!id || /NotAllowed|Security/.test(e?.name)) throw e; akis = await iste(null, foto); }
  if (!once) { l = await arkalar().catch(() => []); const a = sec(l); if (a && a.id !== hangi()) { sus(akis); akis = await iste(a.id, foto).catch(() => iste(null, foto)); } } if (l[0]) localStorage.kamAna = l[0].id;
  if (!foto) { const n = await boyu(akis); if (n && n < 2500) { const y = await md().getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } } }).catch(() => null); if (y && await boyu(y) > n * 1.4) { sus(akis); akis = y; } else sus(y); } } // fotoğraf çekemeyen tarayıcıda görüntünün kendisi kullanılır: çok küçükse 4:3'ten vazgeçilir
  return { akis, liste: l, genisMi: !!(genis && g.id && hangi() === g.id) };
}

const N = 96; // geniş açı ararken karşılaştırılan küçük gri resmin uzun kenarı
export function gri(v, w0 = v.videoWidth || v.width, h0 = v.videoHeight || v.height) {
  const f = N / Math.max(w0, h0), w = Math.max(8, Math.round(w0 * f)), h = Math.max(8, Math.round(h0 * f)), c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(v, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, p = new Float32Array(w * h); for (let i = 0; i < p.length; i++) p[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11; return { p, w, h };
}
export function olcek(a, b) { // a: ana kameranın gördüğü, b: öbür kameranınki. { s, r } s < 1: b daha geniş, a'nın gördüğü b'nin içinde s kadar yer tutuyor. r: benzerlik
  let en = { s: 1, r: -1 }; const kucuk = (r, w, h) => { const o = new Float32Array(w * h), kx = r.w / w, ky = r.h / h; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const x0 = Math.floor(x * kx), x1 = Math.max(x0 + 1, Math.floor((x + 1) * kx)), y0 = Math.floor(y * ky), y1 = Math.max(y0 + 1, Math.floor((y + 1) * ky)); let t = 0, n = 0; for (let j = y0; j < y1 && j < r.h; j++) for (let i = x0; i < x1 && i < r.w; i++) { t += r.p[j * r.w + i]; n++; } o[y * w + x] = n ? t / n : 0; } return o; };
  const dene = (ic, dis, s) => { const w = Math.round(dis.w * s), h = Math.round(dis.h * s), t = kucuk(ic, w, h), n = t.length, m = t.reduce((q, v) => q + v, 0) / n; let ss = 0; for (let i = 0; i < n; i++) { t[i] -= m; ss += t[i] * t[i]; } if (ss < n * 4) return; const cx = (dis.w - w) / 2, cy = (dis.h - h) / 2, px = Math.min(cx, dis.w * .16), py = Math.min(cy, dis.h * .16);
    for (let y0 = Math.floor(cy - py); y0 <= cy + py; y0 += 2) for (let x0 = Math.floor(cx - px); x0 <= cx + px; x0 += 2) { let q = 0, k = 0, z = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = dis.p[(y0 + y) * dis.w + x0 + x]; q += v; k += v * v; z += v * t[y * w + x]; } const u = k - q * q / n, r = u > n ? z / Math.sqrt(ss * u) : -1; if (r > en.r) en = { s: ic === a ? s : 1 / s, r }; } };
  for (let s = .36; s <= 1.001; s += .04) { dene(a, b, s); if (s < .95) dene(b, a, s); } return en;
}
export async function genisBul(ana, liste, goster) { // öbür arka kameralar sırayla açılıp ana kameranın son görüntüsüyle (ana: gri()) karşılaştırılır; en genişi hatırlanır. goster(akis): görüntüyü videoya verir, gelince videoyu döndürür
  let en = null, emin = true; for (const m of liste.slice(1)) { let akis = null; try { akis = await iste(m.id, true); const y = akis.getVideoTracks()[0].getCapabilities?.() || {}; if ((y.width?.max || 4000) * (y.height?.max || 3000) < 3e6) continue; const v = await goster(akis); await bekle(450); const o = olcek(ana, gri(v)); if (o.r < .55) emin = false; else if (o.s < .88 && (!en || o.s < en.s)) en = { id: m.id, s: Math.max(.3, Math.round(o.s * 10) / 10) }; } catch (e) { console.warn(e); emin = false; } finally { sus(akis); await bekle(60); } }
  if (en || emin) localStorage.kamGenis = JSON.stringify(en || { yok: liste.map(m => m.id).join() }); return en;
}
export const genisVar = l => { const g = oku(); if (g.id && l.some(m => m.id === g.id)) return g; return l.length > 1 && g.yok !== l.map(m => m.id).join() ? {} : null; }; // null: bu telefonda yok, {}: henüz bakılmadı, { id, s }: bulundu
