// İki belgeyi yan yana (ya da alt alta) açma: bir tarafta düzenleyici, öbür tarafta ikinci belge durur. Öbür tarafa tıklanınca düzenleyici oraya geçer, belgeler yerinden oynamaz; istenirse ikisi birlikte kayar
import { h, iconBtn, toast, ask } from './ui.js';
import { pdfjs } from './doc.js';
import { ed, el, views, svgFor, kanca, fit, setScale, ribbon } from './editor.js';
import { show as deger } from './hesap.js';

let d = null, taraf, sc, bol, bas1, bas2, kum, dik = localStorage.yanDik === '1', bag = localStorage.yanBag !== '0', oran = .5, sonda = true, olcek = 1, sigdir = true, fark = 0, son = null, gecis = false, ayni = false; // d: öbür taraftaki belge; sonda: o belge sağda (ya da altta)
const kutu = new Map(), L1 = () => ed.doc ? ed.doc.pages.map(p => views.get(p)) : [], L2 = () => d.pages.map(p => kutu.get(p));

// ---------- kaydırma yeri: sayfa sırası + o sayfanın neresi; sayfa boyları ayrı olsa da aynı yere denk gelir ----------
const satirlar = L => { const o = []; L.forEach((v, i) => { if (v && (!o.length || v.offsetTop > o.at(-1)[1] + 4)) o.push([i, v.offsetTop]); }); return o; };
function yer(s, L) { const S = satirlar(L), y = s.scrollTop + 12; if (!S.length) return 0; let k = 0; while (k + 1 < S.length && S[k + 1][1] <= y) k++; const a = S[k], b = S[k + 1] || [L.length, s.scrollHeight]; return a[0] + Math.max(0, Math.min(1, (y - a[1]) / (b[1] - a[1]))) * (b[0] - a[0]); }
function git(s, L, v) { const S = satirlar(L); if (!S.length) return; v = Math.max(0, Math.min(L.length, v)); let k = 0; while (k + 1 < S.length && S[k + 1][0] <= v) k++; const a = S[k], b = S[k + 1] || [L.length, s.scrollHeight]; s.scrollTop = Math.round(a[1] + (v - a[0]) / (b[0] - a[0]) * (b[1] - a[1]) - 12); s._kon = s.scrollTop; }
const benden = s => s._kon != null && Math.abs(s.scrollTop - s._kon) < 2; // kaymayı biz yaptıysak öbür tarafa geri yansımaz
const farkAl = () => { fark = ed.doc ? yer(sc, L2()) - yer(el.scroller, L1()) : 0; if (Math.abs(fark - Math.round(fark)) < .03) fark = Math.round(fark); };

// ---------- öbür taraftaki belgenin sayfaları ----------
const goz = new IntersectionObserver(l => l.forEach(e => { const v = e.target; v._gor = e.isIntersecting; if (v._gor) ciz(v); else { v._is?.cancel(); v._cizili = null; v.replaceChildren(); } }), { rootMargin: '700px 0px' });
function diz(koru) {
  if (!d) return; const y = koru ? yer(sc, L2()) : null; if (sigdir && sc.clientWidth) olcek = Math.max(.2, Math.min(1.6, (sc.clientWidth - 56) / Math.max(...d.pages.map(p => p.size[0])))); const var1 = new Set(d.pages); for (const [p, v] of kutu) if (!var1.has(p)) { goz.unobserve(v); v.remove(); kutu.delete(p); }
  const l = d.pages.map((p, i) => { let v = kutu.get(p); if (!v) { v = h('div.ypage'); v._p = p; kutu.set(p, v); } const [w, b] = p.size, key = `${olcek}|${p.rot}|${w}|${p.src}`; v.setAttribute('aria-label', `Sayfa ${i + 1}`); if (v._key !== key) { v._key = key; v._cizili = null; v.style.width = w * olcek + 'px'; v.style.height = b * olcek + 'px'; } return v; });
  if (sc.children.length !== l.length || l.some((v, i) => sc.children[i] !== v)) sc.replaceChildren(...l); l.forEach(v => { goz.unobserve(v); goz.observe(v); }); if (y != null) git(sc, L2(), y); say();
}
async function ciz(v) {
  const p = v._p, key = v._key; if (v._cizili === key) return ust(v); v._cizili = key; v._is?.cancel(); if (!p.pdf) return ust(v);
  const [w, b] = p.size, s = Math.min(olcek * Math.min(devicePixelRatio || 1, 2), Math.sqrt(2.4e7 / (w * b))), vp = p.vp(s), c = h('canvas', { width: Math.floor(vp.width), height: Math.floor(vp.height) }), is = v._is = p.pdf.render({ canvas: c, viewport: vp, annotationMode: pdfjs.AnnotationMode.ENABLE });
  try { await is.promise; } catch (e) { if (v._cizili === key) { v._cizili = null; if (e.name !== 'RenderingCancelledException') console.warn('yan sayfa', e.message); } return; } if (v._key !== key || !v._gor) return; v.querySelector('canvas')?.remove(); v.prepend(c); ust(v);
}
async function ust(v) { // kaydedilmemiş eklemeler ve doldurulan alanlar da görünsün
  const p = v._p; v.querySelector('.ov')?.remove(); v.append(svgFor(p)); if (!p.pdf || p.src !== d?.main || !Object.keys(d.forms).length) return; const f = d.forms, an = await p.pdf.getAnnotations().catch(() => []); if (!v._gor || !d) return; v.querySelector('.yform')?.remove(); const k = h('div.yform'), [w, b] = p.size;
  for (const a of an) { if (a.subtype !== 'Widget' || f[a.fieldName] === undefined) continue; const r = p.viewRect(a.rect), t = f[a.fieldName], on = a.checkBox || a.radioButton ? t === (a.checkBox ? a.exportValue : a.buttonValue) : null, punto = Math.max(6, Math.min(12, r[3] * .7)); k.append(h('span', { style: { left: r[0] / w * 100 + '%', top: r[1] / b * 100 + '%', width: r[2] / w * 100 + '%', height: r[3] / b * 100 + '%', fontSize: punto * olcek + 'px', whiteSpace: a.multiLine ? 'pre-wrap' : 'nowrap' } }, on === null ? String(deger(null, t) ?? '') : on ? '✓' : '')); }
  v.append(k);
}

// ---------- pencere ----------
const adi = x => x.name.replace(/\.pdf$/i, '');
function say() { if (!d) return; const yaz = (b, x, s, L, etkin) => { const n = Math.min(x.pages.length, Math.floor(yer(s, L) + .35) + 1); b.children[0].textContent = adi(x) + (x.dirty ? ' •' : ''); b.children[0].title = x.name; b.children[1].textContent = `${n} / ${x.pages.length}`; b.title = etkin ? '' : 'Bu tarafta çalışmak için tıkla'; }; if (ed.doc) yaz(bas1, ed.doc, el.scroller, L1(), true); yaz(bas2, d, sc, L2(), false); }
function yerlestir() { // hangi taraf nerede, ne kadar yer kaplıyor
  el.yalan.classList.toggle('dik', dik); el.taraf.style.order = sonda ? 1 : 3; taraf.style.order = sonda ? 3 : 1; el.taraf.style.flexGrow = sonda ? oran : 1 - oran; taraf.style.flexGrow = sonda ? 1 - oran : oran; bol.setAttribute('aria-orientation', dik ? 'horizontal' : 'vertical'); bol.setAttribute('aria-valuenow', Math.round(oran * 100));
  const [z, y] = kum.children; z.classList.toggle('on', bag); z.setAttribute('aria-pressed', bag); z.title = bag ? 'Birlikte kayıyorlar, ayırmak için tıkla' : 'Ayrı kayıyorlar, birlikte kaydırmak için tıkla'; z.replaceChildren(iconBtn(bag ? 'link' : 'unlink', '', () => {}).firstChild); y.title = dik ? 'Yan yana koy' : 'Alt alta koy'; y.setAttribute('aria-label', y.title); y.replaceChildren(iconBtn(dik ? 'square-split-horizontal' : 'split-square-vertical', '', () => {}).firstChild); (dik === sonda ? bas1 : bas2).append(kum); // düğmeler yan yana dururken sağdaki, alt alta dururken üstteki başlıkta
}
function kur() {
  bas1 = h('div.ybas.etkin', {}, h('b'), h('small')); bas2 = h('div.ybas', { onclick: e => { if (!e.target.closest('button')) gec(); } }, h('b'), h('small'));
  kum = h('span.ykum', { onclick: e => e.stopPropagation() }, iconBtn('link', 'Birlikte kaydır', () => { bag = !bag; localStorage.yanBag = bag ? '1' : '0'; if (bag) farkAl(); yerlestir(); toast(bag ? 'İki taraf birlikte kayacak.' : 'İki taraf ayrı ayrı kayacak.', { ms: 2500 }); }), iconBtn('split-square-vertical', 'Alt alta koy', () => { dik = !dik; localStorage.yanDik = dik ? '1' : '0'; const a = yer(el.scroller, L1()), b = yer(sc, L2()); yerlestir(); sigdirIki(); git(el.scroller, L1(), a); git(sc, L2(), b); }), iconBtn('x', 'Tek belgeye dön', kapat));
  sc = h('div.yscroll', { tabIndex: -1, 'aria-label': 'İkinci belge' }); sc.addEventListener('scroll', () => { if (!d) return; say(); if (benden(sc)) return; sc._kon = null; if (bag && ed.doc) git(el.scroller, L1(), yer(sc, L2()) - fark); }, { passive: true });
  sc.addEventListener('pointerdown', e => { if (e.button || e.offsetX > sc.clientWidth && e.target === sc || e.offsetY > sc.clientHeight && e.target === sc) return; e.preventDefault(); gec(); }); sc.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); sigdir = false; const y = yer(sc, L2()); olcek = Math.max(.2, Math.min(5, olcek * (e.deltaY < 0 ? 1.1 : 1 / 1.1))); diz(); git(sc, L2(), y); if (bag && ed.doc) { ed.doc.fit = null; setScale(olcek); } }, { passive: false });
  taraf = h('div.ytaraf.diger', {}, bas2, sc); bol = h('div.ybol', { role: 'separator', tabIndex: 0, 'aria-label': 'İki tarafın genişliği', 'aria-valuemin': 20, 'aria-valuemax': 80, title: 'Sürükleyerek ayarla, çift tıklayınca eşitlenir', ondblclick: () => ayarla(.5), onkeydown: e => { const k = { ArrowLeft: -.05, ArrowUp: -.05, ArrowRight: .05, ArrowDown: .05 }[e.key]; if (k) { e.preventDefault(); ayarla(oran + k); } } });
  bol.onpointerdown = e => { e.preventDefault(); bol.setPointerCapture(e.pointerId); el.yalan.classList.add('suruk'); }; bol.onpointermove = e => { if (!bol.hasPointerCapture(e.pointerId)) return; const r = el.yalan.getBoundingClientRect(); oran = Math.max(.2, Math.min(.8, dik ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width)); yerlestir(); }; bol.onpointerup = bol.onpointercancel = () => { el.yalan.classList.remove('suruk'); };
  new ResizeObserver(() => { if (d && sigdir && sc.clientWidth && sc.clientWidth !== sc._en) { sc._en = sc.clientWidth; diz(true); } }).observe(sc);
}
const ayarla = k => { oran = Math.max(.2, Math.min(.8, k)); yerlestir(); }, sigdirIki = () => { if (ed.doc) fit('w'); sigdir = true; diz(); };

export async function ac(b, { solda = false, kopya = false } = {}) { // b öbür tarafa açılır
  if (!ed.doc || b === ed.doc && !kopya) return; if (!sc) kur(); for (const v of kutu.values()) goz.unobserve(v); kutu.clear(); sc.replaceChildren(); d = b; son = ed.doc; ayni = kopya; sonda = !solda; sigdir = true; if (!bas1.isConnected) { el.taraf.prepend(bas1); el.yalan.append(bol, taraf); } el.yalan.classList.add('acik'); yerlestir();
  const a = yer(el.scroller, L1()); sigdirIki(); git(el.scroller, L1(), a); const k = b.scale || olcek; if (kopya) git(sc, L2(), a); else sc.scrollTop = sc._kon = (b.scroll || 0) / k * olcek; farkAl(); ribbon(); if (+(localStorage.yanIpucu || 0) < 2) { localStorage.yanIpucu = +(localStorage.yanIpucu || 0) + 1; toast('İkisi de düzenlenebilir: çalışmak istediğin tarafa tıkla. Zincir düğmesi birlikte kaymayı açıp kapatır.', { ms: 9000 }); }
}
export function kapat() { if (!d) return; for (const v of kutu.values()) { v._is?.cancel(); goz.unobserve(v); } kutu.clear(); sc.replaceChildren(); d.scroll = sc.scrollTop; d = null; ayni = false; bas1.remove(); bol.remove(); taraf.remove(); el.yalan.classList.remove('acik', 'dik'); el.taraf.style.flexGrow = el.taraf.style.order = ''; const y = yer(el.scroller, L1()); if (ed.doc) { fit('w'); git(el.scroller, L1(), y); ribbon(); } }
async function gec() { // öbür taraf düzenlenen taraf olur: iki belge de olduğu yerde kalır
  if (!d || gecis) return; gecis = true; try {
    const a = ed.doc || son, b = d, yb = sc.scrollTop, kb = olcek, sb = sigdir, ya = el.scroller.scrollTop, ka = ed.scale, sa = ed.doc ? ed.doc.fit === 'w' : true; sonda = !sonda; yerlestir(); fark = -fark;
    if (a === b) { b.fit = sb ? 'w' : null; setScale(kb, false); el.scroller.scrollTop = el.scroller._kon = yb; } else { b.scale = kb; b.fit = sb ? 'w' : null; b.scroll = yb; for (const v of kutu.values()) { v._is?.cancel(); goz.unobserve(v); } kutu.clear(); sc.replaceChildren(); d = a; await ed.app.select(b); el.scroller._kon = el.scroller.scrollTop; son = b; }
    olcek = ka; sigdir = sa; diz(); sc.scrollTop = ya; sc._kon = sc.scrollTop; say();
  } finally { gecis = false; }
}
kanca.yan = {
  acik: () => !!d, belge: () => d,
  kay() { if (!d || !ed.doc) return; say(); if (benden(el.scroller)) return; el.scroller._kon = null; if (bag && !gecis) git(sc, L2(), yer(el.scroller, L1()) + fark); },
  olcek() { if (!d || !ed.doc || gecis || !bag) return; const y = yer(sc, L2()); sigdir = ed.doc.fit === 'w'; if (!sigdir) olcek = ed.scale; diz(); git(sc, L2(), y); },
  goster() { if (!d || gecis) return; if (!ed.doc) return; if (ed.doc === d && !ayni) return kapat(); if (ayni && ed.doc !== d) ayni = false; son = ed.doc; farkAl(); say(); }, // etkin tarafta başka bir belge açıldı
  gitti(x) { if (x === d) kapat(); }, // belge kapatıldı
  sec(x) { if (!d || gecis || x !== d || ayni) return false; if (!son || !ed.app.docs().includes(son)) { kapat(); return false; } gec(); return true; }, // sekmesine tıklanan belge zaten öbür tarafta
  yenile() { if (!d) return; say(); if (ed.doc === d || kutu.size !== d.pages.length) { diz(true); for (const v of kutu.values()) if (v._gor && v._cizili) ust(v); } }
};
async function ikiAc() { // hiç belge açık değilken: seçilen iki dosya yan yana açılır, tek dosya seçildiyse yanına ne konacağı sorulur
  const var1 = new Set(ed.app.docs()); await ed.app.open(); const L = ed.app.docs(), y = L.filter(x => !var1.has(x)); if (!ed.doc) return; if (y.length > 1) { await ed.app.select(y[0]); return ac(y[1]); } return yanYana();
}
export async function yanYana(b) { // komut: b verilmediyse sorar
  if (!ed.doc) return ikiAc(); if (b) return ac(b); if (d) return kapat(); const L = ed.app.docs().filter(x => x !== ed.doc), once = ed.doc; if (L.length === 1) return ac(L[0]);
  const r = await ask({ title: 'İki belgeyi yan yana aç', text: 'Açık belgenin yanında duracak belgeyi seç. İkisini de düzenleyebilirsin.', fields: [{ key: 'b', type: 'cards', label: 'Yanına ne açılsın', options: [...L.slice(0, 8).map((x, i) => [String(i), adi(x), `${x.pages.length} sayfa`, 'file-text']), ['dosya', 'Başka bir dosya', 'Bilgisayarından seçersin', 'folder-open'], ['ayni', 'Aynı belge', 'Aynı belgenin iki ayrı yerini birden görürsün', 'copy']] }], ok: 'Aç' }); if (!r) return;
  if (r.b === 'ayni') return ac(once, { kopya: true }); if (r.b !== 'dosya') return ac(L[+r.b]); await ed.app.open(); if (ed.doc && ed.doc !== once && ed.app.docs().includes(once)) await ac(once, { solda: true });
}
