// Giriş kapısı: PC programı ve telefon doğrudan uygulamaya geçer. Yayındaki sayfaya bilgisayardan girene uygulama yerine karekod gösterilir.
const ua = navigator.userAgent, parmak = navigator.maxTouchPoints > 1 && matchMedia('(pointer:coarse)').matches; // iPad kendini Mac, "masaüstü sitesi" açık Android kendini Linux diye tanıtır
export const telefon = /Android|iPhone|iPod|iPad/i.test(ua) || !!navigator.userAgentData?.mobile || parmak && /Macintosh|X11; Linux/.test(ua);
const yerel = ['localhost', '127.0.0.1'].includes(location.hostname); // geliştirirken bilgisayarda da açılsın
if (telefon && !window.native) { // telefon uygulaması: kendi görünümü ve kendi düzeni
  document.documentElement.classList.add('tel'); addEventListener('beforeinstallprompt', e => { e.preventDefault(); globalThis.kurulum = e; dispatchEvent(new Event('kurulabilir')); });
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'tel.css'; await new Promise(r => { l.onload = l.onerror = r; document.head.append(l); });
  if (matchMedia('(hover:none)').matches) { const cevir = k => { for (const r of k.cssRules || []) { if (r.selectorText?.includes(':hover')) r.selectorText = r.selectorText.replaceAll(':hover', ':active'); cevir(r); } }; for (const s of document.styleSheets) cevir(s); } // dokunduktan sonra düğmeler seçili gibi kalmasın, yalnızca basılıyken görünsün
}
if (window.native || telefon || yerel) import('./main.js');
else {
  const h = (tag, o = {}, ...k) => { const e = Object.assign(document.createElement(tag), o); e.append(...k); return e; };
  document.title = 'MarsPDF telefon uygulaması'; document.body.className = 'kapi';
  document.body.replaceChildren(h('main', {}, h('div', { className: 'ad' }, h('img', { src: 'icon.svg', alt: '', width: 64, height: 64 })), h('h1', {}, 'Bu sayfa telefon için'), h('p', {}, 'Telefonunun kamerasını karekoda tut. MarsPDF telefonunda açılır.'),
    h('img', { className: 'kapikod', src: 'karekod.svg', alt: 'MarsPDF telefon sayfasının karekodu', width: 240, height: 240 }), h('p', { className: 'adres' }, (location.host + location.pathname).replace(/\/(index\.html)?$/, '')), h('p', {}, 'Bilgisayarda MarsPDF\'in Windows programı kullanılır. ', h('a', { href: '../' }, 'MarsPDF ana sayfasına git')))); import('./logo.js').then(m => document.querySelector('.kapi .ad').append(m.yazi(27)));
  navigator.serviceWorker?.getRegistrations().then(l => l.forEach(r => r.unregister())).catch(() => {}); globalThis.caches?.keys().then(k => k.filter(x => /^mars/.test(x)).forEach(x => caches.delete(x))).catch(() => {}); // sayfa daha önce bilgisayarda açıldıysa eski kopya kalmasın
}
