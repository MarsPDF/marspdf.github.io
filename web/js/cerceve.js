// Seçim çerçevesi: köşe ve kenar tutamakları, döndürme topu, kırpma alanı
import { isTouch } from './ui.js';
import { fitText } from './text.js';
import { objBox } from './doc.js';
const NS = 'http://www.w3.org/2000/svg', el = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); return e; };
const H8 = { nw: [-1, -1], n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0] }, ALL = Object.keys(H8), CORNER = ['nw', 'ne', 'se', 'sw'];
const kinds = o => o.type === 'text' ? [...CORNER, 'e', 'w', 'rot'] : o.type === 'stamp' || o.type === 'mark' ? [...CORNER, 'rot'] : o.type === 'image' ? [...ALL, 'rot'] : 'x1' in o ? ['p1', 'p2'] : o.rects || o.type === 'note' || o.type === 'ocr' ? [] : ALL;
export function handles(g, o, k) { // k = ekran pikseli başına nokta
  const R = (isTouch ? 11 : 5) * k, pad = 3 * k, list = kinds(o), put = (id, x, y, extra = {}) => { const c = el('circle', { cx: x, cy: y, r: R, class: 'handle h-' + id, 'stroke-width': 1.5 * k, ...extra }); c._h = id; return c; };
  if ('x1' in o) { for (const n of ['1', '2']) g.append(put('p' + n, o['x' + n], o['y' + n], { style: 'cursor:move' })); return; }
  let G = g, x, y, w, h, rot = 0; if ('cx' in o) { rot = o.rot || 0; G = el('g', { transform: `translate(${o.cx} ${o.cy}) rotate(${rot})`, class: 'frame' }); g.append(G); [x, y, w, h] = [-o.w / 2, -o.h / 2, o.w, o.h]; } else [x, y, w, h] = objBox(o);
  x -= pad; y -= pad; w += 2 * pad; h += 2 * pad; G.append(el('rect', { x, y, width: w, height: h, class: 'selbox', 'stroke-width': 1.5 * k })); const small = Math.min(w, h) / k < (isTouch ? 64 : 30), tiny = Math.max(w, h) / k < 26;
  for (const id of list) { if (id === 'rot') { const top = y - (isTouch ? 30 : 22) * k; G.append(el('line', { x1: x + w / 2, x2: x + w / 2, y1: y, y2: top, class: 'selbox', 'stroke-width': 1.2 * k }), put('rot', x + w / 2, top, { style: 'cursor:grab' })); continue; }
    const [a, b] = H8[id]; if (tiny && id !== 'se' || (!a && w / k < 46) || (!b && h / k < 46) || small && isTouch && id !== 'se' && a && b) continue; const ang = (Math.round((Math.atan2(b, a) * 180 / Math.PI + rot) / 45) % 4 + 4) % 4; G.append(put(id, x + w * (a + 1) / 2, y + h * (b + 1) / 2, { style: `cursor:${['ew', 'nwse', 'ns', 'nesw'][ang]}-resize` })); }
}
export function pull(o, o0, id, q, shift) { // tutamak sürüklendi: o0 başlangıç hâli, q işaretçi
  if (id === 'p1' || id === 'p2') { const n = id[1], m = n === '1' ? '2' : '1'; let [x, y] = q; if (shift) Math.abs(x - o0['x' + m]) > Math.abs(y - o0['y' + m]) ? y = o0['y' + m] : x = o0['x' + m]; o['x' + n] = x; o['y' + n] = y; return; }
  if ('cx' in o0) {
    const a = (o0.rot || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), dx = q[0] - o0.cx, dy = q[1] - o0.cy;
    if (id === 'rot') { let r = Math.atan2(dy, dx) * 180 / Math.PI + 90; const n = Math.round(r / 90) * 90; r = shift ? Math.round(r / 15) * 15 : Math.abs(r - n) < 4 ? n : Math.round(r * 2) / 2; o.rot = ((r % 360) + 360) % 360; return; }
    const [hx, hy] = H8[id], L = [dx * c + dy * s, -dx * s + dy * c], ax = -hx * o0.w / 2, ay = -hy * o0.h / 2; let nw = hx ? Math.max(6, hx * (L[0] - ax)) : o0.w, nh = hy ? Math.max(6, hy * (L[1] - ay)) : o0.h, lx, ly;
    if (o.type === 'text' && !hy) { o.ww = Math.max(20, nw); fitText(o); nw = o.w; lx = ax + hx * nw / 2; ly = -o0.h / 2 + o.h / 2; } // kenar: genişlik değişir, satırlar yeniden akar
    else { if (hx && hy && (o.type !== 'image' || !shift)) { const f = Math.max(nw / o0.w, nh / o0.h); nw = o0.w * f; nh = o0.h * f; if (o0.size) o.size = o0.size * f; if (o0.runs) o.runs = o0.runs.map(r => ({ ...r, s: r.s * f })); if (o0.ww) o.ww = o0.ww * f; } o.w = nw; o.h = nh; lx = ax + hx * nw / 2; ly = ay + hy * nh / 2; }
    o.cx = o0.cx + lx * c - ly * s; o.cy = o0.cy + lx * s + ly * c; return;
  }
  const [x, y, w, h] = objBox(o0), [hx, hy] = H8[id]; let X = hx < 0 ? Math.min(q[0], x + w - 4) : x, Y = hy < 0 ? Math.min(q[1], y + h - 4) : y, W = hx > 0 ? Math.max(4, q[0] - x) : x + w - X, HH = hy > 0 ? Math.max(4, q[1] - y) : y + h - Y; if (shift && hx && hy) { const f = Math.max(W / w, HH / h); if (hx < 0) X = x + w - w * f; if (hy < 0) Y = y + h - h * f; W = w * f; HH = h * f; }
  if (o.pts) o.pts = o0.pts.map(([a, b]) => [X + (a - x) * (w > .5 ? W / w : 1), Y + (b - y) * (h > .5 ? HH / h : 1)]); else Object.assign(o, { x: X, y: Y, w: W, h: HH });
}

// kırpma: r = {l,t,r,b} çerçevenin oranları; sekil: çerçevenin içindeki şeklin köşeleri (0-1), bos: elle çizilecek, daha çizilmedi
export function cropFrame(g, o, r, k, sekil, bos) {
  const G = el('g', { transform: `translate(${o.cx} ${o.cy}) rotate(${o.rot || 0}) translate(${-o.w / 2} ${-o.h / 2})`, class: 'frame crop' }), R = (isTouch ? 11 : 6) * k, x = r.l * o.w, y = r.t * o.h, w = (r.r - r.l) * o.w, h = (r.b - r.t) * o.h;
  const cizgi = sekil && 'M' + sekil.map(([u, v]) => `${x + u * w} ${y + v * h}`).join('L') + 'Z'; if (!bos) G.append(el('path', { d: `M0 0H${o.w}V${o.h}H0Z${cizgi || `M${x} ${y}V${y + h}H${x + w}V${y}Z`}`, class: 'shade' })); G.append(el('rect', { x, y, width: w, height: h, class: 'selbox', 'stroke-width': 1.5 * k })); if (cizgi) G.append(el('path', { d: cizgi, class: 'selbox', 'stroke-width': 1.5 * k }));
  const mid = el('rect', { x, y, width: w, height: h, fill: 'transparent', style: `cursor:${bos ? 'crosshair' : 'move'};pointer-events:all;touch-action:none` }); mid._c = 'in'; G.append(mid); if (bos) return void g.append(G);
  for (const id of ALL) { const [a, b] = H8[id], c = el('circle', { cx: x + w * (a + 1) / 2, cy: y + h * (b + 1) / 2, r: R, class: 'handle', 'stroke-width': 1.5 * k, style: `cursor:${{ n: 'ns', s: 'ns', e: 'ew', w: 'ew', nw: 'nwse', se: 'nwse', ne: 'nesw', sw: 'nesw' }[id]}-resize` }); c._c = id; G.append(c); } g.append(G);
}
export const yerel = (o, [x, y]) => { const a = (o.rot || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), dx = x - o.cx, dy = y - o.cy; return [(dx * c + dy * s) / o.w + .5, (-dx * s + dy * c) / o.h + .5]; }; // sayfadaki nokta -> resmin içindeki yeri (0-1)
export function pullCrop(o, r0, id, P, q, oran) { const [x0, y0] = yerel(o, P), [x1, y1] = yerel(o, q), dx = x1 - x0, dy = y1 - y0, lim = (v, a, b) => Math.min(b, Math.max(a, v)), mx = 8 / o.w, my = 8 / o.h, r = { ...r0 };
  if (id === 'in') { const w = r.r - r.l, h = r.b - r.t; r.l = lim(r0.l + dx, 0, 1 - w); r.t = lim(r0.t + dy, 0, 1 - h); r.r = r.l + w; r.b = r.t + h; return r; }
  if (id.includes('w')) r.l = lim(r0.l + dx, 0, r0.r - mx); if (id.includes('e')) r.r = lim(r0.r + dx, r0.l + mx, 1); if (id.includes('n')) r.t = lim(r0.t + dy, 0, r0.b - my); if (id.includes('s')) r.b = lim(r0.b + dy, r0.t + my, 1); return oran ? oranKutu(o, r0, r, oran, id) : r; }
export function oranKutu(o, r0, r, oran, id = '') { // çerçeveyi en / boy oranına uydurur; tutulan kenarın karşısı yerinde kalır
  const R = oran * o.h / o.w, sx = id.includes('w') ? -1 : id.includes('e') ? 1 : 0, sy = id.includes('n') ? -1 : id.includes('s') ? 1 : 0, cx = (r0.l + r0.r) / 2, cy = (r0.t + r0.b) / 2; let w = r.r - r.l, h = r.b - r.t; if (sx && sy ? w / R > h : sx) h = w / R; else if (sx || sy) w = h * R; else if (w / R > h) w = h * R; else h = w / R;
  const k = Math.min(1, (sx < 0 ? r0.r : sx > 0 ? 1 - r0.l : 2 * Math.min(cx, 1 - cx)) / w, (sy < 0 ? r0.b : sy > 0 ? 1 - r0.t : 2 * Math.min(cy, 1 - cy)) / h); w *= k; h *= k; const l = sx < 0 ? r0.r - w : sx > 0 ? r0.l : cx - w / 2, t = sy < 0 ? r0.b - h : sy > 0 ? r0.t : cy - h / 2; return { l, t, r: l + w, b: t + h }; }
