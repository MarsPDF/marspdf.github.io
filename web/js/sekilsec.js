// Alan seçen araçların şekil düğmeleri: her araç son seçilen şeklini hatırlar
import { dl, h, icon, soz } from './ui.js';

export const SEKIL = { dik: ['rectangle-horizontal', 'Dikdörtgen', 'Sürükleyerek kutu çiz.'], kare: ['square', 'Kare', 'Sürükle, kenarları hep eşit kalır.'], elips: ['ellipse', 'Elips', 'Sürükleyerek yuvarlak bir alan çiz.'], daire: ['circle', 'Daire', 'Sürükle, tam yuvarlak kalır.'], cok: ['pentagon', 'Çokgen', 'Köşelere sırayla tıkla, ilk köşede bitir.'], serbest: ['lasso', 'Serbest çizim', 'Basılı tutup alanın çevresini çiz, bırakınca kendiliğinden kapanır.'], cizgi: ['minus', 'Çizgi', 'Sürükleyerek düz çizgi çek.'], ok: ['move-up-right', 'Ok', 'Sürükle, ok bıraktığın yeri gösterir.'] };
// Aracın sunduğu şekiller ve ilk kullanımdaki seçim. Çizim araçlarında şekil aracın kendisini de değiştirir (Dikdörtgen, Elips, Çokgen, Çizgi, Ok)
const CIZ = Object.keys(SEKIL), HEP = CIZ.slice(0, 6), ARAC = { white: [HEP, 'dik'], redact: [HEP, 'dik'], crop: [HEP, 'dik'], snap: [HEP, 'dik'], area: [HEP, 'cok'], rect: [CIZ, 'dik'], ellipse: [CIZ, 'elips'], poly: [CIZ, 'cok'], line: [CIZ, 'cizgi'], arrow: [CIZ, 'ok'], obj: [['dik', 'elips', 'serbest'], 'dik'], resim: [['dik', 'kare', 'elips', 'daire', 'serbest'], 'dik'] };
const CIZIM = { dik: 'rect', kare: 'rect', elips: 'ellipse', daire: 'ellipse', cok: 'poly', serbest: 'poly', cizgi: 'line', ok: 'arrow' }, oku = () => { try { return JSON.parse(localStorage.sekil || '{}') || {}; } catch { return {}; } };
export const sekilVar = arac => arac in ARAC;
export const secili = arac => { const a = ARAC[arac]; if (!a) return 'dik'; const s = oku()[arac]; return a[0].includes(s) && (CIZIM[a[1]] !== arac || CIZIM[s] === arac) ? s : a[1]; };
export function sec(arac, k) { const yeni = CIZIM[ARAC[arac][1]] === arac ? CIZIM[k] : arac; localStorage.sekil = JSON.stringify({ ...oku(), [yeni]: k, ...(yeni !== arac || CIZIM[k] === arac ? { son: yeni } : {}) }); return yeni; } // -> bu şekli çizen araç
export const sonCizim = () => { const s = oku().son; return Object.values(CIZIM).includes(s) ? s : 'rect'; }; // "Şekil" düğmesi en son çizilen şekille açılır
export function secici(arac, degisti) { // seçenek çubuğundaki düğmeler
  const s = secili(arac); return h('span.sekiller', { role: 'radiogroup', 'aria-label': 'Şekil' }, ARAC[arac][0].map(k => { const [ic, ad, ne] = SEKIL[k]; return h('button' + (k === s ? '.on' : ''), { type: 'button', role: 'radio', 'aria-checked': String(k === s), 'aria-label': ad, title: `${dl(ad)}: ${dl(soz(ne))}`, 'data-k': k, onclick: () => degisti(sec(arac, k), k) }, icon(ic, 18), h('span', {}, ad)); }));
}
// Kırpma ve kesit alırken dikdörtgenin oranı da seçilebilir
const ORAN = { '': ['Serbest', 0], a4: ['A4 dik', 210 / 297], a4y: ['A4 yatay', 297 / 210], k43: ['4:3', 4 / 3], k34: ['3:4', 3 / 4], k169: ['16:9', 16 / 9], k916: ['9:16', 9 / 16], kart: ['Kimlik kartı', 85.6 / 54] }, ORANLI = new Set(['crop', 'snap', 'resim']), oranli = arac => ORANLI.has(arac) && secili(arac) === 'dik', secOran = arac => { const k = oku()['oran ' + arac]; return k in ORAN ? k : ''; };
export const oran = arac => ['kare', 'daire'].includes(secili(arac)) ? 1 : oranli(arac) ? ORAN[secOran(arac)][1] : 0; // en / boy; 0: serbest
export const oranSec = (arac, degisti) => oranli(arac) && h('label', {}, 'Oran', h('select', { 'aria-label': 'Oran', onchange: e => { localStorage.sekil = JSON.stringify({ ...oku(), ['oran ' + arac]: e.target.value }); degisti(); } }, Object.entries(ORAN).map(([k, [ad]]) => h('option', { value: k, selected: k === secOran(arac) }, ad))));
