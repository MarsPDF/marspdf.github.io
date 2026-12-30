// Telefonda yarım kalan taramalar ve gönderilmeyi bekleyen dosyalar (IndexedDB)
let db; const open = () => db ||= new Promise((res, rej) => { const r = indexedDB.open('marspdf', 3); r.onupgradeneeded = () => { const d = r.result, have = d.objectStoreNames; if (!have.contains('scan')) d.createObjectStore('scan', { keyPath: 'id' }); if (!have.contains('queue')) d.createObjectStore('queue', { keyPath: 'id' }); if (!have.contains('shared')) d.createObjectStore('shared', { autoIncrement: true }); if (!have.contains('rec')) d.createObjectStore('rec', { keyPath: 'id' }); if (!have.contains('sayfa')) d.createObjectStore('sayfa', { keyPath: 'id' }); }; r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); db = null; }; res(r.result); }; r.onerror = () => rej(r.error); });
const run = async (s, mode, fn) => { const t = (await open()).transaction(s, mode), q = fn(t.objectStore(s)); return new Promise((res, rej) => { t.oncomplete = () => res(q?.result); t.onerror = t.onabort = () => rej(t.error || new Error('Cihazda yer kalmadı.')); }); };
export const put = (s, v) => run(s, 'readwrite', o => o.put(v));
export const get = (s, k) => run(s, 'readonly', o => o.get(k));
export const all = s => run(s, 'readonly', o => o.getAll());
export const del = (s, k) => run(s, 'readwrite', o => o.delete(k));
export const clear = s => run(s, 'readwrite', o => o.clear());
