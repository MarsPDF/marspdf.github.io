import { $, h, icon, btn, iconBtn, toast, ask, busy, menu, pickFiles, downloadBytes, native, isTouch, fmtSize, fmtDate, pdfName } from './ui.js';
import { cloud } from './cloud.js';
import { WEB_URL } from './config.js';
import { Doc } from './doc.js';
import { bake } from './bake.js';
import { ed, initEditor, show, commitText, updateButtons, setTool, run, setPanel, undo } from './editor.js';
import { CMD, tabOf, ocrPages, insertPdf } from './commands.js';
import { setup } from './yardim.js';
import { ACCEPT, kindOf, fromFile, fromPath, makePdf, imagesPdf, page as htmlPage, PRINT } from './pdfyap.js';
import { registerFonts, loadFamilies } from './text.js';
import { startScan, pendingScan } from './scan.js';
import * as store from './store.js';

let docs = [], cur = null, files = null, err = null, seen = null, queue = [], filter = '', scanning = false, recents = [], saving = false, scans = 0;
const mobile = !native, solo = () => mobile && !cloud.configured; // solo: Google bağlantısı olmayan telefon sayfası, taramalar telefonda durur
const app = { output, docs: () => docs, select, run, undo: () => undo(true), openPath: async path => { const same = docs.find(d => d.path === path); if (same) { await select(same); return same; } const n = docs.length; await openLocal([await native.openPicked(path)]); return docs.length > n ? cur : null; }, drop, save, saveAs, toCloud, openBytes, changed: tabs, open: openDialog, reopen, adopt, fromFile: fromFiles, fromClip, fromWeb, signIn, refresh, show2, settings, fromImages: () => scan(), fromScanner: () => scan({ device: true }), blank: async () => { const d = await Doc.blank('Yeni belge.pdf'); docs.push(d); cur = d; view(); show(d); setTool('text'); }, palette };

// ---------- ekranlar ----------
function view() { $('#home').hidden = !!cur || scanning; $('#editor').hidden = !cur || scanning; $('#scan').hidden = !scanning; $('#tabs').hidden = scanning; tabs(); if (!cur && !scanning) home(); }
function tabs() {
  $('#tabs').replaceChildren(h('button.tab.home' + (cur ? '' : '.on'), { type: 'button', onclick: () => select(null) }, h('img.logo', { src: 'icon.svg', alt: '' }), h('span', {}, 'Belgeler')),
    ...docs.map(d => h('div.tab' + (d === cur ? '.on' : ''), {}, h('button', { type: 'button', title: d.name, onclick: () => select(d) }, d.cloud && icon('cloud', 14), h('span', {}, d.name.replace(/\.pdf$/i, '')), d.dirty && h('i.dirty', { title: 'Kaydedilmedi' })), iconBtn('x', 'Kapat', () => close(d)))), ...(cur ? [] : [h('span.grow'), h('button.top', { type: 'button', title: 'Ayarlar', onclick: settings }, icon('settings', 17), h('span', {}, 'Ayarlar')), h('button.top', { type: 'button', title: 'Yardım', onclick: () => CMD.help.fn() }, icon('circle-question-mark', 17), h('span', {}, 'Yardım'))]));
  document.title = cur ? cur.name + ' - MarsPDF' : 'MarsPDF';
}
async function select(d) { if (d === cur && !scanning) return; await commitText(); cur = d; view(); show(d); }
async function close(d) {
  if (d === cur) await commitText();
  if (d.dirty) { const r = await ask({ title: 'Kaydedilsin mi?', text: `"${d.name}" belgesinde kaydedilmemiş değişiklik var.`, ok: 'Kaydet', extra: [['no', 'Kaydetmeden kapat']] }); if (!r) return; if (r.button === 'ok') { if (d !== cur) await select(d); if (!await save()) return; } }
  forget(d);
  const i = docs.indexOf(d); docs.splice(i, 1); if (d === cur) { cur = docs[i] || docs[i - 1] || null; view(); show(cur); } else tabs(); d.destroy();
}
function drop(d) { forget(d); const i = docs.indexOf(d); if (i >= 0) docs.splice(i, 1); tabs(); d.destroy(); } // sormadan kapat: yerini yeni hâli aldı
async function openBytes(name, bytes, extra, pw) {
  const b = busy('Açılıyor…');
  try { const d = await Doc.open(name, bytes, extra, pw); if (!d) return; docs.push(d); cur = d; view(); show(d); if (!d.readOnly) import('./imza.js').then(m => m.notice(d)).catch(() => {}); return d; }
  catch (e) { console.error(e); toast(`${name} açılamadı: ${e.message}`, { error: true }); } finally { b.done(); }
}
async function openLocal(list) {
  if (list) for (const f of list) { const same = docs.find(d => f.path && d.path === f.path); if (same) select(same); else await openBytes(f.name, new Uint8Array(f.bytes), { path: f.path }); }
}
function adopt(d) { docs.push(d); cur = d; view(); show(d); }
async function openDialog() { if (native) { const r = await native.pickOpen(); await openLocal(r.pdf); if (r.other.length) await openOther(r.other.map(fromPath)); return; } const o = []; for (const f of await pickFiles({ accept: ACCEPT, multiple: true })) if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') await openBytes(f.name, new Uint8Array(await f.arrayBuffer())); else o.push(fromFile(f)); if (o.length) await openOther(o); }
async function openOther(l) { // PDF olmayan dosyalar: PDF'e çevirip aç
  const bad = l.filter(x => !kindOf(x.name)); l = l.filter(x => kindOf(x.name)); if (bad.length) toast(`Bu dosya türü desteklenmiyor: ${bad.map(x => x.name).join(', ')}`, { error: true }); if (!l.length) return;
  if (l.length > 1) { const r = await ask({ title: `${l.length} dosya seçtin`, fields: [{ key: 'k', type: 'cards', label: 'Ne yapılsın', options: [['one', 'Tek PDF yap', 'Hepsi sırayla aynı belgede olur', 'combine'], ['each', 'Ayrı ayrı PDF yap', 'Her dosya kendi PDF\'i olarak kaydedilir', 'files'], ['open', 'Çevirip aç', 'Her biri ayrı sekmede açılır', 'folder-open']] }], ok: 'Devam' }); if (!r) return; if (r.k !== 'open') { const T = await import('./toplu.js'); return r.k === 'one' ? T.combine(l) : T.batch(l, 'pdf'); } }
  for (const it of l) { const b = busy(`PDF'e çevriliyor: ${it.name}`); let r; try { r = await makePdf(it, { office: { fit: true } }); } catch (e) { console.warn(e); toast(`${it.name} çevrilemedi: ${e.message}`, { error: true }); } finally { b.done(); } if (r) { const d = await openBytes(it.name.replace(/\.[^.]+$/, '') + '.pdf', r.bytes, { dirty: true }); if (d && r.by === 'içeride') toast('Bu bilgisayarda Office bulunamadığı için dosya programın kendi çeviricisiyle çevrildi. Yerleşimde küçük farklar olabilir.', { ms: 10000 }); } } }
async function fromFiles() { if (!native) return openDialog(); const l = await native.pickAny({ multi: true, title: "PDF yapılacak dosyaları seç" }), pdf = l.filter(x => /\.pdf$/i.test(x.name)); if (pdf.length && l.length > 1) return (await import('./toplu.js')).combine(l.map(fromPath)); if (l.length) await openOther(l.map(fromPath)); }
async function fromClip() { const b = busy('Pano okunuyor…'); let r, name = 'Pano.pdf'; try { let c = { text: '', html: '', image: null }; if (native) c = await native.clip(); else for (const i of await navigator.clipboard.read()) { const t = i.types.find(x => x.startsWith('image/')); if (t) c.image = new Uint8Array(await (await i.getType(t)).arrayBuffer()); if (i.types.includes('text/plain')) c.text = await (await i.getType('text/plain')).text(); }
    if (c.image && !c.text.trim()) r = await imagesPdf([{ name: 'pano.png', get: async () => new Uint8Array(c.image) }]); else if (!c.text.trim() && !c.html) return toast('Panoda yazı ya da resim yok. Önce bir şey kopyala.'); else if (!native) return toast('Telefonda yalnızca resim yapıştırılabilir.'); else { const frag = c.html && (c.html.split('<!--StartFragment-->')[1]?.split('<!--EndFragment-->')[0] || c.html), t = document.createElement('div'); t.textContent = c.text; name = (c.text.trim().split('\n')[0].replace(/[\\/:*?"<>|]/g, ' ').slice(0, 60).trim() || 'Pano') + '.pdf'; r = new Uint8Array(await native.pdfFromHtml(htmlPage(name, frag || `<div style="white-space:pre-wrap">${t.innerHTML}</div>`).replace('img-src data: blob:', 'img-src data: https:'), PRINT)); }
  } catch (e) { return toast(/NotAllowed|denied/i.test(e.name + e.message) ? 'Tarayıcı panoyu okumaya izin vermedi.' : 'Panodan PDF yapılamadı: ' + e.message, { error: true }); } finally { b.done(); } if (r) await openBytes(name, r, { dirty: true }); }
async function called(c) { // Windows sağ tuş menüsünden gelen dosyalar
  const l = c.files.map(fromPath).sort((a, b) => a.name.localeCompare(b.name, 'tr', { numeric: true })); if (c.act === 'birlestir') return (await import('./toplu.js')).combine(l); if (c.act === 'cevir') { if (l.length > 1) return (await import('./toplu.js')).batch(l, 'docx'); await openLocal([await native.openPicked(l[0].path)]); return run('word'); } await openOther(l); }
async function openCloud(f) {
  const same = docs.find(d => d.cloud?.id === f.id); if (same) return select(same);
  const b = busy('İndiriliyor…'); let bytes; try { bytes = await cloud.download(f.id); } catch (e) { return fail(e); } finally { b.done(); }
  markSeen(f); await openBytes(f.name, bytes, { cloud: { id: f.id, md5: f.md5Checksum } });
}

// ---------- kaydetme ----------
const clean = d => !d.sid && !Object.keys(d.forms).length && d.main != null && d.sources[d.main].orig || null; // hiç değişmemiş belge olduğu gibi kaydedilir, imzası bozulmaz
async function sealed(d) { if (!d.signed || clean(d) || d._okSign) return 'ok'; const r = await ask({ title: 'Bu belge imzalı', text: 'Belgeyi değiştirdin. Bu hâliyle kaydedersen içindeki sertifikalı imza geçersiz görünür. İmzalı aslını korumak için ayrı bir kopya kaydedebilirsin.', ok: 'Kopya kaydet', extra: [['yine', 'Yine de kaydet', 'danger']] }); if (!r) return null; if (r.button === 'yine') { d._okSign = true; return 'ok'; } return 'kopya'; }
async function output() { await commitText(); const same = clean(cur); if (same) return same; const { bytes, warn } = await bake(cur); if (warn.length) toast('Şu form alanları kaydedilemedi: ' + warn.join(', '), { error: true }); return bytes; }
async function save() {
  const d = cur; if (!d || saving) return false; await commitText();
  if (d.readOnly) { toast('Şifreli PDF değiştirilemez.'); return false; }
  if (d.path || d.cloud) { const s = await sealed(d); if (!s) return false; if (s === 'kopya') { d._okSign = true; d.name = d.name.replace(/\.pdf$/i, '') + ' - değiştirilmiş.pdf'; return saveAs(); } }
  if (!d.path && !d.cloud) return saveNew();
  saving = true; const b = busy('Kaydediliyor…'), mark = d.undo[d.undo.length - 1];
  try {
    const bytes = await output();
    if (d.path) await native.save(d.path, bytes);
    else {
      const r = await cloud.update(d.cloud.id, bytes, d.cloud.md5);
      if (r.conflict) { const n = await cloud.create(d.name.replace(/\.pdf$/i, '') + ' (kopya).pdf', bytes, { from: native ? 'pc' : 'telefon' }); d.cloud = { id: n.id, md5: n.md5Checksum }; d.name = n.name; markSeen(n); toast('Belge başka bir cihazda değişmiş. Seninkini ayrı kopya olarak kaydettim.', { ms: 9000 }); }
      else { d.cloud.md5 = r.md5Checksum; markSeen(r); toast("Drive'a kaydedildi."); }
      refresh();
    }
    if (d.undo[d.undo.length - 1] === mark) { d.dirty = false; d.saved = d.sid; forget(d); } if (d.path) toast('Kaydedildi.'); tabs(); return true;
  } catch (e) { fail(e, 'Kaydedilemedi: '); return false; } finally { saving = false; b.done(); show2(); }
}
function show2() { if (cur) updateButtons(); }
async function saveNew() {
  if (cloud.signedIn) { const r = await ask({ title: 'Nereye kaydedilsin?', text: "Drive'a kaydedersen telefonunda ve bilgisayarında görünür.", ok: "Drive'a", extra: [['pc', native ? 'Bilgisayara' : 'Bu telefona']] }); if (!r) return false; if (r.button === 'ok') return toCloud(); }
  return saveAs();
}
async function saveAs() {
  const d = cur; if (!d) return false; let path = null; if (native) { path = await native.pickSave(d.name); if (!path) return false; }
  const b = busy('Kaydediliyor…');
  try { const bytes = d.readOnly ? d.sources[0].bytes : await output(); if (native) { await native.save(path, bytes); d.path = path; d.cloud = null; d.name = path.split(/[\\/]/).pop(); toast('Kaydedildi.'); } else { downloadBytes(d.name, bytes); if (d.qid) await stored(d.qid, { name: d.name, bytes, time: Date.now(), elden: 1 }).catch(console.warn); } d.dirty = false; d.saved = d.sid; forget(d); tabs(); show2(); return true; }
  catch (e) { fail(e, 'Kaydedilemedi: '); return false; } finally { b.done(); }
}
async function toCloud() {
  const d = cur; if (!d) return false; if (!await signedIn()) return false; const b = busy("Drive'a gönderiliyor…");
  try { const f = await cloud.create(pdfName(d.name), d.readOnly ? d.sources[0].bytes : await output(), { from: native ? 'pc' : 'telefon' }); d.cloud = { id: f.id, md5: f.md5Checksum }; d.path = null; d.name = f.name; d.dirty = false; d.saved = d.sid; forget(d); markSeen(f); tabs(); refresh(); toast("Drive'a gönderildi. Artık diğer cihazlarında da görünür."); return true; }
  catch (e) { fail(e, 'Gönderilemedi: '); return false; } finally { b.done(); }
}
function fail(e, pre = '') { console.error(e); if (e.auth) { files = null; if (!cur) home(); toast('Google oturumunun süresi doldu.', { error: true, action: 'Yenile', onaction: signIn }); } else toast(pre + e.message, { error: true }); }

// ---------- Google ----------
async function signedIn() { if (cloud.signedIn) return true; if (!cloud.configured) { toast('Google bağlantısı bu kurulumda henüz tanımlanmadı.', { error: true }); return false; } return signIn(); }
async function signIn() { const b = native ? busy('Tarayıcıda Google ile giriş yap…') : null; try { await cloud.signIn(); err = null; b?.done(); await flush(); await refresh(); if (!cur) home(); return true; } catch (e) { toast(e.message, { error: true }); return false; } finally { b?.done(); } }
const skey = () => { try { return JSON.parse(localStorage.seen || 'null'); } catch { return null; } };
function markSeen(f) { seen ||= {}; seen[f.id] = f.md5Checksum; localStorage.seen = JSON.stringify(seen); }
let busyRefresh = false;
async function refresh() {
  if (!cloud.signedIn || busyRefresh) return; busyRefresh = true;
  try {
    const n = await cloud.list(), old = files, first = !seen; if (first) { seen = {}; n.forEach(markSeen); if (!n.length) localStorage.seen = '{}'; }
    const fresh = old && !first ? n.filter(f => !old.some(o => o.id === f.id) && !(f.id in seen)) : [];
    files = n; err = null;
    if (native && fresh.length) { const f = fresh[0], t = fresh.length > 1 ? `${fresh.length} yeni belge geldi` : `Yeni belge geldi: ${f.name}`; toast(t, { action: 'Aç', onaction: () => openCloud(f), ms: 15000 }); native.notify('MarsPDF', t); }
  } catch (e) { err = e; if (e.auth) files = files || null; } finally { busyRefresh = false; if (!cur && !scanning) home(); }
}
async function flush() { // çevrimdışıyken biriken gönderimler
  queue = await store.all('queue').catch(() => []); const l = queue.filter(q => !q.yerel); if (!l.length || !cloud.signedIn || flush.on) return; flush.on = true;
  try { for (const q of l) { const f = await cloud.create(q.name, q.bytes, { from: 'telefon' }); markSeen(f); await store.del('queue', q.id); queue = queue.filter(x => x !== q); toast(`Gönderildi: ${f.name}`); } }
  catch (e) { if (!e.offline) fail(e, 'Gönderilemedi: '); } finally { flush.on = false; if (!cur && !scanning) home(); }
}
// telefonda duran taramalar (yerel: 1). Google bağlantısı yoksa taranan belge burada kalır; paylaşılır, kaydedilir ya da açılır
async function stored(id, v) { const q = queue.find(x => x.id === id); if (!q) return; Object.assign(q, v); await store.put('queue', q); queue = await store.all('queue'); if (!cur && !scanning) home(); }
async function keep(name, bytes, sayfalar, qid) { // sayfalar: taramanın fotoğrafları, sonradan sayfa eklemek ve düzeltmek için; qid: yeniden düzenlenen tarama
  const q = { id: qid || Date.now() + Math.random(), name: pdfName(name), bytes, yerel: 1, time: Date.now() }; if (sayfalar) try { await store.put('sayfa', { id: q.id, sayfalar }); q.sayfa = sayfalar.length; } catch (e) { console.warn('sayfalar saklanamadı', e); }
  if (qid) for (const d of docs.filter(d => d.qid === qid)) { d.qid = null; docs.splice(docs.indexOf(d), 1); if (cur === d) cur = null; d.destroy(); } try { await store.put('queue', q); queue = await store.all('queue'); } catch (e) { console.error(e); toast('Tarama bu tarayıcıda saklanamadı. Kapatmadan önce telefonuna kaydet.', { error: true, ms: 12000 }); } home();
  const r = await ask({ title: 'PDF hazır', text: `${q.name} (${fmtSize(bytes.length)})`, ok: 'Paylaş', cancel: 'Kapat', extra: [['ac', 'Aç'], ['indir', 'Kaydet']] }); if (r?.button === 'ok') await shareIt(q); else if (r?.button === 'indir') downloadBytes(q.name, q.bytes); else if (r?.button === 'ac') await openStored(q);
}
const shareIt = async q => (await import('./posta.js')).share(q.name, q.bytes);
async function openStored(q) { const same = docs.find(d => d.qid === q.id); if (same) return select(same); const d = await openBytes(q.name, q.bytes.slice()); if (d) d.qid = q.id; }
const fromGallery = async () => { const l = await pickFiles({ accept: 'image/*', multiple: true }); if (l.length) scan({ files: l }); };
async function resimVer(l) { // tarama resim olarak kaydedilir ya da paylaşılır; pencere kapatılana kadar ikisi de yapılabilir
  const P = await import('./posta.js'), boy = fmtSize(l.reduce((n, f) => n + f.size, 0)); for (;;) { const r = await ask({ title: l.length > 1 ? `${l.length} resim hazır` : 'Resim hazır', text: `${l[0].name}${l.length > 1 ? ' ve diğerleri' : ''} (${boy})`, ok: 'Paylaş', cancel: 'Kapat', extra: [['indir', 'Kaydet']] }); if (!r) return; if (r.button === 'indir') { for (const f of l) { downloadBytes(f.name, f, 'image/jpeg'); await new Promise(z => setTimeout(z, 350)); } toast(l.length > 1 ? 'Resimler telefonuna indirildi.' : 'Resim telefonuna indirildi.'); } else await P.shareFiles(l, l[0].name.replace(/\.jpg$/i, '')); }
}
async function yenidenTara(q) { // kaydedilmiş taramanın sayfalarını yeniden aç: sayfa ekle, kırp, sırala
  const k = await store.get('sayfa', q.id).catch(() => null); if (!k) return toast('Bu taramanın fotoğrafları artık saklı değil.', { error: true }); if (q.elden && !await ask({ title: 'Sayfaları yeniden düzenle', text: 'Bu belgeye sonradan eklediğin yazı, imza ve notlar silinir. Fotoğraflar ilk hâlinden yeniden düzenlenir.', ok: 'Devam et' })) return;
  if (await pendingScan() && !await ask({ title: 'Yarım kalan tarama var', text: 'Devam edersen yarım kalan taramanın sayfaları silinir.', ok: 'Devam et', danger: true })) return; scan({ sayfalar: k.sayfalar, ad: q.name.replace(/\.pdf$/i, ''), qid: q.id });
}
async function send(name, bytes, sayfalar, qid) { // telefondan gönder: önce cihaza yaz, sonra yükle; bağlantı koparsa kaybolmaz
  if (solo()) return keep(name, bytes, sayfalar, qid);
  await store.put('queue', { id: Date.now() + Math.random(), name: pdfName(name), bytes }); queue = await store.all('queue');
  if (!cloud.signedIn) { home(); if (cloud.configured) toast("Belge hazır. PC'de görünmesi için Google ile giriş yap.", { action: 'Giriş yap', onaction: signIn, ms: 12000 }); return; }
  const b = busy('Gönderiliyor…'); try { await flush(); } finally { b.done(); } await refresh();
}
async function sendFiles(list) { // hazır dosya gönderme: PDF doğrudan, resimler tarama ekranına
  list ||= await pickFiles({ accept: 'application/pdf,.pdf,image/*', multiple: true }); const imgs = [];
  for (const f of list) { if (f.type.startsWith('image/')) { imgs.push(f); continue; } const b = new Uint8Array(await f.arrayBuffer()); if (!String.fromCharCode(...b.slice(0, 1024)).includes('%PDF')) { toast(`${f.name} PDF değil, gönderilmedi.`, { error: true }); continue; } if (solo()) await openBytes(f.name, b); else await send(f.name, b); }
  if (imgs.length) scan({ files: imgs });
}
async function withText(bytes) { // taranan sayfalara aranabilir yazı katmanı
  const b = busy('Yazılar tanınıyor…', { stop: true }); let d = null; try { d = await Doc.open('tarama.pdf', bytes); if (!await ocrPages(d.pages, { lang: localStorage.ocrLang || 'tur', turn: true, stop: b.stop, note: (i, k) => b.set(`Yazılar tanınıyor: ${i} / ${k}`, (i - 1) / k) })) return bytes; d.dirty = true; return (await bake(d)).bytes; } catch (e) { if (!e.quit) { console.error(e); toast('Yazılar tanınamadı, sayfalar resim olarak kaldı.', { error: true }); } return bytes; } finally { b.done(); d?.destroy(); }
}
function scan(o = {}) {
  scanning = true; view();
  startScan(async r => { scanning = false; scans = 0; view(); if (cur) show(cur); if (!r) { scans = await pendingScan(); if (!cur) home(); return; } if (r.resimler) { home(); return resimVer(r.resimler); } if (r.ocr) r.bytes = await withText(r.bytes); if (r.add && cur) { const n = cur.pages.length; await insertPdf([new File([r.bytes], r.name)], n); } else if (native) await openBytes(r.name, r.bytes, { dirty: true }); else await send(r.name, r.bytes, r.sayfalar, o.qid); }, { ...o, doc: cur && !cur.readOnly ? cur.name.replace(/\.pdf$/i, '') : null });
}

// ---------- yeni belge yolları ----------
async function reopen(d, pw) { const i = docs.length, n = await openBytes(d.name, d.sources[0].bytes, { path: d.path, cloud: d.cloud }, pw); if (!n) return; if (n.readOnly) { toast('Parola yanlış ya da bu parola düzenlemeye yetmiyor.', { error: true }); docs.splice(i, 1); n.destroy(); cur = d; view(); show(d); return; } docs.splice(docs.indexOf(d), 1); tabs(); d.destroy(); toast('Belge artık düzenlenebilir.'); }
async function fromWeb() { const r = await ask({ title: "Web sayfasını PDF'e çevir", fields: [{ key: 'u', label: 'Adres', placeholder: 'https://…' }, { key: 'size', label: 'Sayfa', type: 'select', half: 1, options: [['A4', 'A4 dik'], ['A4l', 'A4 yatay'], ['A3l', 'A3 yatay'], ['Letter', 'Letter'], ['long', 'Tek uzun sayfa (ekrandaki gibi)']] }, { key: 'margin', label: 'Kenar boşluğu', type: 'select', half: 1, value: '10', options: [['0', 'Yok'], ['10', 'Dar (10 mm)'], ['20', 'Normal (20 mm)']], show: v => v.size !== 'long' }, { key: 'screen', label: 'Ekrandaki görünümü kullan', type: 'checkbox', adv: 1, hint: 'Kapalıyken sitenin baskı için hazırladığı sade görünüm kullanılır.' }, { key: 'bg', label: 'Arka plan renk ve resimleri gelsin', type: 'checkbox', value: true, adv: 1 }, { key: 'foot', label: 'Altına adres ve sayfa numarası yaz', type: 'checkbox', adv: 1 }], ok: 'Çevir', check: v => v.u.trim() ? null : 'Bir adres yaz.' }); if (!r) return; const u = /^https?:/i.test(r.u.trim()) ? r.u.trim() : 'https://' + r.u.trim(), b = busy('Sayfa açılıyor…'); let x; try { x = await native.pdfFromUrl(u, { size: r.size.replace(/l$|^long$/, '') || 'A4', landscape: /l$/.test(r.size), long: r.size === 'long', margin: +r.margin, media: r.screen || r.size === 'long' ? 'screen' : '', bg: r.bg, foot: r.foot }); } catch (e) { toast('Sayfa çevrilemedi: ' + (/ERR_|Invalid URL/.test(e.message) ? 'adrese ulaşılamadı.' : e.message), { error: true }); } finally { b.done(); } if (x) await openBytes(pdfName(x.title.slice(0, 80)), new Uint8Array(x.bytes), { dirty: true }); }
async function withDoc(id) { if (!cur) { const n = docs.length; await openDialog(); if (docs.length === n) return; } ed.tab = tabOf(id); if (CMD[id].tool) { if (ed.tool !== id) run(id); } else { setTool('select'); run(id); } }

// ---------- komut arama ----------
const EXTRA = { tick: 'onay çarpı', m_tick: 'tik işaret kutu', code: 'qr barkod kare kod wifi', stamp: 'kaşe mühür onaylandı', nup: 'kitapçık poster 2 li 4 lü tasarruf', toc: 'fihrist başlık', fauto: 'form doldur boşluk', fgo: 'form doldur', fedit: 'form alan taşı', mail: 'e-posta outlook gmail gönder whatsapp', settings: 'tema dil karanlık varsayılan', help: 'yardım nasıl yapılır destek', about: 'sürüm lisans açık kaynak se logic iletişim', feedback: 'destek hata şikayet iletişim e-posta', csign: 'elektronik imza sertifika', cverify: 'imza geçerli doğrula', scanner: 'tara besleyici', batch: 'hepsi birden klasör', pdfa: 'pdfa arşiv', trimp: 'kenar boşluk', resize: 'a4 a3 ölçü', halve: 'kitap', weave: 'çift yüz', findred: 'kvkk tc telefon iban sansür', asearch: 'ara dosyalarda', merge: 'birleştir tek dosya', word: 'docx dönüştür', edit: 'yazı düzelt düzenle', redact: 'sansür gizle tc kapat', compress: 'sıkıştır boyut mail', ocr: 'tarama yazı tanı kopyala', lock: 'şifre koru', unlock: 'şifre kaldır', sign: 'imzala ıslak', pageno: 'bates evrak numara', headfoot: 'antet tarih', insert: 'birleştir araya', hl: 'fosforlu', mark: 'yer imi', two: 'çift sayfa', night: 'karanlık', extract: 'çıkar', fromweb: 'internet site', print: 'çıktı', snap: 'ekran görüntüsü kopyala', image: 'logo fotoğraf', white: 'kapat beyaz', flat: 'form kilitle' };
const nf = t => t.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
function palette() {
  if ($('dialog.pal')) return; const all = Object.entries(CMD).filter(([, c]) => !c.hide?.() && !c.menu).map(([id, c]) => ({ id, c, tab: tabOf(id), l: nf(c.l), k: nf(`${c.l} ${c.d} ${EXTRA[id] || ''} ${tabOf(id)}`) })); let faq = []; let at = 0, list = [];
  const d = h('dialog.dlg.pal'), go = x => { d.close(); if (x) x.a ? import('./yardim.js').then(m => m.openTopic(x.a)) : start(x.id); }, ul = h('div.plist', { role: 'listbox' }), q = h('input', { type: 'text', placeholder: 'Örneğin: imza, birleştir, parola', 'aria-label': 'Ne yapmak istiyorsun?', oninput: () => { at = 0; draw(); } });
  const draw = () => { const w = nf(q.value.trim()).split(/\s+/).filter(Boolean), sc = x => w.reduce((a, t) => a + (x.l.startsWith(t) ? 3 : x.l.includes(t) ? 2 : 0), 0); list = (w.length ? all.filter(x => w.every(t => x.k.includes(t))).sort((a, b) => sc(b) - sc(a)) : ['edit', 'sign', 'merge', 'word', 'compress', 'lock', 'ocr', 'redact'].map(id => all.find(x => x.id === id)).filter(Boolean)).slice(0, 40); if (w.length) list.push(...faq.filter(x => w.every(t => x.k.includes(t))).slice(0, 5));
    ul.replaceChildren(...(list.length ? list.map((x, i) => h('button' + (i === at ? '.on' : ''), { type: 'button', role: 'option', 'aria-selected': i === at, onclick: () => go(x) }, icon(x.c.ic, 20), h('span', {}, h('b', {}, x.c.l), h('small', {}, x.c.d)), h('em', {}, x.tab))) : [h('p.muted', {}, 'Bununla ilgili bir işlem bulunamadı. Başka bir sözcükle dene.')])); ul.children[at]?.scrollIntoView({ block: 'nearest' }); };
  d.onkeydown = e => { const m = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (m) { e.preventDefault(); at = (at + m + list.length) % (list.length || 1); draw(); } else if (e.key === 'Enter') { e.preventDefault(); go(list[at]); } }; d.onclick = e => { if (e.target === d) d.close(); }; d.addEventListener('close', () => d.remove());
  d.append(h('h2', {}, 'Ne yapmak istiyorsun?'), q, ul); document.body.append(d); d.showModal(); draw(); q.focus(); import('./yardim.js').then(m => { faq = m.topics().map(a => ({ a, c: { ic: 'book-open-text', l: a.q, d: 'Nasıl yapılır, adım adım' }, tab: 'Kılavuz', l: nf(a.q), k: nf(`${a.q} ${a.k || ''}`) })); if (q.value) draw(); });
}
const FREE = new Set(['merge', 'batch', 'scanner', 'fromword', 'fromimg', 'fromweb', 'clip', 'blank']);
function start(id) { if (id === 'open') return openDialog(); if (id === 'palette') return palette(); return FREE.has(id) || CMD[id].free ? CMD[id].fn() : withDoc(id); } // belge gerektirmeyen işler hemen, ötekiler belge açtırarak başlar

// ---------- kaza kurtarma ----------
const recId = d => d.rec ||= crypto.randomUUID(); function forget(d) { d.recRev = d.rev || 0; if (d.rec) store.del('rec', d.rec).catch(() => {}); }
let backing = false; async function backup() { if (backing || saving) return; backing = true; try { for (const d of docs) { if (!d.dirty || d.readOnly || d.recRev === (d.rev || 0) || (d.recAt && Date.now() - d.recAt < 60000)) continue; const rev = d.rev || 0, { bytes } = await bake(d); if (!docs.includes(d) || !d.dirty) continue; if (bytes.length > 8e7) { d.recRev = rev; continue; } await store.put('rec', { id: recId(d), name: d.name, path: d.path, cloud: d.cloud, time: Date.now(), bytes }); d.recRev = rev; d.recAt = Date.now(); } } catch (e) { console.warn('yedek', e); } finally { backing = false; } }
async function recover() { const l = await store.all('rec').catch(() => []); if (!l.length) return; const r = await ask({ title: 'Kaydedilmemiş belge bulundu', text: 'Program son seferde kaydedilmeden kapanmış:\n\n' + l.map(x => `${x.name} (${fmtDate(x.time)})`).join('\n'), ok: 'Geri getir', cancel: 'Sonra', extra: [['no', 'Sil']] }); if (!r) return; if (r.button === 'no') return store.clear('rec'); for (const x of l) await openBytes(x.name, x.bytes, { path: native ? x.path : null, cloud: x.cloud, dirty: true, rec: x.id }); }

async function settings() { await (await import('./ayar.js')).settings({ theme, forget: async () => { for (const k of ['yerler', 'karart']) delete localStorage[k]; if (native) { await native.system('forget'); recents = []; if (!cur) home(); } } }); }
const mqDark = matchMedia('(prefers-color-scheme:dark)'); function theme() { const t = localStorage.theme || 'auto'; document.documentElement.dataset.theme = t === 'dark' || (t === 'auto' && mqDark.matches) ? 'dark' : 'light'; } mqDark.addEventListener('change', theme); theme();
async function closing() { // pencere kapanırken kendi sorumuzu göster
  await commitText(); const dirty = docs.filter(d => d.dirty); if (!dirty.length) return native.closeReply(true); if ($('dialog.quit')) return; document.querySelectorAll('dialog[open]').forEach(d => d.close());
  const p = ask({ title: 'Kaydedilmemiş değişiklikler var', text: dirty.length === 1 ? `"${dirty[0].name}" belgesini kaydetmedin. Kaydetmeden kapatırsan değişikliklerin kaybolur.` : `${dirty.length} belgeyi kaydetmedin. Kaydetmeden kapatırsan değişikliklerin kaybolur:\n\n${dirty.map(d => d.name).join('\n')}`, ok: dirty.length === 1 ? 'Kaydet' : 'Tümünü kaydet', extra: [['no', 'Kaydetmeden kapat']] }); $('dialog[open]')?.classList.add('quit'); const r = await p;
  if (!r) return native.closeReply(false); if (r.button === 'ok') for (const d of dirty) { await select(d); if (!await save()) return native.closeReply(false); } await store.clear('rec').catch(() => {}); native.closeReply(true);
}

// ---------- ana ekran ----------
function home() {
  if (cur || scanning) return; const act = document.activeElement?.id === 'hq', pos = act && document.activeElement.selectionStart;
  const big = (ic, l, sub, fn, cls = '') => h('button.big' + cls, { type: 'button', onclick: fn }, icon(ic, 26), h('span', {}, h('b', {}, l), h('small', {}, sub)));
  const wait = queue.filter(q => !q.yerel), own = queue.filter(q => q.yerel).sort((a, b) => b.time - a.time), list = (files || []).filter(f => !filter || f.name.toLocaleLowerCase('tr').includes(filter.toLocaleLowerCase('tr')));
  $('#home').replaceChildren(h('div.hwrap', {},
    h('div.actions', {}, mobile && big('camera', 'Tara', 'Kamerayla belge çek', () => scan({ camera: true }), '.primary'), big('folder-open', 'PDF aç', native ? 'Bilgisayarından seç ya da buraya sürükle' : 'Telefondaki PDF\'i düzenle', openDialog, native ? '.primary' : ''),
      solo() ? big('images', 'Resimden PDF', 'Galerideki fotoğraflardan', fromGallery) : mobile ? big('upload', 'Dosya gönder', "Hazır PDF ya da resmi PC'ye aktar", () => sendFiles()) : big('images', 'Resimden PDF', 'Fotoğrafları düzeltip birleştir', () => scan()), native && big('smartphone', cloud.configured ? 'Telefonu bağla' : 'Telefonda aç', 'QR kodu telefonunla okut', phone)),
    h('section.tasks', {}, h('div.shead', {}, h('h2', {}, 'Ne yapmak istiyorsun?'), h('span.grow'), h('button.seek', { type: 'button', onclick: palette }, icon('search', 16), h('span', {}, 'Tüm işlemlerde ara'), native && h('kbd', {}, 'F1'))), h('div.tgrid', {}, [['text-cursor-input', 'Yazıyı değiştir', () => withDoc('edit')], ['signature', 'İmzala', () => withDoc('sign')], ['combine', 'Birleştir', () => CMD.merge.fn()], ['file-type', "Word'e çevir", () => withDoc('word')], ['shrink', 'Dosyayı küçült', () => withDoc('compress')], ['lock', 'Parola koy', () => withDoc('lock')], ['scan-text', 'Yazıyı tanı', () => withDoc('ocr')], native ? ['file-check', 'Dosyadan PDF', fromFiles] : ['eye-off', 'Bilgi karart', () => withDoc('redact')]].map(([ic, l, fn]) => h('button', { type: 'button', onclick: fn }, icon(ic, 20), h('span', {}, l))))),
    scans ? h('button.note', { type: 'button', onclick: () => scan() }, icon('scan-line'), h('span', {}, `Yarım kalan taraman var (${scans} sayfa). Devam et`)) : '',
    wait.length ? h('div.note', {}, icon('cloud-upload'), h('span', {}, `${wait.length} belge gönderilmeyi bekliyor.`), cloud.signedIn ? h('button.btn.sm', { type: 'button', onclick: flush }, 'Şimdi gönder') : cloud.configured ? h('button.btn.sm', { type: 'button', onclick: signIn }, 'Giriş yap') : '', h('button.btn.sm', { type: 'button', onclick: async () => { for (const q of wait) downloadBytes(q.name, q.bytes); } }, 'Bu cihaza indir'), iconBtn('trash-2', 'Bekleyenleri sil', async () => { if (await ask({ title: 'Bekleyen belgeler silinsin mi?', text: 'Gönderilmemiş belgeler kalıcı olarak silinir.', ok: 'Sil', danger: true })) { for (const q of wait) await store.del('queue', q.id); queue = queue.filter(q => q.yerel); home(); } })) : '',
    mobile && (solo() || own.length) ? h('section', {}, h('div.shead', {}, h('h1', {}, 'Taramalarım')), own.length ? h('ul.files', {}, own.map(ownRow)) : h('div.empty', {}, icon('scan-line', 40), h('p', {}, 'Henüz tarama yok. Tara\'ya dokunup ilk belgeni çek.')), own.length ? h('p.muted', {}, 'Taramaların yalnızca bu telefonun tarayıcısında durur. Kaybolmaması için telefonuna kaydet ya da paylaş.') : '') : '',
    solo() ? '' : h('section', {}, h('div.shead', {}, h('h1', {}, 'Drive belgelerim'), h('span.grow'), files && h('input', { id: 'hq', type: 'search', placeholder: 'Belge ara', 'aria-label': 'Belge ara', value: filter, oninput: e => { filter = e.target.value; home(); } }),
        cloud.signedIn && iconBtn('refresh-cw', 'Yenile', refresh), cloud.signedIn && iconBtn('log-out', 'Google hesabından çık', async () => { if (await ask({ title: 'Çıkış yapılsın mı?', text: "Belgelerin Google Drive'ında kalır.", ok: 'Çıkış yap' })) { await cloud.signOut(); files = null; seen = null; delete localStorage.seen; home(); } })),
      err && !err.auth ? h('p.warn', {}, err.message) : '',
      !cloud.signedIn ? h('div.empty', {}, icon('cloud', 40), h('p', {}, !cloud.configured ? 'Google bağlantısı henüz kurulmadı. PDF açma, düzenleme ve tarama yine de çalışır.' : cloud.known ? 'Google oturumunun süresi doldu.' : 'Telefonda ve bilgisayarda aynı Google hesabıyla giriş yap. Taradığın belgeler burada kendiliğinden görünür ve yalnızca kendi Drive\'ında durur.'), cloud.configured && h('button.btn.primary', { type: 'button', onclick: signIn }, cloud.known ? 'Oturumu yenile' : 'Google ile giriş yap'))
        : !files ? h('p.muted', {}, 'Yükleniyor…') : !list.length ? h('div.empty', {}, icon('file-text', 40), h('p', {}, filter ? 'Eşleşen belge yok.' : native ? 'Henüz belge yok. Telefonundan bir belge tara, birkaç saniye içinde burada görünür.' : "Henüz belge yok. Tara'ya dokunup ilk belgeni gönder."))
        : h('ul.files', {}, list.map(row))),
    native && recents.length ? h('section', {}, h('div.shead', {}, h('h2', {}, 'Bu bilgisayarda son açılanlar')), h('ul.files', {}, recents.map(r => h('li', {}, h('button.file', { type: 'button', onclick: async () => { try { openLocal([await native.openRecent(r.path)]); } catch { toast('Dosya bulunamadı.', { error: true }); recents = await native.recents(); home(); } } }, icon('file-text', 22), h('span.fn', {}, h('b', {}, r.name), h('small', {}, r.path))))))) : ''));
  if (act) { const i = $('#hq'); i?.focus(); i?.setSelectionRange(pos, pos); }
}
function ownRow(q) { // telefonda duran tarama
  const d = () => docs.find(x => x.qid === q.id); return h('li', {}, h('button.file', { type: 'button', onclick: () => openStored(q) }, icon('file-text', 22), h('span.fn', {}, h('b', {}, q.name.replace(/\.pdf$/i, '')), h('small', {}, `${fmtDate(q.time)} · ${fmtSize(q.bytes.length)}`))), iconBtn('send', `${q.name} paylaş`, () => shareIt(q)),
    iconBtn('ellipsis-vertical', `${q.name} seçenekleri`, e => menu(e.currentTarget, [['file-text', 'Aç', () => openStored(q)], ['send', 'Paylaş', () => shareIt(q)], ['download', 'Telefona kaydet', () => downloadBytes(q.name, q.bytes)], q.sayfa && ['images', 'Sayfa ekle, düzenle', () => yenidenTara(q)], ...(cloud.configured ? [['cloud-upload', "PC'ye gönder", async () => { await stored(q.id, { yerel: 0 }); if (!cloud.signedIn && !await signIn()) return; await flush(); await refresh(); }]] : []),
      ['pencil', 'Yeniden adlandır', async () => { const r = await ask({ title: 'Yeniden adlandır', fields: [{ key: 'n', label: 'Ad', value: q.name.replace(/\.pdf$/i, '') }], ok: 'Kaydet' }); if (!r?.n.trim()) return; const n = pdfName(r.n); if (d()) d().name = n; await stored(q.id, { name: n }); tabs(); }],
      ['trash-2', 'Sil', async () => { if (!await ask({ title: 'Tarama silinsin mi?', text: `"${q.name}" bu telefondan kalıcı olarak silinir.`, ok: 'Sil', danger: true })) return; if (d()) { d().qid = null; d().dirty = true; } await store.del('queue', q.id); await store.del('sayfa', q.id).catch(() => {}); queue = queue.filter(x => x !== q && x.id !== q.id); home(); }, 'danger']])));
}
function row(f) {
  const isNew = seen && !(f.id in seen);
  return h('li', {}, h('button.file', { type: 'button', onclick: () => openCloud(f) }, icon('file-text', 22), h('span.fn', {}, h('b', {}, f.name.replace(/\.pdf$/i, '')), h('small', {}, `${fmtDate(f.modifiedTime)} · ${fmtSize(+f.size || 0)}${f.appProperties?.from === 'telefon' ? ' · telefondan' : ''}`)), isNew && h('em', {}, 'Yeni')),
    iconBtn('ellipsis-vertical', `${f.name} seçenekleri`, e => menu(e.currentTarget, [['file-text', 'Aç', () => openCloud(f)], ['download', 'İndir', async () => { try { downloadBytes(f.name, await cloud.download(f.id)); } catch (x) { fail(x); } }],
      ['pencil', 'Yeniden adlandır', async () => { const r = await ask({ title: 'Yeniden adlandır', fields: [{ key: 'n', label: 'Ad', value: f.name.replace(/\.pdf$/i, '') }], ok: 'Kaydet' }); if (!r?.n.trim()) return; try { const x = await cloud.rename(f.id, pdfName(r.n)); docs.forEach(d => { if (d.cloud?.id === f.id) d.name = x.name; }); tabs(); refresh(); } catch (x) { fail(x); } }],
      ['trash-2', 'Sil', async () => { if (!await ask({ title: 'Belge silinsin mi?', text: `"${f.name}" Google Drive çöp kutusuna taşınır.`, ok: 'Sil', danger: true })) return; try { await cloud.trash(f.id); docs.forEach(d => { if (d.cloud?.id === f.id) { d.cloud = null; d.dirty = true; } }); refresh(); } catch (x) { fail(x); } }, 'danger']])));
}
async function phone() {
  const url = WEB_URL; if (!url) return void ask({ title: 'Telefonu bağla', text: 'Telefon sayfası henüz internete yüklenmedi. Kurulum bitince burada QR kod görünecek.', cancel: null });
  const { drawCode } = await import('./ekle.js'), img = h('img.qr', { src: (await drawCode({ k: 'yazi', yazi: url })).toDataURL(), alt: 'QR kod' });
  ask({ title: cloud.configured ? 'Telefonu bağla' : 'Telefonda aç', body: h('div', {}, img, h('ol', {}, h('li', {}, 'Telefonunun kamerasıyla kodu okut.'), cloud.configured && h('li', {}, 'Açılan sayfada bu bilgisayardakiyle aynı Google hesabına giriş yap.'), h('li', {}, 'Tarayıcı menüsünden "Ana ekrana ekle"yi seç.')), h('p.muted', {}, url.replace(/^https:\/\/|\/$/g, '')), !cloud.configured && h('p.muted', {}, 'Telefonda belge tarayıp PDF yapabilir ve paylaşabilirsin. Taradıklarının bu bilgisayara kendiliğinden gelmesi için gereken Google bağlantısı henüz kurulmadı.')), cancel: null, ok: 'Kapat' });
}

// ---------- başlangıç ----------
addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); });
addEventListener('drop', async e => { if (!e.dataTransfer.files.length) return; e.preventDefault(); if ($('dialog[open]')) return; const im = [], oth = []; for (const f of e.dataTransfer.files) { const k = kindOf(f.name); if (k === 'pdf' || f.type === 'application/pdf') { const path = native?.pathOf(f) || null; await openLocal([{ name: f.name, path, bytes: await f.arrayBuffer() }]); } else if (k === 'image' && /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name)) im.push(f); else oth.push(fromFile(f)); } if (oth.length) await openOther([...im.map(fromFile), ...oth]); else if (im.length) scan({ files: im }); });
if (!native) addEventListener('beforeunload', e => { if (docs.some(d => d.dirty)) { e.preventDefault(); e.returnValue = ''; } });
setup(start);
(async () => {
  if (native) document.body.classList.add('pc'); registerFonts('vendor/fonts/'); await loadFamilies(['sans'], true);
  initEditor(app); seen = skey(); await cloud.init().catch(console.error);
  if (native) { native.onClose(closing); recents = await native.recents(); native.onOpen(openLocal); native.onAct(called); } else { queue = await store.all('queue').catch(() => []); scans = await pendingScan(); navigator.storage?.persist?.(); }
  view(); if (native) await openLocal(await native.initial()); setInterval(backup, 15000); recover();
  addEventListener('keydown', e => { if (cur || scanning || $('dialog[open]')) return; if (e.key === 'F1' || ((e.ctrlKey || e.metaKey) && e.key === 'k')) { e.preventDefault(); palette(); } else if ((e.ctrlKey || e.metaKey) && e.key === 'o') { e.preventDefault(); openDialog(); } });
  if ('serviceWorker' in navigator && !native && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(console.warn);
  if (location.hash === '#paylas') { history.replaceState(null, '', location.pathname); const f = await store.all('shared').catch(() => []); await store.clear('shared'); if (f.length) sendFiles(f); }
  await flush(); await refresh();
  setInterval(() => { if (!document.hidden || native) refresh(); }, native ? 8000 : 20000);
  addEventListener('online', () => flush().then(refresh)); document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
})();
window.__app = { ed, get docs() { return docs; }, get cur() { return cur; } };
