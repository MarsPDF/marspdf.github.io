// Telefondaki depo (IndexedDB): yapısı yapi.js'te. iPhone'un gizli sekmesi Blob saklayamaz: orada resimler bayt olarak yazılır, okunurken geri çevrilir.
import './yapi.js';
let db, blobYok = false; const open = () => db ||= DEPO.ac().then(d => { d.onversionchange = () => { d.close(); db = null; }; return d; }, e => { db = null; throw e; });
const run = async (s, mode, fn) => { const t = (await open()).transaction(s, mode), q = fn(t.objectStore(s)); return new Promise((res, rej) => { t.oncomplete = () => res(q?.result); t.onerror = t.onabort = () => rej(t.error || new Error('Cihazda yer kalmadı.')); }); };
const duz = v => v && Object.getPrototypeOf(v) === Object.prototype, blobVar = v => v instanceof Blob || (Array.isArray(v) ? v : duz(v) ? Object.values(v) : []).some(blobVar);
const paketle = async v => v instanceof Blob ? { $blob: await v.arrayBuffer(), $tur: v.type } : Array.isArray(v) ? Promise.all(v.map(paketle)) : duz(v) ? Object.fromEntries(await Promise.all(Object.entries(v).map(async ([k, x]) => [k, await paketle(x)]))) : v;
const coz = v => Array.isArray(v) ? v.map(coz) : !duz(v) ? v : v.$blob ? new Blob([v.$blob], { type: v.$tur }) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, coz(x)]));
// Uygulama kilidi açıksa kayıtlar şifreli durur: {id, $s: {iv, y}}. Anahtarı kilit.js verir, 'shared' deposuna sw.js yazdığı için o açık kalır (uygulama açılınca alınıp silinir)
let anahtar = null, sifrele = false; export const KILITLI = ['belge', 'icerik', 'sayfa', 'yazi', 'klasor', 'scan', 'rec']; export const kilitle = (k, yaz = !!k) => { anahtar = k; sifrele = yaz; };
const TIP = { Uint8Array, Uint8ClampedArray, Uint16Array, Uint32Array, Int8Array, Int16Array, Int32Array, Float32Array, Float64Array }, duzle = async v => { // nesne -> tek bayt dizisi: uzunluk, JSON, ikili parçalar
  const P = []; let n = 0; const ikili = (b, t) => { P.push(b); n += b.length; return { $b: [n - b.length, b.length, t] }; }, yur = async x => x instanceof Blob ? { $f: ikili(new Uint8Array(await x.arrayBuffer()), 'Blob'), t: x.type } : x instanceof ArrayBuffer ? ikili(new Uint8Array(x), 'ArrayBuffer') : ArrayBuffer.isView(x) ? ikili(new Uint8Array(x.buffer, x.byteOffset, x.byteLength), x.constructor.name) : x instanceof Map ? { $m: await yur([...x]) } : x instanceof Set ? { $k: await yur([...x]) } : x instanceof Date ? { $d: +x } : Array.isArray(x) ? Promise.all(x.map(yur)) : x && typeof x === 'object' ? { $o: Object.fromEntries(await Promise.all(Object.entries(x).filter(e => e[1] !== undefined).map(async ([k, y]) => [k, await yur(y)]))) } : x === undefined ? null : typeof x === 'number' && !Number.isFinite(x) ? { $n: String(x) } : x;
  const j = new TextEncoder().encode(JSON.stringify(await yur(v))), y = new Uint8Array(4 + j.length + n); new DataView(y.buffer).setUint32(0, j.length); y.set(j, 4); let o = 4 + j.length; for (const b of P) { y.set(b, o); o += b.length; } return y; };
const dizgi = y => { const n = new DataView(y.buffer, y.byteOffset).getUint32(0), g = 4 + n, al = ([o, l, t]) => { const b = y.slice(g + o, g + o + l); return t === 'ArrayBuffer' || t === 'Blob' ? b.buffer : new TIP[t](b.buffer); }, yur = x => Array.isArray(x) ? x.map(yur) : !x || typeof x !== 'object' ? x : x.$b ? al(x.$b) : x.$f ? new Blob([al(x.$f.$b)], { type: x.t }) : x.$m ? new Map(yur(x.$m)) : x.$k ? new Set(yur(x.$k)) : '$d' in x ? new Date(x.$d) : x.$n ? Number(x.$n) : Object.fromEntries(Object.entries(x.$o).map(([k, v]) => [k, yur(v)])); return yur(JSON.parse(new TextDecoder().decode(y.subarray(4, g)))); };
const kapa = async v => { const iv = crypto.getRandomValues(new Uint8Array(12)); return { id: v.id, $s: { iv, y: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, anahtar, await duzle(v)) } }; }, ac = async v => { if (!v?.$s) return coz(v); if (!anahtar) throw new Error('Belgeler kilitli.'); return dizgi(new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: v.$s.iv }, anahtar, v.$s.y))); };
export async function cevir(note = () => {}) { // kayıtları o anki duruma göre yeniden yazar: kilit açılınca şifreler, kapanınca çözer. Yarıda kalırsa yeniden çağrılır
  const I = []; for (const s of KILITLI) for (const k of await run(s, 'readonly', o => o.getAllKeys())) I.push([s, k]); for (const [i, [s, k]] of I.entries()) { const v = await run(s, 'readonly', o => o.get(k)); if (v && !!v.$s !== sifrele) await put(s, await ac(v)); note(i + 1, I.length); }
}
export async function put(s, v) {
  if (sifrele && KILITLI.includes(s)) { const k = await kapa(v); return run(s, 'readwrite', o => o.put(k)); }
  const yaz = x => run(s, 'readwrite', o => o.put(x)); if (!blobVar(v)) return yaz(v); if (blobYok) return yaz(await paketle(v));
  try { return await yaz(v); } catch (e) { const r = await paketle(v).then(yaz).catch(() => { throw e; }); blobYok = true; return r; }
}
export const get = (s, k) => run(s, 'readonly', o => o.get(k)).then(ac);
export const all = s => run(s, 'readonly', o => o.getAll()).then(l => Promise.all(l.map(ac)));
export const count = s => run(s, 'readonly', o => o.count());
export const del = (s, k) => run(s, 'readwrite', o => o.delete(k));
export const clear = s => run(s, 'readwrite', o => o.clear());
