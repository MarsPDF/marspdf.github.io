// Taramayı temizle: taranmış sayfanın resmi beyazlatılır ve düzeltilir, siyah kenar, delgeç izi ve lekeler silinir.
// Sayfanın üstündeki yorumlar, bağlantılar, form alanları ve aranabilir yazı, düzeltilen sayfayla birlikte yerini korur.
import { PDFName, PDFDict, PDFArray, PDFNumber } from '../vendor/pdf-lib.js';
import { h, iconBtn, ask, toast, tel, DIL } from './ui.js';
import { ed, refreshAll, pageItems } from './editor.js';
import { moveObj, objBox } from './doc.js';
import { read } from './analiz.js';
import { embedded, canvas, upright } from './resim.js';
import { kucult } from './imgproc.js';
import { dropUnreachable } from './bake.js';
import { isci } from './isci.js';
import { scopeFields, scoped, guard, CMD } from './commands.js';
const N = PDFName.of.bind(PDFName), vazgec = stop => { if (stop?.()) throw Object.assign(new Error('Vazgeçildi.'), { quit: 1 }); }, SINIR = tel ? 220 : 300;

// ---------- sayfa taranmış mı, resmi nerede ----------
const bilgi = new WeakMap();
export async function tarama(p) { // -> { buyuk: en büyük resim, tek: sayfa yalnızca o resimden mi oluşuyor, yazi: üstünde görünen yazı var mı } ya da null
  if (!p.pdf) return null; if (bilgi.has(p.pdf)) return bilgi.get(p.pdf); const raw = await read(p), { W, H } = raw, kes = (v, m) => Math.max(0, Math.min(m, v)), im = raw.imgs.filter(i => !i.an).map(i => ({ i, a: (kes(i.x1, W) - kes(i.x0, W)) * (kes(i.y1, H) - kes(i.y0, H)) })).sort((a, b) => b.a - a.a);
  const gor = raw.chars.filter(c => !c.inv && !c.sp), ic = gor.filter(c => c.x > .12 * W && c.x < .88 * W && c.y > .1 * H && c.y < .9 * H).length; // kenara sonradan basılan kısa yazı (doğrulama adresi, sayfa numarası) sayfayı tarama olmaktan çıkarmaz
  let r = null; if (im.length && im.reduce((n, q) => n + q.a, 0) > .55 * W * H && ic < 40 && gor.length < 500) { const b = im[0].i, f = b.full; r = { buyuk: b, yazi: gor.length > 0, tek: im.length === 1 && !gor.length && !raw.lines.length && !raw.fills.length && !raw.art.length && upright(b) && !b.clipped && !b.mask && b.a > .98 && Math.abs(f[0]) < .01 * W && Math.abs(f[1]) < .01 * H && Math.abs(f[2] - W) < .01 * W && Math.abs(f[3] - H) < .01 * H }; }
  bilgi.set(p.pdf, r); return r;
}
async function resmi(p, t, sinir = SINIR) { // sayfanın kendi görüntüsü (yorumlar ve form alanları karışmadan) -> { c, dpi, uzun: işlenecek en uzun kenar, kutu }
  const [W, H] = p.size, e = await embedded(p, t.buyuk).catch(() => null), m = t.buyuk.m, gx = Math.hypot(m[0], m[1]) / 72, gy = Math.hypot(m[2], m[3]) / 72, dx = e ? e.c.width / gx : 200, dy = e ? e.c.height / gy : 200;
  if (t.tek && e && !e.alpha && Math.abs(dx / dy - 1) < .03) return { c: e.c, dpi: dx, uzun: Math.max(e.c.width, e.c.height) * Math.min(1, sinir / dx), ikili: Math.max(e.c.width, e.c.height) * Math.min(1, sinir * 1.35 / dx), kutu: t.buyuk.full };
  const dpi = Math.min(sinir, Math.max(t.yazi ? 200 : 150, dx, dy)), k = Math.min(dpi / 72, Math.sqrt(40e6 / (W * H))), vp = p.vp(k), c = canvas(vp.width, vp.height); await p.pdf.render({ canvas: c, viewport: vp, background: '#ffffff', annotationMode: 0 }).promise; return { c, dpi: k * 72, uzun: 1e5, kutu: [0, 0, W, H] };
}

// ---------- düzeltilen sayfada her şey yerinde kalsın ----------
const dondur = (x, y, W, H, deg) => { const a = -deg * Math.PI / 180, X = x - W / 2, Y = y - H / 2, c = Math.cos(a), s = Math.sin(a); return [X * c - Y * s + W / 2, X * s + Y * c + H / 2]; };
const sozcuk = (w, W, H, deg) => { const [x, y] = dondur(w[1] + w[3] / 2, w[2] + w[4] / 2, W, H, deg), o = [...w]; o[1] = x - w[3] / 2; o[2] = y - w[4] / 2; return o; };
async function gizliYazi(p) { // dosyanın içindeki yazı (tanıma katmanı ve kenara basılanlar) -> sözcükler
  const l = []; for (const i of (await pageItems(p)).items) { const n = i.str.length || 1, [X, Y, w, hh] = i.box, s = Math.sin(i.a), c = Math.cos(i.a), egik = Math.abs(s) > .004, yan = Math.abs(s) > .7, b = egik ? Math.min(hh, i.size * 1.15) : hh, boy = egik ? Math.max(1, (w - b * Math.abs(s)) / Math.abs(c)) : w; for (const z of i.str.matchAll(/\S+/g)) { const e = boy * z[0].length / n, t = ((z.index + z[0].length / 2) / n - .5) * boy; l.push(yan ? [z[0], ...i.box] : [z[0], X + w / 2 + t * c - e / 2, Y + hh / 2 + t * s - b / 2, e, b]); } } return l; /* eğik satırda her sözcük satırın eğimi üstünde */
}
function notlar(doc, pg, kay) { // dosyadaki yorum, bağlantı ve form alanları sayfayla birlikte kayar. kay: [x0,y0,x1,y1] -> [dx, dy]
  const A = pg.node.Annots(); if (!A) return; for (let i = 0; i < A.size(); i++) { const d = doc.context.lookup(A.get(i)); if (!(d instanceof PDFDict)) continue; const say = a => a.asArray().map(v => { v = doc.context.lookup(v); return v instanceof PDFNumber ? v.asNumber() : 0; }), R = d.lookup(N('Rect')); if (!(R instanceof PDFArray)) continue;
    const [dx, dy] = kay(say(R)), it = a => doc.context.obj(say(a).map((v, k) => v + (k % 2 ? dy : dx))); d.set(N('Rect'), it(R)); for (const k of ['QuadPoints', 'L', 'Vertices', 'CL']) { const v = d.lookup(N(k)); if (v instanceof PDFArray) d.set(N(k), it(v)); } const I = d.lookup(N('InkList')); if (I instanceof PDFArray) d.set(N('InkList'), doc.context.obj(I.asArray().map(x => { x = doc.context.lookup(x); return x instanceof PDFArray ? it(x) : x; }))); }
}

// ---------- asıl iş ----------
export async function temizleSayfalar(d, pages, ayar, { note, stop } = {}) { // -> { uygula, n, baska, egri, kara, leke, yazisiz } ; uygula() belgeyi değiştirir
  const is = new Map(), secili = new Set(); let baska = 0; for (const p of pages) { vazgec(stop); const t = await tarama(p); if (!t) { baska++; continue; } secili.add(p); const k = p.src + '|' + p.idx; if (is.has(k)) is.get(k).l.push(p); else is.set(k, { p, t, l: [p] }); }
  const L = [...is.values()], S = { n: secili.size, baska, egri: 0, kara: 0, leke: 0, yazisiz: false }; if (!L.length) return S; let bas = 0, biten = 0; note?.(0, L.length);
  const isciler = Array.from({ length: tel ? 1 : Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1, L.length)) }, isci);
  try { await Promise.all(isciler.map(async w => { while (bas < L.length) { vazgec(stop); const q = L[bas++], { c, dpi, uzun, ikili, kutu } = await resmi(q.p, q.t), b = await createImageBitmap(c); c.width = c.height = 0; q.kutu = kutu; q.r = await w.cagir('temizle', { resim: b, dpi, uzun, ikili, ayar }, [b]);
    for (const p of q.l) if (!p.objs.some(o => o.type === 'ocr')) { const y = await gizliYazi(p); if (y.length) (q.y ||= new Map()).set(p, y); else S.yazisiz = true; } if (q.r.deg) S.egri += q.l.length; if (q.r.kara) S.kara += q.l.length; S.leke += q.r.leke; note?.(++biten, L.length); } })); } finally { isciler.forEach(w => w.kapat()); }
  vazgec(stop); const git = []; for (const [s, l] of Map.groupBy(L, q => q.p.src)) { const disarda = d.pages.some(p => p.src === s && !secili.has(p) && is.has(s + '|' + p.idx)); // aynı sayfanın seçilmeyen kopyası değişmesin
    git.push(await d.rewrite(s, async doc => { for (const { p, r, kutu } of l) { const pg = doc.getPage(p.idx), v = p.vp(1), [W, H] = p.size, T = (x, y) => v.convertToPdfPoint(x, y), o = T(kutu[0], kutu[3]), a = T(kutu[2], kutu[3]), b = T(kutu[0], kutu[1]), M = [a[0] - o[0], a[1] - o[1], b[0] - o[0], b[1] - o[1], ...o].map(x => +x.toFixed(4)).join(' ');
      const im = r.bit ? doc.context.register(doc.context.flateStream(r.bit, { Type: 'XObject', Subtype: 'Image', Width: r.w, Height: r.h, ColorSpace: 'DeviceGray', BitsPerComponent: 1 })) : (await doc.embedJpg(new Uint8Array(await r.resim.arrayBuffer()))).ref;
      pg.node.set(N('Contents'), doc.context.register(doc.context.flateStream(`q ${M} cm /Tarama Do Q`))); pg.node.set(N('Resources'), doc.context.obj({ XObject: { Tarama: im } })); for (const k of ['Group', 'Thumb', 'PieceInfo', 'StructParents']) pg.node.delete(N(k));
      if (r.deg) notlar(doc, pg, ([x0, y0, x1, y1]) => { const c = v.convertToViewportPoint((x0 + x1) / 2, (y0 + y1) / 2), z = T(...dondur(...c, W, H, r.deg)); return [z[0] - (x0 + x1) / 2, z[1] - (y0 + y1) / 2]; }); }
      await doc.flush(); dropUnreachable(doc); }, null, disarda ? new Set(secili) : undefined)); }
  S.uygula = () => { for (const q of L) for (const p of q.l) { const [W, H] = p.size, g = q.r.deg; if (g) for (const o of p.objs) { if (o.type === 'ocr') o.words = o.words.map(w => sozcuk(w, o.w, o.h, g)); else { const b = objBox(o), x = b[0] + b[2] / 2, y = b[1] + b[3] / 2, z = dondur(x, y, W, H, g); moveObj(o, z[0] - x, z[1] - y); } } const y = q.y?.get(p); if (y) p.objs.unshift({ type: 'ocr', words: g ? y.map(w => sozcuk(w, W, H, g)) : y, w: W, h: H, cx: W / 2, cy: H / 2, rot: 0 }); p.raw0 = p.shot = p.bare = null; } git.forEach(f => f()); };
  return S;
}

// ---------- pencere ----------
const GOR = [['doc', 'Renkli', '', 'palette'], ['gri', 'Gri', '', 'contrast'], ['bw', 'Siyah beyaz', '', 'file-text']], oku = () => { try { return JSON.parse(localStorage.temizAyar || '{}'); } catch { return {}; } };
export const ayarAlan = (w = oku()) => [{ key: 'g', type: 'cards', label: 'Görünüm', cols: 3, value: w.g || 'doc', options: GOR }, { key: 'b', type: 'select', label: 'Beyazlatma', value: w.b || '1', options: [['0', 'Hafif'], ['1', 'Normal'], ['2', 'Güçlü']], hint: 'Arka yüzün yazısı görünüyorsa Güçlü yap. Soluk kurşun kalem kayboluyorsa Hafif yap.' }, { key: 'd', type: 'checkbox', label: 'Eğri sayfaları düzelt', value: w.d ?? true }, { key: 'k', type: 'checkbox', label: 'Siyah kenarları ve delgeç izlerini sil', value: w.k ?? true }, { key: 'l', type: 'checkbox', label: 'Küçük lekeleri sil', value: w.l ?? true }];
export const ayarOku = v => ({ gorunum: v.g || 'doc', guc: +(v.b ?? 1), duz: v.d !== false, kenar: v.k !== false, leke: v.l !== false });
export async function temizlePencere() {
  const d = ed.doc, n = d.pages.length, bul = []; let acik = true, at = 0, tok = 0, v0 = null, son = null;
  const ilk = await guard('Sayfalara bakılıyor…', async b => { for (const i of [ed.cur, ...d.pages.keys()]) { vazgec(b.stop); if (await tarama(d.pages[i])) return i; } return -1; }, 'Sayfalara bakılamadı: ', { stop: true }); if (ilk === undefined || d !== ed.doc) return; if (ilk < 0) return toast('Bu belgede taranmış sayfa yok. Bu araç, kâğıttan taranmış ya da fotoğrafı çekilmiş sayfalar içindir.', { ms: 9000 });
  const w = isci(), once = h('canvas'), sonra = h('canvas'), kol = h('input', { type: 'range', min: 0, max: 100, step: .1, value: 50, 'aria-label': 'Önceki ve sonraki hâli arasında kaydır' }), osk = h('div.osk', {}, sonra, h('div.oskon', {}, once), h('b.sol', {}, 'Önce'), h('b.sag', {}, 'Sonra'), h('i'), kol), box = h('div.pcan', {}, osk), cap = h('span', { role: 'status' }), prev = iconBtn('chevron-left', 'Önceki taranmış sayfa', () => git(-1)), next = iconBtn('chevron-right', 'Sonraki taranmış sayfa', () => git(1)), not = h('small.muted'), view = h('div.pview', {}, box, h('div.pnav', {}, prev, cap, next), not);
  kol.oninput = () => osk.style.setProperty('--b', kol.value + '%'); osk.style.setProperty('--b', '50%');
  const yazi = () => { const k = bul.indexOf(at); cap.textContent = `Sayfa ${at + 1}`; prev.disabled = k <= 0; next.disabled = k < 0 || k >= bul.length - 1; }, git = y => { const i = bul[bul.indexOf(at) + y]; if (i == null) return; at = i; yazi(); goster(); };
  const sigdir = (a, b) => { const k = Math.min((box.clientWidth - 16) / a, (box.clientHeight - 16) / b); osk.style.width = Math.round(a * k) + 'px'; osk.style.height = Math.round(b * k) + 'px'; }; // kutuya sığan en büyük boy
  const kaynak = async i => { if (son?.i === i) return son; const p = d.pages[i], { c, dpi } = await resmi(p, await tarama(p), 150), k = kucult(c, 1500); return son = { i, c: k, dpi: dpi * k.width / c.width }; };
  const goster = async () => { const my = ++tok; box.classList.add('wait'); try { const s = await kaynak(at); if (my !== tok || !acik) return; const b = await createImageBitmap(s.c), r = await w.cagir('temizle', { resim: b, dpi: s.dpi, uzun: 1e5, ayar: ayarOku(v0), bak: 1 }, [b]), m = await createImageBitmap(r.resim); if (my !== tok || !acik) return;
    for (const [t, q] of [[once, s.c], [sonra, m]]) { t.width = q.width; t.height = q.height; t.getContext('2d').drawImage(q, 0, 0); } m.close(); sigdir(s.c.width, s.c.height); osk.classList.add('var'); const e = Math.abs(r.deg); not.textContent = [e >= .1 && `${e.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} derece eğrilik düzeltildi`, r.kara && 'siyah kenar silindi', r.leke > 2 && `${r.leke.toLocaleString('tr-TR')} küçük leke silindi`].filter(Boolean).join(', ').replace(/^./, x => x.toLocaleUpperCase('tr')); } catch (e) { if (acik && my === tok) { console.error(e); not.textContent = 'Önizleme hazırlanamadı.'; } } finally { if (my === tok) box.classList.remove('wait'); } };
  const r = await ask({ title: 'Taramayı temizle', cls: 'prn.temz', body: view, fields: [...ayarAlan(), ...(n > 1 ? scopeFields() : [])], ok: DIL ? 'Taramayı temizle' : 'Temizle', /* İngilizcede "Temizle" formu boşaltmak demek */ onchange: v => { const k = JSON.stringify(ayarOku(v)); if (v0 && k === JSON.stringify(ayarOku(v0))) return; v0 = v; clearTimeout(goster.t); goster.t = setTimeout(goster, 120); }, check: v => v.button === 'ok' && n > 1 && !scoped(v).length ? 'Geçerli bir sayfa numarası yaz.' : '',
    onopen: async api => { v0 = api.read(); at = ilk; yazi(); goster(); const ro = new ResizeObserver(() => { if (!api.el.open) return ro.disconnect(); if (once.width > 300 || osk.classList.contains('var')) sigdir(once.width, once.height); }); ro.observe(box); for (let i = 0; i < n && acik; i++) { if (await tarama(d.pages[i]).catch(() => null)) { bul.push(i); yazi(); } } } });
  acik = false; tok++; w.kapat(); if (!r) return; localStorage.temizAyar = JSON.stringify({ g: r.g, b: r.b, d: r.d, k: r.k, l: r.l });
  await guard('Tarama temizleniyor…', async b => { const list = n > 1 ? scoped(r) : d.pages, S = await temizleSayfalar(d, list, ayarOku(r), { stop: b.stop, note: (i, k) => b.set(`Tarama temizleniyor: ${Math.min(i + 1, k)} / ${k}`, i / k) }); if (!S.uygula) return toast('Seçtiğin sayfalar taranmış değil, değişiklik yapılmadı.'); d.change(S.uygula); if (d === ed.doc) refreshAll(); sonuc(S); }, 'Temizlenemedi: ', { stop: true });
}
function sonuc(S) { const ek = [S.egri && `${S.egri} sayfanın eğriliği düzeldi`, S.kara && `${S.kara} sayfanın siyah kenarı silindi`].filter(Boolean).join(', '); toast(`${S.n} sayfa temizlendi.${ek ? ` ${ek}.` : ''}${S.baska ? ` Taranmış olmayan ${S.baska} sayfaya dokunulmadı.` : ''}`, { ms: 9000, ...(S.yazisiz ? { action: 'Yazıyı tanı', onaction: () => CMD.ocr.fn() } : {}) }); }
