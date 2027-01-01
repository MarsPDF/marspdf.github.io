// Dönüştürme resimleri: sayfanın görüntüsü, kırpma, gömülü resmin kendisi ve uygun sıkıştırma
import { TEXT_OPS } from './analiz.js';
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const toBytes = (c, type, q) => new Promise((ok, no) => c.toBlob(async b => b ? ok(new Uint8Array(await b.arrayBuffer())) : no(new Error('Resim oluşturulamadı.')), type, q));

export async function render(p, { dpi = 200, text = true, only, bg = '#ffffff' } = {}) { // sayfayı çiz; istenirse yazısız
  const [W, H] = p.size, k = Math.min(dpi / 72, Math.sqrt(40e6 / (W * H))), vp = p.vp(k), c = canvas(vp.width, vp.height); let hide = 0;
  const filter = only ? (i, l) => only(i, l) : text ? undefined : (i, l) => !TEXT_OPS.has((l?.fnArray || [])[i]);
  if (bg !== '#ffffff') c.getContext('2d'); // pdf.js tuvali saydamlıksız açar; önce biz açarsak saydam kalır, yoksa boş yerler siyah olur
  await p.pdf.render({ canvas: c, viewport: vp, background: bg, ...(filter ? { operationsFilter: filter } : {}) }).promise; return { c, k };
}
export function crop({ c, k }, b, pad = 0) { const x = Math.max(0, Math.floor((b[0] - pad) * k)), y = Math.max(0, Math.floor((b[1] - pad) * k)), w = Math.min(c.width, Math.ceil((b[2] + pad) * k)) - x, h = Math.min(c.height, Math.ceil((b[3] + pad) * k)) - y, o = canvas(w, h); o.getContext('2d').drawImage(c, -x, -y); return { c: o, box: [x / k, y / k, (x + w) / k, (y + h) / k] }; }

export async function encode(c, { alpha = false, jpeg } = {}) { // fotoğraf JPEG, çizim ve ekran görüntüsü PNG
  let photo = jpeg; if (photo == null && !alpha) { const s = canvas(Math.min(96, c.width), Math.min(96, c.height)), x = s.getContext('2d', { willReadFrequently: true }); x.imageSmoothingEnabled = false; x.drawImage(c, 0, 0, s.width, s.height); const d = x.getImageData(0, 0, s.width, s.height).data, set = new Set(); for (let i = 0; i < d.length; i += 4) set.add((d[i] >> 2) << 12 | (d[i + 1] >> 2) << 6 | d[i + 2] >> 2); photo = set.size > .16 * s.width * s.height && set.size > 260 && c.width * c.height > 12000; }
  const png = photo && !alpha; return { bytes: await toBytes(c, png ? 'image/jpeg' : 'image/png', .92), ext: png ? 'jpeg' : 'png', w: c.width, h: c.height };
}
export function oneBit(ctx, c, force) { // iki renkli resim: her nokta tek bit, dosya küçük ve keskin; başka renk varsa null
  const w = c.width, hh = c.height, row = (w + 7) >> 3, o = new Uint8Array(row * hh), x = c.getContext('2d', { willReadFrequently: true }); let odd = 0; for (let y0 = 0; y0 < hh; y0 += 512) { const n = Math.min(512, hh - y0), q = x.getImageData(0, y0, w, n).data; for (let y = 0; y < n; y++) for (let X = 0, i = y * w * 4; X < w; X++, i += 4) { const v = q[i] * 2 + q[i + 1] * 5 + q[i + 2]; if (v > 1100) o[(y0 + y) * row + (X >> 3)] |= 128 >> (X & 7); if (v > 160 && v < 1880) odd++; } if (!force && odd > .002 * w * hh) return null; }
  return ctx.register(ctx.flateStream(o, { Type: 'XObject', Subtype: 'Image', Width: w, Height: hh, ColorSpace: 'DeviceGray', BitsPerComponent: 1 })); }
const get = (pdf, id) => new Promise(r => { const store = String(id).startsWith('g_') ? pdf.commonObjs : pdf.objs, t = setTimeout(() => r(null), 6000); try { store.get(id, v => { clearTimeout(t); r(v); }); } catch { clearTimeout(t); r(null); } });
export async function embedded(p, i) { // PDF'in içindeki resmin kendi çözünürlüğündeki hali -> {c, alpha}
  let o = i.data && typeof i.data === 'object' && (i.data.bitmap || i.data.data) ? i.data : i.id ? await get(p.pdf, i.id) : null; if (!o) return null; const w = o.width, h = o.height; if (!w || !h) return null; const c = canvas(w, h), x = c.getContext('2d'); let alpha = false;
  if (o.bitmap) { x.drawImage(o.bitmap, 0, 0); alpha = true; } else if (o.data) { const im = x.createImageData(w, h), d = im.data, s = o.data; if (o.kind === 3 || s.length === w * h * 4) { d.set(s.subarray ? s.subarray(0, d.length) : s); alpha = true; } else if (o.kind === 2 || s.length === w * h * 3) for (let a = 0, b = 0; a < d.length; a += 4, b += 3) { d[a] = s[b]; d[a + 1] = s[b + 1]; d[a + 2] = s[b + 2]; d[a + 3] = 255; } else { const row = (w + 7) >> 3; for (let y = 0; y < h; y++) for (let q = 0; q < w; q++) { const v = s[y * row + (q >> 3)] >> (7 - (q & 7)) & 1 ? 255 : 0, a = (y * w + q) * 4; d[a] = d[a + 1] = d[a + 2] = v; d[a + 3] = 255; } } x.putImageData(im, 0, 0); } else return null;
  if (alpha) { const s = canvas(Math.min(64, w), Math.min(64, h)), y = s.getContext('2d', { willReadFrequently: true }); y.drawImage(c, 0, 0, s.width, s.height); const d = y.getImageData(0, 0, s.width, s.height).data; alpha = false; for (let k = 3; k < d.length; k += 4) if (d[k] < 250) { alpha = true; break; } } return { c, alpha };
}
export const upright = i => i.m[0] > 0 && i.m[3] < 0 && !i.skew;

const unblob = async b => { const m = await createImageBitmap(b), c = canvas(m.width, m.height); c.getContext('2d').drawImage(m, 0, 0); m.close(); return c; };
export class Pics { // belge boyunca resimler: aynı resim bir kez saklanır, sayfa görüntüsü bir kez çizilir
  constructor(opt = {}) { this.dpi = opt.dpi || 220; this.list = []; this.page = null; this.sheets = {}; this.cache = new Map(); }
  async sheet(p, text = true) { const z = text ? p.shot : p.bare; if (z) { if (this.scan !== z) { this.scan = z; this.scanC = await unblob(z.blob); } return { c: this.scanC, k: z.k }; } if (this.page !== p) { this.page = p; this.sheets = {}; } const k = text ? 'full' : 'bare'; return this.sheets[k] ||= await render(p, { dpi: this.dpi, text }); }
  add(e) { let h = 2166136261; const b = e.bytes, step = Math.max(1, Math.floor(b.length / 4096)); for (let i = 0; i < b.length; i += step) h = Math.imul(h ^ b[i], 16777619); const key = `${b.length}|${h}|${e.w}x${e.h}`, old = this.list.find(q => q.key === key); if (old) return old; const n = { ...e, key, no: this.list.length + 1 }; this.list.push(n); return n; }
  async fig(p, f) { // şekil ya da resim -> {pic, box}
    if (f.shot) return { pic: this.add(await encode(await unblob(f.shot))), box: f.box }; const i = f.img; if (i && upright(i) && !i.clipped && !i.mask && i.a > .98 && !f.text?.length) { const key = i.id && String(i.id).startsWith('g_') ? i.id : null; if (key && this.cache.has(key)) return { pic: this.cache.get(key), box: i.full }; const e = await embedded(p, i).catch(() => null); if (e) { let c = e.c; const lim = 2600; if (Math.max(c.width, c.height) > lim) { const q = lim / Math.max(c.width, c.height), s = canvas(c.width * q, c.height * q), x = s.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, s.width, s.height); c = s; } const pic = this.add(await encode(c, { alpha: e.alpha })); if (key) this.cache.set(key, pic); return { pic, box: i.full }; } }
    const s = await this.sheet(p, f.k !== 'under'), q = crop(s, f.box, f.k === 'under' ? 0 : .6); return { pic: this.add(await encode(q.c)), box: q.box }; }
  async area(p, b, text = false) { const q = crop(await this.sheet(p, text), b); return { pic: this.add(await encode(q.c)), box: q.box }; }
}
