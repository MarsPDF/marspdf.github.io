// DER/BER okuma ve yazma, sertifika bilgisi, imza doğrulama (WebCrypto ile). E-imza için yeterli küçük bir çekirdek.
export const cat = (...l) => { l = l.map(x => x instanceof Uint8Array ? x : Uint8Array.from(x)); const o = new Uint8Array(l.reduce((a, x) => a + x.length, 0)); let p = 0; for (const x of l) { o.set(x, p); p += x.length; } return o; };
const len = n => { if (n < 128) return [n]; const l = []; while (n) { l.unshift(n & 255); n = Math.floor(n / 256); } return [128 | l.length, ...l]; };
export const D = (t, ...k) => { const b = cat(...k); return cat([t, ...len(b.length)], b); }; // etiketli parça yaz
export const OID = s => { const p = s.split('.').map(Number), o = [p[0] * 40 + p[1]]; for (const v of p.slice(2)) { const l = [v & 127]; let q = Math.floor(v / 128); while (q) { l.unshift(q & 127 | 128); q = Math.floor(q / 128); } o.push(...l); } return D(6, o); };
export const INT = b => { if (typeof b === 'number') { const l = []; do { l.unshift(b & 255); b >>= 8; } while (b); b = l; } let i = 0; while (i < b.length - 1 && !b[i]) i++; b = Array.from(b.slice(i)); return D(2, b[0] & 128 ? [0, ...b] : b); };
export const NULL = Uint8Array.of(5, 0), SEQ = (...k) => D(0x30, ...k), SET = (...k) => D(0x31, ...k), OCT = b => D(4, b);
const less = (a, b) => { for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i]; return a.length - b.length; };
export const SETOF = l => D(0x31, ...[...l].sort(less));

export function tlv(b, p = 0) { // {t, s, v, e, end}: etiket, baş, değer başı, değer sonu, son
  const s = p, t = b[p++]; if ((t & 31) === 31) while (b[p++] & 128); let n = b[p++]; if (n === undefined) throw new Error('eksik veri');
  if (n === 128) { const k = []; let q = p; while (b[q] || b[q + 1]) { if (q >= b.length) throw new Error('eksik veri'); const x = tlv(b, q); k.push(x); q = x.end; } return { t, s, v: p, e: q, end: q + 2, b, k }; }
  if (n & 128) { let c = n & 127; n = 0; while (c--) n = n * 256 + b[p++]; } if (p + n > b.length) throw new Error('eksik veri'); return { t, s, v: p, e: p + n, end: p + n, b };
}
export const kids = x => x.k ||= (() => { const l = []; let q = x.v; while (q < x.e) { const k = tlv(x.b, q); l.push(k); q = k.end; } return l; })();
export const val = x => x.b.subarray(x.v, x.e), raw = x => x.b.subarray(x.s, x.end), octets = x => x.t & 32 ? cat(...kids(x).map(octets)) : val(x);
export const oid = x => { const b = val(x), o = [Math.min(2, Math.floor(b[0] / 40))]; o.push(b[0] - o[0] * 40); let v = 0; for (let i = 1; i < b.length; i++) { v = v * 128 + (b[i] & 127); if (!(b[i] & 128)) { o.push(v); v = 0; } } return o.join('.'); };
const str = x => { const b = val(x); return x.t === 30 ? new TextDecoder('utf-16be').decode(b) : new TextDecoder(x.t === 20 ? 'windows-1254' : 'utf-8').decode(b); };
export const time = x => { let s = new TextDecoder().decode(val(x)); if (x.t === 23) s = (+s.slice(0, 2) < 50 ? '20' : '19') + s; const m = s.match(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?/); return m ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0))) : null; };
const NAME = { '2.5.4.3': 'cn', '2.5.4.10': 'o', '2.5.4.11': 'ou', '2.5.4.6': 'c', '2.5.4.4': 'sn', '2.5.4.42': 'gn', '2.5.4.12': 'title', '1.2.840.113549.1.9.1': 'mail' };
const name = x => { const o = {}; for (const r of kids(x)) for (const a of kids(r)) { const [k, v] = kids(a), n = NAME[oid(k)]; if (n && !o[n]) o[n] = str(v); } o.text = o.cn || [o.gn, o.sn].filter(Boolean).join(' ') || o.o || o.mail || 'Bilinmeyen'; return o; };
export function cert(der) {
  const c = tlv(der), [tbs, , sig] = kids(c), k = kids(tbs), i = k[0].t === 0xa0 ? 1 : 0, spki = k[i + 5], [alg] = kids(spki), [a, par] = kids(alg), r = { der, serial: val(k[i]), serialRaw: raw(k[i]), issuerRaw: raw(k[i + 2]), subjectRaw: raw(k[i + 4]), issuer: name(k[i + 2]), subject: name(k[i + 4]), from: time(kids(k[i + 3])[0]), to: time(kids(k[i + 3])[1]), spki: raw(spki), alg: oid(a), curve: par?.t === 6 ? oid(par) : null, tbs: raw(tbs), sigAlg: kids(c)[1], sig: val(sig).subarray(1), ca: false, usage: null, qc: false };
  r.self = eq(r.issuerRaw, r.subjectRaw); const ex = k.find(x => x.t === 0xa3); if (ex) for (const e of kids(kids(ex)[0])) { const l = kids(e), id = oid(l[0]), v = val(l.at(-1)); try { if (id === '2.5.29.19') r.ca = kids(tlv(v))[0]?.t === 1 && val(kids(tlv(v))[0])[0] !== 0; else if (id === '2.5.29.15') r.usage = val(tlv(v))[1]; else if (id === '1.3.6.1.5.5.7.1.3') r.qc = true; } catch {} }
  return r;
}
export const eq = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const HASH = { '1.3.14.3.2.26': 'SHA-1', '2.16.840.1.101.3.4.2.1': 'SHA-256', '2.16.840.1.101.3.4.2.2': 'SHA-384', '2.16.840.1.101.3.4.2.3': 'SHA-512' }, BY = { '1.2.840.113549.1.1.5': 'SHA-1', '1.2.840.113549.1.1.11': 'SHA-256', '1.2.840.113549.1.1.12': 'SHA-384', '1.2.840.113549.1.1.13': 'SHA-512', '1.2.840.10045.4.1': 'SHA-1', '1.2.840.10045.4.3.2': 'SHA-256', '1.2.840.10045.4.3.3': 'SHA-384', '1.2.840.10045.4.3.4': 'SHA-512' }, CURVE = { '1.2.840.10045.3.1.7': ['P-256', 32], '1.3.132.0.34': ['P-384', 48], '1.3.132.0.35': ['P-521', 66] };
export const hashOf = x => HASH[oid(kids(x)[0])] || null;
export const digest = async (h, b) => new Uint8Array(await crypto.subtle.digest(h, b));
const rsaSpki = spki => { const k = kids(tlv(spki)); return SEQ(SEQ(OID('1.2.840.113549.1.1.1'), NULL), raw(k[1])); };
export async function verify(c, algNode, hash, data, sig) { // c: cert(); true/false/null (yöntem bilinmiyor)
  const [a, par] = kids(algNode), id = oid(a); let h = BY[id] || hash;
  if (c.curve || c.alg === '1.2.840.10045.2.1') { const q = CURVE[c.curve]; if (!q || !h) return null; const key = await crypto.subtle.importKey('spki', c.spki, { name: 'ECDSA', namedCurve: q[0] }, false, ['verify']), [r, s] = kids(tlv(sig)).map(x => { let b = val(x); while (b.length > q[1] && !b[0]) b = b.subarray(1); return cat(new Uint8Array(q[1] - b.length), b); }); return crypto.subtle.verify({ name: 'ECDSA', hash: h }, key, cat(r, s), data); }
  if (id === '1.2.840.113549.1.1.10') { let salt = 20; h = 'SHA-1'; for (const x of par ? kids(par) : []) { if (x.t === 0xa0) h = hashOf(kids(x)[0]); if (x.t === 0xa2) salt = val(kids(x)[0]).reduce((v, b) => v * 256 + b, 0); } if (!h) return null; const key = await crypto.subtle.importKey('spki', rsaSpki(c.spki), { name: 'RSA-PSS', hash: h }, false, ['verify']); return crypto.subtle.verify({ name: 'RSA-PSS', saltLength: salt }, key, sig, data); }
  if (!h) return null; const key = await crypto.subtle.importKey('spki', rsaSpki(c.spki), { name: 'RSASSA-PKCS1-v1_5', hash: h }, false, ['verify']); return crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sig, data);
}
export const issued = async (child, ca) => { try { return eq(child.issuerRaw, ca.subjectRaw) && !!await verify(ca, child.sigAlg, null, child.tbs, child.sig); } catch { return false; } }; // child sertifikasını ca mı imzalamış
export function parseCms(b) { // SignedData
  const sd = kids(kids(tlv(b))[1])[0], k = kids(sd), eci = kids(k[2]), certs = k.filter(x => x.t === 0xa0).flatMap(x => kids(x)).filter(x => x.t === 0x30).map(x => cert(raw(x).slice())), signers = kids(k.at(-1)).map(si => { const l = kids(si); let i = 1; const sid = l[i++], hash = hashOf(l[i++]); let at = null, un = null; if (l[i].t === 0xa0) at = l[i++]; const alg = l[i++], sig = octets(l[i++]); if (l[i]?.t === 0xa1) un = l[i];
    const attr = (n, id) => { const x = n && kids(n).find(q => oid(kids(q)[0]) === id); return x ? kids(kids(x)[1])[0] : null; }; let c = null; if (sid.t === 0x30) { const [iss, ser] = kids(sid); c = certs.find(q => eq(q.issuerRaw, raw(iss)) && eq(q.serialRaw, raw(ser))) || certs.find(q => eq(q.serialRaw, raw(ser))); } else { c = certs.find(q => !q.ca) || certs[0]; }
    return { cert: c, hash, alg, sig, at, un, attr, signed: at ? cat([0x31], raw(at).subarray(1)) : null }; }); return { certs, signers, type: oid(eci[0]), content: eci[1] ? octets(kids(eci[1])[0]) : null };
}
