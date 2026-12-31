// Bozuk PDF onarmanın ekranları: açılmayan dosyanın ne olduğunu söyler, onarım sonucunu bildirir, "Bozuk PDF onar" komutunu yürütür
import { ask, toast, busy, pickFiles, native, dl } from './ui.js';
import { openBytes } from './doc.js';
import { onar, neden, sonuc } from './onar.js';
import { kindOf } from './pdfyap.js';

export async function acilmadi(ad, bytes, e, app) { // openBytes açamadı; e.bozuk: onarma denendi ve olmadı
  const o = e.bozuk, tur = o?.tur === 'baska' && o.uzanti && kindOf('a.' + o.uzanti); if (!o) return void toast(`${ad} açılamadı: ${e.message}`, { error: true });
  if (tur && (native || tur === 'image' || tur === 'udf')) { if (await ask({ title: 'Bu dosya PDF değil', text: `"${ad}" adı yanlış yazılmış bir ${o.ad}. PDF'e çevirip açabilirim, asıl dosya değişmez.`, ok: "PDF'e çevirip aç" })) app.baska([{ name: `${ad.replace(/\.pdf$/i, '')}.${o.uzanti}`, size: bytes.length, path: null, get: async () => bytes }]); return; }
  await ask({ title: `${ad} açılamadı`, text: neden(o), ok: 'Tamam', cancel: null });
}
export function onarildi(d) { // onarılmış belge açıldı
  const r = sonuc(d.onarim), yaz = (...l) => [...l, 'Asıl dosyaya dokunulmadı; onarılmış hâlini kullanmak için kaydet.'].map(s => dl(s)).join(' '); if (r.iyi) toast(yaz('Dosya bozuktu, onarıldı.', ...r.parca), { ms: 15000 }); else ask({ title: 'Bozuk dosya onarıldı', text: yaz(...r.parca), ok: 'Tamam', cancel: null });
}
export async function onarKomutu(app, cur) { // açık belge ya da seçilen dosya
  let ad, bytes; const k = cur?.sources[cur.main] && await ask({ title: 'Bozuk PDF onar', text: 'Dosyanın sağlam kalan yerleri toplanır ve yeni bir belge olarak açılır. Asıl dosya değişmez.', fields: [{ key: 'k', type: 'cards', label: 'Hangi dosya', options: [['dosya', 'Bir dosya seç', 'Açılmayan ya da eksik görünen PDF', 'folder-open'], ['acik', 'Açık belge', cur.name, 'file-text']] }], ok: 'Onar' }); if (k === null) return;
  if (k?.k === 'acik') { ad = cur.name; const s = cur.sources[cur.main]; bytes = s.orig || s.bytes; } else { const [f] = await pickFiles({ accept: '.pdf,application/pdf' }); if (!f) return; ad = f.name; bytes = new Uint8Array(await f.arrayBuffer()); }
  const b = busy('Dosyanın sağlam yerleri aranıyor…'); let o, saglam = false; try { const t = openBytes(bytes); t.onPassword = () => t.destroy(); try { const p = await t.promise; await Promise.all(Array.from({ length: p.numPages }, (_, i) => p.getPage(i + 1))); saglam = p.numPages; p.loadingTask.destroy(); } catch {} o = await onar(bytes, { ilerle: b.set, ac: x => openBytes(x).promise }); } catch (e) { console.error(e); o = { neden: 'yok' }; } finally { b.done(); }
  if (!o.bytes) return acilmadi(ad, bytes, Object.assign(new Error(neden(o)), { bozuk: o }), app);
  if (saglam === o.sayfa && !o.kayip && !o.eksik.length && !o.crlf) { if (k?.k !== 'acik') await app.openBytes(ad, bytes); return void toast(`Bu dosyada bozuk yer bulunmadı, ${o.sayfa} sayfası da açılıyor.`, { ms: 8000 }); }
  const d = await app.openBytes(ad.replace(/\.pdf$/i, '') + ' (onarılmış).pdf', o.bytes, { dirty: true }); if (d) { d.onarim = { ...o, bytes: undefined }; onarildi(d); }
}
