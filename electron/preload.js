const { contextBridge, ipcRenderer, webUtils } = require('electron');
const call = (c, ...a) => ipcRenderer.invoke(c, ...a).then(r => { if (r && r.__err) throw Object.assign(new Error(r.__err), { quit: r.quit, kalici: r.kalici }); return r; }), on = (c, cb) => { const f = (_, ...a) => cb(...a); ipcRenderer.on(c, f); return () => ipcRenderer.off(c, f); };
contextBridge.exposeInMainWorld('native', {
  pickOpen: () => call('pickOpen'), pickSave: name => call('pickSave', name), save: (p, b) => call('save', p, b),
  recents: () => call('recents'), recentBytes: p => call('recentBytes', p), openRecent: p => call('openRecent', p), initial: () => call('initial'),
  pathOf: f => { const p = webUtils.getPathForFile(f); if (p) ipcRenderer.send('dropped', p); return p || null; },
  onClose: cb => { ipcRenderer.on('closing', () => { ipcRenderer.send('closing'); cb(); }); }, closeReply: ok => ipcRenderer.send('closing', ok), full: on => call('full', on), pdfFromHtml: (s, o) => call('pdfFromHtml', s, o), pdfFromUrl: (u, o) => call('pdfFromUrl', u, o), pdfFromFile: (p, o) => call('pdfFromFile', p, o),
  pickAny: o => call('pickAny', o), pickDir: t => call('pickDir', t), readFile: p => call('readFile', p), openPicked: p => call('openPicked', p), saveIn: (d, n, b, s) => call('saveIn', d, n, b, s), saveBeside: (p, n, b) => call('saveBeside', p, n, b), gelen: (n, b, e) => call('gelen', n, b, e), gelenYer: (op, v) => call('gelenYer', op, v), openPath: p => call('openPath', p), showPath: p => call('showPath', p),
  officePdf: (l, o) => call('officePdf', l, o), officeBytes: (n, b, o) => call('officeBytes', n, b, o), officeHas: () => call('officeHas'), onOffice: cb => on('officeDone', cb), onAct: cb => on('act', cb),
  printers: () => call('printers'), printerCaps: () => call('printerCaps'), print: o => call('print', o),
  scanners: () => call('scanners'), scanCaps: id => call('scanCaps', id), scan: o => call('scan', o), scanStop: () => call('scanStop'), onScan: cb => on('scanned', cb), cert: (op, a) => call('cert', op, a), mail: (n, b, o) => call('mail', n, b, o), secret: (k, v) => call('secret', k, v), system: (op, v) => call('system', op, v), clip: () => call('clip'), yerel: o => call('yerel', o), izle: (op, v) => call('izle', op, v), onIzle: cb => on('izle', cb), yerelDur: id => call('yerelDur', id), onYerel: cb => on('yerel', cb),
  onOpen: cb => { ipcRenderer.on('open', (_, l) => cb(l)); }, google: (a, x) => call('google', a, x), notify: (t, b) => ipcRenderer.send('notify', t, b), guncel: (op, v) => call('guncel', op, v),
});
