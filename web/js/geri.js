// Telefonun geri tuşu: açık her ekran bir kattır, geri tuşu en üsttekini kapatır. Katlar tarayıcı geçmişiyle eşit tutulur.
import { tel } from './ui.js';
const kat = []; let derinlik = tel ? history.state?.kat || 0 : 0, yolda = false, isliyor = false, zam;
const esitle = () => { clearTimeout(zam); zam = setTimeout(() => { // kapanıp hemen yenisi açılan ekranlar geçmişi boşuna oynatmasın diye biraz bekler
  if (yolda || isliyor) return; if (derinlik > kat.length) { yolda = true; history.go(kat.length - derinlik); setTimeout(() => { if (yolda) { yolda = false; derinlik = history.state?.kat || 0; esitle(); } }, 700); } else while (derinlik < kat.length) history.pushState({ kat: ++derinlik }, ''); }, 0); };
export function ac(ad, kapat) { if (!tel) return; kat.push({ ad, kapat }); esitle(); } // kapat: ekranı kapatır; false dönerse ekran açık kalır
export function kapandi(ad) { const i = kat.findLastIndex(k => k.ad === ad); if (i >= 0) { kat.splice(i); esitle(); } } // ekran geri tuşu olmadan kapandı
export const degis = (ad, kapat) => { const k = kat.findLast(k => k.ad === ad); if (k) k.kapat = kapat; };
export const acik = ad => kat.some(k => k.ad === ad), geri = () => kat.length ? history.back() : null;
if (tel) {
  addEventListener('popstate', async e => {
    derinlik = e.state?.kat || 0; if (yolda) { yolda = false; return esitle(); }
    const p = [...document.querySelectorAll('dialog[open]')].at(-1); if (p) { p.close(); return esitle(); } // yeni Chrome'da pencere geri tuşunu kendisi yakalar, buraya eskiler düşer
    if (isliyor) return; isliyor = true; try { while (kat.length > derinlik) { const k = kat.at(-1); if (await k.kapat() === false) break; if (kat.at(-1) === k) kat.pop(); } } catch (x) { console.error(x); } finally { isliyor = false; esitle(); }
  });
  if (derinlik) esitle(); // sayfa yenilendiyse eski katlar düşer
}
