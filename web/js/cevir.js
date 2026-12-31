// PDF'ten her biçime: seçenek pencereleri, taranmış sayfaları tanıma, durdurma, kaydetme
import { h, ask, busy, toast, native, downloadBytes, tel, yeniAd } from './ui.js';
import { ed, targets, pageItems } from './editor.js';
import { baked, parse } from './commands.js';
import { bake, COMMENTS } from './bake.js';
import { Page } from './doc.js';
import { LANGS, scansOf } from './ocr.js';

const M = 'application/vnd.openxmlformats-officedocument.';
export const FMT = {
  docx: { l: 'Word', t: 'Word belgesi (.docx)', d: 'Yazı, tablo ve resimler düzenlenebilir gelir', ic: 'file-type', mime: M + 'wordprocessingml.document', to: "Word'e" },
  xlsx: { l: 'Excel', t: 'Excel çalışma kitabı (.xlsx)', d: 'Tablolar hücrelere, sayılar sayı olarak', ic: 'file-spreadsheet', mime: M + 'spreadsheetml.sheet', to: "Excel'e" },
  pptx: { l: 'PowerPoint', t: 'PowerPoint sunusu (.pptx)', d: 'Her sayfa düzenlenebilir bir slayt', ic: 'presentation', mime: M + 'presentationml.presentation', to: "PowerPoint'e" },
  img: { l: 'Resim', t: 'Resim (PNG, JPG, TIFF…)', d: 'Her sayfa bir resim ya da tek dosya', ic: 'images', to: 'Resme' },
  html: { l: 'Web sayfası', t: 'Web sayfası (.html)', d: 'Tarayıcıda açılır, tek dosya', ic: 'globe', mime: 'text/html', to: 'Web sayfasına' },
  epub: { l: 'E-kitap', t: 'E-kitap (.epub)', d: 'Telefonda ve e-kitap okuyucuda rahat okunur', ic: 'book-open', mime: 'application/epub+zip', to: 'E-kitaba' },
  rtf: { l: 'Zengin metin', t: 'Zengin metin (.rtf)', d: 'Eski yazı programlarında da açılır', ic: 'file-type', mime: 'application/rtf', to: "RTF'ye" },
  txt: { l: 'Düz yazı', t: 'Düz yazı (.txt)', d: 'Yalnızca yazılar', ic: 'file-text', mime: 'text/plain', to: 'Düz yazıya' },
  md: { l: 'Markdown', t: 'Markdown (.md)', d: 'Başlık, liste ve tablolu sade yazı', ic: 'hash', mime: 'text/markdown', to: "Markdown'a" },
  csv: { l: 'CSV', t: 'CSV tablosu (.csv)', d: 'Yalnızca tablo verisi', ic: 'table', mime: 'text/csv', to: "CSV'ye" },
  xml: { l: 'XML', t: 'Yapılı XML (.xml)', d: 'Başka programlara aktarmak için', ic: 'code', mime: 'application/xml', to: "XML'e" },
  pdfa: { l: "Arşiv PDF'i", t: "Arşiv PDF'i (PDF/A)", d: 'Yıllar sonra da aynı görünür; resmî arşiv biçimi', ic: 'archive', mime: 'application/pdf', to: "Arşiv PDF'ine" },
  pics: { l: 'İçindeki resimler', t: 'Belgenin içindeki resimler', d: 'Fotoğraf ve şekiller kendi çözünürlüğünde', ic: 'image-down', to: 'Resimleri al' },
};
const saved = (k, o) => { try { if (o) localStorage['cvt.' + k] = JSON.stringify(o); return JSON.parse(localStorage['cvt.' + k] || '{}'); } catch { return {}; } };
const TRUE = (key, label, value, x) => ({ key, label, type: 'checkbox', value, ...x });

// Her biçimin kendi ayarları; toplu çevirme de aynı listeyi kullanır
export function fieldsOf(k, { scan = false } = {}) {
  const v = saved(k), sel = (key, label, options, d, x) => ({ key, label, type: 'select', options, value: options.some(o => o[0] === v[key]) ? v[key] : d, ...x }), chk = (key, label, d, x) => TRUE(key, label, v[key] ?? d, x), read = !['img', 'pics', 'pdfa'].includes(k), f = [];
  if (k === 'docx' || k === 'rtf') f.push({ key: 'mode', type: 'cards', label: 'Nasıl gelsin', cols: 2, value: v.mode || 'flow', options: [['flow', 'Akan yazı', 'Yazmaya devam etmek ve düzeltmek için en rahatı. Önerilen.'], ['exact', 'Sayfa birebir', 'Her şey yerinde, metin kutularıyla. Form ve broşürler için.']] });
  if (k === 'xlsx') f.push({ key: 'sheets', type: 'cards', label: 'Sayfalar nasıl ayrılsın', cols: 3, value: v.sheets || 'page', options: [['page', 'Sayfa sayfa', 'Her PDF sayfası ayrı bir Excel sayfası'], ['table', 'Tablo tablo', 'Her tablo ayrı, süren tablolar birleşik'], ['one', 'Tek sayfa', 'Her şey alt alta']] }, sel('content', 'İçerik', [['all', 'Her şey'], ['tables', 'Yalnızca tablolar']], 'all', { half: 1, show: q => q.sheets !== 'table' }), sel('dec', 'Sayı yazımı', [['auto', 'Kendisi anlasın'], ['tr', '1.234,56 (Türkiye)'], ['en', '1,234.56 (ABD, İngiltere)']], 'auto', { half: 1 }), chk('style', 'Renk, kenarlık ve yazı tipleri gelsin', true, { adv: 1 }));
  if (k === 'csv') f.push(sel('content', 'İçerik', [['tables', 'Yalnızca tablolar'], ['all', 'Her şey']], 'tables', { half: 1 }), sel('sep', 'Sütun ayracı', [[';', 'Noktalı virgül (Türkçe Excel)'], [',', 'Virgül'], ['\t', 'Sekme']], ';', { half: 1 }));
  if (k === 'html') f.push({ key: 'mode', type: 'cards', label: 'Nasıl gelsin', cols: 2, value: v.mode || 'flow', options: [['flow', 'Akan yazı', 'Ekrana göre genişler, telefonda da okunur.'], ['exact', 'Sayfa birebir', 'Her sayfa PDF\'teki gibi durur.']] }, chk('split', 'Her sayfa ayrı dosya olsun (ZIP)', false, { adv: 1 }));
  if (k === 'txt') f.push(sel('keep', 'Düzen', [['', 'Akan yazı, paragraflar bütün'], ['1', 'Sütunlar ve boşluklar yerinde kalsın']], '', {}), chk('numbers', 'Sayfa numaralarını yaz', false, { adv: 1 }));
  if (k === 'img') f.push(sel('fmt', 'Tür', [['png', 'PNG (en net)'], ['jpg', 'JPG (küçük dosya)'], ['tif', 'TIFF (baskı, faks, arşiv)'], ['webp', 'WebP (web için)'], ['bmp', 'BMP']], 'png', { half: 1 }), sel('dpi', 'Netlik', [['96', 'Ekran (96 dpi)'], ['150', 'Normal (150 dpi)'], ['200', 'İyi (200 dpi)'], ['300', 'Baskı (300 dpi)'], ['600', 'Çok yüksek (600 dpi)'], ['x', 'Kendim yazacağım']], '200', { half: 1 }), { key: 'own', label: 'Netlik (dpi)', type: 'number', value: v.own || 400, min: 30, max: 1200, half: 1, show: q => q.dpi === 'x' }, sel('color', 'Renk', [['rgb', 'Renkli'], ['gray', 'Gri'], ['mono', 'Siyah beyaz']], 'rgb', { half: 1 }), sel('quality', 'JPG kalitesi', [['0.95', 'En iyi'], ['0.85', 'İyi'], ['0.7', 'Küçük dosya']], '0.85', { half: 1, show: q => q.fmt === 'jpg' || q.fmt === 'webp' }), chk('merge', 'Bütün sayfalar tek dosyada olsun', false, { hint: 'TIFF çok sayfalı olur, diğerlerinde sayfalar alt alta uzun bir resim olur.' }));
  if (k === 'pics') f.push(sel('fmt', 'Tür', [['auto', 'Resme göre (önerilen)'], ['png', 'PNG'], ['jpg', 'JPG']], 'auto', { half: 1 }), { key: 'min', label: 'Bundan küçükleri alma (piksel)', type: 'number', value: v.min ?? 40, min: 1, max: 2000, half: 1 });
  if (k === 'pdfa') f.push(sel('level', 'Düzey', [['2B', 'PDF/A-2b (önerilen)'], ['3B', 'PDF/A-3b (ek dosyalar kalır)'], ['2U', 'PDF/A-2u (yazı kesin aranabilir)']], '2B'), { type: 'note', label: 'Yazı tipleri dosyaya gömülür; parola, betik ve bozuk parçalar çıkarılır. Ne değiştiği sonunda söylenir.' });
  if (['docx', 'rtf', 'xlsx', 'html', 'epub', 'md'].includes(k)) f.push(chk('images', k === 'md' ? 'Resimler de gelsin (ZIP)' : 'Resimler de gelsin', k !== 'md', { adv: 1 }));
  if (k !== 'pics') f.push(chk('com', 'İşaretlemeler ve notlar da görünsün', k === 'img' || k === 'pdfa', { adv: 1 }));
  if (read) { const lang = { key: 'lang', label: 'Taranmış sayfaların dili', type: 'select', options: LANGS, value: localStorage.ocrLang || 'tur+eng', half: 1, adv: !scan, show: q => q.ocr !== 'no' }, how = { key: 'ocr', label: 'Taranmış sayfalar', type: 'select', half: 1, adv: !scan, value: scan ? 'yes' : v.ocr || 'yes', options: [['yes', 'Yazıya çevrilsin'], ['force', 'Baştan tanınsın (eski yazı katmanı kötüyse)'], ['no', 'Resim olarak kalsın']] }; f.push(how, lang); }
  return f;
}
export function pageFields(d) { const n = d.pages.length, k = ed.picked?.size || 0; if (n < 2) return []; return [{ key: 'w', label: 'Hangi sayfalar', type: 'select', half: 1, value: k > 1 ? 'sel' : 'all', options: [['all', `Tümü (${n} sayfa)`], ['cur', `Yalnızca bu sayfa (${ed.cur + 1})`], ...(k > 1 ? [['sel', `Seçtiğim ${k} sayfa`]] : []), ['r', 'Aralık yazacağım']] }, { key: 'r', label: 'Sayfalar', placeholder: 'örnek: 1-3, 5', half: 1, show: v => v.w === 'r' }]; }
export const pagesFrom = (d, v) => !v.w || v.w === 'all' ? d.pages : v.w === 'cur' ? [d.pages[ed.cur]] : v.w === 'sel' ? targets() : parse(v.r, d.pages.length).map(i => d.pages[i]);
export const badRange = (d, v) => v.w === 'r' && !parse(v.r || '', d.pages.length).length ? `1 ile ${d.pages.length} arasında bir sayfa yaz. Örnek: 1-3, 5` : null;

// Çevirme: sayfalar -> [{name, bytes}]
export async function produce(k, pages, o, { name = 'belge', set = () => {}, stop, author = '' } = {}) {
  const n = pages.length; let scans = null, from = 0; if (o.ocr && o.ocr !== 'no') { set('Sayfalar inceleniyor…'); scans = await scansOf(pages, { lang: o.lang || 'tur+eng', stop, force: o.ocr === 'force', note: (i, q) => set(`Taranmış sayfalar okunuyor: ${i} / ${q}`, .75 * (i - 1) / q) }); if (scans) from = .75; }
  const note = (i, w) => w === 'yaz' ? set(`Dosya yazılıyor: ${Math.min(i, n)} / ${n}`, from + (1 - from) * (.6 + .4 * i / n)) : set(`Sayfalar çevriliyor: ${i} / ${n}`, from + (1 - from) * .6 * i / n), c = { scans, note, stop, author, images: o.images !== false }, one = (e, b) => [{ name: `${name}.${e}`, bytes: typeof b === 'string' ? new TextEncoder().encode(b) : b }];
  switch (k) {
    case 'docx': return one('docx', await (await import('./word.js')).toWord(pages, { ...c, mode: o.mode }));
    case 'rtf': return one('rtf', await (await import('./rtf.js')).toRtf(pages, { ...c, mode: o.mode }));
    case 'xlsx': return one('xlsx', await (await import('./excel.js')).toExcel(pages, { ...c, sheets: o.sheets, content: o.sheets === 'table' ? 'tables' : o.content, dec: o.dec, style: o.style !== false }));
    case 'csv': return one('csv', await (await import('./excel.js')).toCsv(pages, { ...c, content: o.content, sep: o.sep }));
    case 'pptx': return one('pptx', await (await import('./sunum.js')).toPowerPoint(pages, c));
    case 'html': { const b = await (await import('./htmlyaz.js')).toHtml(pages, { ...c, mode: o.mode, split: !!o.split && n > 1, name }); return one(o.split && n > 1 ? 'zip' : 'html', b); }
    case 'epub': return one('epub', await (await import('./htmlyaz.js')).toEpub(pages, { ...c, name }));
    case 'txt': { const t = await (await import('./metin.js')).toText(pages, { ...c, keep: !!o.keep, numbers: !!o.numbers }); if (!t.trim()) throw new Error('Bu sayfalarda yazı bulunamadı.'); return one('txt', '\ufeff' + t.replace(/\r?\n/g, '\r\n')); }
    case 'md': return one(o.images ? 'zip' : 'md', await (await import('./metin.js')).toMarkdown(pages, { ...c, images: !!o.images, name }));
    case 'xml': return one('xml', await (await import('./metin.js')).toXml(pages, c));
    case 'img': return (await import('./resimyaz.js')).toImages(pages, { fmt: o.fmt, dpi: o.dpi === 'x' ? Math.min(1200, Math.max(30, +o.own || 200)) : +o.dpi, color: o.color, quality: +o.quality || .85, merge: !!o.merge && n > 1, name, numbers: o.numbers, stop, note: (i, q) => set(`Resim hazırlanıyor: ${i} / ${q}`, (i - 1) / q) });
    case 'pics': return (await import('./resimyaz.js')).allImages(pages, { fmt: o.fmt, min: Math.max(1, +o.min || 40), name, numbers: o.numbers, stop, note: (i, q) => set(`Resimler aranıyor: ${i} / ${q}`, (i - 1) / q) });
  }
}
export const extOf = (k, o, n) => k === 'html' && o.split && n > 1 || k === 'md' && o.images ? 'zip' : k === 'pdfa' ? 'pdf' : k === 'img' || k === 'pics' ? null : k;
const authorOf = d => d.meta.author ?? d.sources[d.main]?.info?.Author ?? '';
const visible = (pages, com) => com ? pages : pages.map(p => p.objs.some(o => COMMENTS.has(o.type)) ? new Page({ ...p, objs: p.objs.filter(o => !COMMENTS.has(o.type)) }) : p);

export async function saveFiles(files, { target, base, what }) { // hazır dosyaları yaz ve sonucu göster
  for (const f of files) f.name = yeniAd(f.name);   if (native) { let last; if (target.file) { await native.save(target.file, files[0].bytes); last = target.file; } else for (const f of files) last = await native.saveIn(target.dir, f.name, f.bytes, files.length > 1 ? target.sub : ''); toast(files.length > 1 ? `${files.length} dosya hazır.` : `${what} hazır: ${last.split(/[\\/]/).pop()}`, { ms: 15000, actions: [...(files.length === 1 ? [['Aç', () => native.openPath(last).catch(e => toast(e.message, { error: true }))]] : []), ['Klasörü göster', () => native.showPath(last)]] }); return last; }
  if (files.length === 1) downloadBytes(files[0].name, files[0].bytes, MIME[files[0].name.split('.').pop()] || 'application/octet-stream'); else { const { zipSync } = await import('../vendor/office.js'); downloadBytes(base + '.zip', zipSync(Object.fromEntries(files.map(f => [f.name, [f.bytes, { level: 0 }]]))), 'application/zip'); } if (!tel) toast(`${what} indirildi.`); }
const MIME = { ...Object.fromEntries(Object.entries(FMT).map(([k, v]) => [k, v.mime])), png: 'image/png', jpg: 'image/jpeg', tif: 'image/tiff', webp: 'image/webp', bmp: 'image/bmp', zip: 'application/zip', pdf: 'application/pdf' };

export async function convert(k) { // menüdeki düğmeler
  const d = ed.doc, F = FMT[k], cur = d.pages[ed.cur], scan = !['img', 'pics', 'pdfa'].includes(k) && !!cur.pdf && !cur.objs.some(o => o.type === 'ocr' || o.type === 'text') && !(await pageItems(cur)).items.some(i => i.str.trim());
  const v = await ask({ title: k === 'pics' ? 'Belgenin içindeki resimleri al' : F.to + ' çevir', text: scan ? 'Bu belge taranmış görünüyor. Yazıları tanınıp düzenlenebilir hâle getirilecek; sayfa başına birkaç saniye sürer.' : '', wide: ['docx', 'xlsx', 'html', 'rtf'].includes(k), fields: [...pageFields(d), ...fieldsOf(k, { scan })], ok: k === 'pics' ? 'Al' : 'Çevir', check: q => badRange(d, q) }); if (!v) return;
  const { button, w, r, ...keep } = v; void button; void w; void r; saved(k, keep); if (v.lang && v.ocr !== 'no') localStorage.ocrLang = v.lang; const list = pagesFrom(d, v), base = d.name.replace(/\.pdf$/i, ''), e = extOf(k, v, list.length), many = !e && (k === 'pics' || list.length > 1 && !v.merge); let target = null;
  if (native) { if (many) { const dir = await native.pickDir('Resimler hangi klasöre kaydedilsin?'); if (!dir) return; target = { dir, sub: base + ' - resimler' }; } else { const file = await native.pickSave(`${base}${k === 'pdfa' ? ' - arşiv' : ''}.${e || v.fmt}`); if (!file) return; target = { file }; } }
  const b = busy('Hazırlanıyor…', { stop: true }); let t; try {
    if (k === 'pdfa') { const { bytes } = await bake(d, visible(list, v.com), { plain: true }), R = await (await import('./arsiv.js')).toPdfA(bytes, { level: v.level, stop: b.stop, note: () => b.set("Arşiv PDF'i hazırlanıyor…") }); await saveFiles([{ name: base + ' - arşiv.pdf', bytes: R.bytes }], { target, base, what: "Arşiv PDF'i" }); b.done(); if (R.notes.length || R.problems.length) await ask({ title: R.problems.length ? 'Arşiv PDF\'i hazır, eksikleri var' : 'Arşiv PDF\'i hazır', body: h('div.report', {}, R.problems.length ? [h('b', {}, 'Düzeltilemeyenler'), h('ul', {}, R.problems.map(x => h('li', {}, x)))] : null, R.notes.length ? [h('b', {}, 'Yapılan değişiklikler'), h('ul', {}, R.notes.map(x => h('li', {}, x)))] : null), cancel: '' }); return; }
    t = await baked(visible(list, v.com)); const idx = list.map(p => d.pages.indexOf(p) + 1), files = await produce(k, t.pages, { ...v, numbers: k === 'txt' ? v.numbers : idx }, { name: base, set: b.set, stop: b.stop, author: authorOf(d) }); if (!files.length) return toast('Belgede alınabilecek resim bulunamadı.'); await saveFiles(files, { target, base: base + ' - resimler', what: k === 'img' ? 'Resim' : k === 'pics' ? 'Resimler' : F.l + ' dosyası' });
  } catch (x) { if (x.quit) toast('Çevirme durduruldu.'); else { console.error(x); toast('Çevrilemedi: ' + x.message, { error: true }); } } finally { t?.free(); b.done(); }
}
