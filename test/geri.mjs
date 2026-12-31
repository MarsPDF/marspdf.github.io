// Android'in geri hareketi: Chrome'un kendi geri düğmesine (araç çubuğundaki ok) gerçek fareyle basılır. history.back(), goBack(), XF86Back tuşu ve Playwright'ın evaluate'i işe yaramaz: ilk ikisi Chrome'un
// "dokunulmadan eklenen geçmiş kaydını atla" kuralına uğramaz, son ikisi de sayfaya dokunulmuş sayılıp kuralı sıfırlar. Bu yüzden sayfa yalnız CDP ile okunur, düğmelere gerçek dokunuşla basılır.
// YOL=bekci: Android'de geri hareketini yakalayan CloseWatcher yolu; bilgisayarda aynı isteği Escape verir.
// Çalıştırma: xvfb-run -a -s "-screen 0 1000x1100x24" node test/geri.mjs [akış,…]
import { chromium, devices } from 'playwright'; import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process'; import { srv } from './drive-mock.mjs';
await new Promise(r => srv.listen(0, r)); const U = `http://localhost:${srv.address().port}`, uyu = t => new Promise(r => setTimeout(r, t)), X = (...a) => execFileSync('xdotool', a).toString().trim(), AYRI = process.env.AYRI === '1';
const b = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=900,1000', '--window-position=0,0', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', ...(process.env.VIDEO ? [`--use-file-for-fake-video-capture=${process.env.VIDEO}`] : [])] });
let hata = 0; const kotu = m => { hata++; console.log('  ✗', m); };
export class S {
  static async ac(yol = '/', { ayar } = {}) {
    const c = await b.newContext({ ...devices['Pixel 7'], locale: 'tr-TR', timezoneId: 'Europe/Istanbul', permissions: ['camera'] }), p = await c.newPage(), s = new S(); s.c = c; s.p = p; p.on('pageerror', e => kotu('sayfa hatası: ' + e.message));
    if (ayar) await c.addInitScript(a => { if (location.protocol !== 'data:') Object.assign(localStorage, a); }, ayar);
    await p.goto('data:text/html,onceki'); s.d = await c.newCDPSession(p); await s.d.send('Page.enable'); await s.d.send('DOM.enable'); await s.d.send('Page.setInterceptFileChooserDialog', { enabled: true }); await s.d.send('Page.navigate', { url: U + yol }); await s.bekle('!!document.querySelector("nav.altnav button") && !!globalThis.__app'); await uyu(500); return s;
  }
  async js(e) { const r = await this.d.send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true, userGesture: false }); if (r.exceptionDetails) throw new Error(e.slice(0, 90) + ': ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 200)); return r.result.value; }
  async bekle(e, ms = 15000) { const t = Date.now(); for (;;) { let v; try { v = await this.js(e); } catch {} if (v) return v; if (Date.now() - t > ms) throw new Error('beklendi, olmadı: ' + e.slice(0, 160)); await uyu(80); } }
  async yer(sec, yazi) { return this.bekle(`(() => { const l = [...document.querySelectorAll(${JSON.stringify(sec)})].filter(e => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && !e.disabled && !e.closest('[inert]') ${yazi ? `&& e.textContent.includes(${JSON.stringify(yazi)})` : ''}; }); const g = l.find(e => { e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = e.getBoundingClientRect(), k = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return k && (e === k || e.contains(k) || k.contains(e)); }); if (!g) return null; const r = g.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`, 8000).catch(() => { throw new Error('bulunamadı: ' + sec + ' ' + (yazi || '')); }); }
  async dokun(sec, yazi, bek = 500) { const [x, y] = await this.yer(sec, yazi); await this.nokta(x, y); await uyu(bek); }
  async nokta(x, y) { await this.d.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await uyu(45); await this.d.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
  async dosyaSec(yap, dosyalar) { const f = new Promise(r => this.d.once('Page.fileChooserOpened', r)); await yap(); const { backendNodeId } = await f; await uyu(150); await this.d.send('DOM.setFileInputFiles', { files: dosyalar.map(x => path.resolve(x)), backendNodeId }); }
  async geri() { if (process.env.YOL === 'bekci') { for (const type of ['keyDown', 'keyUp']) await this.d.send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); return uyu(900); } await this.p.bringToFront(); const w = X('search', '--name', 'Google Chrome').split('\n').at(-1); X('windowfocus', w); await uyu(80); X('mousemove', '22', '63'); await uyu(60); X('click', '1'); await uyu(900); X('mousemove', '700', '1050'); }
  async dur() { return this.js(`location.protocol === 'data:' ? 'DIŞARI' : (() => { const g = e => !!e && e.getClientRects().length > 0; return [document.querySelector('dialog[open]') ? 'pencere' : '', g(document.querySelector('#scan')) ? (document.querySelector('#scan .kam') ? 'kamera' : document.querySelector('#scan .cropimg') ? 'kırpma' : document.querySelector('#scan .tgrid2') ? 'sıralama' : 'tarama') : __app.cur ? 'belge' : (document.querySelector('nav.altnav [aria-current=page], nav.altnav .on')?.textContent || '?').trim(), 'kat ' + (history.state?.kat || 0)].filter(Boolean).join(', '); })()`); }
  async ekran(ad) { const r = await this.d.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(`test/out/${ad}.png`, Buffer.from(r.data, 'base64')); }
  kapat() { return this.c.close(); }
}
export const ORNEK = 'test/out/ornek.pdf', FOTO = 'test/out/foto.jpg', ekle = async s => { await s.dosyaSec(() => s.dokun('.hizli button', 'PDF aç', 100), [ORNEK]); await s.bekle('!!__app.cur'); await uyu(700); };
export const cek = async (s, n = 1) => { await s.dokun('nav.altnav button.tara'); await s.bekle('!!document.querySelector(".kam")'); await uyu(1500); for (let i = 1; i <= n; i++) { await s.dokun('.kam .deklansor'); await s.bekle(`+(/\\d+/.exec(document.querySelector('.son:not([hidden])')?.textContent || '')?.[0] || 0) >= ${i}`); await uyu(300); } }, bitti = async s => { await s.dokun('.son'); await s.bekle('!!document.querySelector(".kaydir")'); await uyu(900); };
export const EL = { scanOto: '0', scanAra: '0' }, AKIS = { // her akış bir ekranda biter; sonra geri tuşuna basılır. beklenen: her geride varılacak ekran
  sekme: [async s => { await s.dokun('nav.altnav button', 'Belgeler'); }, ['Ana sayfa', 'DIŞARI']],
  ayarlar: [async s => { await s.dokun('nav.altnav button', 'Ayarlar'); }, ['Ana sayfa', 'DIŞARI']],
  dosya: [ekle, ['Ana sayfa', 'DIŞARI']],
  tekrar: [async s => { await ekle(s); await s.geri(); await s.dokun('[aria-label="ornek aç"]'); await s.bekle('!!__app.cur'); await uyu(700); await s.geri(); await s.dokun('[aria-label="ornek aç"]'); await s.bekle('!!__app.cur'); await uyu(700); }, ['Ana sayfa', 'DIŞARI']],
  ustgeri: [async s => { await ekle(s); await s.dokun('[aria-label="Belgeyi kapat"]'); await s.dokun('[aria-label="ornek aç"]'); await s.bekle('!!__app.cur'); await uyu(700); }, ['Ana sayfa', 'DIŞARI']],
  duzenle: [async s => { await ekle(s); await s.dokun('.dnav button', 'Düzenle'); }, ['belge', 'Ana sayfa', 'DIŞARI']],
  arac: [async s => { await ekle(s); await s.dokun('.dnav button', 'Düzenle'); await s.dokun('.dserit button', 'Yazı ekle'); }, ['belge', 'belge', 'Ana sayfa', 'DIŞARI']],
  sayfalar: [async s => { await ekle(s); await s.dokun('.dnav button', 'Sayfalar'); }, ['belge', 'Ana sayfa', 'DIŞARI']],
  kamera: [async s => { await s.dokun('nav.altnav button.tara'); await s.bekle('!!document.querySelector(".kam")'); await uyu(900); }, ['Ana sayfa', 'DIŞARI']],
  kamerageri: [async s => { await cek(s); }, ['tarama', 'Ana sayfa', 'DIŞARI'], EL],
  cekim: [async s => { await cek(s, 2); await bitti(s); }, ['Ana sayfa', 'DIŞARI'], EL],
  kirp: [async s => { await cek(s); await bitti(s); await s.dokun('.arac', 'Kırp'); }, ['tarama', 'Ana sayfa', 'DIŞARI'], EL],
  digeri: [async s => { await cek(s); await bitti(s); await s.dokun('.arac', 'Diğer'); }, ['tarama', 'Ana sayfa', 'DIŞARI'], EL],
  rehber: [async s => { await s.dokun('button.nasil'); await uyu(400); await s.dokun('dialog[open] .tizg button'); }, ['pencere', 'Ana sayfa', 'DIŞARI']],
  arama: [async s => { await s.dokun('.aramak'); }, ['Ana sayfa', 'DIŞARI']],
  aramaac: [async s => { await ekle(s); await s.geri(); await s.dokun('.aramak'); await s.dokun('[aria-label="ornek aç"]'); await s.bekle('!!__app.cur'); await uyu(700); }, ['Belgeler', 'Ana sayfa', 'DIŞARI']],
  fisler: [async s => { await s.dokun('nav.altnav button', 'Araçlar'); await s.dokun('#home button', 'Fişlerim'); await s.bekle('!!document.querySelector("dialog.fisler[open]")'); await uyu(500); }, ['Araçlar', 'Ana sayfa', 'DIŞARI']],
  tumu: [async s => { await ekle(s); await s.dokun('.dnav button', 'Tümü'); }, ['belge', 'Ana sayfa', 'DIŞARI']],
  sirala: [async s => { await cek(s, 2); await bitti(s); await s.dokun('[aria-label="Sayfaları sırala ve seç"]'); }, ['tarama', 'Ana sayfa', 'DIŞARI'], EL],
  sayfaekle: [async s => { await cek(s); await bitti(s); await s.dokun('.salt button', 'Sayfa ekle'); await s.bekle('!!document.querySelector(".kam")'); await uyu(900); }, ['tarama', 'Ana sayfa', 'DIŞARI'], EL],
  kaydet: [async s => { await cek(s); await bitti(s); await s.dokun('.salt .kay-d'); await s.bekle('!!document.querySelector("dialog.kayd[open]")', 20000); await uyu(1500); }, ['Ana sayfa', 'DIŞARI'], EL],
  kayitbelge: [async s => { await cek(s); await bitti(s); await s.dokun('.salt .kay-d'); await s.bekle('!!document.querySelector("dialog.kayd[open]")', 20000); await uyu(900); await s.dokun('dialog.kayd header .metin'); await s.bekle('!!__app.cur', 20000); await uyu(1200); }, ['Ana sayfa', 'DIŞARI'], EL],
  yarim: [async s => { await cek(s); await bitti(s); await s.geri(); await s.dokun('#home button', 'Devam et'); await s.bekle('!!document.querySelector(".kaydir")'); await uyu(700); }, ['Ana sayfa', 'DIŞARI'], EL],
  galeri: [async s => { await s.dosyaSec(() => s.dokun('#home button', 'Galeriden', 100), [FOTO]); await s.bekle('!!document.querySelector("#scan .salt")', 20000); await uyu(900); }, ['Ana sayfa', 'DIŞARI']],
  menu: [async s => { await ekle(s); await s.dokun('.dnav .gon'); }, ['belge', 'Ana sayfa', 'DIŞARI']],
  kisayol: [async () => {}, ['Ana sayfa', 'DIŞARI'], EL, '/?is=tara'],
};
if (import.meta.url === 'file://' + path.resolve(process.argv[1])) {
  for (const ad of process.argv[2] ? process.argv[2].split(',') : Object.keys(AKIS)) { if (ad === 'arac' && process.env.YOL === 'bekci') continue; /* Escape belgede aracın kısayolu da */ const [yap, bek, ayar, yol] = AKIS[ad], s = await S.ac(yol, { ayar }); try { await yap(s); if (yol) await uyu(1500); const y = [await s.dur()]; let i = 0; const B = process.env.YOL === 'bekci', liste = ad === 'kisayol' && !B ? ['DIŞARI'] : B ? bek.filter(x => x !== 'DIŞARI') : bek; /* dokunmadan açılan ekranda yalnız bekçi çalışır; bekçi kat kalmayınca bir şey yapmaz */ for (const x of liste) { await s.geri(); const d = await s.dur(); y.push(d); i++; if (d !== x && !d.startsWith(x + ',')) { kotu(`${ad}: ${i}. geride "${x}" beklendi, "${d}" geldi`); break; } } console.log(ad.padEnd(11), y.join('  →  ')); } catch (e) { kotu(`${ad}: ${e.message.slice(0, 300)}`); await s.p.screenshot({ path: `test/out/geri-${ad}.png` }).catch(() => {}); } await s.kapat(); }
  await b.close(); srv.close(); srv.closeAllConnections?.(); console.log(hata ? `${hata} HATA` : 'HEPSİ TAMAM'); process.exit(hata ? 1 : 0);
}
