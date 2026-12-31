// Telefonda belgedeki yazıyı seçme. Tarayıcıya bırakılınca Android'in menüsü belgenin, Chrome'un arama paneli de alt menünün üstünü kapatıyor;
// ikisi de yalnızca tarayıcının kendi seçiminde çıkar. Bu yüzden belgenin yazısı tarayıcının seçimine kapalıdır (tel.css). Basılı tutulan sözcüğü
// uygulama seçer, uçlardaki tutamaklar genişletir, yapılacak işler alttaki çubuktadır (telduzen.js).
import { h } from './ui.js';
import { ed, views, el, secimKutu } from './editor.js';
const S = { a: null, z: null, ka: null, kz: null, don: [], yazi: new Map(), suruk: null, son: 0 }; // a, z: { p, i, o } seçimin uçları: sayfa, sayfadaki kaçıncı yazı parçası, kaçıncı harf. ka, kz: tutamakların sayfadaki yeri
const HARF = /[\p{L}\p{N}_'’]/u, BAS = 420, rg = document.createRange(), kutu = (n, a, z) => { rg.setStart(n, a); rg.setEnd(n, z); return rg.getBoundingClientRect(); };
let degisti = () => {};
const yeri = p => { const R = views.get(p).getBoundingClientRect(), k = ed.scale; return r => [(r.left - R.left) / k, (r.top - R.top) / k, r.width / k, r.height / k]; }; // ekrandaki kutu -> sayfa ölçüsünde [x, y, en, boy]

function parcalar(p) { // sayfadaki yazı parçaları ve yerleri (sayfa ölçüsünde). r: yazının kendi kutusu, br: parçadan sonra satır bitiyor. Uzaktaki sayfanın yazısı bellekten atılır, o zaman son bilinen kullanılır
  const t = views.get(p)?.querySelector('.textLayer'), n = t?.childNodes.length; if (!n) return S.yazi.get(p) || []; if (t._sec?.n === n && t._sec.k === ed.scale && t._sec.l.at(-1)?.n.isConnected) return t._sec.l;
  const yer = yeri(p), k = ed.scale, l = [], w = document.createTreeWalker(t, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let e = w.nextNode(); e; e = w.nextNode()) { if (e.nodeType === 1) { if (e.tagName === 'BR' && l.length) l.at(-1).br = true; continue; } if (!e.data) continue; const [x, y, w_, h_] = yer(e.parentElement.getBoundingClientRect()); l.push({ n: e, x, y, w: w_, h: h_, r: yer(kutu(e, 0, e.length)) }); }
  t._sec = { n, k, l }; return l;
}
function enYakin(X, Y, ustunde) { // ekrandaki noktaya en yakın harf: c harfin sırası, o imlecin yeri. ustunde: parmak gerçekten yazıya basmış olmalı
  let v = null, en = Infinity; for (const [p, e] of views) { if (!e.isConnected || !e.querySelector('.textLayer')) continue; const r = e.getBoundingClientRect(), u = Math.max(0, r.top - Y, Y - r.bottom); if (u < en) { en = u; v = [p, r]; } } if (!v) return null;
  const [p, R] = v, k = ed.scale, x = (X - R.left) / k, y = (Y - R.top) / k; let d = null; en = Infinity;
  parcalar(p).forEach((b, i) => { if (!b.n.data.trim()) return; const dy = Math.max(0, b.y - y, y - b.y - b.h), dx = Math.max(0, b.x - x, x - b.x - b.w), u = dy * 3 + dx + b.h * .001; if (u < en) { en = u; d = { b, i, dy: dy * k, dx: dx * k }; } }); if (!d || ustunde && (d.dy > 12 || d.dx > 24)) return null;
  const n = d.b.n, N = n.data.length, dik = N > 2 && d.b.h > d.b.w * 1.5, on = r => dik ? [r.top, r.bottom] : [r.left, r.right], yer = dik ? Y : X, ters = N > 1 && on(kutu(n, 0, 1))[0] > on(kutu(n, N - 1, N))[0]; let c = 0, m = Infinity, once = false;
  for (let i = 0; i < N && m; i++) { const [a, b] = on(kutu(n, i, i + 1)), q = Math.max(0, a - yer, yer - b); if (q < m) { m = q; c = i; once = (yer < (a + b) / 2) !== ters; } } return { p, i: d.i, c, o: once ? c : c + 1 };
}
function sozcuk({ p, i, c }) { // harfin içinde olduğu sözcüğün iki ucu. PDF'te bir sözcük birkaç parçaya bölünmüş olabilir
  const l = parcalar(p); let d = l[i].n.data; if (!HARF.test(d[c] || '')) { const s = HARF.test(d[c - 1] || '') ? c - 1 : HARF.test(d[c + 1] || '') ? c + 1 : -1; if (s < 0) return [{ p, i, o: c }, { p, i, o: c + 1 }]; c = s; }
  const bitisik = (m, n) => m && n && !m.br && Math.abs(m.y + m.h / 2 - n.y - n.h / 2) < n.h * .3 && Math.abs(n.x - m.x - m.w) < n.h * .14; let a = c, z = c + 1, I = i, J = i; while (a > 0 && HARF.test(d[a - 1])) a--; while (z < d.length && HARF.test(d[z])) z++;
  while (!a && bitisik(l[I - 1], l[I]) && HARF.test(l[I - 1].n.data.at(-1))) { d = l[--I].n.data; a = d.length; while (a > 0 && HARF.test(d[a - 1])) a--; } d = l[J].n.data; while (z === d.length && bitisik(l[J], l[J + 1]) && HARF.test(l[J + 1].n.data[0])) { d = l[++J].n.data; z = 0; while (z < d.length && HARF.test(d[z])) z++; }
  return [{ p, i: I, o: a }, { p, i: J, o: z }];
}
const once = (u, v) => { const P = ed.doc.pages, a = P.indexOf(u.p), b = P.indexOf(v.p); return a !== b ? a - b : u.i - v.i || u.o - v.o; };

function kutular() { // sayfa sayfa seçili yerler. yer: parçanın yalnızca bir bölümü seçiliyse, kesin yeri belgenin yazı tipinden bulunsun diye (editor.js kesinSecim)
  const P = ed.doc?.pages || [], b = S.a ? P.indexOf(S.a.p) : -1, s = S.a ? P.indexOf(S.z.p) : -1, by = new Map(); if (b < 0 || s < 0) return by;
  for (let q = b; q <= s; q++) { const p = P[q], rs = []; let yer; parcalar(p).forEach((u, i) => {
    if (q === b && i < S.a.i || q === s && i > S.z.i) return; const N = u.n.length, a = q === b && i === S.a.i ? Math.min(N, S.a.o) : 0, z = q === s && i === S.z.i ? Math.min(N, S.z.o) : N; if (a >= z) return; let r = [...u.r];
    if (a || z < N) { r = u.n.isConnected ? (yer ||= yeri(p))(kutu(u.n, a, z)) : [r[0] + r[2] * a / N, r[1], r[2] * (z - a) / N, r[3]]; r.yer = { g: { t: u.n.data, b: [u.x, u.y, u.w, u.h] }, a, z }; } rs.push(r); }); if (rs.length) by.set(p, rs); } return by;
}
function metin() {
  if (!S.a || !ed.doc) return ''; const P = ed.doc.pages, b = P.indexOf(S.a.p), s = P.indexOf(S.z.p); let y = ''; if (b < 0 || s < 0) return '';
  for (let q = b; q <= s; q++) { const l = parcalar(P[q]); if (l.length) S.yazi.set(P[q], l); let once = null; l.forEach((u, i) => { if (q === b && i < S.a.i || q === s && i > S.z.i) return; if (once && (once.br || Math.abs(once.y + once.h / 2 - u.y - u.h / 2) > Math.max(once.h, u.h) * .6) && !y.endsWith('\n')) y += '\n'; y += u.n.data.slice(q === b && i === S.a.i ? S.a.o : 0, q === s && i === S.z.i ? S.z.o : undefined); once = u; }); if (q < s && !y.endsWith('\n')) y += '\n'; }
  return y.replace(/\0/g, '').replace(/[ \t]+\n/g, '\n').trimEnd();
}
function sec(a, z) { if (S.a && !once(S.a, a) && !once(S.z, z)) return; S.a = a; S.z = z; S.don = [a.p, z.p].map(p => [p, p.rot]); for (const u of [a, z]) { const l = parcalar(u.p); if (l.length) S.yazi.set(u.p, l); } ciz(); degisti(); }
function birak() { if (!S.a) return; S.a = S.z = S.ka = S.kz = null; S.yazi.clear(); ciz(); degisti(); }

// ---------- görünüş: seçili yerler ve tutamaklar sayfanın içindedir, sayfa büyüyünce yerleri kendiliğinden doğru kalır; tutamağın boyu değişmez
const tut = ['sol', 'sag'].map(y => h('div.secuc.' + y, { 'aria-hidden': 'true' }, h('i'))), olcu = v => `calc(var(--total-scale-factor)*${v.toFixed(2)}px)`;
function ciz() {
  el.scroller.querySelectorAll('.page > .secme').forEach(e => e.remove()); if (!S.a) return tut.forEach(t => t.remove());
  for (const [p, l] of secimKutu()) views.get(p)?.append(h('div.secme', { 'aria-hidden': 'true' }, l.map(([x, y, w, q]) => h('i', { style: { left: olcu(x), top: olcu(y), width: olcu(w), height: olcu(q) } }))));
  const uc = (u, son) => { const b = parcalar(u.p)[u.i], R = views.get(u.p)?.getBoundingClientRect(), N = b?.n.length; if (!N || !b.n.isConnected || !R) return null; const i = son ? Math.max(0, Math.min(N, u.o) - 1) : Math.min(N - 1, u.o), r = kutu(b.n, i, i + 1); return { p: u.p, x: ((son ? r.right : r.left) - R.left) / ed.scale, y: (r.top - R.top) / ed.scale, h: r.height / ed.scale }; };
  S.ka = uc(S.a, false) || S.ka; S.kz = uc(S.z, true) || S.kz; [S.ka, S.kz].forEach((k, i) => { const v = k && views.get(k.p), t = tut[i]; if (!v) return t.remove(); if (t.parentNode !== v) v.append(t); t.style.left = olcu(k.x); t.style.top = olcu(k.y + k.h); });
}

// ---------- parmak: basılı tutma, sürükleme, kenara gelince kaydırma
function surukle(x, y, dx, dy, ucla) { // dx, dy: parmakla tutulan yazı arasındaki uzaklık. Parmak kenardayken sayfa kendiliğinden kayar
  const s = el.scroller, q = S.suruk = { x, y }; let bekler = false; const git = () => { bekler = false; const u = S.suruk === q && enYakin(q.x + dx, q.y + dy); if (u) ucla(u); }, iste = () => { if (!bekler) { bekler = true; requestAnimationFrame(git); } };
  let gecen = 0, kalan = 0; const kay = t => { if (S.suruk !== q) return; const r = s.getBoundingClientRect(), v = q.y < r.top + 54 ? q.y - r.top - 54 : q.y > r.bottom - 54 ? q.y - r.bottom + 54 : 0; if (v && q.oynadi) { kalan += Math.max(-14, Math.min(14, v / 4)) * Math.min(4, gecen ? (t - gecen) / 16.7 : 1); const tam = Math.trunc(kalan); kalan -= tam; s.scrollTop += tam; iste(); } gecen = t; requestAnimationFrame(kay); }; requestAnimationFrame(kay); /* hız ekranın yenilenme hızına bağlı değil */
  const oy = e => { if (e.pointerId !== undefined && !e.isPrimary) return; q.x = e.clientX; q.y = e.clientY; q.oynadi ||= Math.hypot(q.x - x, q.y - y) > 6; if (q.oynadi) iste(); }, bit = () => { removeEventListener('pointermove', oy, true); removeEventListener('pointerup', bit, true); removeEventListener('pointercancel', bit, true); if (S.suruk === q) S.suruk = null; S.son = Date.now(); el.scroller.classList.remove('secmede'); degisti(); };
  addEventListener('pointermove', oy, true); addEventListener('pointerup', bit, true); addEventListener('pointercancel', bit, true); s.classList.add('secmede');
}
export function yaziSecme(f) { // f: seçim her değiştiğinde ve parmak kalktığında çağrılır
  degisti = f; const s = el.scroller; let t = 0; const vazgec = () => { clearTimeout(t); t = 0; };
  s.addEventListener('pointerdown', e => { vazgec(); if (!e.isPrimary) return; const kapali = () => !ed.doc || ed.tool !== 'select' || ed.im || ed.crop; if (kapali() || e.button > 0 || !e.target.closest?.('.page') || e.target.closest('.obj:not(.nat), .handle, .tedit, .forms > *, .secuc')) return;
    const { clientX: x, clientY: y } = e, oy = q => { if (Math.hypot(q.clientX - x, q.clientY - y) > 9) bit(); }, bit = () => { vazgec(); for (const n of ['pointerup', 'pointercancel']) removeEventListener(n, bit, true); removeEventListener('pointermove', oy, true); s.removeEventListener('scroll', bit); };
    addEventListener('pointermove', oy, true); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, bit, true); s.addEventListener('scroll', bit, { once: true, passive: true });
    t = setTimeout(() => { bit(); if (kapali()) return; const u = enYakin(x, y, true); if (!u) return; navigator.vibrate?.(12); const ilk = sozcuk(u); S.son = Date.now(); sec(...ilk); surukle(x, y, 0, 0, u => { const [a, z] = sozcuk(u); sec(once(a, ilk[0]) < 0 ? a : ilk[0], once(z, ilk[1]) > 0 ? z : ilk[1]); }); }, BAS); });
  s.addEventListener('touchstart', e => { if (e.touches.length > 1) vazgec(); }, { passive: true }); s.addEventListener('touchmove', e => { if (S.suruk && e.cancelable) e.preventDefault(); }, { passive: false });
  s.addEventListener('contextmenu', e => { if (!e.target.closest?.('input, textarea, select, .tedit')) e.preventDefault(); }); // basılı tutunca tarayıcının menüsü çıkmasın
  s.addEventListener('click', e => { if (Date.now() - S.son < 120) { e.preventDefault(); e.stopPropagation(); } else if (S.a && !e.target.closest?.('.secuc')) birak(); }, true);
  tut.forEach((d, i) => { d.addEventListener('pointerdown', e => { if (!S.a) return; e.preventDefault(); e.stopPropagation(); const k = i ? S.kz : S.ka, sabit = i ? S.a : S.z, R = views.get(k.p).getBoundingClientRect(); surukle(e.clientX, e.clientY, R.left + k.x * ed.scale - e.clientX, R.top + (k.y + k.h * .5) * ed.scale - e.clientY, u => { const f = once(u, sabit); if (f) f < 0 ? sec({ p: u.p, i: u.i, o: u.o }, sabit) : sec(sabit, { p: u.p, i: u.i, o: u.o }); }); }); d.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); });
}
export const secim = { metin, kutular, birak, denetle() { if (S.a && S.don.some(([p, r]) => p.rot !== r || !ed.doc?.pages.includes(p))) birak(); }, /* sayfa döndü ya da silindi */ get var() { return !!S.a; }, get suruyor() { return !!S.suruk; }, sayfa: () => S.a?.p, hepsi() { const p = S.a?.p || ed.doc.pages[ed.cur], l = parcalar(p); if (l.length) sec({ p, i: 0, o: 0 }, { p, i: l.length - 1, o: l.at(-1).n.length }); } };
