// Telefonun geri tuşu ve kenardan geri hareketi: açık her ekran bir kattır, geri en üsttekini kapatır, kat kalmayınca uygulamadan çıkılır.
// İki yol birlikte çalışır. 1) Tarayıcı geçmişi: her kat için bir kayıt (her tarayıcıda var). 2) Bekçi (CloseWatcher): Android'in geri hareketini geçmişe uğramadan yakalar. Chrome, ekrana hiç dokunulmadan eklenen
// geçmiş kayıtlarını geri tuşunda atlayıp uygulamadan çıkar (kısayoldan açılan kamera, uygulama yenilendikten sonra açılan ekran, geri tuşundan sonra kendiliğinden açılan ekran); bekçi o durumlarda da çalışır.
import { tel } from './ui.js';
const kat = []; let derinlik = tel ? history.state?.kat || 0 : 0, ileri = derinlik, hedef = -1, isliyor = 0, bekci = null, zam, zam2; // ileri: geçmişte hazır duran en derin kayıt, hedef: kendi istediğimiz yer
const sonPencere = () => [...document.querySelectorAll('dialog[open]')].at(-1), mesgul = () => { const m = document.querySelector('.busy'); m?.querySelector('button:not(:disabled)')?.click(); return !!m; }; // uzun iş sürerken geri: durdurma düğmesi varsa ona basar, yoksa bir şey yapmaz
function bekle() { // kat varken hep bir bekçi durur, kat kalmayınca kalkar ki geri tuşu uygulamadan çıkarabilsin
  if (!tel || !globalThis.CloseWatcher) return; if (!kat.length) { bekci?.destroy(); bekci = null; return; } if (bekci) return;
  try { const b = bekci = new CloseWatcher(); b.onclose = () => { if (bekci === b) bekci = null; geriBasildi(); }; } catch (e) { console.warn('bekçi', e); }
}
const esitle = () => { bekle(); clearTimeout(zam); zam = setTimeout(() => { // kapanıp hemen yenisi açılan ekranlar geçmişi boşuna oynatmasın diye biraz bekler
  const n = kat.length; if (hedef >= 0 || isliyor || derinlik === n) return;
  if (derinlik > n || n <= ileri) { hedef = n; history.go(n - derinlik); clearTimeout(zam2); zam2 = setTimeout(() => setTimeout(() => { if (hedef < 0) return; hedef = -1; derinlik = ileri = history.state?.kat || 0; esitle(); }, 400), 1500); } // geri tuşunun az önce indiği kayıt duruyorsa yenisi eklenmez, ona dönülür. Yanıt gelmezse baştan bakılır; telefon meşgulken gecikeni gelmedi sanmasın diye iki aşamalı
  else { while (derinlik < n) history.pushState({ kat: ++derinlik }, ''); ileri = n; } }, 0); };
async function kapatUstten(kalan) { // üstten başlayıp geriye bu kadar kat bırakır
  if (isliyor && Date.now() - isliyor < 8000) return; const t = isliyor = Date.now(); bekle();
  try { while (kat.length > kalan) { const k = kat.at(-1); if (await k.kapat() === false) break; if (kat.at(-1) === k) kat.pop(); } } catch (x) { console.error(x); if (kat.length > kalan) kat.pop(); } finally { if (isliyor === t) isliyor = 0; esitle(); }
}
function geriBasildi() { const p = sonPencere(); if (p && !p._kat) p.close(); else if (!mesgul()) return void (kat.length ? kapatUstten(kat.length - 1) : esitle()); esitle(); }
export function ac(ad, kapat) { if (!tel) return; kat.push({ ad, kapat }); esitle(); } // kapat: ekranı kapatır; false dönerse ekran açık kalır
export function kapandi(ad) { const i = kat.findLastIndex(k => k.ad === ad); if (i >= 0) { kat.splice(i); esitle(); } } // ekran geri tuşu olmadan kapandı
let no = 0; export const tamEkran = d => { if (!tel) return; const ad = 'pencere' + ++no; d._kat = ad; ac(ad, () => d.close()); d.addEventListener('close', () => { const i = kat.findIndex(k => k.ad === ad); if (i >= 0) { kat.splice(i, 1); esitle(); } }); }; // ekranı kaplayan pencere de bir kattır: altında belge yokken geri tuşu uygulamadan çıkmasın
export const degis = (ad, kapat) => { const k = kat.findLast(k => k.ad === ad); if (k) k.kapat = kapat; };
export const acik = ad => kat.some(k => k.ad === ad), geri = () => { if (kat.length) kapatUstten(kat.length - 1); }; // uygulamanın kendi geri oku
if (tel) {
  addEventListener('popstate', e => {
    const once = derinlik, h = hedef; derinlik = e.state?.kat || 0; hedef = -1; if (h >= 0 && (h > once ? derinlik === h : derinlik >= h)) return esitle(); // kendi isteğimizdi
    const p = sonPencere(); if (p && !p._kat) { p.close(); return esitle(); } // bekçisi olmayan tarayıcıda pencere açıkken geri tuşu buraya düşer
    if (kat.length <= derinlik || mesgul()) return esitle(); kapatUstten(derinlik);
  });
  if (derinlik) esitle(); // sayfa yenilendiyse eski katlar düşer
}
