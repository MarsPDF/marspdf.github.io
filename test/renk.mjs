// Otomatik görünüm: beyaz kâğıtta gölge silinir, afişte ve koyu zeminli sayfada renkler korunur. Çalıştırma: node test/renk.mjs
import { chromium, webkit, devices } from 'playwright'; import fs from 'fs'; import { srv } from './drive-mock.mjs'; const IP = process.env.MOTOR === 'webkit';
await new Promise(r => srv.listen(0, r)); let hata = 0; const ok = (ad, v, x = '') => { if (!v) hata++; console.log(v ? '  ✓' : '  ✗', ad, v ? '' : JSON.stringify(x).slice(0, 300)); }; const b = await (IP ? webkit : chromium).launch(IP ? {} : { channel: 'chrome' }), c = await b.newContext({ ...devices[IP ? 'iPhone 15' : 'Pixel 7'] }), p = await c.newPage(); p.on('pageerror', e => ok('sayfa hatası yok', false, e.message));
await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForSelector('nav.altnav button');
const R = await p.evaluate(async () => {
  const { process } = await import('/js/imgproc.js'), W = 900, H = 1270, o = {}; let t = 7; const r = () => (t = (t * 16807) % 2147483647) / 2147483647;
  const yazi = (x, y0, y1, renk, en) => { x.fillStyle = renk; x.font = '22px sans-serif'; for (let y = y0; y < y1; y += 34) x.fillText('Örnek satır, tutar ve tarih burada yazar '.repeat(3).slice(0, en), 80, y); }, top = (x, X, Y, a, n, l) => { for (let i = 0; i < n; i++) { x.fillStyle = l[i % l.length]; x.beginPath(); x.arc(X + (r() - .5) * a * 2, Y + (r() - .5) * a, 14 + r() * 18, 0, 7); x.fill(); } };
  const S = { // çizim, [[ölçülecek yer, beklenen renk]]
    belge: [x => { x.fillStyle = '#fafaf8'; x.fillRect(0, 0, W, H); yazi(x, 90, 1200, '#1e1e20', 62); }, [[450, 40], [40, 640], [860, 1240]]],
    afis: [x => { x.fillStyle = '#c43e34'; x.fillRect(0, 0, W, H); x.fillStyle = '#78aa32'; x.fillRect(W / 2, 0, W, H); x.fillStyle = '#fafafa'; x.fillRect(200, 130, 500, 90); for (let i = 0; i < 11; i += 2) x.fillRect(200 + i * 46, 430, 46, 480); top(x, 450, 360, 240, 200, ['#fabe5a', '#f5e1b4', '#eb963c']); top(x, 450, 1020, 400, 320, ['#fabe5a', '#f5e1b4', '#eb963c']); }, Array.from({ length: 14 }, (_, i) => [i % 2 ? 60 : 840, 60 + (i >> 1) * 125])],
    koyu: [x => { x.fillStyle = '#181a22'; x.fillRect(0, 0, W, H); x.fillStyle = '#eb3c3c'; x.font = '110px sans-serif'; x.fillText('GECE', 90, 240); yazi(x, 320, 420, '#ebebeb', 30); top(x, 450, 700, 200, 90, ['#c8be aa'.replace(' ', ''), '#7882a0', '#e6b45a']); }, [[60, 60], [840, 1200], [60, 900]]],
    resimli: [x => { x.fillStyle = '#fafaf8'; x.fillRect(0, 0, W, H); x.fillStyle = '#4682aa'; x.fillRect(0, 0, W, 520); top(x, 450, 260, 300, 120, ['#e6c878', '#b45a3c', '#3c6e46']); yazi(x, 600, 1200, '#1e1e20', 62); }, [[40, 560], [860, 1240]]],
  };
  for (const [ad, [ciz, yer]] of Object.entries(S)) { const c = new OffscreenCanvas(W, H), x = c.getContext('2d'); ciz(x); const g = yer.map(([a, b]) => [...x.getImageData(a, b, 1, 1).data].slice(0, 3)); const s = x.createLinearGradient(0, 0, W, H); s.addColorStop(0, '#0000'); s.addColorStop(1, '#0008'); x.fillStyle = s; x.fillRect(0, 0, W, H); // köşeye doğru gölge
    const q = process(c, { corners: [[0, 0], [1, 0], [1, 1], [0, 1]], filter: 'doc' }), z = q.getContext('2d'); o[ad] = yer.map(([a, b], i) => [g[i], [...z.getImageData(Math.round(a / W * q.width), Math.round(b / H * q.height), 1, 1).data].slice(0, 3)]); }
  return o;
});
const ton = ([r, g, b]) => { const m = Math.max(r, g, b, 1); return [r / m, g / m, b / m]; }, fark = (a, b) => Math.max(...ton(a).map((v, i) => Math.abs(v - ton(b)[i])));
ok('belgede gölge silindi, kâğıt beyaz', R.belge.every(([, y]) => Math.min(...y) > 244), R.belge); ok('afişte renklerin tonu korundu', R.afis.every(([g, y]) => fark(g, y) < .14), R.afis); ok('afişin düz zemini soldurulmadı', R.afis.every(([g, y]) => Math.min(...y) < Math.min(...g) + 25), R.afis);
ok('koyu zeminli sayfa koyu kaldı', R.koyu.every(([, y]) => Math.max(...y) < 60), R.koyu); ok('resimli sayfada kâğıt beyaz', R.resimli.every(([, y]) => Math.min(...y) > 240), R.resimli);
await b.close(); srv.close(); console.log(hata ? hata + ' HATA' : 'TAMAM'); process.exit(hata ? 1 : 0);
