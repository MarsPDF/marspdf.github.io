// Aktarma ve imza isteme bağlantılarının şifrelemesi (kopru.js, imzaortak.js): AES-GCM 256, anahtar karekoddaki ya da bağlantıdaki gizli sayıdan türer. Sayı hiçbir sunucuya gitmez
export const metin = new TextEncoder(), cozucu = new TextDecoder(), rast = n => crypto.getRandomValues(new Uint8Array(n)), hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
export const kod = b => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); }, kodCoz = s => { const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < b.length; i++) b[i] = t.charCodeAt(i); return b; };
export const adres64 = b => kod(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), adres64Coz = s => kodCoz(s.replace(/-/g, '+').replace(/_/g, '/'));
export const sha = async b => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', b)));
export async function turet(gizli) { // gizli sayıdan odanın adı ve şifre anahtarı; oda adından geriye dönülemez
  const g = await crypto.subtle.importKey('raw', gizli, 'HKDF', false, ['deriveBits', 'deriveKey']), o = i => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: metin.encode('marspdf ' + i) });
  return { oda: hex(new Uint8Array(await crypto.subtle.deriveBits(o('oda'), g, 128))), k: await crypto.subtle.deriveKey(o('anahtar'), g, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) };
}
export async function kilitle(k, b, yer) { const iv = rast(12), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: metin.encode(yer) }, k, b)), o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); return kod(o); } // yer: parça başka yere taşınırsa açılmasın
export async function coz(k, s, yer) { const b = kodCoz(s); return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: metin.encode(yer) }, k, b.subarray(12))); }
export const kapa = (k, o, yer) => kilitle(k, metin.encode(JSON.stringify(o)), yer), ac = async (k, s, yer) => JSON.parse(cozucu.decode(await coz(k, s, yer)));
