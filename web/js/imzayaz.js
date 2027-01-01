// İmzalayanın koydukları (imza resmi, ad, tarih, yazı) belgenin üstüne işlenir. Gönderenin programı da imzalayanın "İmzalı kopyayı indir" düğmesi de bunu kullanır, iki kopya birbirinin aynısıdır
import { Doc } from './doc.js';
import { bake } from './bake.js';
import { fitText, layout, registerFonts, loadFamilies } from './text.js';

const orta = (v, a, b) => { v = +v; return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : a; }, duz = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]+/g, ' ').trim().slice(0, n), RESIM = /^data:image\/png;base64,[A-Za-z0-9+/]{40,2400000}={0,2}$/;
export function suz(y) { // karşıdan gelen veri: yalnızca beklenen alanlar, sınırları içinde
  const l = (Array.isArray(y?.l) ? y.l : []).slice(0, 300).map(o => ({ s: orta(Math.floor(o?.s), 0, 9999), x: orta(o?.x, 0, 1), y: orta(o?.y, 0, 1), w: orta(o?.w, .004, 1), h: orta(o?.h, .002, 1), ...(o?.t === 'imza' ? { t: 'imza', src: RESIM.test(o.src) ? o.src : null } : { t: 'yazi', m: duz(o?.m, 300), b: orta(o?.b, 4, 60), o: o?.o === 1 ? 1 : 0 }) })).filter(o => o.src || o.m);
  return { ad: duz(y?.ad, 80), z: orta(y?.z, 0, 4e12), l };
}
let yazi = null; const hazirla = () => yazi ||= (async () => { if (![...document.fonts].some(f => /MP Sans/.test(f.family))) registerFonts(new URL('../vendor/fonts/', import.meta.url).href); await loadFamilies(['sans'], true); })();
export async function imzali(bytes, ad, yanit) { // -> { bytes, sayfa: ilk imzanın sayfası }
  await hazirla(); const y = suz(yanit), d = await Doc.open(ad, bytes); if (!d) throw new Error('Belge açılamadı.');
  try {
    if (!y.l.some(o => o.t === 'imza' && o.s < d.pages.length)) throw Object.assign(new Error('Gelen imza boş.'), { kalici: true });
    for (const o of y.l) { const p = d.pages[o.s]; if (!p) continue; const { width: W, height: H } = p.vp(1), x = o.x * W, t = o.y * H, w = o.w * W, h = o.h * H;
      if (o.t === 'imza') { p.objs.push({ type: 'image', src: o.src, cx: x + w / 2, cy: t + h / 2, w, h, rot: 0 }); continue; }
      const q = { type: 'text', text: o.m, size: o.b, color: '#1b1b1b', rot: 0 }, g = layout(q).w; if (g > w) q.size = Math.max(3, q.size * w / g); fitText(q); q.cx = Math.max(q.w / 2, Math.min(W - q.w / 2, o.o ? x + w / 2 : x + q.w / 2)); q.cy = t + h / 2; p.objs.push(q); }
    d.dirty = true; const r = await bake(d, d.pages, { plain: true }); return { bytes: r.bytes, sayfa: y.l.find(o => o.t === 'imza').s, ad: y.ad, z: y.z };
  } finally { d.destroy(); }
}
