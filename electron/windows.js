// Windows'a özel işler: kurulu Office ile PDF yapma, tarayıcı, sertifika deposu, e-posta, sağ tuş menüsü. PowerShell betikleri electron/ps içinde.
const { dl } = require('./dil.js');
const { app, shell } = require('electron'), { spawn, execFile } = require('child_process'), fs = require('fs'), fsp = fs.promises, path = require('path'), os = require('os');
const WIN = process.platform === 'win32', T = app.isPackaged ? {} : process.env, uid = () => `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const tmp = async () => { const d = path.join(app.getPath('temp'), 'marspdf-' + uid()); await fsp.mkdir(d, { recursive: true }); return d; }, gone = d => fsp.rm(d, { recursive: true, force: true }).catch(() => {});
const loose = x => new RegExp(x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[^\x20-\x7e]+/g, '.+?'), 'i'); // reg.exe Türkçe harfleri bozarak yazar: o harfleri saymadan karşılaştır
const PS = () => T.MARSPDF_TEST_PS || path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');

const cevre = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^psmodulepath$/i.test(k))); // MarsPDF'i PowerShell 7 başlattıysa onun modülleri Windows PowerShell'i bozar

// Betiği çalıştır: her çıktı satırı bir JSON. onLine: satır geldikçe; idle: bu kadar ms ses çıkmazsa durdur
async function ps(name, arg, { onLine, idle = 120000, signal } = {}) {
  if (!WIN && !T.MARSPDF_TEST_PS) throw new Error('Bu özellik yalnızca Windows\'ta çalışır.');
  const dir = await tmp(), f = path.join(dir, 'girdi.json'), script = path.join(__dirname, 'ps', name + '.ps1').replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep), rows = [], pids = new Set(); await fsp.writeFile(f, JSON.stringify(arg));
  try {
    return await new Promise((res, rej) => {
      const c = spawn(PS(), ['-NoLogo', '-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-File', script, f], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], env: cevre() }); let buf = '', err = '', t, dead = null;
      const kill = why => { if (dead) return; dead = why; try { c.kill(); } catch {} for (const p of pids) execFile('taskkill', ['/F', '/PID', String(p)], { windowsHide: true }, () => {}); }, wait = () => { clearTimeout(t); t = setTimeout(() => kill('Yanıt gelmedi.'), idle); }; wait(); signal?.addEventListener('abort', () => kill('Vazgeçildi.'));
      c.stdout.setEncoding('utf8'); c.stdout.on('data', d => { wait(); buf += d; for (let i; (i = buf.indexOf('\n')) >= 0; buf = buf.slice(i + 1)) { const l = buf.slice(0, i).trim(); if (!l.startsWith('{')) continue; let o; try { o = JSON.parse(l); } catch { continue; } if (o.pids) { o.pids.forEach(p => pids.add(p)); continue; } rows.push(o); try { onLine?.(o); } catch {} } });
      c.stderr.setEncoding('utf8'); c.stderr.on('data', d => { err = (err + d).slice(-2000); }); c.on('error', e => { clearTimeout(t); rej(new Error('Windows PowerShell çalıştırılamadı: ' + e.message)); });
      c.on('close', () => { clearTimeout(t); if (dead) return rej(Object.assign(new Error(dead), { quit: dead === 'Vazgeçildi.' })); if (!rows.length && err) return rej(new Error(err.replace(/\s+/g, ' ').slice(0, 300))); res(rows); });
    });
  } finally { gone(dir); }
}

// ---------- belge -> PDF ----------
const KIND = { doc: 'word', docx: 'word', docm: 'word', dot: 'word', dotx: 'word', dotm: 'word', rtf: 'word', odt: 'word', wps: 'word', xls: 'excel', xlsx: 'excel', xlsm: 'excel', xlsb: 'excel', xlt: 'excel', xltx: 'excel', ods: 'excel', ppt: 'powerpoint', pptx: 'powerpoint', pptm: 'powerpoint', pps: 'powerpoint', ppsx: 'powerpoint', pot: 'powerpoint', potx: 'powerpoint', odp: 'powerpoint', heic: 'image', heif: 'image', avif: 'image', jxr: 'image', wdp: 'image' };
const kindOf = p => KIND[path.extname(p).slice(1).toLowerCase()] || null, has = f => { try { return fs.existsSync(f); } catch { return false; } };
let lo; function libre() { if (T.MARSPDF_TEST_NOLO) return null; if (lo !== undefined) return lo; const l = WIN ? [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs')].filter(Boolean).map(d => path.join(d, 'LibreOffice', 'program', 'soffice.exe')) : ['/usr/bin/soffice', '/usr/bin/libreoffice']; return lo = l.find(has) || null; }
const PROG = { word: 'Word.Application', excel: 'Excel.Application', powerpoint: 'PowerPoint.Application' }; let offc; function office() { return offc ||= WIN ? Promise.all(Object.entries(PROG).map(([k, v]) => new Promise(r => execFile('reg', ['query', `HKCR\\${v}\\CLSID`, '/ve'], { windowsHide: true }, e => r([k, !e]))))).then(Object.fromEntries) : Promise.resolve(T.MARSPDF_TEST_PS ? { word: true, excel: true, powerpoint: true } : {}); }
const soffice = (args, ms = 180000) => new Promise((res, rej) => { const c = spawn(libre(), args, { windowsHide: true, stdio: 'ignore' }), t = setTimeout(() => { c.kill(); rej(new Error('LibreOffice yanıt vermedi.')); }, ms); c.on('error', e => { clearTimeout(t); rej(e); }); c.on('close', n => { clearTimeout(t); n ? rej(new Error('LibreOffice bu dosyayı açamadı.')) : res(); }); });
const why = r => /password|parola|şifre/i.test(r.err || '') || r.hr === -2146822880 ? 'Dosya parolayla korunuyor.' : r.err ? r.err.split('\n')[0].slice(0, 160) : 'Dosya açılamadı.';
async function toPdf(files, opt = {}, onDone) { // -> her dosya için {bytes, by} | {none:true} | {err}
  const out = files.map(() => null), dir = await tmp(), of = await office(); try {
    const jobs = []; for (const [i, p] of files.entries()) { const k = kindOf(p); if (k && (k === 'image' ? WIN || T.MARSPDF_TEST_PS : of[k])) jobs.push({ n: i, in: p, out: path.join(dir, `${i}.${k === 'image' ? 'png' : 'pdf'}`), kind: k, fit: !!opt.fit, comments: !!opt.comments, marks: opt.marks !== false, pdfa: !!opt.pdfa }); }
    if (jobs.length) { let k = 0; const take = async r => { const j = jobs[r.i]; if (!j) return; if (r.ok && has(j.out)) out[j.n] = { bytes: await fsp.readFile(j.out), by: { word: 'Word', excel: 'Excel', powerpoint: 'PowerPoint', image: 'png' }[j.kind] }; else out[j.n] = { err: why(r) }; await fsp.rm(j.out, { force: true }); onDone?.(j.n, out[j.n]); }, wait = []; try { await ps('ofis', { jobs }, { idle: 240000, onLine: r => { if (r.i != null) { k++; wait.push(take(r)); } } }); } catch (e) { if (jobs[k]) out[jobs[k].n] ||= { err: e.message }; } await Promise.all(wait); }
    if (libre()) for (const [i, p] of files.entries()) { const k = kindOf(p); if (!k || k === 'image' || out[i]?.bytes) continue; try { const d = path.join(dir, 'lo' + i); await fsp.mkdir(d); await soffice(['-env:UserInstallation=' + require('url').pathToFileURL(path.join(app.getPath('userData'), 'libreoffice')).href, '--headless', '--norestore', '--convert-to', 'pdf', '--outdir', d, p]); const f = (await fsp.readdir(d)).find(x => /\.pdf$/i.test(x)); if (!f) throw new Error('LibreOffice bu dosyayı açamadı.'); out[i] = { bytes: await fsp.readFile(path.join(d, f)), by: 'LibreOffice' }; } catch (e) { out[i] = { err: out[i]?.err || e.message }; } onDone?.(i, out[i]); }
    return out.map(x => x || { none: true });
  } finally { gone(dir); }
}

// ---------- tarayıcı ----------
const WIA = { '-2145320958': 'Kâğıt sıkıştı.', '-2145320957': 'Besleyicide kâğıt yok.', '-2145320956': 'Kâğıtla ilgili bir sorun var.', '-2145320955': 'Tarayıcı kapalı ya da bağlı değil.', '-2145320954': 'Tarayıcı meşgul. Biraz bekleyip yeniden dene.', '-2145320953': 'Tarayıcı ısınıyor. Biraz bekleyip yeniden dene.', '-2145320952': 'Tarayıcıda bir uyarı var, ekranına bak.', '-2145320951': 'Tarayıcının bağlantısı koptu.', '-2145320950': 'Tarayıcıyla bağlantı kurulamadı.', '-2145320947': 'Tarayıcıyı başka bir program kullanıyor.', '-2145320939': 'Bağlı bir tarayıcı bulunamadı.', '-2145320938': 'Tarayıcının kapağı açık.', '-2145320928': 'Besleyici birden çok kâğıt çekti.' };
const wiaErr = r => new Error(WIA[r.hr] || 'Tarayıcı hata verdi: ' + String(r.err).split('\n')[0].slice(0, 160)); let scanStop = null;
const scanners = async () => { const r = (await ps('tara', { op: 'list' }, { idle: 40000 }))[0] || {}; if (r.err) throw wiaErr(r); return r.devices || []; };
const scanCaps = async id => { const r = (await ps('tara', { op: 'caps', id: String(id) }, { idle: 60000 }))[0] || {}; if (r.err) throw wiaErr(r); return r; };
async function scan(o, onPage) { const dir = await tmp(), stopFile = path.join(dir, 'dur'); scanStop = () => fsp.writeFile(stopFile, '').catch(() => {}); let n = 0, bad = null, q = Promise.resolve(); try { await ps('tara', { op: 'scan', id: String(o.id), dir, stopFile, feeder: !!o.feeder, duplex: !!o.duplex, color: String(o.color || 'rgb'), dpi: Math.min(1200, Math.max(75, +o.dpi || 300)), w: +o.w || 0, h: +o.h || 0, bright: +o.bright || 0, contrast: +o.contrast || 0 }, { idle: 240000, onLine: r => { if (r.err) bad = r; if (r.file) { n++; q = q.then(async () => { onPage(await fsp.readFile(r.file), +r.dpi || +o.dpi); await fsp.rm(r.file, { force: true }); }); } } }); await q; if (bad && !n) throw wiaErr(bad); return { n, warn: bad ? wiaErr(bad).message : '' }; } finally { scanStop = null; gone(dir); } }

// ---------- yazıcı ----------
const defaultPrinter = () => WIN ? new Promise(r => execFile('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows NT\\CurrentVersion\\Windows', '/v', 'Device'], { windowsHide: true }, (e, o) => r(/REG_SZ\s+(.+?),winspool,/i.exec(o || '')?.[1].trim() || ''))) : Promise.resolve(''), isPrinter = (name, seen) => { const m = loose(name).exec(seen); return !!m && m[0].length === seen.length; }, printerCaps = async () => (await ps('yazici', {}, { idle: 25000 })).filter(p => p.name);

// ---------- sertifika deposu ----------
const cert = async (op, arg = {}) => { const r = (await ps('imza', { op, ...arg }, { idle: op === 'sign' ? 300000 : 60000 }))[0] || {}; if (r.err) throw new Error(r.hr === -2147023673 || r.hr === -2146434962 ? 'İmza iptal edildi.' : r.err.split('\n')[0].slice(0, 200)); return r; };

// ---------- pano: belge dosya olarak kopyalanır, Ctrl+V ile WhatsApp'a, e-postaya ya da klasöre yapıştırılır ----------
async function pano(files) { if (!WIN && !T.MARSPDF_TEST_PS) return false; const r = (await ps('pano', { files }, { idle: 30000 }).catch(e => [{ err: e.message }]))[0]; if (!r?.ok) console.warn('pano', r?.err); return !!r?.ok; }

// ---------- e-posta ----------
async function mail({ files, subject = '', body = '', to = '' }) { if (WIN || T.MARSPDF_TEST_PS) { const r = (await ps('posta', { files, subject, body, to }, { idle: 600000 }).catch(() => []))[0]; if (r?.ok) return r.via; } shell.showItemInFolder(files[0]); await shell.openExternal(`mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`); return 'mailto'; }

// ---------- Windows ile bütünleşme: sağ tuş menüsü, birlikte aç, masaüstü simgesi ----------
const { OFFICE, IMG, TXT, PROG: SINIF, MENU, KIMLIK, ACIKLAMA, simge, verbs, menu, assoc } = require('./kayit.js'), reg = a => new Promise((r, x) => execFile('reg', a, { windowsHide: true }, (e, o) => e ? x(new Error('Windows ayarı yazılamadı.')) : r(o)));
const put = async l => { for (const [k, n, v] of l) await reg(['add', 'HKCU\\' + k, ...(n ? ['/v', n] : ['/ve']), ...(v === null ? ['/t', 'REG_NONE'] : ['/d', v]), '/f']); };
async function menuOn(on) { if (on) return put(menu(process.execPath).map(([k, n, v]) => [k, n, v === null ? v : dl(v)])); for (const v of verbs('')) await reg(['delete', 'HKCU\\' + v.key, '/f']).catch(() => {}); }
const menuState = () => WIN ? reg(['query', 'HKCU\\' + MENU, '/ve']).then(o => loose(process.execPath).test(o), () => false) : Promise.resolve(false), register = () => put(assoc(process.execPath));
async function makeDefault() { if (!WIN) throw new Error('Bu özellik yalnızca Windows\'ta çalışır.'); await register(); await shell.openExternal('ms-settings:defaultapps?registeredAppUser=MarsPDF').catch(() => shell.openExternal('ms-settings:defaultapps')); return true; }
const SIMGE = path.join(__dirname, 'mars.ico'), kisayolYerleri = () => { const v = path.join(app.getPath('appData'), 'Microsoft'); return [app.getPath('desktop'), path.join(v, 'Windows', 'Start Menu', 'Programs'), path.join(v, 'Internet Explorer', 'Quick Launch', 'User Pinned', 'TaskBar'), path.join(v, 'Internet Explorer', 'Quick Launch', 'User Pinned', 'StartMenu')]; };
function simgeYenile() { // masaüstü, Başlat menüsü ve görev çubuğundaki MarsPDF kısayolları yeni logoyu göstersin; başka programların kısayollarına dokunmaz
  const ayni = (a, b) => a.toLowerCase() === b.toLowerCase(), hedef = [process.execPath, path.join(path.dirname(process.execPath), 'Kaldir.exe')]; let n = 0;
  for (const d of kisayolYerleri()) for (const f of has(d) ? fs.readdirSync(d).filter(x => /\.lnk$/i.test(x)) : []) try { const p = path.join(d, f), k = shell.readShortcutLink(p); if (hedef.some(x => ayni(x, k.target)) && !ayni(k.icon || '', SIMGE) && shell.writeShortcutLink(p, 'update', { target: k.target, icon: SIMGE, iconIndex: 0 })) n++; } catch {} return n;
}
function shortcut() { if (!WIN) throw new Error('Bu özellik yalnızca Windows\'ta çalışır.'); const o = { target: process.execPath, cwd: path.dirname(process.execPath), description: ACIKLAMA, icon: SIMGE, iconIndex: 0, appUserModelId: KIMLIK }, a = shell.writeShortcutLink(path.join(app.getPath('desktop'), 'MarsPDF.lnk'), 'create', o), m = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs'); if (has(m)) shell.writeShortcutLink(path.join(m, 'MarsPDF.lnk'), 'create', o); if (!a) throw new Error('Simge oluşturulamadı.'); return true; }
async function guncellendi(v, kayit) { // program kendini güncelleyince Windows'un "Uygulamalar" listesindeki sürüm de değişsin; kurulmadan, klasörden çalışan kopya kayıtlara dokunmaz. kayit: kayit.js değişti, yazılmış olan kayıtlar yenilenir
  const K = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\MarsPDF'; if (WIN) simgeYenile(); if (!WIN || !new RegExp(loose(path.dirname(process.execPath)).source + '\\s*$', 'im').test(await reg(['query', K, '/v', 'InstallLocation']).catch(() => ''))) return false;
  await reg(['add', K, '/v', 'DisplayVersion', '/d', v, '/f']); if (kayit) { await reg(['add', K, '/v', 'DisplayIcon', '/d', SIMGE, '/f']); if (await menuState()) await menuOn(true); if (await reg(['query', `HKCU\\${SINIF}\\shell\\open\\command`, '/ve']).then(o => loose(process.execPath).test(o), () => false)) await register(); await new Promise(r => execFile('ie4uinit.exe', ['-show'], { windowsHide: true }, r)); } return true; // ie4uinit -show: Gezgin simgeleri yeniden okur
}

module.exports = { WIN, ps, tmp, gone, kindOf, KIND, toPdf, office, libre: () => !!libre(), scanners, scanCaps, scan, scanStop: () => scanStop?.(), defaultPrinter, isPrinter, printerCaps, cert, mail, pano, menuOn, menuState, makeDefault, shortcut, guncellendi, OFFICE, IMG, TXT, home: os.homedir };
