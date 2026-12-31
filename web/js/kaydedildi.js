// Telefonda tarama kaydedilince çıkan ekran: gönder, bilgisayara gönder, imzala, telefona kaydet, yeni belge tara
import { h, icon, iconBtn, satir, fmtSize } from './ui.js';
import { B, bul, resim, degis } from './belgelik.js'; import { tamEkran } from './geri.js';
export function kaydedildi(id, { ac, gonder, pcye, pcAlt, indir, tara, adSor, adDegisti }) {
  document.querySelector('dialog.kayd')?.close(); const d = h('dialog.kayd', { 'aria-label': 'Tarama kaydedildi' }), kapat = () => d.close(), dug = (ic, ad, fn) => { const b = iconBtn(ic, ad, fn); b.replaceChildren(icon(ic, 24)); return b; }, belge = () => bul(id), sonra = fn => () => { const b = belge(); kapat(); if (b) fn(b); };
  const ciz = () => { const b = belge(); if (!b) return kapat(); const r = resim(b), on = b.oneri && b.oneri !== b.ad;
    d.replaceChildren(h('header', {}, dug('x', 'Ana sayfaya dön', kapat), h('span.grow'), h('button.metin', { type: 'button', onclick: sonra(b => ac(b)) }, 'Belgeyi aç')),
      h('div.kgov', {}, h('button.kres', { type: 'button', 'aria-label': 'Belgeyi aç', onclick: sonra(b => ac(b)) }, r ? h('img', { src: r, alt: '' }) : icon('file-text', 46), h('i', {}, icon('check', 24))), h('button.kad', { type: 'button', 'aria-label': `Belgenin adı: ${b.ad}. Değiştir`, onclick: async () => { if (await adSor(b)) ciz(); } }, h('b', {}, b.ad), icon('pencil', 18)), h('small', { role: 'status' }, ['Kaydedildi', b.n && `${b.n} sayfa`, fmtSize(b.boy)].filter(Boolean).join(' · ')),
        on && h('button.konr', { type: 'button', onclick: async () => { const y = await degis(id, { ad: b.oneri }); adDegisti?.(y); ciz(); } }, icon('wand', 16), h('span', {}, 'Adı ', h('b', {}, b.oneri), ' olsun')),
        h('button.btn.primary.kgon', { type: 'button', onclick: () => gonder(b) }, icon('send', 21), h('span', {}, 'Gönder')), h('div.klis', {}, ok(satir('monitor', 'Bilgisayara gönder', pcAlt(), () => pcye(b))), ok(satir('signature', 'İmzala', 'Parmağınla imza at', sonra(b => ac(b, { kat: 'imzala', is: 'sign' })))), ok(satir('download', 'Telefona kaydet', 'İndirilenler klasörüne', () => indir(b))))),
      h('footer', {}, h('button.btn', { type: 'button', onclick: () => { kapat(); tara(); } }, icon('camera', 21), h('span', {}, 'Yeni belge tara')))); };
  const ok = e => { e.append(icon('chevron-right', 20)); return e; }, once = B.degisti; B.degisti = (...a) => { once?.(...a); if (d.open) ciz(); }; d.addEventListener('close', () => { B.degisti = once; d.remove(); }); document.body.append(d); d.showModal(); tamEkran(d); ciz(); d.tabIndex = -1; d.focus(); return d;
}
