// Yayımlanan siteyi hazırlar: tanıtım sayfası (site/) ana adrese, telefon uygulaması (web/) /telefon/ altına. Çıktı: dist/site. Önce npm run vendor gerekir.
import fs from 'fs'; import path from 'path'; process.chdir(path.join(import.meta.dirname, '..')); const O = process.argv[2] || 'dist/site';
if (!fs.existsSync('web/vendor/pdf-lib.js')) throw new Error('Önce kütüphaneleri hazırla: npm run vendor');
fs.rmSync(O, { recursive: true, force: true }); fs.cpSync('site', O, { recursive: true }); fs.cpSync('web', path.join(O, 'telefon'), { recursive: true }); fs.writeFileSync(path.join(O, '.nojekyll'), '');
const pkg = JSON.parse(fs.readFileSync('package.json')), f = path.join(O, 'index.html'), indir = process.env.INDIR, google = /WEB_CLIENT_ID = '[^']+'/.test(fs.readFileSync('web/js/config.js', 'utf8'));
// INDIR: yayımlanmış son sürümün etiketi (v0.5 gibi). Kurulum dosyası ya da Google bağlantısı yokken o bölümler sayfaya konmaz
const bolum = (s, ad, kalsin) => s.replace(new RegExp(`<!--${ad}-->([\\s\\S]*?)<!--/${ad}-->`, 'g'), kalsin ? '$1' : ''); fs.writeFileSync(f, bolum(bolum(bolum(fs.readFileSync(f, 'utf8'), 'indir', indir), 'indirsiz', !indir), 'google', google).replaceAll('{{SURUM}}', (indir || pkg.version).replace(/^v/, '').replace(/\.0$/, '')));
let n = 0, b = 0; for (const x of fs.readdirSync(O, { recursive: true, withFileTypes: true })) if (x.isFile()) { n++; b += fs.statSync(path.join(x.parentPath, x.name)).size; } console.log(`site hazır: ${O}, ${n} dosya, ${(b / 1048576).toFixed(1)} MB`);
