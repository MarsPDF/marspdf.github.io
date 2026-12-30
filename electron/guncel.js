// Programın kendini güncellemesi. Yeni sürümün künyesi ve paketi iki yerde durur: Google'ın veritabanında (GitHub'ı kapatan ağlardan da açılır) ve sitemizde. Künye SE Logic'in anahtarıyla imzalıdır, imzası tutmayan hiçbir şey kurulmaz.
// Paket yalnızca resources/app içindeki dosyaları taşır; program bunları kapanırken kendisi yerine koyup yeniden açılır, ayrı bir kurulum programı çalışmaz. Electron'un değiştiği sürümler böyle kurulamaz, onlarda tam kurulum dosyası gerekir.
// Paketi scripts/guncelleme.mjs hazırlar, biçimi: brotli( "MPG1" + başlığın boyu (4 bayt) + başlık (JSON) + dosyaların içeriği art arda ).
const fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
const ACIK = 'MCowBQYDK2VwAyEAjXFsScv3KoUAfFondNKeddq8RPwg1+OR07sIPrjMEzE=', IMZALI = 'MarsPDF güncelleme\n';
const DEPO = 'https://firestore.googleapis.com/v1/projects/marspdf/databases/(default)/documents/g/', SITE = 'https://marspdf.github.io/guncelleme/';
const KOK = path.join(__dirname, '..'), GEC = path.join(KOK, '..', 'guncelleme'), PLAN = path.join(GEC, 'plan.json'), GIZLI = 'electron/google-config.json', EN = 64 << 20;
const ozet = b => crypto.createHash('sha256').update(b).digest('hex'), surum = () => JSON.parse(fs.readFileSync(path.join(KOK, 'package.json'), 'utf8')).version, S = v => /^\d+\.\d+\.\d+$/.test(v), kiyas = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };
const adOk = f => typeof f === 'string' && f.toLowerCase() !== GIZLI && f.length < 200 && /^(electron\/|web\/|LICENSE$|package\.json$)/.test(f) && f.split('/').every(p => /^[\w@.+-][\w@.+ -]*$/.test(p) && !/^\.+$|[. ]$/.test(p)); // paket program klasörünün dışına çıkamaz, giriş kimliğine dokunamaz
const hata = (m, ek) => Object.assign(new Error(m), ek), oku = f => { try { return fs.readFileSync(f); } catch { return null; } };

// ---------- künye ve paket ----------
async function al(u, ms) { const { net } = require('electron'), r = await net.fetch(u, { cache: 'no-store', signal: AbortSignal.timeout(ms), bypassCustomProtocolHandlers: true }); if (!r.ok) throw hata('yanıt ' + r.status); return r; }
const YER = [
  { ad: 'google', kunye: async kanal => { const f = (await (await al(DEPO + kanal, 15000)).json()).fields; return { bilgi: f.bilgi.stringValue, imza: f.imza.stringValue }; }, parca: async (v, i) => Buffer.from((await (await al(`${DEPO}${v}-${i}`, 90000)).json()).fields.v.bytesValue, 'base64') },
  { ad: 'site', kunye: async kanal => (await al(`${SITE}${kanal}.json`, 15000)).json(), parca: async (v, i) => Buffer.from(await (await al(`${SITE}${v}-${i}.paket`, 90000)).arrayBuffer()) },
];
function dogrula(k, kanal) { // imzalı künye -> bilgi nesnesi; kanal: 'son' yayımlanan sürüm, deneme için imzalanmış bir künye onun yerine geçemez
  const im = crypto.verify(null, Buffer.from(IMZALI + k.bilgi), crypto.createPublicKey({ key: Buffer.from(ACIK, 'base64'), format: 'der', type: 'spki' }), Buffer.from(String(k.imza), 'base64')); if (!im) throw hata('imza tutmuyor');
  const b = JSON.parse(k.bilgi); if (b.kanal !== kanal || !S(b.surum) || !S(b.taban) || !Array.isArray(b.parca) || !b.parca.length || b.parca.length > 40) throw hata('künye bozuk'); return b;
}
async function bak(kanal = 'son') { // -> { surum: bu program, yeni: künye ya da null, tam: tam kurulum gerekiyor }
  const ben = surum(), sorun = []; for (const y of YER) try { const b = dogrula(await y.kunye(kanal), kanal); if (kiyas(b.surum, ben) <= 0) return { surum: ben, yeni: null }; return { surum: ben, yeni: b, tam: b.electron !== process.versions.electron || kiyas(ben, b.taban) < 0 }; } catch (e) { sorun.push(`${y.ad}: ${e.message}`); }
  console.warn('güncelleme denetimi', sorun.join('; ')); throw hata('Güncelleme bilgisine ulaşılamadı. İnternetini kontrol edip yeniden dene.', { ag: true });
}
async function indir(b, ilerle) { // -> yapılacak iş: { surum, eski, yaz: Map(ad -> içerik), sil: [ad] }
  const l = []; for (let i = 0; i < b.parca.length; i++) { let p = null; for (const y of [...YER, ...YER]) try { const x = await y.parca(b.surum, i); if (ozet(x) !== b.parca[i]) throw hata('özet tutmuyor'); p = x; break; } catch (e) { console.warn('güncelleme parçası', y.ad, i, e.message); } if (!p) throw hata('Güncelleme indirilemedi. İnternetini kontrol edip yeniden dene.', { ag: true }); l.push(p); ilerle?.((i + 1) / b.parca.length); }
  return ac(Buffer.concat(l), b.surum);
}
function ac(paket, v) { // paketi açar, içindekileri ve kurulu dosyaları tek tek özetiyle karşılaştırır: yalnızca gerçekten farklı olanlar yazılır
  const d = zlib.brotliDecompressSync(paket, { maxOutputLength: EN }); if (d.subarray(0, 4).toString() !== 'MPG1') throw hata('Güncelleme dosyası bozuk.'); const n = d.readUInt32LE(4), b = JSON.parse(d.subarray(8, 8 + n)), agac = Object.entries(b.agac), var1 = new Map(); let o = 8 + n;
  if (b.surum !== v || !agac.length || !agac.every(([f, h]) => adOk(f) && /^[0-9a-f]{64}$/.test(h)) || !b.silinen.every(adOk) || !b.agac['package.json'] || !b.agac['electron/main.js']) throw hata('Güncelleme dosyası bozuk.');
  for (const [f, boy] of b.dosyalar) { const x = d.subarray(o, o += boy); if (x.length !== boy || ozet(x) !== b.agac[f]) throw hata('Güncelleme dosyası bozuk.'); var1.set(f, x); } if (o !== d.length) throw hata('Güncelleme dosyası bozuk.');
  const yaz = new Map(), eksik = []; for (const [f, h] of agac) { const x = oku(path.join(KOK, f)); if (x && ozet(x) === h) continue; if (var1.has(f)) yaz.set(f, var1.get(f)); else eksik.push(f); }
  if (eksik.length) { console.warn('pakette olmayan dosyalar', eksik.slice(0, 5).join(', ')); throw hata('Program dosyalarından bazıları eksik ya da değişmiş. Bu sürüme tam kurulum dosyasıyla geçebilirsin.', { tam: true }); }
  if (JSON.parse(yaz.get('package.json') || oku(path.join(KOK, 'package.json'))).version !== v) throw hata('Güncelleme dosyası bozuk.');
  return { surum: v, eski: surum(), yaz, sil: b.silinen.filter(f => !b.agac[f] && fs.existsSync(path.join(KOK, f))) };
}
function yazilirMi() { const t = path.join(KOK, `.${process.pid}.tmp`); try { fs.writeFileSync(t, ''); fs.rmSync(t); fs.mkdirSync(GEC, { recursive: true }); if (!fs.existsSync(PLAN)) fs.rmSync(GEC, { recursive: true, force: true }); return true; } catch { return false; } } // yönetici izni isteyen bir klasöre kurulmuş olabilir

// ---------- yerine koyma: önce hepsi yan klasöre yazılır ve eskiler yedeklenir, sonra tek tek yerine geçer. Yarıda kalırsa (elektrik kesilirse) program bir sonraki açılışta kaldığı yerden sürdürür, olmazsa eskisine döner ----------
const dur = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
function israrla(fn) { for (let i = 0; ; i++) try { return fn(); } catch (e) { if (i > 24 || !['EPERM', 'EACCES', 'EBUSY', 'ENOTEMPTY'].includes(e.code)) throw e; dur(120); } } // virüs tarayıcısı dosyayı bir an tutabilir
const tasi = (y, h) => { try { fs.chmodSync(h, 0o666); } catch {} israrla(() => { try { fs.renameSync(y, h); } catch (e) { if (e.code !== 'EXDEV') throw e; fs.copyFileSync(y, h); fs.rmSync(y); } }); }; // chmod: Windows'un "salt okunur" işareti; EXDEV: app klasörü başka bir diske yönlendirilmiş
const yol = (d, f) => path.join(GEC, d, f), koy = (f, b) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); }, temizle = () => { try { israrla(() => fs.rmSync(GEC, { recursive: true, force: true })); } catch (e) { console.warn('güncelleme klasörü', e.code); } };
const SIRA = f => f === 'package.json' ? 2 : f.startsWith('electron/') ? 1 : 0; // sürüm numarası en son değişir
function uygula(is) {
  temizle(); const p = { surum: is.surum, eski: is.eski, yaz: [...is.yaz.keys()].sort((a, b) => SIRA(a) - SIRA(b)), sil: is.sil, ozet: Object.fromEntries([...is.yaz].map(([f, b]) => [f, ozet(b)])) };
  try { for (const [f, b] of is.yaz) koy(yol('yeni', f), b); for (const f of [...p.yaz, ...p.sil]) { const x = oku(path.join(KOK, f)); if (x) koy(yol('eski', f), x); } koy(PLAN + '.tmp', JSON.stringify(p)); fs.renameSync(PLAN + '.tmp', PLAN); } catch (e) { temizle(); throw e; }
  bitir(p);
}
function bitir(p) {
  try {
    for (const f of p.yaz) { const h = path.join(KOK, f), y = yol('yeni', f); if (fs.existsSync(y)) { fs.mkdirSync(path.dirname(h), { recursive: true }); tasi(y, h); } if (ozet(oku(h) || '') !== p.ozet[f]) throw hata('Yazılan dosya tutmuyor: ' + f); }
    for (const f of p.sil) israrla(() => fs.rmSync(path.join(KOK, f), { force: true }));
  } catch (e) { geriAl(p); throw e; }
  fs.rmSync(PLAN, { force: true }); temizle();
}
function geriAl(p) { for (const f of [...p.yaz, ...p.sil].reverse()) try { const h = path.join(KOK, f), x = oku(yol('eski', f)); if (x) { if (ozet(oku(h) || '') !== ozet(x)) israrla(() => fs.writeFileSync(h, x)); } else if (p.yaz.includes(f)) fs.rmSync(h, { force: true }); } catch (e) { console.error('geri alma', f, e.code); } fs.rmSync(PLAN, { force: true }); temizle(); }
function toparla() { // main.js'in ilk işi. true: dosyalar değişti, program yeniden başlamalı
  let p; try { p = JSON.parse(fs.readFileSync(PLAN, 'utf8')); } catch { if (fs.existsSync(GEC)) temizle(); return false; }
  try { if (!S(p.surum) || ![...p.yaz, ...p.sil].every(adOk)) { temizle(); return false; } bitir(p); } catch (e) { console.error('yarım kalan güncelleme', e.message); } return !fs.existsSync(PLAN); // plan silinemediyse yeniden başlatma döngüsüne girme
}
module.exports = { bak, indir, uygula, toparla, yazilirMi, surum, kiyas, dogrula, ac, adOk };
