// Telefondaki depo (IndexedDB): yapısı yapi.js'te
import './yapi.js';
let db; const open = () => db ||= DEPO.ac().then(d => { d.onversionchange = () => { d.close(); db = null; }; return d; }, e => { db = null; throw e; });
const run = async (s, mode, fn) => { const t = (await open()).transaction(s, mode), q = fn(t.objectStore(s)); return new Promise((res, rej) => { t.oncomplete = () => res(q?.result); t.onerror = t.onabort = () => rej(t.error || new Error('Cihazda yer kalmadı.')); }); };
export const put = (s, v) => run(s, 'readwrite', o => o.put(v));
export const get = (s, k) => run(s, 'readonly', o => o.get(k));
export const all = s => run(s, 'readonly', o => o.getAll());
export const count = s => run(s, 'readonly', o => o.count());
export const del = (s, k) => run(s, 'readwrite', o => o.delete(k));
export const clear = s => run(s, 'readwrite', o => o.clear());
