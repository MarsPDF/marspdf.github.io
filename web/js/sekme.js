// Programın üstündeki belge sekmeleri: fareyle sürüklenip yeri değişir; sığmayınca iki uçtaki oklarla, tekerlekle ve parmakla kayar.
// Sekmeler her değişiklikte baştan yapılmaz, yalnızca değişen yeri yenilenir: kaydırılan şerit yerinde kalır, sürüklenen sekme elden kaçmaz.
import { h, icon, iconBtn, menu } from './ui.js';
import { logo } from './logo.js';
let A, D = [], C = null, kap, ev, sol, sag, hepsi, son, say = 0, tut = null, borc = null; // A: main.js'in işleri, D: açık belgeler, C: gösterilen, tut: sürüklenen sekme, borc: sürükleme bitince yapılacak çizim
const kutu = new WeakMap(), az = matchMedia('(prefers-reduced-motion:reduce)'), adi = d => d.name.replace(/\.pdf$/i, '');

export function kur(a) { // a: {yer, ana, sec, kapat, sagTik, sirala, mesgul, ayir: sekmeyi ayrı pencereye alma (yoksa kapalı), dondur: bu zaten ayrı pencere}
  A = a; const ok = (ic, ad, y) => iconBtn(ic, ad, () => kap.scrollBy({ left: y * Math.max(160, kap.clientWidth * .7), behavior: az.matches ? 'auto' : 'smooth' }), 'skay');
  ev = h('button.tab.home', { type: 'button', onclick: A.ana }, icon('house', 16), h('span', {}, 'Ana sayfa')); kap = h('div.sekmeler'); sol = ok('chevron-left', 'Sekmeleri sola kaydır', -1); sag = ok('chevron-right', 'Sekmeleri sağa kaydır', 1);
  hepsi = iconBtn('chevron-down', 'Açık belgelerin listesi', () => { menu(hepsi, D.map(d => [d === C ? 'check' : 'file-text', adi(d), () => A.sec(d)])); document.querySelector('.menu')?.classList.add('belgeli'); }, 'skay');
  A.yer.replaceChildren(h('button.marka', { type: 'button', title: 'Ana sayfaya git', onclick: A.ana }, logo(24, 11)), ev, sol, kap, sag, hepsi);
  const sekmesi = e => e.target.closest('.tab');
  kap.addEventListener('wheel', e => { if (e.ctrlKey || kap.scrollWidth <= kap.clientWidth + 1) return; e.preventDefault(); kap.scrollLeft += (e.deltaY || e.deltaX) * (e.deltaMode ? 30 : 1); }, { passive: false }); kap.addEventListener('scroll', uclar, { passive: true }); addEventListener('resize', tasma);
  kap.addEventListener('contextmenu', e => { e.preventDefault(); if (tut) { if (tut.oynadi) return; tut.birak(false); } const t = sekmesi(e); if (t) A.sagTik(t, t._d); });
  kap.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); }); kap.addEventListener('auxclick', e => { const t = e.button === 1 && sekmesi(e); if (t) A.kapat(t._d); }); // orta tuş kapatır
  kap.addEventListener('pointerdown', basildi); kap.addEventListener('touchmove', e => { if (tut) e.preventDefault(); }, { passive: false }); addEventListener('keydown', tus, true);
}

export function ciz(docs, cur, sagda) {
  if (tut) { borc = [docs, cur, sagda]; return; }
  D = docs; C = cur; ev.classList.toggle('on', !cur); const l = docs.map(sekme), x = kap.scrollLeft;
  if (l.length !== kap.childElementCount || l.some((e, i) => kap.children[i] !== e)) kap.replaceChildren(...l); while (hepsi.nextSibling) hepsi.nextSibling.remove(); A.yer.append(...sagda); kap.scrollLeft = x; tasma();
  if (cur !== son || docs.length !== say) kutu.get(cur)?.e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); son = cur; say = docs.length; uclar(); // şerit yalnızca başka belgeye geçilince ona kayar
}
function sekme(d) {
  let k = kutu.get(d); if (!k) { const ad = h('span'), b = h('button', { type: 'button', onclick: () => A.sec(d) }, ad); ad.setAttribute('translate', 'no'); k = { ad, b, e: h('div.tab', {}, b, iconBtn('x', 'Kapat', () => A.kapat(d))) }; k.e._d = d; kutu.set(d, k); }
  if (k.isim !== d.name) { k.b.title = k.isim = d.name; k.ad.textContent = adi(d); } const isaret = (ne, var1, yap) => { if (!!k[ne] === var1) return; k[ne]?.remove(); k[ne] = var1 ? yap() : null; };
  isaret('bulut', !!d.cloud, () => { const i = icon('cloud', 14); k.b.prepend(i); return i; }); isaret('kirli', !!d.dirty, () => { const i = h('i.dirty', { title: 'Kaydedilmedi' }); k.b.append(i); return i; });
  k.e.classList.toggle('on', d === C); k.b.ariaCurrent = d === C ? 'page' : null; return k.e;
}
function tasma() { const x = kap.scrollLeft; A.yer.classList.remove('tasti'); A.yer.classList.toggle('tasti', kap.scrollWidth > kap.clientWidth + 1); kap.scrollLeft = x; uclar(); } // oklar yalnızca sekmeler sığmayınca çıkar
function uclar() { const a = kap.scrollLeft < 2, b = kap.scrollLeft > kap.scrollWidth - kap.clientWidth - 2; sol.disabled = a; sag.disabled = b; kap.style.setProperty('--solu', a ? '0px' : '22px'); kap.style.setProperty('--sagi', b ? '0px' : '22px'); } // devamı olan uçta sekmeler silikleşir

function tus(e) { // Ctrl+Tab: sonraki belge, Ctrl+Shift+PageUp / PageDown: sekmeyi taşır, Ctrl+W: kapatır
  if (!e.ctrlKey || e.altKey || tut || !D.length || A.mesgul()) return; const i = D.indexOf(C), sekmeTusu = e.key === 'Tab', y = sekmeTusu ? e.shiftKey ? -1 : 1 : { PageUp: -1, PageDown: 1 }[e.key];
  if (y && e.shiftKey && !sekmeTusu) { if (C && D[i + y]) { const l = [...D]; l.splice(i, 1); l.splice(i + y, 0, C); akarak(() => A.sirala(l)); kutu.get(C).e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } }
  else if (y) A.sec(D[C ? (i + y + D.length) % D.length : y > 0 ? 0 : D.length - 1]); else if (C && !e.shiftKey && (e.key.toLowerCase() === 'w' || e.key === 'F4')) { if (!e.repeat) A.kapat(C); } else return; e.preventDefault(); e.stopPropagation();
}
function akarak(is) { // iş bitince her sekme eski yerinden yenisine kayar
  const once = new Map([...kap.children].map(q => [q, q.getBoundingClientRect().left])); is(); if (az.matches) return;
  for (const q of kap.children) { const f = once.get(q) - q.getBoundingClientRect().left; if (Math.abs(f) > .5) q.animate([{ transform: `translateX(${f}px)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' }); }
}

// ---------- sürükleme ----------
function basildi(e) { // fareyle biraz oynatınca, parmakla basılı tutunca başlar; yoksa tıklama ve kaydırma olduğu gibi çalışır
  const t = e.target.closest('.tab'); if (!t || tut || e.button || D.length < 2 && !A.ayir || e.target.closest('.ibtn')) return; const x0 = e.clientX, y0 = e.clientY, parmak = e.pointerType === 'touch'; let zam;
  const vaz = () => { clearTimeout(zam); removeEventListener('pointermove', oynat, true); for (const k of ['pointerup', 'pointercancel']) removeEventListener(k, vaz, true); };
  const oynat = q => { if (q.pointerId !== e.pointerId || Math.hypot(q.clientX - x0, q.clientY - y0) < (parmak ? 10 : 5)) return; vaz(); if (!parmak) surukle(t, x0, q); };
  addEventListener('pointermove', oynat, true); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, vaz, true); if (parmak) zam = setTimeout(() => { vaz(); surukle(t, x0, e); }, 350);
}
function surukle(t, x0, e) {
  const l = [...kap.children], i0 = l.indexOf(t), bas = kap.scrollLeft, yer = l.map(q => [q.offsetLeft, q.offsetLeft + q.offsetWidth]), [L0, R0] = yer[i0], adim = yer[1] ? R0 - L0 + yer[1][0] - yer[0][1] : 0; let kopuk = null, x = e.clientX, hedef = i0, akis = 0, once = 0, artan = 0;
  const kopar = q => { // şeridin iyice dışına çekilen sekme bırakılınca ayrı pencerede açılır
    const s = A.yer.getBoundingClientRect(), dis = A.ayir && e.pointerType !== 'touch' && (q.clientY > s.bottom + 46 || q.clientY < s.top - 24 || q.clientX < -24 || q.clientX > innerWidth + 24); if (dis && !kopuk) { kopuk = h('div.kopar', { role: 'status' }, icon('square-arrow-out-up-right', 18), h('span', {}, h('b', { translate: 'no' }, adi(t._d)), h('small', {}, A.dondur && l.length < 2 ? 'Ana pencerenin üstüne bırakırsan oraya döner' : 'Bırakınca ayrı pencerede açılır'))); document.body.append(kopuk); } else if (!dis && kopuk) { kopuk.remove(); kopuk = null; }
    t.classList.toggle('kopuk', !!kopuk); if (kopuk) { kopuk.style.left = Math.max(6, Math.min(innerWidth - kopuk.offsetWidth - 6, q.clientX + 14)) + 'px'; kopuk.style.top = Math.max(6, Math.min(innerHeight - kopuk.offsetHeight - 6, q.clientY + 14)) + 'px'; }
  };
  const koy = () => { // sürüklenen sekme fareyi izler, ortası geçilen sekmeler ona yer açar
    if (kopuk) { hedef = i0; l.forEach(q => { q.style.transform = ''; }); return; }
    const dx = Math.max(yer[0][0] - L0, Math.min(yer.at(-1)[1] - R0, x - x0 + kap.scrollLeft - bas)); hedef = i0; yer.forEach(([a, b], j) => { if (j > i0 && R0 + dx > (a + b) / 2) hedef++; else if (j < i0 && L0 + dx < (a + b) / 2) hedef--; });
    l.forEach((q, j) => { q.style.transform = q === t ? `translateX(${dx}px)` : j > i0 && j <= hedef ? `translateX(${-adim}px)` : j < i0 && j >= hedef ? `translateX(${adim}px)` : ''; });
  };
  const ak = z => { // uca yaklaşınca şerit de kayar
    const r = kap.getBoundingClientRect(), y = x < r.left + 40 ? x - r.left - 40 : x > r.right - 40 ? x - r.right + 40 : 0; if (y && once && tut.oynadi) { artan += Math.max(-1, Math.min(1, y / 60)) * .9 * Math.min(50, z - once); const n = Math.trunc(artan), s = kap.scrollLeft; artan -= n; if (n) { kap.scrollLeft += n; if (kap.scrollLeft !== s) koy(); } } once = z; akis = requestAnimationFrame(ak);
  };
  const git = q => { if (q.pointerId !== e.pointerId) return; if (q.type !== 'pointermove') return birak(q.type === 'pointerup'); x = q.clientX; if (Math.abs(x - x0) > 4) tut.oynadi = true; kopar(q); if (kopuk) tut.oynadi = true; koy(); }, kac = q => { if (q.key === 'Escape') { q.preventDefault(); q.stopImmediatePropagation(); birak(false); } }, DIN = ['pointermove', 'pointerup', 'pointercancel'];
  function birak(tamam) {
    if (!tut) return; for (const k of DIN) removeEventListener(k, git, true); removeEventListener('keydown', kac, true); cancelAnimationFrame(akis); if (kap.hasPointerCapture(e.pointerId)) kap.releasePointerCapture(e.pointerId);
    const yut = q => { q.stopPropagation(); q.preventDefault(); }; if (tut.oynadi) { addEventListener('click', yut, { capture: true, once: true }); setTimeout(() => removeEventListener('click', yut, true), 60); } // bırakınca gelen tıklama belge açmasın
    const ayri = tamam && !!kopuk; kopuk?.remove(); t.classList.remove('kopuk'); const sira = l.filter(q => q !== t); sira.splice(hedef, 0, t); const b = borc; tut = borc = null;
    akarak(() => { kap.classList.remove('suruk'); l.forEach(q => { q.style.transform = ''; }); if (b) ciz(...b); if (tamam && hedef !== i0) A.sirala(sira.map(q => q._d)); }); setTimeout(() => t.classList.remove('tutulan'), 170); if (ayri) A.ayir(t._d, true);
  }
  tut = { oynadi: e.pointerType !== 'touch', birak }; kap.classList.add('suruk'); t.classList.add('tutulan'); try { kap.setPointerCapture(e.pointerId); } catch { /* düğme o sırada bırakıldı */ }
  for (const k of DIN) addEventListener(k, git, true); addEventListener('keydown', kac, true); koy(); akis = requestAnimationFrame(ak);
}
