// Bozuk PDF onarma: dosyayı baştan sona tarar, sağlam kalan nesneleri tek tek bulur, sayfaları yeniden dizer ve sağlam bir PDF yazar. Asıl dosya değişmez, hiçbir şey cihazdan çıkmaz.
// onar(bayt) -> { bytes, sayfa, toplam, kayip, eksik: [sayfa no], resim } ya da { tur, uzanti, ad } (dosya aslında PDF değil) ya da { neden } (kurtarılacak bir şey yok)
import { PDFContext, PDFObjectParser, PDFRawStream, PDFDict, PDFArray, PDFRef, PDFName, PDFNumber, PDFString, PDFWriter, decodePDFRawStream } from '../vendor/pdf-lib.js';

const N = s => PDFName.of(s), L1 = new TextDecoder('latin1'), yazi = (b, i, j) => L1.decode(b.subarray(i, j)), bayt = s => Uint8Array.from(s, c => c.charCodeAt(0));
const bosluk = c => c === 32 || c === 10 || c === 13 || c === 9 || c === 12 || c === 0, rakam = c => c > 47 && c < 58, nefes = () => new Promise(r => setTimeout(r));
const esit = (b, i, k) => { for (let j = 0; j < k.length; j++) if (b[i + j] !== k.charCodeAt(j)) return false; return true; };
function ara(b, k, i = 0) { const v = typeof k === 'string' ? bayt(k) : k; for (; (i = b.indexOf(v[0], i)) >= 0; i++) { let j = 1; while (j < v.length && b[i + j] === v[j]) j++; if (j === v.length) return i; } return -1; }

// ---------- dosya aslında ne? ----------
const ZIP = [['word/document', 'docx', 'Word belgesi'], ['xl/workbook', 'xlsx', 'Excel dosyası'], ['ppt/presentation', 'pptx', 'PowerPoint sunusu'], ['documentproperties.xml', 'udf', 'UDF (UYAP) belgesi'], ['opendocument.text', 'odt', 'LibreOffice belgesi'], ['opendocument.spreadsheet', 'ods', 'LibreOffice tablosu'], ['opendocument.presentation', 'odp', 'LibreOffice sunusu']];
export async function neymis(b, tur = 0) { // -> { pdf: bayt } | { tur, uzanti?, ad? }
  if (!b.length) return { tur: 'bos' }; const bas = yazi(b, 0, 2048), m = s => bas.startsWith(s);
  if (/^\s*%PDF-/.test(bas)) return { pdf: b };
  if (tur < 3) {
    const kod = /^\s*(?:data:application\/pdf;base64,)?(JVBERi[\w+/\s=-]{40})/.exec(bas); if (kod) try { const t = yazi(b, 0, b.length).replace(/^\s*data:[^,]*,/, '').replace(/[^\w+/-]/g, '').replace(/-/g, '+').replace(/_/g, '/'); return neymis(bayt(atob(t.slice(0, t.length - t.length % 4))), tur + 1); } catch {}
    if (b[0] === 0x1f && b[1] === 0x8b) { const r = await sis(b, 'gzip'); if (r.b.length) return neymis(r.b, tur + 1); }
  }
  if (m('PK\x03\x04')) { const t = yazi(b, 0, Math.min(b.length, 4e6)) + yazi(b, Math.max(0, b.length - 2e5), b.length); for (const [iz, uzanti, ad] of ZIP) if (t.includes(iz)) return { tur: 'baska', uzanti, ad }; return { tur: 'zip', ad: 'ZIP arşivi' }; }
  if (m('\xd0\xcf\x11\xe0')) { const t = yazi(b, 0, b.length).replace(/\0/g, ''); return { tur: 'baska', ...(/WordDocument/.test(t) ? { uzanti: 'doc', ad: 'eski biçim Word belgesi' } : /Workbook|\bBook\b/.test(t) ? { uzanti: 'xls', ad: 'eski biçim Excel dosyası' } : /PowerPoint Document/.test(t) ? { uzanti: 'ppt', ad: 'eski biçim PowerPoint sunusu' } : { ad: 'Office belgesi' }) }; }
  const kap = ara(b.subarray(0, 4e6), '%PDF-'); if (kap > 0) return { pdf: b.subarray(kap) }; // başına başka bir şey yapışmış ya da imza zarfının (p7m, p7s) içinde
  const resim = m('\xff\xd8\xff') ? 'jpg' : /^[^]PNG\r/.test(bas) ? 'png' : m('GIF8') ? 'gif' : /^(II\*\0|MM\0\*)/.test(bas) ? 'tif' : /^BM[^]{4}\0\0\0\0/.test(bas) ? 'bmp' : /^RIFF[^]{4}WEBP/.test(bas) ? 'webp' : /^[^]{4}ftyp(hei|mif|msf|avi)/.test(bas) ? 'heic' : null; if (resim) return { tur: 'baska', uzanti: resim, ad: 'resim' };
  if (m('{\\rtf')) return { tur: 'baska', uzanti: 'rtf', ad: 'RTF belgesi' };
  let dolu = 0; const adim = Math.max(1, Math.floor(b.length / 20000)); for (let i = 0; i < b.length; i += adim) if (b[i]) dolu++; if (dolu < b.length / adim * .002) return { tur: 'bos' };
  if (/<!doctype html|<html[\s>]|<head[\s>]|<body[\s>]/i.test(bas)) { let t = ''; try { const d = new DOMParser().parseFromString(new TextDecoder().decode(b.subarray(0, 2e5)), 'text/html'); d.querySelectorAll('script,style,noscript').forEach(e => e.remove()); t = ((d.title ? d.title + '. ' : '') + (d.body?.textContent || '')).replace(/\s+/g, ' ').trim().slice(0, 160); } catch {} return { tur: 'web', uzanti: 'html', ad: 'web sayfası', metin: t }; }
  return { tur: 'bilinmiyor' };
}

// ---------- sıkıştırılmış akışlar ----------
async function sis(v, tur = 'deflate') { // tarayıcının kendi açıcısı; yarıda bozulursa o ana kadar açılanı verir -> { b, tam }
  const dene = async adim => { const d = new DecompressionStream(tur), w = d.writable.getWriter(), r = d.readable.getReader(), par = []; let tam = true;
    const yaz = (async () => { for (let i = 0; i < v.length; i += adim) await w.write(v.subarray(i, i + adim)); await w.close(); })().catch(e => { tam = /junk/i.test(e?.message); });
    try { for (;;) { const { done, value } = await r.read(); if (done) break; par.push(value); } } catch (e) { tam = /junk/i.test(e?.message); } await yaz; const b = new Uint8Array(par.reduce((n, x) => n + x.length, 0)); let o = 0; for (const x of par) { b.set(x, o); o += x.length; } return { b, tam }; };
  const r = await dene(v.length || 1); if (r.tam || tur !== 'deflate') return r; if (ozetTutar(r.b, v)) return { b: r.b, tam: true }; return v.length > 6e7 ? r : dene(512);
}
function ozetTutar(b, v) { let x = 1, y = 0; for (let i = 0; i < b.length;) { for (const n = Math.min(b.length, i + 3800); i < n; i++) { x += b[i]; y += x; } x %= 65521; y %= 65521; } const o = [y >> 8, y & 255, x >> 8, x & 255]; for (let i = Math.max(2, v.length - 12); i + 4 <= v.length; i++) if (o.every((q, k) => v[i + k] === q)) return true; return false; } // açılan veri bütün mü: sonundaki denetim sayısı (adler-32)
const bas = async v => new Uint8Array(await new Response(new Blob([v]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
function ac(akis) { let s; try { s = decodePDFRawStream(akis); return { b: s.decode(), tam: true }; } catch { return { b: s?.buffer?.subarray(0, s.bufferLength) || new Uint8Array(0), tam: false }; } } // bütün süzgeçler; bozuk yere kadar olan bölüm
const suzgecler = d => { const f = d.lookup(N('Filter')); return (f instanceof PDFArray ? f.asArray().map((_, i) => f.lookup(i)) : [f]).filter(x => x instanceof PDFName).map(x => x.decodeText()); };

// ---------- metin kipinde aktarılmış dosya: her LF'nin önüne CR eklenmiş ----------
function satirSonu(b) { // -> düzeltilmiş baytlar ya da null
  let cift = 0, tek = 0; for (let i = b.indexOf(10); i >= 0; i = b.indexOf(10, i + 1)) { if (b[i - 1] === 13) cift++; else if (++tek > 2) return null; } if (cift < 40 || ara(b, 'FlateDecode') < 0 && ara(b, 'DCTDecode') < 0) return null;
  let kayik = 0; for (let k = ara(b, 'stream\r\n'), n = 0; k >= 0 && n < 400; k = ara(b, 'stream\r\n', k + 8), n++) { if (b[k - 1] === 100) continue; const m = /\/Length\s+(\d+)(?!\s+\d+\s+R)[^]*$/.exec(yazi(b, Math.max(0, k - 400), k).split('obj').pop()); if (!m) continue; let q = k + 8 + +m[1]; while (bosluk(b[q])) q++; if (!esit(b, q, 'endstream')) kayik++; } if (!kayik) return null; // satırları baştan CR LF olan sağlam dosya
  const y = new Uint8Array(b.length); let k = 0; for (let i = 0; i < b.length; i++) if (b[i] !== 13 || b[i + 1] !== 10) y[k++] = b[i]; return y.subarray(0, k);
}
async function kayipCR(v, uzun) { // düzeltirken özgün bir CR da gittiyse yerini deneyerek bulur (yalnızca bir tane eksikse)
  if (uzun - v.length !== 1 || v.length > 4e5) return null; const y = new Uint8Array(uzun); let say = 0; for (let i = v.indexOf(10); i >= 0 && say++ < 1200; i = v.indexOf(10, i + 1)) { y.set(v.subarray(0, i)); y[i] = 13; y.set(v.subarray(i), i + 1); const d = new DecompressionStream('deflate'), w = d.writable.getWriter(); w.write(y).catch(() => {}); w.close().catch(() => {}); try { await new Response(d.readable).arrayBuffer(); return y; } catch {} } return null;
}

// ---------- nesneleri bulma ----------
function basi(b, i) { // "12 0 obj" -> [numara, nesil, başladığı yer]
  let j = i - 1; if (!bosluk(b[j])) return null; while (bosluk(b[j])) j--; let g = 0, k = 1, n = 0; if (!rakam(b[j])) return null; while (rakam(b[j]) && k < 1e6) { g += (b[j--] - 48) * k; k *= 10; }
  if (!bosluk(b[j])) return null; while (bosluk(b[j])) j--; if (!rakam(b[j])) return null; for (k = 1; rakam(b[j]) && k < 1e9; k *= 10) n += (b[j--] - 48) * k; return n && g < 65536 ? [n, g, j + 1] : null;
}
const sonrakiBas = (b, i) => { while ((i = ara(b, 'obj', i)) >= 0) { const x = b[i - 1] !== 100 && basi(b, i); if (x) return x[2]; i += 3; } return b.length; };
async function tara(b, ctx, ilerle) { // -> { yer: Map(ref -> dosyadaki yeri), iz: [kuyruk sözlükleri], kesik: Set(ref), toplu: nesne akışları }
  const yer = new Map(), iz = [], kesik = new Set(), toplu = [], uzunlar = []; let i = 0, t = performance.now();
  while ((i = ara(b, 'obj', i)) >= 0) {
    const x = b[i - 1] !== 100 && basi(b, i), a = i + 3; i = a; if (!x) continue; if (performance.now() - t > 60) { ilerle?.(i / b.length); await nefes(); t = performance.now(); }
    const ref = PDFRef.of(x[0], x[1]), p = PDFObjectParser.forBytes(b.subarray(a), ctx); let o; try { p.skipWhitespaceAndComments(); o = b[a + p.bytes.offset()] === 60 && b[a + p.bytes.offset() + 1] === 60 ? p.parseDict() : p.parseObject(); } catch { kesik.add(ref); continue; }
    let s = a + p.bytes.offset(); i = s; while (bosluk(b[s])) s++;
    if (o instanceof PDFDict && esit(b, s, 'stream')) {
      s += 6; if (b[s] === 13) s++; if (b[s] === 10) s++; const L = o.get(N('Length')); let son = -1; if (L instanceof PDFNumber) { const z = s + L.asNumber(); let q = z; while (q < z + 4 && bosluk(b[q])) q++; if (z <= b.length && (esit(b, q, 'endstream') || esit(b, q, 'endobj'))) son = z; }
      if (son < 0) { const z = ara(b, 'endstream', s), y = sonrakiBas(b, s); son = z >= 0 && z < y ? z : y; if (z < 0 || z > y) kesik.add(ref); else { if (b[son - 1] === 10) son--; if (b[son - 1] === 13) son--; } if (L) uzunlar.push([ref, L, s]); }
      const tur = o.get(N('Type')); i = son; o = PDFRawStream.of(o, b.subarray(s, Math.max(s, son))); if (tur === N('XRef')) { iz.push(o.dict); continue; } if (tur === N('ObjStm')) { toplu.push([o, a]); continue; }
    }
    ctx.assign(ref, o); yer.set(ref, a);
  }
  for (let k = ara(b, 'trailer'); k >= 0; k = ara(b, 'trailer', k + 7)) try { const p = PDFObjectParser.forBytes(b.subarray(k + 7), ctx); p.skipWhitespaceAndComments(); iz.push(p.parseDict()); } catch {}
  return { yer, iz, kesik, toplu, uzunlar };
}
function topluAc(toplu, ctx, yer, kesik) { // yeni biçim PDF'lerde nesnelerin çoğu sıkıştırılmış kümelerde durur; bozuk kümenin sağlam başı da okunur
  for (const [o, a] of toplu) { const { b, tam } = ac(o), ilk = o.dict.lookup(N('First')), F = ilk instanceof PDFNumber ? ilk.asNumber() : 0, n = yazi(b, 0, F).trim().split(/\s+/).map(Number); if (!F || n.length < 2) continue;
    for (let k = 0; k + 1 < n.length; k += 2) { const ref = PDFRef.of(n[k], 0), q = F + n[k + 1]; if (!(q < b.length) || yer.get(ref) > a) continue; const son = k + 3 < n.length ? F + n[k + 3] : b.length; if (!tam && son > b.length) { kesik.add(ref); continue; } try { ctx.assign(ref, PDFObjectParser.forBytes(b.subarray(q), ctx).parseObject()); yer.set(ref, a + k / n.length); } catch { kesik.add(ref); } } }
}

// ---------- sayfalar ----------
const MIRAS = ['Resources', 'MediaBox', 'CropBox', 'Rotate'];
function sayfalar(ctx, yer, iz) { // -> { liste: [{ ref, d }], delik: bulunamayan sayfa sayısı, toplam, kok }
  const bak = r => r instanceof PDFRef ? ctx.lookup(r) : r, sozluk = r => { const o = bak(r); return o instanceof PDFDict ? o : null; }, tip = d => { const t = d.get(N('Type')); return t instanceof PDFName ? t.decodeText() : ''; };
  const sayfaMi = d => tip(d) === 'Page' || !tip(d) && !d.has(N('Kids')) && d.has(N('Contents')) && (d.has(N('MediaBox')) || d.has(N('Resources'))), hepsi = [...yer].filter(([r]) => { const o = ctx.lookup(r); return o instanceof PDFDict && sayfaMi(o); }).sort((x, y) => x[1] - y[1]).map(([r]) => r);
  let kok = null; for (const d of iz) { const k = sozluk(d.get(N('Root'))); if (k && (tip(k) === 'Catalog' || k.has(N('Pages')))) kok = k; } if (!kok) for (const [r] of yer) { const o = ctx.lookup(r); if (o instanceof PDFDict && tip(o) === 'Catalog') kok = o; }
  const liste = [], gorulen = new Set(), dugum = new Set(); let delik = 0, toplam = 0, saglam = true;
  const ekle = (r, miras) => { const d = ctx.lookup(r); if (gorulen.has(r)) return; gorulen.add(r); for (const k of MIRAS) if (!d.has(N(k)) && miras[k]) d.set(N(k), miras[k]); liste.push({ ref: r, d }); }, ustten = d => { const m = {}; let u = sozluk(d.get(N('Parent'))); for (let i = 0; u && i < 40; i++, u = sozluk(u.get(N('Parent')))) for (const k of MIRAS) m[k] ??= u.get(N(k)); return m; };
  const gez = (r, miras, derin) => { const d = sozluk(r); if (!d) { saglam = false; const oksuz = r instanceof PDFRef ? hepsi.filter(q => !gorulen.has(q) && ctx.lookup(q).get(N('Parent')) === r) : []; if (oksuz.length) oksuz.forEach(q => ekle(q, miras)); else delik++; return; } // kaybolan düğümün çocukları kendi üst kayıtlarından bulunur
    if (!d.has(N('Kids')) && r instanceof PDFRef && (sayfaMi(d) || d.has(N('Contents')) || d.has(N('MediaBox')))) return ekle(r, miras); const kids = sozlukDizi(bak(d.get(N('Kids')))); if (!kids || derin > 40 || dugum.has(d)) { if (!kids) saglam = false; return; } dugum.add(d); const m = { ...miras }; for (const k of MIRAS) if (d.has(N(k))) m[k] = d.get(N(k)); for (const k of kids) gez(k, m, derin + 1); };
  const ust = kok?.get(N('Pages')); if (ust) { const c = sozluk(ust)?.lookup(N('Count')); if (c instanceof PDFNumber) toplam = c.asNumber(); gez(ust, {}, 0); } else saglam = false;
  if (!saglam || !liste.length) { // ağaç yarım: kalanlar dosyadaki sırasıyla eklenir; sağlam bir düğümün artık saymadığı sayfalar eskiden silinmiştir, alınmaz
    const kalan = hepsi.filter(r => !gorulen.has(r) && !dugum.has(sozluk(ctx.lookup(r).get(N('Parent'))))); if (!liste.length) kalan.forEach(r => ekle(r, ustten(ctx.lookup(r)))); else for (const r of kalan) { ekle(r, ustten(ctx.lookup(r))); const x = liste.pop(), i = liste.findLastIndex(q => yer.get(q.ref) < yer.get(r)); liste.splice(i + 1, 0, x); } delik = Math.max(0, delik - kalan.length); }
  return { liste, delik, toplam: Math.max(toplam, liste.length + delik), kok };
}
const sozlukDizi = a => a instanceof PDFArray ? a.asArray() : null;

// ---------- sayfaların kullandığı akışlar ----------
function ulas(ctx, kokler, fn) { const gor = new Set(), yol = [...kokler]; while (yol.length) { const o = yol.pop(); if (o instanceof PDFRef) { if (gor.has(o)) continue; gor.add(o); const x = ctx.lookup(o); fn?.(o, x); if (x) yol.push(x); } else if (o instanceof PDFDict) for (const [k, v] of o.entries()) { if (k !== N('Parent')) yol.push(v); } else if (o instanceof PDFArray) yol.push(...o.asArray()); else if (o instanceof PDFRawStream) yol.push(o.dict); } return gor; }
const renk = (d, ctx) => { let c = d.lookup(N('ColorSpace')); if (d.lookup(N('ImageMask'))?.toString() === 'true') return 1; const ad = c instanceof PDFName ? c.decodeText() : c instanceof PDFArray ? c.lookup(0)?.decodeText?.() : ''; if (ad === 'ICCBased') return ctx.lookup(c.get(1))?.dict?.lookup(N('N'))?.asNumber?.() || 3; return { DeviceRGB: 3, CalRGB: 3, Lab: 3, DeviceCMYK: 4 }[ad] || 1; };
const jpegSonu = v => { for (let k = v.length - 1; k > v.length - 9 && k > 0; k--) if (v[k - 1] === 0xff && v[k] === 0xd9) return v; const y = new Uint8Array(v.length + 2); y.set(v); y[v.length] = 0xff; y[v.length + 1] = 0xd9; return y; };
const ISLEC = Object.fromEntries("b:0 B:0 b*:0 B*:0 BDC:2 BMC:1 BT:0 BX:0 c:6 cm:6 CS:1 cs:1 d:2 d0:2 d1:6 Do:1 DP:2 EMC:0 ET:0 EX:0 f:0 F:0 f*:0 G:1 g:1 gs:1 h:0 i:1 j:1 J:1 K:4 k:4 l:2 m:2 M:1 MP:1 n:0 q:0 Q:0 re:4 RG:3 rg:3 ri:1 s:0 S:0 sc:9 SC:9 scn:9 SCN:9 sh:1 T*:0 Tc:1 Td:2 TD:2 Tf:2 Tj:1 TJ:1 TL:1 Tm:6 Tr:1 Ts:1 Tw:1 Tz:1 v:4 w:1 W:0 W*:0 y:4 ':1 \":3".split(' ').map(s => s.split(':')).map(([k, v]) => [k, +v]));
function gecerliSon(b) { // sayfa içeriğinde komutların düzgün gittiği son yer: bozulan yerden sonrası rastgele çizgilere ve harflere dönüşür
  let i = 0, son = 0, say = 0, ilk = 0; const n = b.length, ayrac = c => bosluk(c) || c === 40 || c === 41 || c === 60 || c === 62 || c === 91 || c === 93 || c === 47 || c === 37, dizgi = () => { let d = 0; for (; i < n; i++) { const c = b[i]; if (c === 92) i++; else if (c === 40) d++; else if (c === 41 && !--d) { i++; return true; } } return false; }, onalti = () => { for (i++; i < n && b[i] !== 62; i++) if (!bosluk(b[i]) && !/[\dA-Fa-f]/.test(String.fromCharCode(b[i]))) return false; i++; return i <= n; };
  const oku = ic => { const c = b[i]; if (c === 40) return dizgi(); if (c === 60 && b[i + 1] !== 60) return onalti(); if (c === 60) { let d = 0; const z = Math.min(n, i + 4000); for (; i < z; i++) { if (b[i] === 40) { if (!dizgi()) return false; i--; } else if (b[i] === 60 && b[i + 1] === 60) { d++; i++; } else if (b[i] === 62 && b[i + 1] === 62) { i++; if (!--d) { i++; return true; } } } return false; }
    if (c === 91 && !ic) { i++; for (;;) { while (bosluk(b[i])) i++; if (i >= n) return false; if (b[i] === 93) { i++; return true; } if (!oku(true)) return false; } } if (c === 47) { for (i++; i < n && !ayrac(b[i]); i++) if (b[i] < 33 || b[i] > 126) return false; return true; }
    const a = i; while (i < n && !ayrac(b[i])) i++; if (a === i) return false; const t = yazi(b, a, i); if (/^[\d.+-]/.test(t)) return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(t) && Math.abs(t) < 1e6; return ic ? /^(true|false|null)$/.test(t) : t; };
  while (i < n) { const c = b[i]; if (bosluk(c)) { i++; continue; } if (c === 37) { while (i < n && b[i] !== 10 && b[i] !== 13) i++; continue; } const r = oku(); if (r === false) break; if (r === true) { say++; continue; } if (r === 'BI') { const z = ara(b, '\nEI', i); if (z < 0) break; i = z + 3; son = i; say = 0; continue; } if (/^(true|false|null)$/.test(r)) { say++; continue; } const g = ISLEC[r]; if (g === undefined || g !== 9 && g !== say || g === 9 && !say) break; say = 0; son = i; ilk++; }
  return ilk > 2 ? son : -1;
}
async function akisOnar(ctx, ref, o, kesik, crlf) { // -> zarar gördüyse true; sağlam bölümü geçerli bir akış olarak yerine koyar
  const d = o.dict, sz = suzgecler(d), f = sz[0], v = o.contents, resim = d.lookup(N('Subtype')) === N('Image'), koy = (b, yeni) => { if (yeni) { for (const k of ['Filter', 'DecodeParms', 'F', 'DP']) d.delete(N(k)); if (yeni.length) d.set(N('Filter'), yeni.length > 1 ? ctx.obj(yeni) : N(yeni[0])); } d.set(N('Length'), PDFNumber.of(b.length)); ctx.assign(ref, PDFRawStream.of(d, b)); };
  if (f === 'DCTDecode' || f === 'DCT') { if (v[0] !== 0xff || v[1] !== 0xd8) return true; const y = jpegSonu(v); if (y === v) return false; koy(y); return true; }
  if (f !== 'FlateDecode' && f !== 'Fl') { if (kesik.has(ref)) koy(v); return kesik.has(ref); }
  const r = await sis(v); if (r.tam) return false; const uz = d.lookup(N('Length')); if (crlf && uz instanceof PDFNumber) { const y = await kayipCR(v, uz.asNumber()); if (y) { koy(y); return false; } }
  if (sz.length > 1) { koy(/^DCT/.test(sz[1]) ? jpegSonu(r.b) : r.b, sz.slice(1)); return true; }
  const { b, tam } = ac(o);
  if (resim) { const W = d.lookup(N('Width'))?.asNumber?.() || 0, H = d.lookup(N('Height'))?.asNumber?.() || 0, bit = d.lookup(N('BitsPerComponent'))?.asNumber?.() || (d.has(N('ImageMask')) ? 1 : 8), k = renk(d, ctx), boy = Math.ceil(W * k * bit / 8) * H; if (!boy || boy > 4e8) return true; const y = new Uint8Array(boy).fill(k === 4 ? 0 : 255); y.set(b.subarray(0, boy)); koy(await bas(y), ['FlateDecode']); return true; } // eksik kalan satırlar beyaz
  if (d.has(N('Length1')) || d.has(N('Length2')) || /^(Type1C|CIDFontType0C|OpenType)$/.test(d.lookup(N('Subtype'))?.decodeText?.())) { koy(await bas(b), ['FlateDecode']); return true; } // yazı tipi: sayfa bununla çizilemezse aşağıdaki denetimde çıkarılır
  let n = !d.has(N('Type')) || d.lookup(N('Subtype')) === N('Form') ? gecerliSon(b) : -1; if (n < 0) { n = b.length; if (!tam) while (n && !bosluk(b[n - 1])) n--; } koy(b.slice(0, n), []); return true;
}

function fontTamamla(ctx, o) { // yazı tipinin tanımı kaybolduysa adına bakarak yenisi yazılır: okuyucu benzer bir yazı tipiyle gösterir, harfler doğru çıkar
  const ad = o.lookup(N('BaseFont')), a = ad instanceof PDFName ? ad.decodeText() : 'Arial', tur = o.lookup(N('Subtype'))?.decodeText?.(), yok = k => o.has(N(k)) && o.lookup(N(k)) === undefined;
  if (tur === 'Type0') { const l = o.lookup(N('DescendantFonts')); if (!(l instanceof PDFArray) || !(l.lookup(0) instanceof PDFDict)) o.set(N('DescendantFonts'), ctx.obj([ctx.register(ctx.obj({ Type: 'Font', Subtype: 'CIDFontType2', BaseFont: a, CIDSystemInfo: { Registry: PDFString.of('Adobe'), Ordering: PDFString.of('Identity'), Supplement: 0 }, DW: 556, FontDescriptor: tanim(ctx, a) }))])); return; }
  if (yok('FontDescriptor')) o.set(N('FontDescriptor'), tanim(ctx, a)); if (yok('ToUnicode')) o.delete(N('ToUnicode')); if (yok('Widths')) for (const k of ['Widths', 'FirstChar', 'LastChar']) o.delete(N(k)); if (yok('Encoding')) o.set(N('Encoding'), N('WinAnsiEncoding'));
}
function harfTablosu(t) { // zarar görmüş ToUnicode tablosu: yalnızca anlamlı satırlar kalır (bozuk bir aralık okuyucuyu kilitleyebilir)
  const say = x => parseInt(x, 16), hx = (n, u) => n.toString(16).toUpperCase().padStart(u, '0'), cift = [], ok = (a, z, u) => u === a.length && u === z.length && (u === 2 || u === 4) && say(a) <= say(z) && say(z) - say(a) < 256, son = [];
  for (const [, g] of t.matchAll(/beginbfchar([^]*?)(?:endbfchar|$)/g)) for (const [, a, b] of g.matchAll(/<([\dA-Fa-f]+)>\s*<([\dA-Fa-f]+)>/g)) if (ok(a, a, a.length) && b.length % 4 === 0 && b.length < 33) cift.push([a, b]);
  for (const [, g] of t.matchAll(/beginbfrange([^]*?)(?:endbfrange|$)/g)) for (const [, a, z, b, l] of g.matchAll(/<([\dA-Fa-f]+)>\s*<([\dA-Fa-f]+)>\s*(?:<([\dA-Fa-f]+)>|\[([^\]]*)\])/g)) { if (!ok(a, z, a.length)) continue; const dz = l && [...l.matchAll(/<([\dA-Fa-f]+)>/g)].map(m => m[1]); for (let i = 0; i <= say(z) - say(a); i++) { const h = dz ? dz[i] : b.length % 4 === 0 && b.length < 33 ? b.slice(0, -4) + hx(say(b.slice(-4)) + i & 0xffff, 4) : null; if (h && h.length % 4 === 0) cift.push([hx(say(a) + i, a.length), h]); } }
  const u = cift[0]?.[0].length || 4; for (let i = 0; i < cift.length; i += 100) { const k = cift.slice(i, i + 100); son.push(`${k.length} beginbfchar\n${k.map(([a, b]) => `<${a}> <${b}>`).join('\n')}\nendbfchar`); }
  return cift.length ? `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CMapName /M def\n/CMapType 2 def\n1 begincodespacerange\n<${'0'.repeat(u)}> <${'F'.repeat(u)}>\nendcodespacerange\n${son.join('\n')}\nendcmap\nend\nend` : null;
}
const tanim = (ctx, a) => ctx.register(ctx.obj({ Type: 'FontDescriptor', FontName: a, Flags: (/mono|courier|consol/i.test(a) ? 1 : 0) | (/times|serif|georgia|garamond|cambria|roman/i.test(a) && !/sans/i.test(a) ? 2 : 0) | 32 | (/ital|obli/i.test(a) ? 64 : 0), FontBBox: [-200, -250, 1200, 950], ItalicAngle: /ital|obli/i.test(a) ? -12 : 0, Ascent: 905, Descent: -212, CapHeight: 716, StemV: /bold|black|heavy/i.test(a) ? 140 : 80 }));

// ---------- sayfa bilgisi hiç kalmadıysa: büyük resimlerden sayfa ----------
function resimSayfalari(ctx, yer) {
  const maske = new Set(); for (const [r] of yer) { const o = ctx.lookup(r); if (o instanceof PDFRawStream) for (const k of ['SMask', 'Mask']) { const m = o.dict.get(N(k)); if (m instanceof PDFRef) maske.add(m); } } const out = [];
  for (const [r] of [...yer].sort((x, y) => x[1] - y[1])) { const o = ctx.lookup(r); if (!(o instanceof PDFRawStream) || maske.has(r) || o.dict.lookup(N('Subtype')) !== N('Image') || o.dict.has(N('ImageMask'))) continue; const W = o.dict.lookup(N('Width'))?.asNumber?.() || 0, H = o.dict.lookup(N('Height'))?.asNumber?.() || 0; if (W < 300 || H < 300) continue;
    const oran = Math.max(W, H) / Math.min(W, H), a4 = Math.abs(oran - 1.414) < .06, k = a4 ? 841.89 / Math.max(W, H) : Math.min(.48, 841.89 / Math.max(W, H)), w = W * k, h = H * k, ic = ctx.register(PDFRawStream.of(ctx.obj({}), bayt(`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} 0 0 cm /R Do Q`))); out.push({ d: ctx.obj({ Type: 'Page', MediaBox: [0, 0, +w.toFixed(2), +h.toFixed(2)], Resources: { XObject: { R: r } }, Contents: ic }) }); }
  for (const s of out) s.ref = ctx.register(s.d); return out;
}

// ---------- sayfa kayıtları dosyanın kaybolan sonunda kaldıysa: sayfa içerikleri dosyadaki sırasıyla birer sayfa olur ----------
function icerikSayfalari(ctx, yer) {
  const sira = [...yer].sort((x, y) => x[1] - y[1]).map(([r]) => r), out = [], fontlar = sira.filter(r => { const o = ctx.lookup(r); return o instanceof PDFDict && o.lookup(N('Type')) === N('Font') && !/^CIDFont/.test(o.lookup(N('Subtype'))?.decodeText?.() || ''); });
  const ob = n => { const o = ctx.lookup(PDFRef.of(n)); return o && [PDFRef.of(n), o]; }, onek = r => { const m = /^([A-Z]{6})\+/.exec(ctx.lookup(r).lookup(N('BaseFont'))?.decodeText?.() || ''); return m ? [...m[1]].reduceRight((t, c) => t * 26 + c.charCodeAt(0) - 65, 0) : -1; };
  for (const r of sira) { const o = ctx.lookup(r); if (!(o instanceof PDFRawStream) || ['Type', 'Subtype', 'Length1', 'Length2', 'N', 'FunctionType', 'PatternType', 'ShadingType'].some(k => o.dict.has(N(k))) || suzgecler(o.dict).some(f => /^(DCT|JPX|CCITT|JBIG2)/.test(f))) continue; const t = L1.decode(ac(o).b), bas = t.slice(0, 3000); if (t.length < 40 || /begincmap|%!|<\?xml|^\s*[\d.\s-]+d[01]\s/.test(bas) || !/\s(ET|Do|S|f\*?|B\*?|W\*? n)(\s|$)/.test(t) || !/(^|\s)(BT|cm|re|m)(\s|$)/.test(bas)) continue;
    let w = 595.28, h = 841.89; const m = /(?:^|\n)q\s+0\s+[\d.]+\s+([\d.]+)\s+([\d.]+)\s+re/.exec(bas), k = /^\s*(?:q\s+)?\.?[\d.]+ 0 0 -\.?[\d.]+ 0 ([\d.]+) cm/.exec(bas); if (m && m[1] > 100 && m[2] > 100) [w, h] = [Math.round(m[1]), Math.round(m[2])]; else if (k && k[1] > 100) { h = +k[1]; w = Math.abs(h - 842) < 2 ? 595 : Math.abs(h - 792) < 2 ? 612 : Math.abs(h - 595) < 2 ? 842 : Math.abs(h - 612) < 2 ? 792 : Math.round(h / 1.414); } // LibreOffice ve Chrome sayfa boyunu içeriğin başına yazar
    const F = ctx.obj({}), X = ctx.obj({}); for (const ad of new Set([...t.matchAll(/\/([^\s/<>[\]()]+)\s+[\d.]+\s+Tf/g)].map(q => q[1]))) { const n = +/(\d+)$/.exec(ad)?.[1] || 0, y = ob(n), f = y && fontlar.includes(y[0]) ? y[0] : fontlar.find(q => onek(q) === n && n) || null; if (f) F.set(N(ad), f); } for (const [, ad] of t.matchAll(/\/([^\s/<>[\]()]+)\s+Do\b/g)) { const y = ob(+/(\d+)$/.exec(ad)?.[1] || 0); if (y && y[1] instanceof PDFRawStream && y[1].dict.has(N('Subtype'))) X.set(N(ad), y[0]); } // adlardaki sayı çoğu üreticide nesnenin numarasıdır
    out.push({ d: ctx.obj({ Type: 'Page', MediaBox: [0, 0, w, h], Resources: { Font: F, XObject: X }, Contents: r }), icerik: true }); }
  for (const s of out) s.ref = ctx.register(s.d); return out;
}

const KALAN = ['AcroForm', 'Outlines', 'Names', 'Dests', 'OCProperties', 'Metadata', 'Lang', 'ViewerPreferences', 'PageMode', 'PageLayout'];
export async function onar(girdi, { ilerle, ac: pdfAc, yerelVar = !!globalThis.native } = {}) { // ilerle(yazı, oran 0-1); pdfAc(bayt): son denetim için pdf.js ile açar; yerelVar: bilgisayardaki yazı tipleri kullanılabilir
  const ne = await neymis(girdi); if (!ne.pdf) return ne; let b = ne.pdf; ilerle?.('Dosyanın sağlam yerleri aranıyor…', 0); await nefes();
  const duz = satirSonu(b), crlf = !!duz; if (duz) b = duz; if (!crlf) { let k = 0; for (let i = ara(b, '\xef\xbf\xbd'); i >= 0 && k < 5000; i = ara(b, '\xef\xbf\xbd', i + 3)) k++; if (k * 3 > Math.min(b.length, 15000) * .06) return { neden: 'metin' }; } // ikili dosya yazı gibi kaydedilmiş, asıl baytlar yok
  const ctx = PDFContext.create(), T = await tara(b, ctx, k => ilerle?.('Dosyanın sağlam yerleri aranıyor…', k * .5)), { yer, iz, kesik, toplu, uzunlar } = T, sifre = iz.find(d => d.get(N('Encrypt')));
  for (const [ref, L, s] of uzunlar) { const n = L instanceof PDFRef ? ctx.lookup(L) : null, o = ctx.lookup(ref); if (n instanceof PDFNumber && o instanceof PDFRawStream && s + n.asNumber() <= b.length) { const z = s + n.asNumber(); let q = z; while (q < z + 4 && bosluk(b[q])) q++; if (esit(b, q, 'endstream')) { o.updateContents?.(b.subarray(s, z)); if (o.contents.length !== n.asNumber()) ctx.assign(ref, PDFRawStream.of(o.dict, b.subarray(s, z))); kesik.delete(ref); } } }
  if (!sifre) topluAc(toplu, ctx, yer, kesik); else if (toplu.length) return { neden: 'parola' };
  let { liste, delik, toplam, kok } = sayfalar(ctx, yer, iz), resim = false; if (!liste.length && !sifre) { liste = icerikSayfalari(ctx, yer); if (!liste.length) { liste = resimSayfalari(ctx, yer); resim = liste.length > 0; } toplam = Math.max(toplam, liste.length); delik = 0; if (liste.length) ctx.largestObjectNumber = Math.max(ctx.largestObjectNumber, ...liste.map(s => s.ref.objectNumber)); } if (!liste.length) return { neden: yer.size ? 'sayfa' : 'yok' };

  // eksik sayfa ölçüsü ve kaynaklar tamamlanır, bulunamayan içerik parçaları çıkarılır
  const olcu = liste.map(s => s.d.lookup(N('MediaBox'))).find(m => m instanceof PDFArray && m.size() === 4) || ctx.obj([0, 0, 595.28, 841.89]), var1 = r => !(r instanceof PDFRef) || ctx.lookup(r) !== undefined; let kayip = delik, kaynaklar = null;
  liste = liste.filter(({ d }) => { const m = d.lookup(N('MediaBox')); if (!(m instanceof PDFArray) || m.size() !== 4) d.set(N('MediaBox'), olcu); if (d.has(N('CropBox')) && !(d.lookup(N('CropBox')) instanceof PDFArray)) d.delete(N('CropBox')); d.set(N('Type'), N('Page'));
    const c = d.get(N('Contents')); if (!c) return true; const l = c instanceof PDFRef && ctx.lookup(c) instanceof PDFArray ? ctx.lookup(c).asArray() : c instanceof PDFArray ? c.asArray() : [c], v = l.filter(r => r instanceof PDFRef && ctx.lookup(r) instanceof PDFRawStream); if (!v.length && l.length) { kayip++; return false; } if (v.length < l.length || c instanceof PDFArray) d.set(N('Contents'), ctx.obj(v)); return true; });
  if (!liste.length) return { neden: 'sayfa' };
  const adlar = async d => { const c = d.get(N('Contents')), l = c instanceof PDFArray ? c.asArray() : [c]; return new Set(l.flatMap(r => { const o = ctx.lookup(r); return o instanceof PDFRawStream ? [...L1.decode(ac(o).b).matchAll(/\/([^\s/<>[\]()]+)\s+(?:[\d.]+\s+Tf|Do|gs|sh)\b/g)].map(m => m[1]) : []; })); };
  if (!sifre) for (const { d } of liste) { const R = d.get(N('Resources')); if (R && var1(R)) continue; kaynaklar ||= [...yer].map(([r]) => ctx.lookup(r)).flatMap(o => o instanceof PDFDict ? [o, o.lookup(N('Resources'))] : []).filter(o => o instanceof PDFDict && (o.has(N('Font')) || o.has(N('XObject'))) && !o.has(N('Type'))); const ist = await adlar(d); let iyi = null, en = 0; for (const k of kaynaklar) { let n = 0; for (const g of ['Font', 'XObject', 'ExtGState', 'Shading']) { const s = k.lookup(N(g)); if (s instanceof PDFDict) for (const a of s.keys()) if (ist.has(a.decodeText())) n++; } if (n > en) { en = n; iyi = k; } } d.set(N('Resources'), iyi || ctx.obj({})); } // kaynak sözlüğü kayıpsa: sayfanın andığı yazı tipi ve resim adlarını en çok taşıyan sözlük

  // yeni kök ve sayfa listesi; eskisinden yalnızca işe yarayan bölümler
  const ust = ctx.nextRef(), K = ctx.obj({ Type: 'Catalog', Pages: ust }); if (kok && !resim) for (const k of [...KALAN, ...(kayip ? [] : ['PageLabels', 'StructTreeRoot', 'MarkInfo'])]) { const v = kok.get(N(k)); if (v && var1(v)) K.set(N(k), v); }
  const diz = () => { ctx.assign(ust, ctx.obj({ Type: 'Pages', Kids: liste.map(s => s.ref), Count: liste.length })); for (const s of liste) s.d.set(N('Parent'), ust); }; diz(); const kr = ctx.register(K), bilgi = iz.map(d => d.get(N('Info'))).findLast(r => r && ctx.lookup(r) instanceof PDFDict); ctx.trailerInfo.Root = kr; if (bilgi) ctx.trailerInfo.Info = bilgi; if (sifre) { ctx.trailerInfo.Encrypt = sifre.get(N('Encrypt')); ctx.trailerInfo.ID = iz.map(d => d.get(N('ID'))).findLast(Boolean); }

  // yarım kalan akışlar onarılır, kullanılmayan nesneler atılır
  const sahipsiz = [...ctx.enumerateIndirectObjects()].filter(([, o]) => o instanceof PDFRawStream && (o.dict.has(N('Length1')) || !['Type', 'Subtype', 'Length2', 'N', 'FunctionType', 'PatternType', 'ShadingType', 'Width'].some(k => o.dict.has(N(k))) && o.contents.length < 1e5)); // kaydı kaybolmuş yazı tipi dosyaları ve harf tabloları
  const bozuk = new Set(), var2 = ulas(ctx, [kr, ...(bilgi ? [bilgi] : []), ...(sifre ? [ctx.trailerInfo.Encrypt, ctx.trailerInfo.ID] : [])]); for (const [r] of ctx.enumerateIndirectObjects()) if (!var2.has(r)) ctx.delete(r); let i = 0;
  const yok = new Set(); if (!sifre) for (const r of var2) { const o = ctx.lookup(r); if (++i % 40 === 0) { ilerle?.('Sayfalar toparlanıyor…', .5 + .3 * i / var2.size); await nefes(); } if (o === undefined) { bozuk.add(r); yok.add(r); continue; } if (o instanceof PDFRawStream && await akisOnar(ctx, r, o, kesik, crlf)) bozuk.add(r); }
  for (const [, o] of ctx.enumerateIndirectObjects()) if (o instanceof PDFDict && bozuk.has(o.get(N('ToUnicode')))) { const r = o.get(N('ToUnicode')), a = ctx.lookup(r), t = a instanceof PDFRawStream && harfTablosu(L1.decode(ac(a).b)); if (t) ctx.assign(r, PDFRawStream.of(ctx.obj({ Length: t.length }), bayt(t))); else o.delete(N('ToUnicode')); }
  let harfsiz = new Set(); if (!sifre) { const fontlar = [...ctx.enumerateIndirectObjects()].map(x => x[1]).filter(o => o instanceof PDFDict && (o.lookup(N('Type')) === N('Font') || o.has(N('BaseFont')))), kayipMi = v => v instanceof PDFRef && (bozuk.has(v) || !(ctx.lookup(v) instanceof PDFRawStream)); // yazı tipi dosyası kaybolduysa yerine yenisi konur
    const eksikFont = fontlar.some(o => { if (o.has(N('FontDescriptor')) && !(o.lookup(N('FontDescriptor')) instanceof PDFDict) || o.has(N('DescendantFonts')) && !(o.lookup(N('DescendantFonts')) instanceof PDFArray && o.lookup(N('DescendantFonts')).lookup(0) instanceof PDFDict)) return true; const fd = o.lookup(N('FontDescriptor')); return fd instanceof PDFDict && ['FontFile', 'FontFile2', 'FontFile3'].some(k => fd.has(N(k)) && kayipMi(fd.get(N(k)))); }) || liste.some(({ d }) => { const R = d.lookup(N('Resources')), F = R instanceof PDFDict ? R.lookup(N('Font')) : null; return !(F instanceof PDFDict) ? /\sTf\b/.test([...(sozlukDizi(d.lookup(N('Contents'))) || [d.get(N('Contents'))])].map(r => ctx.lookup(r)).filter(o => o instanceof PDFRawStream).map(o => L1.decode(ac(o).b)).join('\n')) : F.keys().some(k => F.lookup(k) === undefined); }) || liste.some(s => s.icerik);
    if (eksikFont) try { ilerle?.('Yazı tipleri tamamlanıyor…', .8); const y = await (await import('./onarfont.js')).yaziTipleri(ctx, liste, { kayipMi, cozAkis: o => ac(o).b, yerelVar, sahipsiz: sahipsiz.filter(([r]) => !kesik.has(r) && ctx.lookup(r) === undefined) }); harfsiz = y.harfsiz; for (const r of yok) if (ctx.lookup(r) !== undefined) { yok.delete(r); bozuk.delete(r); } } catch (e) { console.warn('yazı tipi', e); }
    for (const o of fontlar) fontTamamla(ctx, o); }
  for (const s of liste) { s.zarar = new Set(); if (!sifre) ulas(ctx, ['Contents', 'Resources'].map(k => s.d.get(N(k))).filter(Boolean), r => { if (bozuk.has(r)) s.zarar.add(r); }); }
  if (!sifre) { const bos = liste.filter(s => { const c = s.d.get(N('Contents')), l = c instanceof PDFArray ? c.asArray() : [c]; return l.some(r => s.zarar.has(r)) && !/\b(Tj|TJ|Do|sh|S|s|f|F|B|b|EI)\b|['"]\s/.test(l.map(r => ctx.lookup(r)).filter(o => o instanceof PDFRawStream).map(o => L1.decode(ac(o).b)).join('\n')); }); if (bos.length) { kayip += bos.length; liste = liste.filter(s => !bos.includes(s)); if (!liste.length) return { neden: 'sayfa' }; diz(); } } // içeriğinden hiçbir şey kalmayan sayfa boş gösterilmez, kaybolmuş sayılır
  const yaz = async () => { ctx.largestObjectNumber = Math.max(ctx.largestObjectNumber, ...[...var2].map(r => r.objectNumber)); return PDFWriter.forContext(ctx, 100).serializeToBuffer(); }; let cikti = await yaz();

  // son denetim: gerçekten açılıyor mu, zarar görmüş sayfalar çiziliyor mu. Çizilmeyen sayfada önce bozuk yazı tipi, sonra bozuk resim çıkarılır; yine olmazsa sayfa bırakılır
  const gecen = new Map(), cevap = (s, ms) => Promise.race([s, new Promise((_, j) => setTimeout(() => j(new Error('yanıt yok')), ms))]), ciz = async s => { const v = s.getViewport({ scale: .2 }), c = document.createElement('canvas'); c.width = Math.max(1, Math.min(400, v.width)); c.height = Math.max(1, Math.min(400, v.height)); await s.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; };
  const cikar = s => { s.adim = (s.adim || 0) + 1; if (s.adim === 1 && s.zarar.size) { for (const [, o] of ctx.enumerateIndirectObjects()) if (o instanceof PDFDict) for (const k of ['FontFile', 'FontFile2', 'FontFile3']) if (s.zarar.has(o.get(N(k)))) o.delete(N(k)); return; } if (s.adim === 2 && s.zarar.size) { for (const r of s.zarar) { const o = ctx.lookup(r); if (o instanceof PDFRawStream && o.dict.has(N('Subtype'))) ctx.assign(r, PDFRawStream.of(ctx.obj({ Type: 'XObject', Subtype: 'Form', BBox: [0, 0, 1, 1] }), new Uint8Array(0))); } return; } kayip++; liste = liste.filter(x => x !== s); };
  if (pdfAc && !sifre) for (let bak = 0, tur = 0; tur < 60; tur++) { let pdf, kotu = null; try { pdf = await cevap(pdfAc(cikti), 30000); } catch (e) { return { neden: 'sayfa', hata: e.message }; }
    const ilk = bak, sf = await Promise.all(liste.slice(ilk).map((_, i) => cevap(pdf.getPage(ilk + i + 1), 30000).catch(() => null))); // hepsi birden istenir: tek tek istemek bin sayfada yirmi saniye tutuyor
    for (; bak < liste.length; bak++) { const s = sf[bak - ilk]; if (s && bak > 2 && [...liste[bak].zarar].every(r => gecen.get(r) > 2)) continue; /* ortak yazı tipi üç sayfada çizildiyse öbürlerinde de çizilir */ ilerle?.('Sayfalar denetleniyor…', .8 + .2 * bak / liste.length); try { if (!s) throw new Error('sayfa yok'); await cevap(ciz(s), 6000); for (const r of liste[bak].zarar) gecen.set(r, (gecen.get(r) || 0) + 1); } catch { kotu = liste[bak]; break; } }
    pdf.loadingTask.destroy(); if (!kotu) break; cikar(kotu); if (!liste.length) return { neden: 'sayfa' }; diz(); cikti = await yaz(); }
  return { bytes: cikti, sayfa: liste.length, toplam: resim ? 0 : Math.max(toplam, liste.length + kayip), kayip, eksik: liste.flatMap((s, k) => s.zarar.size && !harfsiz.has(s) ? [k + 1] : []), harfsiz: liste.flatMap((s, k) => harfsiz.has(s) ? [k + 1] : []), resim, crlf };
}

// ---------- sonucu anlatma ----------
const TAM = /\/Type\s*\/Page(?![A-Za-z])/g;
export const sayfaGizli = b => { const l = new Set(), t = b.length < 3e7 ? L1.decode(b) : ''; for (const m of t.matchAll(TAM)) { const i = t.lastIndexOf(' obj', m.index); if (i > 0 && m.index - i < 4000) l.add(/(\d+)\s+\d+$/.exec(t.slice(Math.max(0, i - 16), i))?.[1]); if (l.size > 1) return true; } return false; }; // tek sayfa açılan dosyada birden çok sayfa nesnesi var mı
export function neden(o) { // onarılamayan dosya neden açılmıyor
  if (o.tur === 'bos') return 'Dosyanın içi boş. İndirilirken ya da kopyalanırken yarıda kalmış, aslını yeniden al.';
  if (o.tur === 'web') return 'Bu dosya PDF değil, kaydedilmiş bir web sayfası.' + (o.metin ? ` İçinde şu yazıyor: "${o.metin}".` : '') + ' Belgeyi aldığın siteye girip yeniden indir.';
  if (o.tur === 'zip') return 'Bu dosya PDF değil, bir ZIP arşivi. Önce içindekileri klasöre çıkar.';
  if (o.tur === 'baska') return `Bu dosya PDF değil, adı yanlış yazılmış bir ${o.ad}.`;
  if (o.neden === 'metin') return 'Dosya aktarılırken yazı dosyası gibi kaydedilmiş, sayfaların asıl verisi kaybolmuş. Göndereni bulup aslını yeniden iste.';
  if (o.neden === 'parola') return 'Dosya hem parolalı hem bozuk, içindekiler okunamıyor. Aslını yeniden al.';
  if (o.neden === 'sayfa') return 'Dosyanın büyük bölümü eksik, kurtarılabilecek sayfa kalmamış. Aslını yeniden al.';
  return 'Bu dosya PDF değil ya da tanınmayacak kadar bozuk.';
}
export const kisa = o => o.kayip ? `bozuktu, ${o.toplam} sayfasından ${o.sayfa} tanesi kurtarıldı` : 'bozuktu, onarıldı'; // listelerde dosya adının yanına
const liste = l => l.length > 12 ? l.slice(0, 12).join(', ') + '…' : l.join(', ');
export function sonuc(o) { // onarılan dosya için { iyi, parca: [cümleler], yazi }. Cümleler ayrı durur ki tek tek çevrilebilsin
  const v = (iyi, ...parca) => ({ iyi, parca: parca.filter(Boolean), yazi: parca.filter(Boolean).join(' ') }), n = o.sayfa; if (o.resim) return v(false, `Sayfa bilgileri kaybolmuştu, içindeki ${n} büyük resim birer sayfa yapıldı. Sayfalardaki öbür yazılar kurtarılamadı.`);
  const eksik = !o.eksik.length ? '' : o.eksik.length === n ? 'Bazı sayfalarda eksikler olabilir.' : `Şu sayfalarda eksikler olabilir: ${liste(o.eksik)}.`, harf = !o.harfsiz?.length ? '' : `Yazı tipleri dosyanın kaybolan yerinde kaldığı için ${o.harfsiz.length < n ? `şu sayfalardaki harfler okunamıyor: ${liste(o.harfsiz)}.` : n > 1 ? 'sayfalardaki harfler okunamıyor.' : 'sayfadaki harfler okunamıyor.'}`;
  return v(!o.kayip && !harf && !eksik, o.kayip ? `Dosyadaki ${o.toplam} sayfanın ${n} tanesi kurtarıldı, ${o.kayip} sayfa kurtarılamadı.` : n > 1 ? `${n} sayfanın hepsi kurtarıldı.` : 'Sayfa kurtarıldı.', harf, eksik);
}
