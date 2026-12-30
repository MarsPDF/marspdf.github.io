// Belgeyi gönderme: bilgisayarda e-posta programındaki yeni iletiye ekler, telefonda paylaşma penceresini açar
import { ask, toast, native, busy, downloadBytes, fmtSize, pdfName } from './ui.js';
import { ed, commitText } from './editor.js';
import { bake } from './bake.js';
import { small } from './commands.js';

export async function send() {
  await commitText(); const d = ed.doc, name = d.name.replace(/\.pdf$/i, ''), many = d.pages.length > 1 && !d.readOnly, size = !d.dirty && d.sources[d.main ?? 0]?.bytes.length;
  const r = await ask({ title: native ? 'E-posta gönder' : 'Paylaş', text: native ? 'Belge, e-posta programında yeni bir iletiye eklenir. Göndermek sana kalır.' : 'Belge telefonunun paylaşma penceresine verilir. Oradan Gmail, WhatsApp ya da başka bir uygulama seçebilirsin.', fields: [{ key: 'k', type: 'cards', label: 'Ne gönderilsin', options: [['pdf', 'Belgenin tamamı', size ? fmtSize(size) : 'Son hâliyle', 'file-text'], !d.readOnly && ['small', 'Küçültülmüş hâli', 'Resimler sıkıştırılır, e-posta sınırına takılmaz', 'shrink'], many && ['page', 'Yalnızca bu sayfa', `Sayfa ${ed.cur + 1}`, 'file']].filter(Boolean) }, native && { key: 'to', label: 'Kime', placeholder: 'ad@ornek.com', half: 1 }, native && { key: 's', label: 'Konu', value: name, half: 1 }, native && { key: 'b', label: 'Mesaj', type: 'textarea', rows: 4 }].filter(Boolean), ok: native ? 'E-postayı aç' : 'Paylaş' }); if (!r) return;
  const b = busy('Belge hazırlanıyor…'); let bytes, file = pdfName(r.k === 'page' ? `${name} - sayfa ${ed.cur + 1}` : name);
  try { if (r.k === 'small') { bytes = (await small(d, 1200, i => b.set(`Küçültülüyor: ${i}. resim`)))?.bytes; if (!bytes) toast('Belge zaten küçük, olduğu gibi gönderiliyor.'); } bytes ||= r.k === 'page' ? (await bake(d, [d.pages[ed.cur]])).bytes : d.readOnly ? d.sources[0].bytes : await ed.app.output(); if (native) { b.set('E-posta programı açılıyor…'); const via = await native.mail(file, bytes, { subject: r.s.trim(), body: r.b, to: r.to.trim() }); if (via === 'mailto') toast('Belge iletiye kendiliğinden eklenemedi. Açılan klasördeki dosyayı e-postaya sürükle.', { ms: 14000 }); if (bytes.length > 25e6) toast(`Belge ${fmtSize(bytes.length)}. Çoğu e-posta hizmeti 25 MB'tan büyüğünü göndermez; "Küçültülmüş hâli"ni deneyebilirsin.`, { ms: 12000 }); return; } }
  catch (e) { console.error(e); return toast('Gönderilemedi: ' + e.message, { error: true }); } finally { b.done(); }
  await share(file, bytes);
}
export const share = (file, bytes) => shareFiles([new File([bytes], file, { type: 'application/pdf' })], file.replace(/\.pdf$/i, ''));
export async function shareFiles(f, title) { // telefonun paylaşma penceresi
  const boy = fmtSize(f.reduce((n, x) => n + x.size, 0)); if (!navigator.canShare?.({ files: f })) { for (const x of f) { downloadBytes(x.name, x, x.type); await new Promise(r => setTimeout(r, 350)); } return toast(f.length > 1 ? 'Bu tarayıcı doğrudan paylaşamıyor. Resimler indirildi, oradan gönderebilirsin.' : 'Bu tarayıcı doğrudan paylaşamıyor. Belge indirildi, oradan gönderebilirsin.', { ms: 8000 }); }
  if (!navigator.userActivation?.isActive && !await ask({ title: f.length > 1 ? 'Resimler hazır' : 'Belge hazır', text: `${f.length > 1 ? `${f.length} resim` : f[0].name} (${boy})`, ok: 'Paylaş' })) return; await navigator.share({ files: f, title }).catch(e => { if (e.name !== 'AbortError') toast('Paylaşılamadı: ' + e.message, { error: true }); });
}
