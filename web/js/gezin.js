// Gezinme: geri ve ileri gitme, belgede kalınan yer, PDF katmanları
import { ed, el, views, goto, repaint, quick } from './editor.js';
import { h, icon, toast, tel } from './ui.js';

// ---------- geri ve ileri ----------
const trail = new WeakMap(), way = d => { let t = trail.get(d); if (!t) trail.set(d, t = { back: [], next: [] }); return t; };
const spot = () => { const p = ed.doc.pages[ed.cur], v = views.get(p); return { p, y: v ? Math.round((el.scroller.scrollTop + 12 - v.offsetTop) / ed.scale) : 0 }; };
export function leave() { const t = way(ed.doc), s = spot(), l = t.back.at(-1); if (!l || l.p !== s.p || Math.abs(l.y - s.y) > 40) t.back.push(s); if (t.back.length > 100) t.back.shift(); t.next = []; }
export function travel(back) { const t = way(ed.doc), from = back ? t.back : t.next, to = back ? t.next : t.back, now = spot(); let s; do s = from.pop(); while (s && (!ed.doc.pages.includes(s.p) || s.p === now.p && Math.abs(s.y - now.y) < 10)); if (!s) return toast(back ? 'Dönülecek önceki yer yok.' : 'İleride gidilecek yer yok.', { ms: 1800 }); to.push(now); goto(s.p, s.y, true); }

// ---------- kalınan yer ----------
const keyOf = d => d.path || (d.cloud?.id ? 'drive:' + d.cloud.id : d.main != null && d.sources[d.main] ? d.name + '|' + d.sources[d.main].bytes.length : ''), read = () => { try { return JSON.parse(localStorage.yerler || '{}'); } catch { return {}; } };
export function remember() { const d = ed.doc, k = d?._seen && keyOf(d); if (!k || localStorage.yerAc === '0') return; const s = spot(), n = d.pages.indexOf(s.p), all = read(); delete all[k]; if (n > 0 || s.y > 150) all[k] = [n, s.y, Math.round(Date.now() / 1000)]; localStorage.yerler = JSON.stringify(Object.fromEntries(Object.entries(all).sort((a, b) => b[1][2] - a[1][2]).slice(0, 200))); }
export function recall(d) { if (d._seen) return; d._seen = true; const r = localStorage.yerAc !== '0' && !d.scroll && read()[keyOf(d)], p = r && d.pages[r[0]]; if (!p) return; goto(p, r[1], true); if (!tel || r[0]) toast(`Kaldığın yerden açıldı: sayfa ${r[0] + 1}`, { action: 'Başa dön', onaction: () => ed.doc === d && goto(d.pages[0]), ms: 4500 }); }

// ---------- katmanlar ----------
const cfgs = new WeakMap(), idsOf = c => [...c].map(([id]) => id), sets = d => [...new Set(d.pages.map(p => p.doc).filter(Boolean))];
export async function loadLayers(d) { let n = 0; for (const pdf of sets(d)) { if (!cfgs.has(pdf)) cfgs.set(pdf, await pdf.getOptionalContentConfig().catch(() => null)); const c = cfgs.get(pdf); if (c) n += idsOf(c).length; } d._layers = n; return n; }
export const layerOpt = p => { const c = p.doc && cfgs.get(p.doc); return c && !c.hasInitialVisibility ? { optionalContentConfigPromise: Promise.resolve(c) } : {}; };
export const layerState = d => { const pdf = d.main != null && d.sources[d.main]?.pdf, c = pdf && cfgs.get(pdf); return c && !c.hasInitialVisibility ? Object.fromEntries(idsOf(c).map(id => [id, c.getGroup(id).visible])) : null; }; // ekranda değiştirilen görünürlük
const redraw = () => { ed.layerRev = (ed.layerRev || 0) + 1; ed.doc.pages.forEach(repaint); };
export async function layerPanel(body) {
  const d = ed.doc; await loadLayers(d); if (ed.doc !== d || ed.panel !== 'layers') return; const list = sets(d).map(pdf => [pdf, cfgs.get(pdf)]).filter(([, c]) => c && idsOf(c).length), again = () => { redraw(); layerPanel(body); };
  const row = (c, id, depth) => { const g = c.getGroup(id); return g && h('label.lay', { style: { paddingLeft: 6 + depth * 16 + 'px' } }, h('input', { type: 'checkbox', checked: g.visible, onchange: e => { c.setVisibility(id, e.target.checked); again(); } }), icon(g.visible ? 'eye' : 'eye-off', 16), h('span', {}, g.name || 'Adsız katman')); };
  const tree = (c, order, depth) => order.flatMap(x => typeof x === 'string' ? [row(c, x, depth)] : [x.name && h('div.layh', { style: { paddingLeft: 6 + depth * 16 + 'px' } }, x.name), ...tree(c, x.order || [], depth + (x.name ? 1 : 0))]).filter(Boolean);
  const all = v => { for (const [, c] of list) idsOf(c).forEach(id => c.setVisibility(id, v, false)); again(); }, b = (ic, l, fn) => h('button.btn.sm.wide', { type: 'button', onclick: fn }, icon(ic, 16), h('span', {}, l)), changed = list.some(([, c]) => !c.hasInitialVisibility);
  body.replaceChildren(h('p.muted', {}, 'Göz işaretini kaldırdığın katman ekranda ve yazdırırken görünmez. Belge kaydedilince eski hâline döner; kalıcı olsun istersen aşağıdan kaydet.'), ...list.flatMap(([, c]) => tree(c, c.getOrder() || idsOf(c), 0)), h('div.layb', {}, b('eye', 'Hepsini göster', () => all(true)), b('eye-off', 'Hepsini gizle', () => all(false)), changed && !d.readOnly && b('save', 'Belgeye böyle kaydet', () => { const s = layerState(d); if (!s) return toast('Bu katmanlar sonradan eklenen sayfalarda, ayarı kaydedilemiyor.'); d.change(() => { d.ocg = s; }); quick(); toast('Kaydettiğinde belge bu görünümle açılacak.'); })));
}
