import { $, h, icon, iconBtn, toast, ask, busy, menu, pickFiles, downloadBytes, indir, native, fmtSize, fmtDate, pdfName, tel, soz, yeniAd, dl, DIL } from './ui.js';
import { cloud } from './cloud.js';
import { Doc } from './doc.js';
import { bake } from './bake.js';
import { ed, initEditor, show, commitText, updateButtons, setTool, run, setPanel, undo, goto, bulGit, kanca } from './editor.js';
import { CMD, tabOf, ocrPages, insertPdf, karartSor } from './commands.js';
import { setup } from './yardim.js';
import { ACCEPT, kindOf, fromFile, fromPath, makePdf, imagesPdf, page as htmlPage, PRINT } from './pdfyap.js';
import { registerFonts, loadFamilies } from './text.js';
import { KAT, YAP, katOf, yapMi } from './telkat.js';
import { startScan, yarimTarama } from './scan.js';
import * as store from './store.js';
import * as L from './belgelik.js';
import * as G from './geri.js';
import { siteSabit } from './yakin.js';
import * as AK from './aktar.js';
import * as GU from './guncelle.js';
import * as AS from './anasayfa.js';
import * as PN from './ayripencere.js';
const EK = !!native?.ikinci; // sekmesi ayrılan belgenin penceresi: ana sayfası yoktur, son belgesi gidince kapanır
const T = tel ? await import('./tel.js') : null, TD = tel ? await import('./telduzen.js') : null, TA = tel ? await import('./telaktar.js') : null, YD = tel ? await import('./yedek.js') : null, SK = tel ? null : await import('./sekme.js'); // telefon uygulamasının ekranları; SK: programın belge sekmeleri, TA: QR kodla bilgisayara aktarma, YD: belgelerin yedeği

let docs = [], cur = null, files = null, err = null, seen = null, filter = '', scanning = false, recents = [], saving = false, yarim = null, okunan = null, hepsi = false; // yarim: bitmemiş tarama, okunan: yazısı arka planda tanınan belge
const app = { output, docs: () => docs, select, run, undo: () => undo(true), openPath: async path => { const same = docs.find(d => d.path === path); if (same) { await select(same); return same; } const n = docs.length; await openLocal([await native.openPicked(path)]); return docs.length > n ? cur : null; }, drop, save, saveAs, toCloud, toPhone, openBytes, ayir: () => ayir(cur), anaya, imza, changed: tabs, open: openDialog, reopen, adopt, fromFile: fromFiles, fromClip, fromWeb, baska: l => openOther(l), cizilemedi, onar: async () => (await import('./onarac.js')).onarKomutu(app, cur), signIn, refresh, show2, settings, fromImages: () => tel ? galeriden() : scan(), taraEkle: () => scan({ camera: true }), fromScanner: () => scan({ device: true }), blank: async () => { const d = await Doc.blank(yeniAd('Yeni belge.pdf')); await adopt(d); tel ? TD.calistir('text') : setTool('text'); }, palette };

// ---------- ekranlar ----------
function view() { $('#home').hidden = !!cur || scanning; $('#editor').hidden = !cur || scanning; $('#scan').hidden = !scanning; $('#tabs').hidden = scanning || tel; T?.gorunur(!cur && !scanning); if (tel) theme(); tabs(); if (!cur && !scanning && !EK) { home(); if (native) sonOku(); } }
async function sonOku() { const l = await native.recents(); if (JSON.stringify(l) === JSON.stringify(recents)) return; recents = l; if (!cur && !scanning) home(); } // açılan ve kaydedilen belgeler listeye hemen girsin
function tabs() {
  if (tel) { document.title = cur ? adi(cur) + ' - MarsPDF' : 'MarsPDF'; return TD.baslik(); }
  if (native) { const y = JSON.stringify(docs.map(d => d.path).filter(Boolean)); if (y !== tabs.y) { tabs.y = y; native.pencere('yollar', JSON.parse(y)).catch(() => {}); } } // aynı dosya iki pencerede açılmasın
  SK.ciz(docs, cur, EK ? [h('span.grow'), h('button.top', { type: 'button', title: 'Açık belge, değişiklikleriyle birlikte ana pencereye döner', onclick: () => anaya() }, icon('picture-in-picture-2', 17), h('span', {}, 'Ana pencereye al'))] : cur ? [] : [h('span.grow'), ...(GU.durum.yeni ? [h('button.top.gun', { type: 'button', title: GU.durum.tam ? 'Yeni sürüm çıktı' : 'Yeni sürüm hazır, program birkaç saniye kapanıp açılır', onclick: GU.guncelle }, icon('download', 17), h('span', {}, 'Güncelle'))] : []), h('button.top', { type: 'button', title: 'Ayarlar', onclick: settings }, icon('settings', 17), h('span', {}, 'Ayarlar')), h('button.top', { type: 'button', title: 'Yardım', onclick: () => CMD.help.fn() }, icon('circle-question-mark', 17), h('span', {}, 'Yardım'))]);
  kanca.yan?.yenile(); document.title = cur ? cur.name + ' - MarsPDF' : 'MarsPDF';
}
SK?.kur({ yer: $('#tabs'), ana: () => EK ? native.pencere('anaGoster') : select(null), ayir: native && ((d, birak) => ayir(d, birak)), dondur: EK, sec: select, kapat: close, sagTik: sekmeMenu, mesgul: () => scanning || !!$('dialog[open]'), sirala: l => { const s = new Map(l.map((d, i) => [d, i])); docs.sort((a, b) => (s.get(a) ?? 1e9) - (s.get(b) ?? 1e9)); tabs(); } });
function sekmeMenu(b, d) { // sekmeye sağ tıklayınca
  const x = docs.filter(q => q !== d); menu(b, [cur && ['square-split-horizontal', d === cur ? 'Yanına belge aç' : 'Açık belgenin yanına aç', async () => (await import('./yanyana.js')).yanYana(d === cur || kanca.yan?.belge() === d ? null : d)], native && (!EK || x.length > 0) && ['square-arrow-out-up-right', 'Ayrı pencereye al', () => ayir(d)], EK && ['picture-in-picture-2', 'Ana pencereye al', () => anaya(null, d)], native && ['clipboard-copy', 'PDF\'i kopyala', async () => { await select(d); if (cur === d) run('kopya'); }], native && d.path && ['folder-open', 'Klasöründe göster', () => native.showPath(d.path)], ['x', 'Kapat', () => close(d)], x.length && ['layers', 'Öbürlerini kapat', async () => { for (const q of x) if (await close(q) === false) break; }]]);
}
async function select(d) { if (d === cur && !scanning) return; if (d && kanca.yan?.sec(d)) return; await commitText(); cur = d; view(); show(d); }
async function close(d) {
  if (d === cur) await commitText();
  if (d.dirty) { const r = await ask({ title: 'Kaydedilsin mi?', text: `"${d.name}" belgesinde kaydedilmemiş değişiklik var.`, ok: 'Kaydet', extra: [['no', 'Kaydetmeden kapat']] }); if (!r) return false; if (r.button === 'ok') { if (d !== cur) await select(d); if (!await save()) return false; } }
  forget(d); G.kapandi('belge'); kanca.yan?.gitti(d);
  const i = docs.indexOf(d); docs.splice(i, 1); if (d === cur) { cur = (tel ? docs[i - 1] : docs[i] || docs[i - 1]) || null; view(); show(cur); } else tabs(); d.destroy(); if (tel) setTimeout(oku, 800); bitti();
}
const bitti = () => { if (EK && !docs.length) native.pencere('kapat'); };
function cikar(d) { // başka pencereye geçen belge: sormadan kalkar, kurtarma kopyası yeni yerinde de geçerlidir
  const i = docs.indexOf(d); if (i < 0) return; d.rec = null; G.kapandi('belge'); kanca.yan?.gitti(d); docs.splice(i, 1); if (d === cur) { cur = docs[i] || docs[i - 1] || null; view(); show(cur); } else tabs(); d.destroy(); bitti();
}
let tasinan = null; async function tasi(d, op, v) { // belge öbür pencerede açılmadan buradan kalkmaz
  if (!d || tasinan || !native?.pencere) return; if (d === cur) await commitText(); if (saving) return toast('Belge kaydediliyor. Bitince yeniden dene.'); if (kanca.yan?.belge() === d) kanca.yan.gitti(d); tasinan = d; let b = null; const t = setTimeout(() => { b = busy('Belge öbür pencereye taşınıyor…'); }, 700);
  try { if (await native.pencere(op, { ...v, belge: PN.paket(d) })) cikar(d); } catch (e) { console.error(e); toast('Belge öbür pencereye taşınamadı: ' + e.message, { error: true }); } finally { clearTimeout(t); b?.done(); tasinan = null; }
}
function ayir(d, birak) { return tasi(d, 'ayir', { birak: !!birak, tek: docs.length === 1 }); } function anaya(is, d = cur) { return tasi(d, 'ana', { is: is || null }); }
async function pencereden(m) { // öbür pencereden gelen belge ya da istek
  if (m.op === 'bosalt') { for (const d of [...docs]) cikar(d); return; } if (m.op === 'git') { const d = docs.find(d => d.path === m.yol); if (d && !$('dialog[open]')) await select(d); return; } if (m.op !== 'belge') return; let d;
  try { if ($('dialog[open]') || scanning) throw new Error('öbür pencerede bitmemiş bir iş var.'); await commitText(); d = await PN.ac(m.belge); docs.push(d); cur = d; view(); show(d); await native.pencere('geldi', { no: m.no }); } catch (e) { console.error(e); if (d && docs.includes(d)) cikar(d); return native.pencere('geldi', { no: m.no, hata: e.message }); }
  if (!d.readOnly) import('./imza.js').then(x => x.notice(d)).catch(() => {}); if (m.is) CMD[m.is]?.fn();
}
const adi = d => d.name.replace(/\.pdf$/i, '');
function drop(d) { forget(d); G.kapandi('belge'); kanca.yan?.gitti(d); const i = docs.indexOf(d); if (i >= 0) docs.splice(i, 1); tabs(); d.destroy(); } // sormadan kapat: yerini yeni hâli aldı
async function openBytes(name, bytes, extra = {}, pw) {
  const b = busy('Açılıyor…'); if (extra.dirty) name = yeniAd(name); let hata;
  try { const d = await Doc.open(name, bytes, extra, pw, (m, k) => b.set(`Dosya bozuk, onarılıyor. ${m}`, k)); if (!d) return; if (d.onarim) { bytes = d.sources[0].bytes; extra = { ...extra, dirty: true }; Object.assign(d, { name: yeniAd(name.replace(/\.pdf$/i, '') + ' (onarılmış).pdf'), path: null, cloud: null, dirty: true, saved: -1 }); } // onarılan belge yenidir, asıl dosyanın üstüne kendiliğinden yazılmaz
    if (tel && !await listele(d, bytes, extra)) return cur; docs.push(d); cur = d; view(); show(d); if (d.onarim) import('./onarac.js').then(m => m.onarildi(d)); if (!d.readOnly) import('./imza.js').then(m => m.notice(d)).catch(() => {}); return d; }
  catch (e) { console.error(e); hata = e; } finally { b.done(); } (await import('./onarac.js')).acilmadi(name, bytes, hata, app);
}
function cizilemedi(d, p) { if (d._cizilemedi) return; d._cizilemedi = true; toast(`${d.pages.indexOf(p) + 1}. sayfa çizilemedi, dosyanın bu yeri bozuk olabilir.`, { ms: 15000, action: 'Onarmayı dene', onaction: () => app.onar() }); } // belge açıldı ama bir sayfası bozuk
async function openLocal(list) {
  if (list) for (const f of list) { const same = docs.find(d => f.path && d.path === f.path); if (same) select(same); else if (f.path && native && await native.pencere('nerede', f.path).catch(() => false)) continue; else await openBytes(f.name, new Uint8Array(f.bytes), { path: f.path }); }
}
async function adopt(d) { if (tel) { const { bytes } = await bake(d); await listele(d, bytes, { dirty: true }); } docs.push(d); cur = d; view(); show(d); }
async function openDialog() { if (tel) return dosyaAc(); if (native) { const r = await native.pickOpen(); await openLocal(r.pdf); if (r.other.length) await openOther(r.other.map(fromPath)); return; } const o = []; for (const f of await pickFiles({ accept: ACCEPT, multiple: true })) if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') await openBytes(f.name, new Uint8Array(await f.arrayBuffer())); else o.push(fromFile(f)); if (o.length) await openOther(o); }
async function openOther(l) { // PDF olmayan dosyalar: PDF'e çevirip aç
  const bad = l.filter(x => !kindOf(x.name)); l = l.filter(x => kindOf(x.name)); if (bad.length) toast(`Bu dosya türü desteklenmiyor: ${bad.map(x => x.name).join(', ')}`, { error: true }); if (!l.length) return;
  if (l.length > 1) { const r = await ask({ title: `${l.length} dosya seçtin`, fields: [{ key: 'k', type: 'cards', label: 'Ne yapılsın', options: [['one', 'Tek PDF yap', 'Hepsi sırayla aynı belgede olur', 'combine'], ['each', 'Ayrı ayrı PDF yap', 'Her dosya kendi PDF\'i olarak kaydedilir', 'files'], ['open', 'Çevirip aç', 'Her biri ayrı sekmede açılır', 'folder-open']] }], ok: 'Devam' }); if (!r) return; if (r.k !== 'open') { const T = await import('./toplu.js'); return r.k === 'one' ? T.combine(l) : T.batch(l, 'pdf'); } }
  for (const it of l) { const b = busy(`PDF'e çevriliyor: ${it.name}`); let r; try { r = await makePdf(it, { office: { fit: true } }); } catch (e) { console.warn(e); toast(`${it.name} çevrilemedi: ${e.message}`, { error: true }); } finally { b.done(); } if (r) { const d = await openBytes(it.name.replace(/\.[^.]+$/, '') + '.pdf', r.bytes, { dirty: true }); if (d && r.imzali) toast('Bu UDF belgesi e-imzalı. PDF\'e yazısı geçti, imzanın kendisi geçmedi; imzalı hâli gereken yere UDF dosyasının aslını gönder.', { ms: 14000 }); if (d && r.by === 'içeride') toast('Bu bilgisayarda Office bulunamadığı için dosya programın kendi çeviricisiyle çevrildi. Yerleşimde küçük farklar olabilir.', { ms: 10000 }); } } }
async function fromFiles() { if (!native) return openDialog(); const l = await native.pickAny({ multi: true, title: "PDF yapılacak dosyaları seç" }), pdf = l.filter(x => /\.pdf$/i.test(x.name)); if (pdf.length && l.length > 1) return (await import('./toplu.js')).combine(l.map(fromPath)); if (l.length) await openOther(l.map(fromPath)); }
async function fromClip() { const b = busy('Pano okunuyor…'); let r, name = 'Pano.pdf'; try { let c = { text: '', html: '', image: null }; if (native) c = await native.clip(); else for (const i of await navigator.clipboard.read()) { const t = i.types.find(x => x.startsWith('image/')); if (t) c.image = new Uint8Array(await (await i.getType(t)).arrayBuffer()); if (i.types.includes('text/plain')) c.text = await (await i.getType('text/plain')).text(); }
    if (c.image && !c.text.trim()) r = await imagesPdf([{ name: 'pano.png', get: async () => new Uint8Array(c.image) }]); else if (!c.text.trim() && !c.html) return toast('Panoda yazı ya da resim yok. Önce bir şey kopyala.'); else if (!native) return toast('Telefonda yalnızca kopyalanmış resimden PDF yapılabilir.'); else { const frag = c.html && (c.html.split('<!--StartFragment-->')[1]?.split('<!--EndFragment-->')[0] || c.html), t = document.createElement('div'); t.textContent = c.text; name = (c.text.trim().split('\n')[0].replace(/[\\/:*?"<>|]/g, ' ').slice(0, 60).trim() || 'Pano') + '.pdf'; r = new Uint8Array(await native.pdfFromHtml(htmlPage(name, frag || `<div style="white-space:pre-wrap">${t.innerHTML}</div>`).replace('img-src data: blob:', 'img-src data: https:'), PRINT)); }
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
  if (d.readOnly) { toast('Şifreli PDF değiştirilemez.'); return false; } if (!await karartSor(d)) return false; if (tel) return telKaydet(d);
  if (d.path || d.cloud) { const s = await sealed(d); if (!s) return false; if (s === 'kopya') { d._okSign = true; d.name = yeniAd(d.name.replace(/\.pdf$/i, '') + ' - değiştirilmiş.pdf'); return saveAs(); } }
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
  const d = cur; if (!d || !await karartSor(d)) return false; if (tel) return indirTel(); let path = null; if (native) { path = await native.pickSave(d.name); if (!path) return false; }
  const b = busy('Kaydediliyor…');
  try { const bytes = d.readOnly ? d.sources[0].bytes : await output(); if (native) { await native.save(path, bytes); d.path = path; d.cloud = null; d.name = path.split(/[\\/]/).pop(); toast('Kaydedildi.'); } else downloadBytes(d.name, bytes); d.dirty = false; d.saved = d.sid; forget(d); tabs(); show2(); return true; }
  catch (e) { fail(e, 'Kaydedilemedi: '); return false; } finally { b.done(); }
}
async function toPhone() { if (EK) return anaya('totel'); const d = cur; if (d && await karartSor(d)) await AK.telefona(pdfName(d.name), async () => d.readOnly ? d.sources[0].bytes : (d === cur ? output() : (await bake(d)).bytes)); } // QR kodla bağlanan telefona, Google hesabı gerekmez
async function toCloud() {
  const d = cur; if (!d || !await karartSor(d)) return false; if (tel) { if (d.dirty && !await telKaydet(d)) return false; return gonder(L.bul(d.bid)); } if (!await signedIn()) return false; const b = busy("Drive'a gönderiliyor…");
  try { const f = await cloud.create(pdfName(d.name), d.readOnly ? d.sources[0].bytes : await output(), { from: native ? 'pc' : 'telefon' }); d.cloud = { id: f.id, md5: f.md5Checksum }; d.path = null; d.name = f.name; d.dirty = false; d.saved = d.sid; forget(d); markSeen(f); tabs(); refresh(); toast("Drive'a gönderildi. Artık diğer cihazlarında da görünür."); return true; }
  catch (e) { fail(e, 'Gönderilemedi: '); return false; } finally { b.done(); }
}
function fail(e, pre = '') { console.error(e); if (e.auth) { files = null; if (!cur) home(); toast('Google oturumunun süresi doldu.', { error: true, action: 'Yenile', onaction: signIn }); } else toast(pre + e.message, { error: true }); }

// ---------- Google ----------
async function signedIn() { if (await cloud.hazirla()) return true; if (!cloud.configured) { toast('Google bağlantısı bu kurulumda henüz tanımlanmadı.', { error: true }); return false; } return signIn(); }
async function signIn() { // telefonda sayfa Google'a gider, dönünce telBasla sürdürür
  if (tel) { if (!navigator.onLine) { toast('İnternet bağlantısı yok.', { error: true }); return false; } await backup(); localStorage.gyer = JSON.stringify([cur?.bid ?? null, T.ekran()]); gidiyor = true; }
  const b = native ? busy('Tarayıcında devam et', { alt: 'Google\'ın giriş sayfası tarayıcında açıldı. Orada hesabını seç, sonra izin ver. Giriş bitince MarsPDF kendiliğinden öne gelir.', ek: ['Sayfayı yeniden aç', () => native.google('reopen')], stop: () => native.google('cancel'), dur: 'Vazgeç' }) : busy('Google açılıyor…');
  try { if (await cloud.signIn() === false) return false; err = null; b.done(); await refresh(); if (!cur) home(); return true; } catch (e) { toast(e.message, { error: true }); return false; } finally { gidiyor = false; b.done(); }
}
const skey = () => { try { return JSON.parse(localStorage.seen || 'null'); } catch { return null; } };
function markSeen(f) { seen ||= {}; seen[f.id] = f.md5Checksum; localStorage.seen = JSON.stringify(seen); }
let busyRefresh = false, gidiyor = false;
async function giristen(dondu) { // giriş hangi ekrandan başladıysa oraya dönülür
  let y; try { y = JSON.parse(localStorage.gyer || 'null'); } catch {} delete localStorage.gyer; if (!y) return; const b = y[0] != null && L.bul(y[0]); if (b) await belgeAc(b); else if (y[1] !== 'ana') T.git(y[1]);
  if (cloud.hata) return toast(cloud.hata, { error: true, ms: 9000 }); if (!dondu) return; toast('Google hesabına girildi.'); const l = L.B.belge.filter(b => b.tur === 'tarama' && !b.bulut && !b.gonder); if (!l.length || localStorage.gilk) return; localStorage.gilk = '1';
  if (await ask({ title: 'Önceki taramalar da gönderilsin mi?', text: `Bu telefonda ${l.length} tarama var. Gönderirsen bilgisayarında da görünür. Yeni taramaların Drive\'ına kendiliğinden yüklenir, istersen Ayarlar\'dan kapatabilirsin.`, ok: 'Gönder', cancel: 'Yalnızca yenileri' })) for (const b of l) await L.degis(b.id, { gonder: 1 });
}
async function refresh() {
  if (!cloud.known || busyRefresh) return; busyRefresh = true;
  try {
    if (!await cloud.hazirla()) return;
    const n = await cloud.list(), old = files, first = !seen; if (first) { seen = {}; n.forEach(markSeen); if (!n.length) localStorage.seen = '{}'; }
    const fresh = old && !first ? n.filter(f => !old.some(o => o.id === f.id) && !(f.id in seen) && !AK.geldiMi(f)) : [];
    files = n; err = null;
    if (native && fresh.length && !AK.telefonlar().length) { const f = fresh[0], t = fresh.length > 1 ? `${fresh.length} yeni belge geldi` : `Yeni belge geldi: ${f.name}`; toast(t, { action: 'Aç', onaction: () => openCloud(f), ms: 15000 }); native.notify('MarsPDF', t); } // telefon QR kodla da bağlıysa Drive'a yüklenenler yalnızca listede "Yeni" diye durur: ekranda, kullanıcının gönderdiği belge çıkar
  } catch (e) { err = e; if (e.auth) files = files || null; } finally { busyRefresh = false; if (!cur && !scanning) home(); }
}
async function flush(elle) { // telefonda gönderilmeyi bekleyen belgeler; çevrimdışıyken birikir, bağlantı gelince gider
  const l = L.B.belge.filter(b => b.gonder || !b.bulut && YD.driveHepsi()); if (!tel || !cloud.known || flush.on || !l.length) return; flush.on = true;
  try { if (await cloud.hazirla()) for (const b of l) { const y = await L.icerik(b.id); let f = b.bulut ? await cloud.update(b.bulut.id, y, b.bulut.md5) : await cloud.create(pdfName(b.ad), y, { from: 'telefon' }); if (f.conflict) { f = await cloud.create(b.ad + ' (kopya).pdf', y, { from: 'telefon' }); toast('Belge başka bir cihazda değişmiş. Seninki ayrı kopya olarak kaydedildi.', { ms: 9000 }); } markSeen(f); await L.degis(b.id, { gonder: 0, bulut: { id: f.id, md5: f.md5Checksum }, ad: f.name }); if (elle || !TA.pcler().length) toast(`Drive'a yüklendi: ${f.name}`); } }
  catch (e) { if (!e.offline) fail(e, 'Drive\'a gönderilemedi: '); } finally { flush.on = false; if (!cur && !scanning) home(); }
}

// ---------- telefon: belgeler listede durur, açılan ve üretilen her belge oraya girer ----------
async function listele(d, bytes, extra) { // açılan belgeyi listeye ekler; geri tuşu için kat açar. Aynı dosya zaten açıksa false
  if (!d.bid || !L.bul(d.bid)) { const y = await L.ekle(d.name, bytes, { yeni: !!extra.dirty }), ayni = docs.find(x => x.bid === y.id); if (ayni) { d.destroy(); await select(ayni); return false; } d.bid = y.id; d.name = pdfName(y.ad); if (extra.dirty && !extra.rec) { d.dirty = false; d.saved = d.sid; } if (YD.driveHepsi()) flush(); }
  for (const k of ['sade', 'bul', 'panel', 'izgara', 'arac', 'kat']) G.kapandi(k); G.ac('belge', () => close(d)); return true;
}
async function belgeAc(b, { kat, is, ara, sayfa, git } = {}) { // listedeki belge; kat: açılacak menü, is: hemen başlatılacak işlem
  const acik = docs.find(d => d.bid === b.id); if (acik) await select(acik); else { const f = b.bulut && !b.gonder && (files || []).find(f => f.id === b.bulut.id && f.md5Checksum && f.md5Checksum !== b.bulut.md5); if (f) try { await L.yaz(b.id, await cloud.download(f.id), { bulut: { id: f.id, md5: f.md5Checksum } }); } catch (e) { console.warn(e); } let y; try { y = await L.icerik(b.id); } catch (e) { return void toast(e.message, { error: true }); } if (!await openBytes(pdfName(b.ad), y, { bid: b.id, cloud: b.bulut || null })) return; }
  if (ara) setTimeout(() => cur?.bid === b.id && bulGit(ara, sayfa), 350); else if (git > 0) setTimeout(() => cur?.bid === b.id && cur.pages[git] && goto(cur.pages[git], 0), 250); if (is) await TD.calistir(is); else if (kat) TD.katAc(kat); return cur;
}
async function telKaydet(d) {
  const s = await sealed(d); if (!s) return false; saving = true; const b = busy('Kaydediliyor…'), mark = d.undo[d.undo.length - 1];
  try { const bytes = await output(), y = L.bul(d.bid); if (s === 'kopya' || !y) { const k = await L.ekle(adi(d) + (s === 'kopya' ? ' - değiştirilmiş' : ''), bytes, { yeni: 1 }); d.bid = k.id; d.name = pdfName(k.ad); d._okSign = true; } else { await L.yaz(d.bid, bytes, { elden: 1, gonder: y.bulut ? 1 : y.gonder }); TA.duzenlendi(y); } if (d.undo[d.undo.length - 1] === mark) { d.dirty = false; d.saved = d.sid; forget(d); } toast('Kaydedildi.', { ms: 1800 }); flush(); return true; }
  catch (e) { fail(e, /yer kalmadı|quota/i.test(e.message + e.name) ? 'Telefonda yer kalmadı. ' : 'Kaydedilemedi: '); return false; } finally { saving = false; b.done(); tabs(); show2(); }
}
async function indirTel() { const d = cur; if (!d) return false; try { indir(d.name, d.readOnly ? d.sources[0].bytes : await output()); toast('Telefonunun İndirilenler klasörüne kaydedildi.'); return true; } catch (e) { fail(e, 'Kaydedilemedi: '); return false; } }
async function kopya() { const d = cur, r = await ask({ title: 'Kopyasını kaydet', fields: [{ key: 'n', label: 'Kopyanın adı', value: adi(d) + ' - kopya' }], ok: 'Kaydet', check: v => v.n.trim() ? null : 'Bir ad yaz.' }); if (!r) return; try { const y = await L.ekle(r.n, d.readOnly ? d.sources[0].bytes : await output(), { yeni: 1, klasor: L.bul(d.bid)?.klasor || null }); toast(`"${y.ad}" belgelerine eklendi.`, { action: 'Aç', onaction: () => belgeAc(y) }); } catch (e) { fail(e, 'Kaydedilemedi: '); } }
async function dosyaAc({ is } = {}) { const l = await pickFiles({ accept: ACCEPT, multiple: !is, telefondan: true }); if (l.length) await gelen(l, is); }
async function udfden(f, b) { // UYAP belgesi -> [ad, PDF]; UDF değilse null
  const U = await import('./udf.js'); if (!/\.udf$/i.test(f.name || '') && !await U.udfMi(b)) return null; const ad = (f.name || 'UDF belgesi').replace(/\.[^.]+$/, ''), g = busy('UDF belgesi PDF\'e çevriliyor…'); try { const r = await U.udfPdf(b, { ad }); if (r.imzali) toast('Bu UDF belgesi e-imzalı. PDF\'e yazısı geçti, imzanın kendisi geçmedi.', { ms: 10000 }); return [ad + '.pdf', r.bytes]; } catch (e) { toast(`${f.name} açılamadı: ${e.message}`, { error: true }); return undefined; } finally { g.done(); } }
async function gelen(l, is) { // telefondan seçilen ya da WhatsApp, e-posta gibi uygulamalardan gönderilen dosyalar
  const pdf = [], resim = [], kotu = []; for (const f of l) { const k = kindOf(f.name || ''); if (/^image\//.test(f.type) || k === 'image') resim.push(f); else { const b = new Uint8Array(await f.arrayBuffer()); if (new TextDecoder('latin1').decode(b.subarray(0, 1024)).includes('%PDF')) pdf.push([f.name || 'Belge.pdf', b]); else { const u = await udfden(f, b); if (u) pdf.push(u); else if (u === null) kotu.push(f); } } }
  if (kotu.length && await ask({ title: kotu.length > 1 ? 'Bu dosyalar telefonda açılamıyor' : 'Bu dosya telefonda açılamıyor', text: `${kotu.map(f => f.name || 'Adsız dosya').join(', ')}. Telefonda PDF, UDF ve resim açılır. Bilgisayarına gönderirsen orada açabilirsin.`, ok: 'Bilgisayara gönder' })) await TA.dosyalar(kotu);
  if (pdf.length === 1 && !resim.length) { const d = await openBytes(...pdf[0]); if (d && is) await TD.calistir(is); return; }
  for (const [ad, b] of pdf) await L.ekle(ad, b); if (pdf.length) { T.git('belgeler'); toast(`${pdf.length} belge eklendi.`); flush(); } if (resim.length) scan({ files: resim });
}
const galeriden = async () => { const l = await pickFiles({ accept: 'image/*', multiple: true }); if (l.length) scan({ files: l }); }, paylas = async b => (await import('./posta.js')).share(pdfName(b.ad), await L.icerik(b.id));
async function resimYap(b) { const P = await import('./posta.js'), g = busy('Resim yapılıyor…', { stop: true }); let f; try { f = await P.resimler(await L.icerik(b.id), b.ad, g); } catch (e) { if (!e.quit) toast('Resim yapılamadı: ' + e.message, { error: true }); } finally { g.done(); } if (f?.length) P.cikti(f.map(x => [x.name, x, x.type])); }
async function yeniden(b) { // kaydedilmiş taramanın fotoğraflarını yeniden aç: sayfa ekle, kırp, sırala
  const k = await store.get('sayfa', b.id).catch(() => null); if (!k) return toast('Bu taramanın fotoğrafları artık saklı değil.', { error: true }); if ((b.elden || docs.some(d => d.bid === b.id && d.dirty)) && !await ask({ title: 'Taramayı yeniden düzenle', text: 'Bu belgeye sonradan eklediğin yazı, imza ve notlar silinir. Fotoğraflar ilk hâlinden yeniden düzenlenir.', ok: 'Devam et' })) return;
  if (yarim && !await ask({ title: 'Yarım kalan tarama var', text: 'Devam edersen yarım kalan taramanın sayfaları silinir.', ok: 'Devam et', danger: true })) return; scan({ sayfalar: k.sayfalar, ad: b.ad, bid: b.id });
}
async function yarimYaz() { const y = await yarimTarama(); if (yarim?.resim) URL.revokeObjectURL(yarim.resim); yarim = y && { n: y.n, resim: y.kucuk && URL.createObjectURL(y.kucuk) }; if (!cur && !scanning) home(); }
async function taramaBitti(r, o) { // tarama ekranı kapandı; r: kaydedilen tarama
  scanning = false; if (!r) { TA.tarandi(null); view(); if (cur) show(cur); return yarimYaz(); } if (r.add && cur) { view(); show(cur); const n = cur.pages.length; await insertPdf([new File([r.bytes], r.name)], n); const p = cur.pages[n]; if (p) goto(p, 0, true); return yarimYaz(); }
  const tanit = localStorage.scanOcr == null || localStorage.scanOcr === '1', v = { sayfa: r.sayfalar.length, oku: tanit ? 1 : 0, okuDeneme: 0, elden: 0 }; let b = o.bid && L.bul(o.bid); try {
    if (b) { for (const d of docs.filter(d => d.bid === b.id)) { d.dirty = false; if (d === cur) cur = null; drop(d); } b = await L.yaz(b.id, r.bytes, { ...v, ad: r.name, gonder: b.bulut ? 1 : b.gonder }); } else b = await L.ekle(r.name, r.bytes, { ...v, tur: 'tarama', yeni: 1, gonder: cloud.known && localStorage.driveOto !== '0' ? 1 : 0 });
    await store.put('sayfa', { id: b.id, sayfalar: r.sayfalar }).catch(async e => { console.warn('sayfalar saklanamadı', e); await L.degis(b.id, { sayfa: 0 }); });
  } catch (e) { console.error(e); view(); toast('Tarama bu telefonda saklanamadı. Şimdi paylaş ya da kaydet, yoksa kaybolur.', { error: true, ms: 12000 }); return (await import('./posta.js')).cikti([[r.name, r.bytes, 'application/pdf']]); }
  await store.clear('scan'); if (!cur) T.git('ana'); yarimYaz(); const pc = TA.pcler().length, yolda = TA.tarandi(r.pc ? null : b); if (o.bid) { await belgeAc(b); toast('Kaydedildi.', { ms: 2600 }); } else { view(); if (!cur) home(); (await import('./kaydedildi.js')).kaydedildi(b.id, { ac: belgeAc, gonder: b => T.paylasCok([b]), pcye: b => TA.pcye([L.bul(b.id)]), pcAlt: () => T.pcAlt(), indir: b => T.kaydetCok([b]), tara: () => scan({ camera: true }), adSor: T.adSor, takvim: T.takvimeEkle, sonYaz: T.gunYaz, adDegisti: b => { if (b.bulut && cloud.signedIn) cloud.rename(b.bulut.id, pdfName(b.ad)).catch(console.warn); } }); } void yolda; if (r.pc) TA.pcye([b]); if (r.paylas) if (pc || cloud.known) T.paylasCok([L.bul(b.id)]); else await paylas(b); flush().then(refresh); setTimeout(oku, 1200); if (r.sayfalar?.some(p => p.tur === 'fis') && !o.bid) { const F = await import('./fis.js'); F.liste.ac = belgeAc; F.liste.tara = scan; F.taranan(r.sayfalar, b.id); };
}
async function gonder(b) { if (!b) return false; await L.degis(b.id, { gonder: 1 }); if (!await signedIn()) return false; await flush(true); await refresh(); const d = docs.find(d => d.bid === b.id); if (d) d.cloud = b.bulut || null; tabs(); return !b.gonder; }
const uzak = () => (files || []).filter(f => !L.B.belge.some(b => b.bulut?.id === f.id));
async function uzakAl() { // Yedekten geri al: Drive'da olup telefonda olmayan bütün belgeler
  const l = uzak(), g = busy('İndiriliyor…', { stop: true }); let n = 0; try { for (const [i, f] of l.entries()) { if (g.stop()) break; g.set(`İndiriliyor… ${i + 1} / ${l.length}`, i / l.length); const y = await cloud.download(f.id); markSeen(f); await L.ekle(f.name, y, { yeni: 1, zaman: +new Date(f.modifiedTime), bulut: { id: f.id, md5: f.md5Checksum } }); n++; } } catch (e) { fail(e, 'Drive\'dan alınamadı: '); } finally { g.done(); } if (n) toast(`${n} belge geri alındı.`);
}
async function uzakAc(f) { const b = busy('İndiriliyor…'); let y; try { y = await cloud.download(f.id); } catch (e) { return fail(e); } finally { b.done(); } markSeen(f); await belgeAc(await L.ekle(f.name, y, { yeni: 1, bulut: { id: f.id, md5: f.md5Checksum } })); }
async function dizinle() { // belgelerin içinde arama için yazıları çıkarır; yeni taramaya içindeki yazıdan ad önerir
  const IA = await import('./icerikara.js'); await IA.dizinle((b, y) => { const x = L.bul(b.id); if (!y?.oneri || document.querySelector('dialog[open]') ||  !x || x.tur !== 'tarama' || !IA.OTOAD.test(x.ad) || Date.now() - x.zaman > 9e5 || x.adSor) return; L.degis(x.id, { adSor: 1 }); toast(`Adı "${y.oneri}" olsun mu?`, { ms: 15000, action: 'Olsun', onaction: async () => { const z = await L.degis(x.id, { ad: y.oneri }); if (z) { for (const d of docs) if (d.bid === z.id) d.name = pdfName(z.ad); tabs(); if (z.bulut && cloud.signedIn) cloud.rename(z.bulut.id, pdfName(z.ad)).catch(console.warn); TA.yenilendi(z); } } }); });
}
async function oku() { // kaydedilen taramaların yazısı arka planda tanınır; açık ve değiştirilmiş belgeye dokunulmaz, sonra yeniden denenir
  if (okunan || scanning || document.hidden) return; const b = L.B.belge.find(b => b.oku && (b.okuDeneme || 0) < 2 && !docs.some(d => d.bid === b.id && (d.dirty || d.undo.length))); if (!b) return; okunan = b.id; tabs(); if (!cur) home(); let d = null, quit = false;
  try { await L.degis(b.id, { okuDeneme: (b.okuDeneme || 0) + 1 }); const y = await L.icerik(b.id), boy = b.boy, oz = b.oz; d = await Doc.open('tarama.pdf', y); const n = d && await ocrPages(d.pages, { lang: localStorage.ocrLang || 'tur+eng', turn: true, stop: () => quit = scanning, note: () => {} }); let son = null; if (n) { d.dirty = true; son = (await bake(d)).bytes; } const x = L.bul(b.id), acik = docs.find(q => q.bid === b.id); if (!x || x.oz !== oz || x.boy !== boy) return;
    if (!son) return void await L.degis(b.id, { oku: 0 }); if (acik && (acik.dirty || acik.undo.length || acik === cur && !TD.bosta())) return void await L.degis(b.id, { okuDeneme: 0 }); await L.yaz(b.id, son, { oku: 0, zaman: x.zaman, gonder: x.bulut ? 1 : x.gonder }); TA.yenilendi(x); if (acik) { const nd = await Doc.open(acik.name, son, { bid: acik.bid, cloud: acik.cloud, scale: acik.scale, fit: acik.fit }); if (!nd || !docs.includes(acik)) return nd?.destroy(); const kay = $('.scroller').scrollTop; docs.splice(docs.indexOf(acik), 1, nd); G.degis('belge', () => close(nd)); if (cur === acik) { nd.scroll = kay; cur = nd; show(nd); } acik.destroy(); } flush();
  } catch (e) { if (quit || e.quit) await L.degis(b.id, { okuDeneme: 0 }); else console.warn('yazı tanıma', e); } finally { d?.destroy(); okunan = null; tabs(); if (!cur && !scanning) home(); if (!scanning) { setTimeout(oku, 1500); setTimeout(dizinle, 300); } }
}
async function withText(bytes) { // taranan sayfalara aranabilir yazı katmanı
  const b = busy('Yazılar tanınıyor…', { stop: true }); let d = null; try { d = await Doc.open('tarama.pdf', bytes); if (!await ocrPages(d.pages, { lang: localStorage.ocrLang || 'tur+eng', turn: true, stop: b.stop, note: (i, k) => b.set(`Yazılar tanınıyor: ${i} / ${k}`, (i - 1) / k) })) return bytes; d.dirty = true; return (await bake(d)).bytes; } catch (e) { if (!e.quit) { console.error(e); toast('Yazılar tanınamadı, sayfalar resim olarak kaldı.', { error: true }); } return bytes; } finally { b.done(); d?.destroy(); }
}
function scan(o = {}) {
  scanning = true; view();
  startScan(async r => { if (tel) return taramaBitti(r, o); scanning = false; view(); if (cur) show(cur); if (!r) return; if (r.ocr) r.bytes = await withText(r.bytes); if (r.add && cur) { const n = cur.pages.length; await insertPdf([new File([r.bytes], r.name)], n); } else await openBytes(r.name, r.bytes, { dirty: true }); }, { ...o, doc: cur && !cur.readOnly && !o.sayfalar ? adi(cur) : null });
}

// ---------- yeni belge yolları ----------
async function reopen(d, pw) { const i = docs.length, n = await openBytes(d.name, d.sources[0].bytes, { path: d.path, cloud: d.cloud, ...(d.bid ? { bid: d.bid } : {}) }, pw); if (!n) return; if (n.readOnly) { toast('Parola yanlış ya da bu parola düzenlemeye yetmiyor.', { error: true }); docs.splice(i, 1); G.kapandi('belge'); n.destroy(); cur = d; view(); show(d); return; } docs.splice(docs.indexOf(d), 1); G.kapandi('belge'); tabs(); d.destroy(); toast('Belge artık düzenlenebilir.'); }
async function fromWeb() { const r = await ask({ title: "Web sayfasını PDF'e çevir", fields: [{ key: 'u', label: 'Adres', placeholder: 'https://…' }, { key: 'size', label: 'Sayfa', type: 'select', half: 1, options: [['A4', 'A4 dik'], ['A4l', 'A4 yatay'], ['A3l', 'A3 yatay'], ['Letter', 'Letter'], ['long', 'Tek uzun sayfa (ekrandaki gibi)']] }, { key: 'margin', label: 'Kenar boşluğu', type: 'select', half: 1, value: '10', options: [['0', 'Yok'], ['10', 'Dar (10 mm)'], ['20', 'Normal (20 mm)']], show: v => v.size !== 'long' }, { key: 'screen', label: 'Ekrandaki görünümü kullan', type: 'checkbox', adv: 1, hint: 'Kapalıyken sitenin baskı için hazırladığı sade görünüm kullanılır.' }, { key: 'bg', label: 'Arka plan renk ve resimleri gelsin', type: 'checkbox', value: true, adv: 1 }, { key: 'foot', label: 'Altına adres ve sayfa numarası yaz', type: 'checkbox', adv: 1 }], ok: 'Çevir', check: v => v.u.trim() ? null : 'Bir adres yaz.' }); if (!r) return; const u = /^https?:/i.test(r.u.trim()) ? r.u.trim() : 'https://' + r.u.trim(), b = busy('Sayfa açılıyor…'); let x; try { x = await native.pdfFromUrl(u, { size: r.size.replace(/l$|^long$/, '') || 'A4', landscape: /l$/.test(r.size), long: r.size === 'long', margin: +r.margin, media: r.screen || r.size === 'long' ? 'screen' : '', bg: r.bg, foot: r.foot }); } catch (e) { toast('Sayfa çevrilemedi: ' + (/ERR_|Invalid URL/.test(e.message) ? 'adrese ulaşılamadı.' : e.message), { error: true }); } finally { b.done(); } if (x) await openBytes(pdfName(x.title.slice(0, 80)), new Uint8Array(x.bytes), { dirty: true }); }
async function withDoc(id) { if (tel) return cur ? TD.calistir(id) : T.aracSec(id); if (!cur) { const n = docs.length; await openDialog(); if (docs.length === n) return; } ed.tab = tabOf(id); if (CMD[id].tool) { if (ed.tool !== id) run(id); } else { setTool('select'); run(id); } }

// ---------- komut arama ----------
const EXTRA = { tick: 'onay çarpı', m_tick: 'tik işaret kutu', code: 'qr barkod kare kod wifi', stamp: 'kaşe mühür onaylandı', nup: 'kitapçık poster 2 li 4 lü tasarruf', toc: 'fihrist başlık', fauto: 'form doldur boşluk', fgo: 'form doldur', fedit: 'form alan taşı', mail: 'e-posta outlook gmail gönder whatsapp', totel: 'qr karekod aktar android iphone mobil eşitle', settings: 'tema dil karanlık varsayılan indirme klasörü telefondan gelenler nereye kaydedilir', help: 'yardım nasıl yapılır destek', about: 'sürüm lisans açık kaynak se logic iletişim', feedback: 'destek hata şikayet iletişim e-posta', csign: 'elektronik imza sertifika', cverify: 'imza geçerli doğrula', scanner: 'tara besleyici', batch: 'hepsi birden klasör', pdfa: 'pdfa arşiv', trimp: 'kenar boşluk', resize: 'a4 a3 ölçü', halve: 'kitap', weave: 'çift yüz', findred: 'kvkk tc telefon iban sansür', asearch: 'ara dosyalarda', merge: 'birleştir tek dosya', word: 'docx dönüştür', edit: 'yazı düzelt düzenle', redact: 'sansür gizle tc kapat', compress: 'sıkıştır boyut mail', ocr: 'tarama yazı tanı kopyala', lock: 'şifre koru', unlock: 'şifre kaldır', sign: 'imzala ıslak', pageno: 'bates evrak numara', headfoot: 'antet tarih', insert: 'birleştir araya', hl: 'fosforlu', mark: 'yer imi', two: 'çift sayfa', night: 'karanlık', extract: 'çıkar', fromweb: 'internet site', print: 'çıktı', snap: 'ekran görüntüsü kopyala', image: 'logo fotoğraf', white: 'kapat beyaz', flat: 'form kilitle' };
const nf = t => t.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
function palette() {
  if ($('dialog.pal')) return; const yer = id => tel ? KAT[katOf(id)]?.uzun || (yapMi(id) ? 'PDF yap' : '') : tabOf(id), satirYap = ([id, c]) => ({ id, c, tab: yer(id), l: nf(c.l), k: nf(`${c.l} ${c.d} ${EXTRA[id] || ''} ${yer(id)}`) }), all = Object.entries(CMD).filter(([id, c]) => !c.hide?.() && !c.menu && !c.topla && (!tel || katOf(id) || yapMi(id))).map(satirYap); let faq = []; let at = 0, list = [];
  const d = h('dialog.dlg.pal'), go = x => { d.close(); if (x) x.a ? import('./yardim.js').then(m => m.openTopic(x.a)) : start(x.id); }, ul = h('div.plist', { role: 'listbox' }), q = h('input', { type: 'text', placeholder: 'Örneğin: imza, birleştir, parola', 'aria-label': 'Ne yapmak istiyorsun?', oninput: () => { at = 0; draw(); } });
  const draw = () => { const w = nf(q.value.trim()).split(/\s+/).filter(Boolean), sc = x => w.reduce((a, t) => a + (x.l.startsWith(t) ? 3 : x.l.includes(t) ? 2 : 0), 0); list = w.length ? all.filter(x => w.every(t => x.k.includes(t))).sort((a, b) => sc(b) - sc(a)).slice(0, 40) : tel ? [...Object.values(KAT).map(k => [k.uzun, k.is]), ['PDF yap', YAP]].flatMap(([bas, is]) => is.filter(id => !CMD[id].hide?.()).map(id => satirYap([id, CMD[id]])).map((x, i) => i ? x : { ...x, bas })) : ['edit', 'sign', 'merge', 'word', 'compress', 'lock', 'ocr', 'redact'].map(id => all.find(x => x.id === id)).filter(Boolean); if (w.length) list.push(...faq.filter(x => w.every(t => x.k.includes(t))).slice(0, 5));
    ul.replaceChildren(...(list.length ? list.flatMap((x, i) => [x.bas && h('h3', {}, x.bas), h('button' + (i === at && !tel ? '.on' : ''), { type: 'button', role: 'option', 'aria-selected': i === at, onclick: () => go(x) }, icon(x.c.ic, tel ? 23 : 20), h('span', {}, h('b', {}, x.c.l), h('small', {}, soz(x.c.d))), !tel && h('em', {}, x.tab))].filter(Boolean)) : [h('p.muted', {}, 'Bununla ilgili bir işlem bulunamadı. Başka bir sözcükle dene.')])); if (!tel) ul.children[at]?.scrollIntoView({ block: 'nearest' }); };
  d.onkeydown = e => { const m = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (m) { e.preventDefault(); at = (at + m + list.length) % (list.length || 1); draw(); } else if (e.key === 'Enter') { e.preventDefault(); go(list[at]); } }; d.onclick = e => { if (e.target === d) d.close(); }; d.addEventListener('close', () => d.remove());
  if (tel) { d.classList.add('yap', 'uzun'); d.append(h('div.yust', {}, h('i.tut'), h('h2', {}, 'Tüm araçlar')), q, ul); } else d.append(h('h2', {}, 'Ne yapmak istiyorsun?'), q, ul); document.body.append(d); d.showModal(); draw(); if (tel) d.focus(); else q.focus(); import('./yardim.js').then(m => { faq = m.topics().map(a => ({ a, c: { ic: 'book-open-text', l: a.q, d: 'Nasıl yapılır, adım adım' }, tab: 'Kılavuz', l: nf(a.q), k: nf(`${a.q} ${a.k || ''}`) })); if (q.value) draw(); });
}
const FREE = new Set(['merge', 'batch', 'scanner', 'fromword', 'fromimg', 'fromweb', 'clip', 'blank']);
function start(id) { if (id === 'open') return openDialog(); if (id === 'palette') return palette(); if (CMD[id].menu && CMD[id].free) return menu(document.body, CMD[id].menu.filter(i => !CMD[i].hide?.()).map(i => [CMD[i].ic, CMD[i].l, () => start(i)]), CMD[id].l); return FREE.has(id) || CMD[id].free ? CMD[id].fn() : withDoc(id); } // belge gerektirmeyen işler hemen, ötekiler belge açtırarak başlar

// ---------- kaza kurtarma ----------
const recId = d => d.rec ||= crypto.randomUUID(); function forget(d) { d.recRev = d.rev || 0; if (d.rec) store.del('rec', d.rec).catch(() => {}); }
let backing = false; async function backup() { if (backing || saving) return; backing = true; try { for (const d of docs) { if (!d.dirty || d.readOnly || d.recRev === (d.rev || 0) || (d.recAt && !document.hidden && Date.now() - d.recAt < 60000)) continue; const rev = d.rev || 0, { bytes } = await bake(d); if (!docs.includes(d) || !d.dirty) continue; if (bytes.length > 8e7) { d.recRev = rev; continue; } await store.put('rec', { id: recId(d), name: d.name, path: d.path, cloud: d.cloud, bid: d.bid, time: Date.now(), bytes }); d.recRev = rev; d.recAt = Date.now(); } } catch (e) { console.warn('yedek', e); } finally { backing = false; } }
async function recover() { const l = await store.all('rec').catch(() => []); if (!l.length) return; const r = await ask({ title: 'Kaydedilmemiş belge bulundu', text: (tel ? 'Uygulama son seferde kaydedilmeden kapanmış:' : 'Program son seferde kaydedilmeden kapanmış:') + '\n\n' + l.map(x => `${x.name} (${fmtDate(x.time)})`).join('\n'), ok: 'Geri getir', cancel: 'Sonra', extra: [['no', 'Sil']] }); if (!r) return; if (r.button === 'no') return store.clear('rec'); for (const x of l) await openBytes(x.name, x.bytes, { path: native ? x.path : null, cloud: x.cloud, dirty: true, rec: x.id, ...(tel && x.bid ? { bid: x.bid } : {}) }); }

const yollar = () => [...docs.filter(d => d !== cur), cur].filter(d => d?.path).map(d => d.path); // program yeniden açılınca aynı belgeler gelsin
async function settings() { await (await import('./ayar.js')).settings({ theme, yollar, forget: async () => { for (const k of ['yerler', 'karart']) delete localStorage[k]; if (native) { await native.system('forget'); recents = []; AS.kapaklariUnut(); if (!cur) home(); } } }); }
// bağlantıyla imza isteme: imzalanan belge bilgisayarda gelenler klasörüne, telefonda belgelere kaydedilir
let imzaM = null, imzaBek = 0; const imzaSay = () => { try { return JSON.parse(localStorage.imzaIstek || '[]').filter(i => i.d === 'bekliyor' || i.d === 'acti').length; } catch { return 0; } };
function imza() { return imzaM ||= import('./imzapencere.js').then(m => { m.kur({ bekle: !EK, sakla: async (ad, bytes) => { if (tel) return { bid: (await L.ekle(ad, bytes, { yeni: 1 })).id }; if (!native) { indir(ad, bytes); return {}; } const r = await native.gelen(ad, bytes, null); recents = await native.recents(); return { yol: r.path }; }, yenile: () => { const n = imzaSay(); if (n !== imzaBek) { imzaBek = n; if (!cur && !scanning && !$('dialog[open]')) home(); } }, ac: async i => { if (tel) { const b = L.B.belge.find(b => b.id === i.bid); return b ? belgeAc(b) : toast('Bu belge silinmiş.'); } if (i.yol) await (EK ? app.openPath(i.yol) : gelenAc(i.yol)).catch(e => toast(e.message, { error: true })); } }); return m; }); }
const mqDark = matchMedia('(prefers-color-scheme:dark)'); function theme() { const t = localStorage.theme || 'auto'; const k = t === 'dark' || (t === 'auto' && mqDark.matches); document.documentElement.dataset.theme = k ? 'dark' : 'light'; if (tel) $('meta[name=theme-color]').content = scanning ? '#120c0b' : getComputedStyle(document.documentElement).getPropertyValue(cur ? '--card' : '--bg').trim() || (k ? '#302826' : '#ffffff'); } mqDark.addEventListener('change', theme); theme(); if (native) addEventListener('storage', e => { if (e.key === 'theme') theme(); });
async function closing() { // pencere kapanırken kendi sorumuzu göster
  await commitText(); const dirty = docs.filter(d => d.dirty); if (!dirty.length) return native.closeReply(true); if ($('dialog.quit')) return; document.querySelectorAll('dialog[open]').forEach(d => d.close());
  const p = ask({ title: 'Kaydedilmemiş değişiklikler var', text: dirty.length === 1 ? `"${dirty[0].name}" belgesini kaydetmedin. Kaydetmeden kapatırsan değişikliklerin kaybolur.` : `${dirty.length} belgeyi kaydetmedin. Kaydetmeden kapatırsan değişikliklerin kaybolur:\n\n${dirty.map(d => d.name).join('\n')}`, ok: dirty.length === 1 ? 'Kaydet' : 'Tümünü kaydet', extra: [['no', 'Kaydetmeden kapat']] }); $('dialog[open]')?.classList.add('quit'); const r = await p;
  if (!r) return native.closeReply(false); if (r.button === 'ok') for (const d of dirty) { await select(d); if (!await save()) return native.closeReply(false); } if (EK || await native.pencere('say').catch(() => 1) > 1) for (const d of docs) { if (d.rec) await store.del('rec', d.rec).catch(() => {}); } else await store.clear('rec').catch(() => {}); native.closeReply(true);
}

// ---------- ana ekran ----------
function home() {
  if (cur || scanning || EK) return; if (tel) return T.yenile(); const act = document.activeElement?.id === 'hq', pos = act && document.activeElement.selectionStart;
  const big = (ic, l, sub, fn, cls = '') => h('button.big' + cls, { type: 'button', onclick: fn }, icon(ic, 26), h('span', {}, h('b', {}, l), h('small', {}, sub))), list = (files || []).filter(f => !filter || f.name.toLocaleLowerCase('tr').includes(filter.toLocaleLowerCase('tr')));
  const son = async () => { toast('Dosya bulunamadı.', { error: true }); recents = await native.recents(); home(); }, cok = list.length > 8 && !filter && !hepsi;
  AS.ciz($('#home'), {
    eylem: h('div.actions', {}, big('folder-open', 'PDF aç', 'Seç ya da buraya sürükle', openDialog, '.primary'), big('images', 'Resimden PDF', 'Fotoğrafları düzeltip birleştir', () => scan()), native && big('smartphone', 'Telefonu bağla', AK.ozet() || 'QR kodu telefonunla okut', () => AK.pencere()), imzaSay() > 0 && big('file-signature', 'İmza istekleri', `${imzaSay()} belge imza bekliyor`, () => CMD.istekler.fn())),
    gorev: h('section.tasks', {}, h('div.shead', {}, h('h2', {}, 'Ne yapmak istiyorsun?'), h('span.grow'), h('button.seek', { type: 'button', onclick: palette }, icon('search', 16), h('span', {}, 'Tüm işlemlerde ara'), native && h('kbd', {}, 'F1'))), h('div.tgrid', {}, [['text-cursor-input', 'Yazıyı değiştir', () => withDoc('edit')], ['signature', 'İmzala', () => withDoc('sign')], ['combine', 'Birleştir', () => CMD.merge.fn()], ['file-type', "Word'e çevir", () => withDoc('word')], ['shrink', 'Dosyayı küçült', () => withDoc('compress')], ['lock', 'Parola koy', () => withDoc('lock')], ['scan-text', 'Yazıyı tanı', () => withDoc('ocr')], ...native ? [['file-check', 'Dosyadan PDF', fromFiles], ['text-select', 'Ekrandan yazı al', () => CMD.ekran.fn()], ['square-split-horizontal', 'Yan yana aç', () => CMD.yan.fn()], ['wrench', 'Bozuk PDF onar', () => CMD.onar.fn()]] : [], ['eye-off', 'Bilgi karart', () => withDoc('redact')]].map(([ic, l, fn]) => h('button', { type: 'button', onclick: fn }, icon(ic, 20), h('span', {}, l))))),
    drive: h('section', {}, h('div.shead', {}, h('h2', {}, 'Drive belgelerim'), cloud.signedIn && cloud.hesap && h('span.hesap', { title: 'Telefonunda da bu Google hesabı açık olmalı' }, cloud.hesap), h('span.grow'), files && h('input', { id: 'hq', type: 'search', placeholder: 'Belge ara', 'aria-label': 'Belge ara', value: filter, oninput: e => { filter = e.target.value; home(); } }),
        cloud.signedIn && iconBtn('refresh-cw', 'Yenile', refresh), cloud.signedIn && iconBtn('log-out', 'Google hesabından çık', cikis)),
      err && !err.auth ? h('p.warn', {}, err.message) : '',
      !cloud.signedIn ? h('div.bagla', {}, icon('cloud', 30), h('p', {}, !cloud.configured ? 'Google bağlantısı henüz kurulmadı. PDF açma, düzenleme ve tarama yine de çalışır.' : cloud.known ? 'Google oturumunun süresi doldu.' : 'Telefonda ve bilgisayarda aynı Google hesabıyla giriş yap. Taradığın belgeler burada kendiliğinden görünür ve yalnızca kendi Drive\'ında durur. Google kullanmak istemezsen "Telefonu bağla"daki QR kod yeter.'), cloud.configured && h('button.btn.gbtn', { type: 'button', onclick: signIn }, h('img', { src: 'google.svg', alt: '' }), cloud.known ? 'Oturumu yenile' : 'Google ile giriş yap'))
        : !files ? h('p.muted', {}, 'Yükleniyor…') : !list.length ? h('div.empty', {}, icon('file-text', 40), h('p', {}, filter ? 'Eşleşen belge yok.' : 'Henüz belge yok. Telefonundan bir belge tara, birkaç saniye içinde burada görünür.'))
        : [h('ul.files', {}, (cok ? list.slice(0, 8) : list).map(row)), cok && h('button.link.hepsi', { type: 'button', onclick: () => { hepsi = true; home(); } }, `Tümü (${list.length})`)]),
    son: native ? AS.sonlar(recents, { kapak: L.kapak, ac: async r => { try { await openLocal([await native.openRecent(r.path)]); } catch { son(); } }, klasor: async r => { if (!await native.showPath(r.path)) son(); } }) : h('i', { hidden: true }),
  });
  if (act) { const i = $('#hq'); i?.focus(); i?.setSelectionRange(pos, pos); }
}
async function cikis() { if (!await ask({ title: 'Çıkış yapılsın mı?', text: "Belgelerin Google Drive'ında kalır.", ok: 'Çıkış yap' })) return; await cloud.signOut(); files = null; seen = null; delete localStorage.seen; home(); }
function row(f) {
  const isNew = seen && !(f.id in seen);
  return h('li', {}, h('button.file', { type: 'button', onclick: () => openCloud(f) }, icon('file-text', 22), h('span.fn', {}, h('b', {}, f.name.replace(/\.pdf$/i, '')), h('small', {}, `${fmtDate(f.modifiedTime)} · ${fmtSize(+f.size || 0)}${f.appProperties?.from === 'telefon' ? ' · telefondan' : ''}`)), isNew && h('em', {}, 'Yeni')),
    iconBtn('ellipsis-vertical', `${f.name} seçenekleri`, e => menu(e.currentTarget, [['file-text', 'Aç', () => openCloud(f)], ['download', 'İndir', async () => { try { downloadBytes(f.name, await cloud.download(f.id)); } catch (x) { fail(x); } }],
      ['pencil', 'Yeniden adlandır', async () => { const r = await ask({ title: 'Yeniden adlandır', fields: [{ key: 'n', label: 'Ad', value: f.name.replace(/\.pdf$/i, '') }], ok: 'Kaydet' }); if (!r?.n.trim()) return; try { const x = await cloud.rename(f.id, pdfName(r.n)); docs.forEach(d => { if (d.cloud?.id === f.id) d.name = x.name; }); tabs(); refresh(); } catch (x) { fail(x); } }],
      ['trash-2', 'Sil', async () => { if (!await ask({ title: 'Belge silinsin mi?', text: `"${f.name}" Google Drive çöp kutusuna taşınır.`, ok: 'Sil', danger: true })) return; try { await cloud.trash(f.id); docs.forEach(d => { if (d.cloud?.id === f.id) { d.cloud = null; d.dirty = true; } }); refresh(); } catch (x) { fail(x); } }, 'danger']])));
}
async function gelenAc(yol) { const d = await app.openPath(yol); recents = await native.recents(); if (!cur) home(); return d; } // telefondan gelen belge
async function gelenTazele(yol, bytes) { // telefon aynı belgeyi yazısı tanınmış hâliyle yeniden yolladı: açık sekmede dokunulmamışsa sessizce yenilenir
  const d = docs.find(d => d.path === yol), bos = d => !d.dirty && !d.undo.length && (d !== cur || ed.tool === 'select' && !ed.sel && !$('dialog[open]') && getSelection().isCollapsed); if (!d || !bos(d)) return; const n = await Doc.open(d.name, bytes, { path: yol, scale: d.scale, fit: d.fit }); if (!n || !docs.includes(d) || !bos(d)) return n?.destroy(); const kay = $('.scroller').scrollTop; docs.splice(docs.indexOf(d), 1, n); if (cur === d) { n.scroll = kay; cur = n; show(n); } tabs(); d.destroy();
}

// ---------- başlangıç ----------
addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); });
const dosyalar = async l => { const im = [], oth = []; for (const f of l) { const k = kindOf(f.name); if (k === 'pdf' || f.type === 'application/pdf') { const path = native?.pathOf(f) || null; await openLocal([{ name: f.name, path, bytes: await f.arrayBuffer() }]); } else if (k === 'image' && /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name)) im.push(f); else oth.push(fromFile(f)); } if (oth.length) await openOther([...im.map(fromFile), ...oth]); else if (im.length) scan({ files: im }); };
addEventListener('drop', e => { const l = [...e.dataTransfer.files]; if (!l.length) return; e.preventDefault(); if (!$('dialog[open]')) dosyalar(l); });
if (native) addEventListener('paste', e => { if ($('dialog[open]') || /^(INPUT|TEXTAREA)$/.test(e.target.tagName) || e.target.isContentEditable) return; const l = [...(e.clipboardData?.files || [])].filter(f => native.pathOf(f)); if (l.length) { e.preventDefault(); dosyalar(l); } }); // Gezgin'de ya da WhatsApp'ta kopyalanan dosya Ctrl+V ile açılır
if (!native) addEventListener('beforeunload', e => { if (!gidiyor && docs.some(d => d.dirty)) { e.preventDefault(); e.returnValue = ''; } });
setup(start);
(async () => {
  if (native) document.body.classList.add('pc'); registerFonts('vendor/fonts/'); await loadFamilies(['sans'], true);
  initEditor(app); seen = skey(); const dondu = await cloud.init().catch(console.error); if (tel) return telBasla(dondu); addEventListener('ghesap', home);
  if (native) { native.onClose(closing); recents = await native.recents(); native.onOpen(openLocal); native.onPencere(pencereden); }
  imzaBek = imzaSay(); if (!EK) { if (imzaBek) imza().catch(e => console.error('imza', e)); addEventListener('storage', e => { if (e.key === 'imzaIstek') imza().then(m => m.planla()).catch(console.error); }); } // ek pencereden istenen imzayı da asıl pencere bekler
  if (native && !EK) { native.onAct(called); native.onEkran(async v => (await import('./ekran.js')).gelen(v)); native.ekran('kisayol', localStorage.ekranKisa !== '0').catch(() => {}); AK.kur({ yenile: () => { if (!cur && !scanning && !$('dialog[open]')) home(); }, belgeAcik: () => !!cur || scanning, ac: gelenAc, tazele: gelenTazele, cevrilir: ad => !!kindOf(ad), cevir: r => openOther([fromPath(r)]), tasindi: async (eski, yeni) => { const d = docs.find(d => d.path === eski); if (d) { d.path = yeni; d.name = yeni.split(/[\\/]/).pop(); tabs(); } recents = await native.recents(); if (!cur && !scanning && !$('dialog[open]')) home(); } }).catch(e => console.error('aktarma', e)); }
  if (EK) { document.body.classList.add('ekp'); if (innerWidth < 900) ed.panel = null; /* dar pencerede yer belgeye kalsın, küçük sayfalar soldaki düğmeyle açılır */ GU.kur({ yenile: tabs, yollar, yenilikler: async y => (await import('./yardim.js')).help('news', y) }, true); for (const m of await native.pencere('al')) await pencereden(m); setInterval(backup, 15000); return; }
  view(); if (native) { import('./zincir.js').then(Z => Z.izleyici()).catch(e => console.error('izlenen klasör', e)); await openLocal(await native.initial()); GU.kur({ yenile: tabs, yollar, yenilikler: async y => (await import('./yardim.js')).help('news', y) }).catch(e => console.error('güncelleme', e)); } setInterval(backup, 15000); recover();
  addEventListener('keydown', e => { if (cur || scanning || $('dialog[open]')) return; if (e.key === 'F1' || ((e.ctrlKey || e.metaKey) && e.key === 'k')) { e.preventDefault(); palette(); } else if ((e.ctrlKey || e.metaKey) && e.key === 'o') { e.preventDefault(); openDialog(); } });
  await refresh(); setInterval(() => { if (!document.hidden || native) refresh(); }, native ? 8000 : 20000); addEventListener('online', refresh); document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
})();
async function kisayol(k) { if (scanning || !k) return; while (cur) if (await close(cur) === false) return; if (k === 'tara' || k === 'kimlik') scan({ camera: true, tur: k === 'kimlik' ? 'kimlik' : undefined }); else if (k === 'ac') T.git('belgeler'); }
async function telBasla(dondu) { // dondu: Google'ın giriş sayfasından yeni gelindi
  siteSabit(); const is = new URLSearchParams(location.search).get('is'), h0 = location.hash; if (is || h0) history.replaceState(history.state, '', location.pathname);
  T.kur({ imzaSay, tara: scan, dosyaAc, galeriden, yarim: () => yarim, yarimSil: async () => { if (!await ask({ title: 'Yarım kalan tarama silinsin mi?', text: 'Çektiğin sayfalar kalıcı olarak silinir.', ok: 'Sil', danger: true })) return; await store.clear('scan'); yarimYaz(); }, ac: belgeAc, paylas, resimYap, yeniden, gonder, okunan: () => okunan, uzak, uzakAc, bulutHata: () => err && !err.auth ? err.message : '', giris: signIn, cikis, tema: theme, palette, arac: start, pcye: TA.pcye, adDegisti: b => { for (const d of docs) if (d.bid === b.id) d.name = pdfName(b.ad); tabs(); if (b.bulut && cloud.signedIn) cloud.rename(b.bulut.id, pdfName(b.ad)).catch(console.warn); } });
  TD.kur({ palette, okunan: () => okunan, yeniden, indir: indirTel, kopya, pcye: async () => { const d = cur; if (d && (!d.dirty || await telKaydet(d))) await TA.pcye([L.bul(d.bid)]); }, drive: async () => { const d = cur; if (d && (!d.dirty || await telKaydet(d))) await gonder(L.bul(d.bid)); } });
  try { await (await import('./kilit.js')).bekle(); await L.yukle(); } catch (e) { console.error(e); toast('Telefonun deposu açılamadı. Gizli sekmede açtıysan normal sekmede dene.', { error: true, ms: 12000 }); } await yarimYaz(); view(); L.kapaklar(); YD.kur({ yenile: T.yenile, giris: signIn, dosyaAc, uzak, uzakAl, bosalt: () => flush() }).catch(e => console.error('yedek', e));
  setInterval(backup, 15000); document.addEventListener('visibilitychange', () => { if (document.hidden) backup(); else { flush().then(refresh); oku(); } }); addEventListener('online', () => flush().then(refresh)); setInterval(() => { if (!document.hidden) refresh(); }, 20000);
  if ('serviceWorker' in navigator && location.protocol === 'https:') { const ilk = !navigator.serviceWorker.controller; let bakildi = Date.now(); navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - bakildi > 36e5) { bakildi = Date.now(); r.update().catch(() => {}); } })).catch(console.warn); navigator.serviceWorker.addEventListener('controllerchange', () => { if (ilk) return; if (!cur && !scanning && !$('dialog[open]')) location.reload(); else toast('Uygulamanın yeni sürümü hazır.', { action: 'Yenile', onaction: () => location.reload(), ms: 15000 }); }); } // yeni sürüm inince boştaysa kendisi yenilenir
  TA.kur({ yenile: T.yenile, taraniyor: () => scanning, tara: scan, ac: belgeAc, giris: signIn, drive: gonder, secici: T.secici }).catch(e => console.error('aktarma', e)); const kodla = s => { const k = /^#b=([\w-]{22})$/.exec(s); if (k) TA.bagla(k[1]); return !!k; }; addEventListener('hashchange', () => { const s = location.hash; if (!s.startsWith('#b=')) return; history.replaceState(history.state, '', location.pathname + location.search); kodla(s); }); // bilgisayardaki QR kod uygulama açıkken okutulursa sayfa yenilenmez, yalnızca adresin sonu değişir
  await recover(); if (kodla(h0)); else if (h0 === '#paylas') { const f = await store.all('shared').catch(() => []); await store.clear('shared').catch(() => {}); if (f.length) await gelen(f); } else if (h0 === '#paylas-olmadi') toast('Gönderilen dosya alınamadı. Dosyayı kaydedip "PDF aç" ile seç.', { error: true, ms: 9000 });
  else if (is) await kisayol(is); else await giristen(dondu); addEventListener('ghesap', T.yenile);
  setTimeout(() => onden().catch(e => console.warn('önden indirme', e.message)), 20000); setTimeout(dizinle, 6000); await flush(); await refresh(); setTimeout(oku, 4000);
}
async function onden() { // yazı tanımanın dosyaları ilk açılışın ardından bir kez iner: site sonradan açılmasa da (GitHub'ı kapatan bir şirket ağı gibi) telefonda tarama eksiksiz çalışsın
  const { motorDosyalari } = await import('./ocr.js'), l = motorDosyalari(localStorage.ocrLang || 'tur+eng'), im = l.join(); if (localStorage.onden === im || !navigator.onLine || navigator.connection?.saveData || !navigator.serviceWorker?.controller) return;
  for (const f of l) { const r = await fetch(f); if (!r.ok) return; await r.arrayBuffer(); } localStorage.onden = im;
}
if (!localStorage.ocrIki) { if (localStorage.ocrLang === 'tur') delete localStorage.ocrLang; localStorage.ocrIki = 1; } // 0.7.1: yazı tanıma iki dili birden okuyarak başlar
window.__app = { ed, get docs() { return docs; }, get cur() { return cur; } };
