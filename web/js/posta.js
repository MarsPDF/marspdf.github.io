// Belgeyi gönderme: bilgisayarda e-posta programındaki yeni iletiye ekler, telefonda paylaşma penceresini açar
import { h, icon, ask, toast, native, busy, indir, fmtSize, pdfName, tel, yaprak, satir } from './ui.js';
import { ed, commitText, toCanvas } from './editor.js';
import { bake } from './bake.js';
import { Doc } from './doc.js';
import { small, karartSor } from './commands.js';

export async function send() {
  if (tel) return (await import('./telduzen.js')).paylasMenusu(); await commitText(); if (!await karartSor(ed.doc)) return; const d = ed.doc, name = d.name.replace(/\.pdf$/i, ''), many = d.pages.length > 1 && !d.readOnly, size = !d.dirty && d.sources[d.main ?? 0]?.bytes.length;
  const r = await ask({ title: native ? 'E-posta gönder' : 'Paylaş', text: native ? 'Belge, e-posta programında yeni bir iletiye eklenir. Göndermek sana kalır.' : 'Belge telefonunun paylaşma penceresine verilir. Oradan Gmail, WhatsApp ya da başka bir uygulama seçebilirsin.', fields: [{ key: 'k', type: 'cards', label: 'Ne gönderilsin', options: [['pdf', 'Belgenin tamamı', size ? fmtSize(size) : 'Son hâliyle', 'file-text'], !d.readOnly && ['small', 'Küçültülmüş hâli', 'Resimler sıkıştırılır, e-posta sınırına takılmaz', 'shrink'], many && ['page', 'Yalnızca bu sayfa', `Sayfa ${ed.cur + 1}`, 'file']].filter(Boolean) }, native && { key: 'to', label: 'Kime', placeholder: 'ad@ornek.com', half: 1 }, native && { key: 's', label: 'Konu', value: name, half: 1 }, native && { key: 'b', label: 'Mesaj', type: 'textarea', rows: 4 }].filter(Boolean), ok: native ? 'E-postayı aç' : 'Paylaş' }); if (!r) return;
  const b = busy('Belge hazırlanıyor…'); let bytes, file = pdfName(r.k === 'page' ? `${name} - sayfa ${ed.cur + 1}` : name);
  try { if (r.k === 'small') { bytes = (await small(d, 1200, i => b.set(`Küçültülüyor: ${i}. resim`)))?.bytes; if (!bytes) toast('Belge zaten küçük, olduğu gibi gönderiliyor.'); } bytes ||= r.k === 'page' ? (await bake(d, [d.pages[ed.cur]])).bytes : d.readOnly ? d.sources[0].bytes : await ed.app.output(); if (native) { b.set('E-posta programı açılıyor…'); const via = await native.mail(file, bytes, { subject: r.s.trim(), body: r.b, to: r.to.trim() }); if (via === 'mailto') toast('Belge iletiye kendiliğinden eklenemedi. Açılan klasördeki dosyayı e-postaya sürükle.', { ms: 14000 }); if (bytes.length > 25e6) toast(`Belge ${fmtSize(bytes.length)}. Çoğu e-posta hizmeti 25 MB'tan büyüğünü göndermez; "Küçültülmüş hâli"ni deneyebilirsin.`, { ms: 12000 }); return; } }
  catch (e) { console.error(e); return toast('Gönderilemedi: ' + e.message, { error: true }); } finally { b.done(); }
  await share(file, bytes);
}
export async function kopyala(sayfalar) { // bilgisayarda: belge ya da seçilen sayfalar dosya olarak panoya gider
  await commitText(); const d = ed.doc; if (!d || !native?.panoya || !await karartSor(d)) return; const ad = d.name.replace(/\.pdf$/i, ''), no = sayfalar?.map(p => d.pages.indexOf(p) + 1), tum = !no || no.length === d.pages.length, b = busy('Kopyalanıyor…');
  try { const bytes = d.readOnly ? d.sources[0].bytes : tum ? await ed.app.output() : (await bake(d, sayfalar)).bytes, oldu = await native.panoya(pdfName(tum || d.readOnly ? ad : no.length > 1 ? `${ad} - ${no.length} sayfa` : `${ad} - sayfa ${no[0]}`), bytes);
    toast(oldu ? 'PDF kopyalandı. WhatsApp\'ta, e-postada ya da bir klasörde Ctrl+V ile yapıştır.' : 'Pano kullanılamadı. Dosyayı açılan klasörden sürükleyebilirsin.', { ms: oldu ? 6000 : 12000, error: !oldu }); } catch (e) { console.error(e); toast('Kopyalanamadı: ' + e.message, { error: true }); } finally { b.done(); }
}
export async function gonder(k) { // açık belge telefonun paylaşma penceresine: pdf, small (küçültülmüş), page (bu sayfa), resim
  await commitText(); const d = ed.doc, ad = d.name.replace(/\.pdf$/i, ''), b = busy('Hazırlanıyor…', { stop: k === 'resim' }); let f; try {
    if (k === 'resim') f = await resimler(d.readOnly ? null : await ed.app.output(), ad, b, d); else { let bytes = null; if (k === 'small') { bytes = (await small(d, 1200, i => b.set(`Küçültülüyor: ${i}. resim`)))?.bytes; if (!bytes) toast('Belge zaten küçük, olduğu gibi gönderiliyor.'); } bytes ||= k === 'page' ? (await bake(d, [d.pages[ed.cur]])).bytes : d.readOnly ? d.sources[0].bytes : await ed.app.output(); f = [new File([bytes], pdfName(k === 'page' ? `${ad} - sayfa ${ed.cur + 1}` : ad), { type: 'application/pdf' })]; }
  } catch (e) { if (e.quit) return; console.error(e); return toast('Hazırlanamadı: ' + e.message, { error: true }); } finally { b.done(); } if (f?.length) await shareFiles(f, ad);
}
export async function resimler(bytes, ad, b, acik) { // belgenin sayfaları JPEG olur -> [File]
  let d = acik; const out = []; try { if (bytes) d = await Doc.open(ad, bytes.slice()); if (!d) return null; const n = d.pages.length; for (const [i, p] of d.pages.entries()) { if (b?.stop()) throw Object.assign(new Error(), { quit: true }); b?.set(`Resim yapılıyor: ${i + 1} / ${n}`, i / n); const c = await toCanvas(p, 170), l = await new Promise(r => c.toBlob(r, 'image/jpeg', .88)); c.width = c.height = 0; out.push(new File([l], n > 1 ? `${ad} - ${String(i + 1).padStart(String(n).length, '0')}.jpg` : `${ad}.jpg`, { type: 'image/jpeg' })); } return out; } finally { if (bytes) d?.destroy(); }
}
export const share = (file, bytes) => shareFiles([new File([bytes], file, { type: 'application/pdf' })], file.replace(/\.pdf$/i, ''));
const toplam = f => f.reduce((n, x) => n + x.size, 0), hepsiniIndir = async f => { for (const x of f) { indir(x.name, x, x.type); if (f.length > 1) await new Promise(r => setTimeout(r, 350)); } toast(f.length > 1 ? `${f.length} dosya telefonunun İndirilenler klasörüne kaydedildi.` : `${f[0].name} telefonunun İndirilenler klasörüne kaydedildi.`); };
export async function shareFiles(f, title) { // telefonun paylaşma penceresi: WhatsApp, Gmail ve yüklü öteki uygulamalar
  if (!navigator.canShare?.({ files: f })) return cikti(f.map(x => [x.name, x, x.type]));
  if (!navigator.userActivation?.isActive && !await ask({ title: f.length > 1 ? `${f.length} dosya hazır` : 'Dosya hazır', text: `${f[0].name}${f.length > 1 ? ' ve diğerleri' : ''} (${fmtSize(toplam(f))})`, ok: 'Paylaş' })) return;
  try { await navigator.share({ files: f, title }); } catch (e) { if (e.name === 'AbortError') return; console.warn(e); cikti(f.map(x => [x.name, x, x.type]), 'Telefon bu dosyayı paylaşma penceresine almadı. Kaydedip gönderebilirsin.'); }
}
export async function cikti(l, not) { const PC = await import('./telaktar.js'); // telefonda üretilen dosyalar: [[ad, içerik, tür]] -> paylaş, telefona kaydet, belgelere ekle
  const f = l.map(([ad, b, tur]) => b instanceof File ? b : new File([b], ad, { type: tur || b.type || 'application/octet-stream' })), tek = f.length === 1, olur = !not && !!navigator.canShare?.({ files: f }), pdf = f.filter(x => x.type === 'application/pdf'), is = (ic, ad, alt, fn) => satir(ic, ad, alt, () => { y.kapat(); fn(); });
  const y = yaprak({ baslik: tek ? 'Dosya hazır' : `${f.length} dosya hazır` }, h('div.hazir', {}, icon(/^image/.test(f[0].type) ? 'image' : /sheet|csv/.test(f[0].type) ? 'file-spreadsheet' : 'file-text', 26), h('span', {}, h('b', {}, f[0].name), h('small', {}, tek ? fmtSize(f[0].size) : `ve ${f.length - 1} dosya daha, ${fmtSize(toplam(f))}`))),
    olur && is('share-2', 'Paylaş', 'WhatsApp, e-posta ve diğerleri', () => shareFiles(f, f[0].name.replace(/\.[^.]+$/, ''))), is('download', 'Telefona kaydet', 'İndirilenler klasörüne', () => hepsiniIndir(f)), PC.pcler().length > 0 && is('monitor-up', 'Bilgisayara gönder', PC.pcler().length === 1 ? PC.pcler()[0].ad : null, () => PC.dosyalar(f)), pdf.length > 0 && is('folder-plus', 'MarsPDF belgelerine ekle', null, async () => { const { ekle } = await import('./belgelik.js'); for (const x of pdf) await ekle(x.name, new Uint8Array(await x.arrayBuffer()), { yeni: 1 }); toast(pdf.length > 1 ? `${pdf.length} belge eklendi.` : 'Belgelerine eklendi.'); }),
    !olur && h('p.not', {}, not || 'Telefonlar bu dosya türünü tarayıcıdan doğrudan paylaşmaya izin vermiyor. Önce kaydet, sonra WhatsApp ya da e-postada "Belge ekle" ile seç.'));
}
