// Yapay zekâya gitmeden önce kişisel bilgileri işarete çevirir ({{TC1}}), yanıt gelince geri koyar. Asıl bilgi cihazdan çıkmaz.
import { personal } from './ara.js';
const AD = { 'T.C. kimlik no': 'TC', Telefon: 'TELEFON', 'E-posta': 'EPOSTA', IBAN: 'IBAN', 'Kart numarası': 'KART', 'Vergi no': 'VERGI' }, TUR = ['tc', 'tel', 'mail', 'iban', 'kart', 'vkn'], ISARET = /\{\{\s*([A-ZÇĞİÖŞÜ]+)\s*(\d+)\s*\}\}/g;
export const acikMi = () => localStorage.yzGizle !== '0';
const deger = new Map(), geri_ = new Map(), sayac = {}; let bul = null; // aynı bilgi bütün konuşma boyunca aynı işareti alır
export function gizle(t) { // -> {t, n}
  bul ||= personal(TUR, [], {}); let out = '', at = 0, n = 0; for (const [a, z, ad] of bul(t).sort((x, y) => x[0] - y[0])) { if (a < at) continue; const v = t.slice(a, z), k = v.replace(/[\s().-]/g, '').toLowerCase(); let i = deger.get(k); if (!i) { const e = AD[ad] || 'BILGI'; sayac[e] = (sayac[e] || 0) + 1; i = `{{${e}${sayac[e]}}}`; deger.set(k, i); geri_.set(i, v); } out += t.slice(at, a) + i; at = z; n++; } return { t: out + t.slice(at), n };
}
export const ac = t => t.replace(ISARET, (m, a, n) => geri_.get(`{{${a}${n}}}`) ?? m);
export const acHepsi = v => typeof v === 'string' ? ac(v) : Array.isArray(v) ? v.map(acHepsi) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, acHepsi(x)])) : v;
export const NOTU = 'Metindeki {{TC1}}, {{IBAN1}} gibi çift süslü ayraçlı işaretler, gizlenmiş kişisel bilgilerin yerini tutar. Yanıtında gerekirse aynen, harfi harfine kullan; ne olduklarını tahmin etme, gizlendiklerinden söz etme.';
