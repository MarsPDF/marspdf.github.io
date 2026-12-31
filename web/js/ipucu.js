// Bir ekran ilk açıldığında tek ipucu: gösterdiği düğmenin üstünde durur, "Tamam" deyince bir daha çıkmaz
import { h, tel } from './ui.js';
const al = () => { try { return JSON.parse(localStorage.ipucu || '[]'); } catch { return []; } }, YAZI = {
  ana: ['Kâğıdı taramak için buradan', 'Kameraya dokun, telefonu kâğıdın üstünde tut. MarsPDF kâğıdı kendisi bulup çeker.', 'tara'],
  belge: ['İmzalamak için buradan', '“İmzala”ya dokun, parmağınla çiz. İmzan saklanır, sonra hazır gelir.', 'imza'],
  belgeler: ['Birden çok belge seçebilirsin', 'Bir belgeye basılı tut. Seçtiklerini birlikte gönderebilir, birleştirebilir ya da silebilirsin.', 'birlestir'],
};
let acik = null; export const kapat = () => { acik?.remove(); acik = null; };
export function ipucu(k, hedef, bekle = 700) { // hedef: ipucunun okunun göstereceği öğeyi veren işlev
  if (!tel || !YAZI[k] || al().includes(k) || navigator.webdriver && !globalThis.ipucuDene) return; clearTimeout(ipucu.t); ipucu.t = setTimeout(() => {
    const e = hedef(); if (!e?.isConnected || e.closest('[hidden]') || document.querySelector('.ipk')) return; if (document.querySelector('dialog[open],.busy,.toast')) return void ipucu(k, hedef, 900); const r = e.getBoundingClientRect(); if (!r.width || r.bottom < 0) return; const [bas, alt, konu] = YAZI[k], bitti = () => { localStorage.ipucu = JSON.stringify([...new Set([...al(), k])]); kapat(); }, ust = r.top > innerHeight / 2;
    acik = h('div.ipk' + (ust ? '' : '.alttan'), { role: 'dialog', 'aria-label': bas }, h('b', {}, bas), h('p', {}, alt), h('div', {}, h('button.ipn', { type: 'button', onclick: async () => { bitti(); (await import('./telrehber.js')).ac(konu); } }, 'Nasıl yapılır?'), h('button.btn', { type: 'button', onclick: bitti }, 'Tamam')), h('i')); document.body.append(acik); const w = acik.getBoundingClientRect(); acik.style.top = Math.round(ust ? r.top - w.height - 16 : r.bottom + 16) + 'px'; acik.lastChild.style.left = Math.max(26, Math.min(w.width - 26, r.left + r.width / 2 - w.left)) + 'px';
  }, bekle); }
