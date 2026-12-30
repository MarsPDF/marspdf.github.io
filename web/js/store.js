// Telefondaki depo (IndexedDB): yapısı yapi.js'te. iPhone'un gizli sekmesi Blob saklayamaz: orada resimler bayt olarak yazılır, okunurken geri çevrilir.
import './yapi.js';
let db, blobYok = false; const open = () => db ||= DEPO.ac().then(d => { d.onversionchange = () => { d.close(); db = null; }; return d; }, e => { db = null; throw e; });
const run = async (s, mode, fn) => { const t = (await open()).transaction(s, mode), q = fn(t.objectStore(s)); return new Promise((res, rej) => { t.oncomplete = () => res(q?.result); t.onerror = t.onabort = () => rej(t.error || new Error('Cihazda yer kalmadı.')); }); };
const duz = v => v && Object.getPrototypeOf(v) === Object.prototype, blobVar = v => v instanceof Blob || (Array.isArray(v) ? v : duz(v) ? Object.values(v) : []).some(blobVar);
const paketle = async v => v instanceof Blob ? { $blob: await v.arrayBuffer(), $tur: v.type } : Array.isArray(v) ? Promise.all(v.map(paketle)) : duz(v) ? Object.fromEntries(await Promise.all(Object.entries(v).map(async ([k, x]) => [k, await paketle(x)]))) : v;
const coz = v => Array.isArray(v) ? v.map(coz) : !duz(v) ? v : v.$blob ? new Blob([v.$blob], { type: v.$tur }) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, coz(x)]));
export async function put(s, v) {
  const yaz = x => run(s, 'readwrite', o => o.put(x)); if (!blobVar(v)) return yaz(v); if (blobYok) return yaz(await paketle(v));
  try { return await yaz(v); } catch (e) { const r = await paketle(v).then(yaz).catch(() => { throw e; }); blobYok = true; return r; }
}
export const get = (s, k) => run(s, 'readonly', o => o.get(k)).then(coz);
export const all = s => run(s, 'readonly', o => o.getAll()).then(coz);
export const count = s => run(s, 'readonly', o => o.count());
export const del = (s, k) => run(s, 'readwrite', o => o.delete(k));
export const clear = s => run(s, 'readwrite', o => o.clear());
