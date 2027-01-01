// Ekrandan yazı alma: ekranların o anki görüntüsü dondurulur, her ekranın üstüne bir seçim penceresi açılır, seçilen yerin görüntüsü arayüze verilir. Görüntü diske yazılmaz, bilgisayardan çıkmaz
const { app, BrowserWindow, desktopCapturer, screen, ipcMain, globalShortcut, clipboard, ClipboardItem, Notification } = require('electron'), path = require('path'), { dl } = require('./dil.js');
const TUS = 'Super+Shift+Y', WIN = process.platform === 'win32', bekle = ms => new Promise(r => setTimeout(r, ms)); let is = null; // Windows+Shift+T Windows 11'in kendi aracında
async function cek() { // her ekranın gerçek piksel boyunda görüntüsü
  const D = screen.getAllDisplays(), en = k => Math.max(...D.map(d => Math.ceil(d.size[k] * d.scaleFactor))), S = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: en('width'), height: en('height') } });
  return D.map((d, i) => ({ d, im: (S.find(s => s.display_id === String(d.id)) || (S.length === D.length ? S[i] : null))?.thumbnail })).filter(x => x.im && !x.im.isEmpty());
}
function pencere(x) {
  const { d: { bounds: b } } = x, w = x.w = new BrowserWindow({ ...b, show: false, frame: false, thickFrame: false, roundedCorners: false, hasShadow: false, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, enableLargerThanScreen: true, backgroundColor: '#150a08', title: 'MarsPDF', webPreferences: { preload: path.join(__dirname, 'ekran-on.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
  w.setAlwaysOnTop(true, 'screen-saver'); w.setBounds(b); w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', e => e.preventDefault()); w.webContents.on('render-process-gone', () => is?.bitir(null)); w.on('closed', () => is?.bitir(null));
  if (WIN) w.on('blur', () => setTimeout(() => { if (is && !BrowserWindow.getFocusedWindow()) is.bitir(null); }, 250)); // başka programa geçildiyse ekran donuk kalmasın
  w.loadFile(path.join(__dirname, 'ekran.html')).catch(() => is?.bitir(null)); return w;
}
const kim = e => is?.l.find(x => x.w && !x.w.isDestroyed() && x.w.webContents === e.sender);
ipcMain.on('ekran-hazir', e => { const x = kim(e); if (x) e.sender.send('ekran-goster', x.im.toJPEG(93), { dik: dl('Yazısını almak istediğin yeri sürükleyerek seç'), serbest: dl('Yazının çevresini basılı tutup çiz'), vazgec: dl('Vazgeç'), ad: { dik: dl('Dikdörtgen'), serbest: dl('Serbest çizim') } }); });
ipcMain.on('ekran-cizildi', e => { const x = kim(e); if (!x) return; x.w.show(); if (is.l.length < 2 || screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).id === x.d.id) { x.w.focus(); x.w.webContents.focus(); } });
ipcMain.on('ekran-bitti', (e, r) => { const x = kim(e), s = v => typeof v === 'number' && v >= 0 && v <= 1; if (x) is.bitir(r && [r.x, r.y, r.w, r.h].every(s) ? { x, r, yol: Array.isArray(r.yol) && r.yol.length > 2 && r.yol.length < 3000 && r.yol.every(q => Array.isArray(q) && q.length === 2 && q.every(s)) ? r.yol : null } : null); });

exports.acik = () => !!is; exports.TUS = TUS;
exports.sec = async (win, gizle) => { // gizle: MarsPDF'in penceresi aradan çekilsin -> { bytes, w, h, yol }, vazgeçilince null
  if (is) return null; is = { l: [], bitir: () => {} }; const enb = win.isMaximized() || !win.isVisible(), kes = globalShortcut.register('Escape', () => is?.bitir(null)); let t; try {
    if (gizle && win.isVisible()) { win.hide(); await bekle(WIN ? 320 : 250); } const l = await cek(); if (!l.length) throw new Error('Ekranın görüntüsü alınamadı.');
    const s = await new Promise(ok => { is.bitir = ok; is.l = l; t = setTimeout(() => ok(null), 180000); l.forEach(pencere); }); if (!s) return null;
    const { width: W, height: H } = s.x.im.getSize(), x = Math.min(W - 1, Math.floor(s.r.x * W)), y = Math.min(H - 1, Math.floor(s.r.y * H)), k = { x, y, width: Math.max(1, Math.min(W - x, Math.ceil(s.r.w * W))), height: Math.max(1, Math.min(H - y, Math.ceil(s.r.h * H))) }; return { bytes: s.x.im.crop(k).toPNG(), w: k.width, h: k.height, yol: s.yol };
  } finally { clearTimeout(t); if (kes) globalShortcut.unregister('Escape'); const l = is.l; is = null; for (const x of l) if (x.w && !x.w.isDestroyed()) x.w.destroy(); if (gizle && !win.isDestroyed()) win._ekran = enb; }
};
exports.don = win => { if (win._ekran === undefined) return; const enb = win._ekran; delete win._ekran; if (enb && !win.isMaximized()) win.maximize(); win.show(); win.focus(); }; // aradan çekilen pencere geri gelir
exports.kopyala = async ({ metin, html } = {}) => { const o = { 'text/plain': new Blob([String(metin || '')], { type: 'text/plain' }) }; if (html) o['text/html'] = new Blob([String(html)], { type: 'text/html' }); try { await clipboard.write([new ClipboardItem(o)]); } catch { await clipboard.writeText(String(metin || '')); } return true; };
exports.bildir = ({ baslik, metin } = {}, tik) => { if (!Notification.isSupported()) return false; const n = new Notification({ title: String(baslik), body: String(metin).slice(0, 200), icon: path.join(__dirname, '..', 'web', 'mars-192.png') }); n.on('click', tik); n.show(); return true; };
exports.kisayol = fn => { if (globalShortcut.isRegistered(TUS)) globalShortcut.unregister(TUS); try { return fn ? globalShortcut.register(TUS, fn) : false; } catch { return false; } };
exports.gorevler = () => { if (WIN && app.isPackaged) app.setUserTasks([{ program: process.execPath, arguments: '--ekran', iconPath: path.join(__dirname, 'mars.ico'), iconIndex: 0, title: dl('Ekrandan yazı al'), description: dl('Ekranda seçtiğin yerin yazısını kopyalar') }]); }; // görev çubuğundaki simgeye sağ tıklayınca çıkar
