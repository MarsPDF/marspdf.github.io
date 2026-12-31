// Yayımlanan siteyi hazırlar: tanıtım sayfası (site/) ana adrese, telefon uygulaması (web/) /telefon/ altına. Çıktı: dist/site. Önce npm run vendor gerekir.
// Sayfalardaki yer tutucular: <!--@bas--> gibi ortak parçalar site/parca/ içinden, {{ic:lock}} simgeleri web/vendor/icons.js'ten, rehber web/js/rehber.js'ten, yenilikler web/js/kilavuz.js'ten gelir.
// Ekran resimleri: node scripts/rehber/site.mjs (site/resim) ve node scripts/rehber.mjs (web/rehber)
import fs from 'fs'; import path from 'path'; process.chdir(path.join(import.meta.dirname, '..')); const O = process.argv[2] || 'dist/site', oku = f => fs.readFileSync(f, 'utf8');
if (!fs.existsSync('web/vendor/pdf-lib.js')) throw new Error('Önce kütüphaneleri hazırla: npm run vendor');
fs.rmSync(O, { recursive: true, force: true }); fs.cpSync('site', O, { recursive: true }); fs.rmSync(path.join(O, 'parca'), { recursive: true, force: true }); fs.cpSync('web', path.join(O, 'telefon'), { recursive: true }); fs.writeFileSync(path.join(O, '.nojekyll'), '');

const al = async (s, tip = 'text/javascript') => import(`data:${tip};base64,` + Buffer.from(s).toString('base64')), kisa = v => v.replace(/^v/, '').replace(/\.0$/, ''), e = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pkg = JSON.parse(oku('package.json')), YENI = kisa(pkg.version), IC = (await al(oku('web/vendor/icons.js'))).default, { NEWS } = await al(oku('web/js/kilavuz.js')), YER = (await al(oku('web/js/rehberyer.js'))).default;
const { KONU } = await al(oku('web/js/rehber.js').replace(/^import .*$/gm, '').split('\nconst yol =')[0]); // yalnızca konu listesi: gerisi tarayıcı ister
const ikon = ad => { if (!IC[ad]) throw new Error('Simge yok: ' + ad); return `<svg class="ikon" viewBox="0 0 24 24" aria-hidden="true">${IC[ad]}</svg>`; };

// ---------- kurulum dosyası
// INDIR: yayımlanmış son sürümün etiketi (v0.6.0 gibi), INDIR_DOSYA: oradaki kurulum dosyasının adresi. Kurulum dosyası ya da Google bağlantısı yokken o bölümler sayfaya konmaz
// site/guncelleme: önceki sürümün üzerine kurulan küçük dosya (npm run kurulum'un üçüncü değişkeni); bu sürümünki varsa bağlantısı sayfaya konur
const dosya = process.env.INDIR_DOSYA || '', indir = dosya && process.env.INDIR, kucuk = fs.existsSync('site/guncelleme') && fs.readdirSync('site/guncelleme').find(x => x === `MarsPDF-${YENI}-Guncelleme.exe`), google = /WEB_CLIENT_ID = '[^']+'/.test(oku('web/js/config.js'));

// ---------- sayfaların içi
const YILDIZ = [[6, 12, 3], [13, 34, 2], [19, 8, 2], [27, 22, 3], [34, 6, 2], [42, 15, 2], [51, 5, 3], [58, 19, 2], [66, 9, 2], [73, 27, 3], [81, 6, 2], [94, 22, 3], [90, 44, 2], [4, 46, 2], [97, 7, 2], [23, 45, 2], [70, 46, 2]].map(([x, y, b], i) => `<i style="left:${x}%;top:${y}%;width:${b}px;height:${b}px;opacity:${[.9, .6, .75][i % 3]}"></i>`).join('');
const SAYFALAR = [1, 2, 3, 4].map(n => `<img src="resim/sayfa-${n}.webp" width="460" height="651" alt="" loading="lazy">`).join('');
const KONULAR = KONU.filter(k => !k.buyuk).map(k => `<a href="rehber/#${k.id}"><span><img src="telefon/rehber/${k.id}-${k.kapak || 1}.webp" width="1456" height="910" alt="" loading="lazy"></span><b>${e(k.t)}<small>${k.s.length} adım</small></b></a>`).join('');
const REHBERNAV = KONU.map(k => `<a href="#${k.id}">${e(k.t)}</a>`).join(''), REHBER = KONU.map((k, i) => `<section class="konu" id="${k.id}"><h2>${e(k.t)}</h2><ol>${k.s.map(([t, a], n) => { const y = YER[`${k.id}-${n + 1}`]; return `<li><div><b><span>${e(t)}</span></b>${a ? `<p>${e(a)}</p>` : ''}</div><div class="res"><img src="../telefon/rehber/${k.id}-${n + 1}.webp" width="1456" height="910" alt="${e(t)}"${i ? ' loading="lazy"' : ''}>${y ? `<i style="left:${y[0]}%;top:${y[1]}%;width:${y[2]}%;height:${y[3]}%"></i>` : ''}</div></li>`; }).join('')}</ol></section>`).join('');
const SURUMLER = [...Map.groupBy(NEWS, n => n[0])].map(([v, l]) => { const gor = new Set(), is = l.flatMap(n => n[2].map(x => [...x, l.length < 2 && n[4]])).filter(([b]) => !gor.has(b) && gor.add(b)); return `<section><h2>${kisa(v)}<small>${e(l[0][1])}</small></h2><ul>${is.map(([b, a]) => `<li><b>${e(b)}</b><p>${e(a)}</p></li>`).join('')}</ul></section>`; }).join('');
const OZELLIKLER = Object.entries({
  'Oku ve ara': ['Sekmelerde birden çok belge', 'Küçük resimler, içindekiler, yer imi', 'Belgede ve klasörde arama', 'Sesli okuma', 'Gece modu, tam ekran, yan yana sayfa', 'İki belgeyi karşılaştırma', 'Yazdırma, kitapçık düzeni'],
  'Düzenle': ['Yazıyı yerinde değiştirme', 'Yazı, resim, bağlantı, karekod ekleme', 'Bul ve değiştir', 'Resim ve çizimleri taşıma, silme', 'Sayfa no, üst ve alt bilgi', 'Filigran ve arka plan', 'İçindekiler sayfası yapma'],
  'Dönüştür': ['Word, Excel, PowerPoint', 'Resim, e-kitap, web sayfası', 'CSV, XML, Markdown, düz yazı', 'PDF/A arşiv biçimi', 'Office, resim ve web sayfasından PDF', 'Taranmış belgede yazı tanıma', 'Dosyayı küçültme, toplu işlem'],
  'Sayfalar': ['Sıralama, döndürme, silme', 'Birleştirme ve bölme', 'Sayfa ekleme ve değiştirme', 'Boş sayfaları bulup silme', 'Kitap taramasını ikiye bölme', 'Ön ve arka yüzleri sıraya koyma', 'Kenar kesme, sayfa boyutu'],
  'Yorum ve ölçü': ['Vurgulama, altını ve üstünü çizme', 'Not ve açıklama balonu', 'Kalem, şekil, ok ve çizgi', 'Damga ve kaşe', 'Mesafe ve alan ölçme', 'Yorumları listeleme ve paylaşma'],
  'Form': ['Boş formdaki alanları kendisi bulma', 'Metin, onay, seçenek, liste alanları', 'Sayı, tarih, T.C. kimlik no denetimi', 'Toplamları hesaplama', 'Doldurulan veriyi kaydetme, yükleme'],
  'Koru ve imzala': ['El imzası', 'Sertifikalı e-imza', 'İmza denetleme', 'Parola koyma ve kaldırma', 'Gizli bilgiyi bulup karartma', 'Yazar adı ve gizli kayıtları silme'],
  'Yapay zekâ': ['Belgeyi özetleme', 'Belgeye soru sorma', 'Düzenini koruyarak çevirme', 'Yazım denetimi', 'Kendi Gemini anahtarınla, isteğe bağlı'],
}).map(([b, l]) => `<div><h3>${b}</h3><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul></div>`).join('');

const DEG = { YENI, INDIR: dosya, SURUM: kisa(indir || pkg.version), GUNCELLE: 'guncelleme/' + kucuk, GBOY: kucuk ? (fs.statSync('site/guncelleme/' + kucuk).size / 1048576).toFixed(1).replace('.', ',') : '', YILDIZ, SAYFALAR, KONULAR, REHBERNAV, REHBER, SURUMLER, OZELLIKLER };
const bolum = (s, ad, kalsin) => s.replace(new RegExp(`<!--${ad}-->([\\s\\S]*?)<!--/${ad}-->`, 'g'), kalsin ? '$1' : '');
for (const [f, KOK] of [['index.html', ''], ['rehber/index.html', '../'], ['yenilikler/index.html', '../'], ['gizlilik/index.html', '../'], ['404.html', '/']]) {
  let s = oku(path.join('site', f)).replace(/<!--@([a-z]+)-->/g, (_, p) => oku(`site/parca/${p}.html`).trim()); for (const [ad, k] of [['guncelle', kucuk], ['indir', indir], ['indirsiz', !indir], ['google', google]]) s = bolum(s, ad, k);
  s = s.replace(/\{\{ic:([a-z0-9-]+)\}\}/g, (_, ad) => ikon(ad)).replace(/\{\{([A-Z]+)\}\}/g, (_, ad) => { const v = ad === 'KOK' ? KOK : DEG[ad]; if (v === undefined) throw new Error(`${f}: {{${ad}}} bilinmiyor`); return v; });
  s = s.replaceAll('href="/./', 'href="/').replaceAll('href="./"', 'href="./"'); const bu = f.split('/')[0]; if (f.includes('/')) s = s.replace(`<a href="../${bu}/"`, `<a href="../${bu}/" aria-current="page"`); fs.writeFileSync(path.join(O, f), s);
}
fs.writeFileSync(path.join(O, 'robots.txt'), 'User-agent: *\nAllow: /\nSitemap: https://marspdf.github.io/sitemap.xml\n'); fs.writeFileSync(path.join(O, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['', 'rehber/', 'yenilikler/', 'gizlilik/', 'telefon/'].map(p => `<url><loc>https://marspdf.github.io/${p}</loc></url>`).join('')}</urlset>\n`);
let n = 0, b = 0; for (const x of fs.readdirSync(O, { recursive: true, withFileTypes: true })) if (x.isFile()) { n++; b += fs.statSync(path.join(x.parentPath, x.name)).size; } console.log(`site hazır: ${O}, ${n} dosya, ${(b / 1048576).toFixed(1)} MB`);
