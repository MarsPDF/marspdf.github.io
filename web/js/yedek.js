// Telefondaki belgelerin korunması: Son silinenler, telefonun kendi klasörüne ikinci kopya, Google Drive'a yükleme ve yedekten geri alma.
// Klasördeki kopyalar Dosyalar uygulamasında görünür; uygulamanın verileri silinse de orada kalır. Klasör izni Chrome'da var (132 ve sonrası), iPhone'da yok.
// Android izni uygulamanın son sekmesi kapanana kadar verir: her açılışta bir dokunuş gerekir (kart ya da taramayı kaydetme düğmesi). Gerçek Chrome'da deneme: test/androidyedek.mjs
import { B, bul, degis, ekle, icerik, klasorEkle, ozetle, copten, kaliciSil, copKalan, resim, COP_GUN } from './belgelik.js';
import { h, icon, ask, busy, toast, pdfName, fmtSize, yaprak, satir } from './ui.js';
import { cloud } from './cloud.js';

export const klasorlu = 'showDirectoryPicker' in globalThis, Y = { ad: null, kimlik: null, izin: null, hata: '', is: false, kalici: null };
let A = null, el = null, zam, tekrar = false; // A: { yenile, giris, bosalt, uzak, uzakAl }, el: seçilen klasör

// ---------- seçilen klasör küçük, ayrı bir depoda durur; belgelerin deposuna dokunulmaz ----------
const ac = () => new Promise((ok, no) => { const q = indexedDB.open('marspdf-yedek', 1); q.onupgradeneeded = () => q.result.createObjectStore('k'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
const depo = async (kip, fn) => { const d = await ac(); try { return await new Promise((ok, no) => { const t = d.transaction('k', kip), q = fn(t.objectStore('k')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };
const izinNe = () => el.queryPermission({ mode: 'readwrite' }).catch(() => 'prompt'), yenile = () => A?.yenile();
export async function kur(a) {
  A = a; navigator.storage?.persist?.().then(v => { Y.kalici = v; yenile(); }, () => {}); if (!klasorlu) return;
  try { const v = await depo('readonly', s => s.get('klasor')); if (v) { el = v.el; Object.assign(Y, { ad: el.name, kimlik: v.kimlik, izin: await izinNe() }); } } catch (e) { console.warn('yedek klasörü', e); } if (el) { yenile(); esitle(); }
}

// ---------- klasöre kopyalama ----------
const gecerli = t => t.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/^[. ]+|[. ]+$/g, '') || 'Belgeler', kucuk = t => t.toLocaleLowerCase('tr');
const istenen = b => { const k = b.klasor && B.klasor.find(k => k.id === b.klasor); return (k ? gecerli(k.ad) + '/' : '') + pdfName(b.ad); }; // klasördeki yeri: uygulamadaki klasörler orada da klasör olur
const bekler = b => b.yd?.k !== Y.kimlik || b.yd.oz !== b.oz || b.yd.a !== istenen(b); // yd: { k: hangi klasöre, oz: kopyalanan hâli, a: istenen ad, y: dosyanın gerçek adı }
export const bekleyen = () => el ? B.belge.filter(bekler) : [];
const bol = y => { const i = y.indexOf('/'); return i < 0 ? [null, y] : [y.slice(0, i), y.slice(i + 1)]; }, yok = e => /NotFound|TypeMismatch/.test(e.name);
async function dosya(y) { const [k, ad] = bol(y); try { return await (await (k ? await el.getDirectoryHandle(k) : el).getFileHandle(ad)).getFile(); } catch (e) { if (yok(e)) return null; throw e; } }
const ayni = async (f, b) => !!f && f.size === b.boy && await ozetle(new Uint8Array(await f.arrayBuffer())) === b.oz;
async function bosAd(a, b) { // klasörde başka bir dosyanın üstüne yazılmaz
  const bizde = new Set([...B.belge, ...B.cop].filter(x => x !== b && x.yd?.k === Y.kimlik).map(x => kucuk(x.yd.y)));
  for (let n = 1; ; n++) { const y = n === 1 ? a : a.replace(/\.pdf$/i, ` (${n}).pdf`); if (bizde.has(kucuk(y))) continue; const f = await dosya(y); if (!f || await ayni(f, b)) return y; }
}
async function kopyala(b) {
  const oz = b.oz, a = istenen(b), eski = b.yd?.k === Y.kimlik ? b.yd : null, y = eski?.a === a ? eski.y : await bosAd(a, b), [k, ad] = bol(y);
  if (!await ayni(await dosya(y), b)) { const bytes = await icerik(b.id), w = await (await (k ? await el.getDirectoryHandle(k, { create: true }) : el).getFileHandle(ad, { create: true })).createWritable(); try { await w.write(bytes); await w.close(); } catch (e) { await w.abort?.().catch(() => {}); throw e; } }
  if (eski && eski.y !== y) { const [ek, ead] = bol(eski.y); try { await (ek ? await el.getDirectoryHandle(ek) : el).removeEntry(ead); } catch (e) { console.warn('eski kopya', e); } } // adı ya da klasörü değişti: eski yerindeki kopya kalkar
  if (bul(b.id)) await degis(b.id, { yd: { k: Y.kimlik, oz, a, y } });
}
export function esitle(hemen) { if (!el) return; clearTimeout(zam); zam = setTimeout(calis, hemen === true ? 0 : 1500); }
async function calis() {
  if (!el) return; if (Y.is) return void (tekrar = true); const once = Y.izin; Y.izin = await izinNe(); if (Y.izin !== 'granted' || !bekleyen().length) { if (once !== Y.izin) yenile(); return; } Y.is = true; Y.hata = ''; const bu = Y.kimlik;
  try { for (const b of bekleyen()) { if (Y.kimlik !== bu) break; await kopyala(b); } } catch (e) { console.warn('yedek', e); Y.izin = await izinNe().catch(() => 'prompt'); if (Y.izin === 'granted') Y.hata = yok(e) || e.name === 'InvalidStateError' ? 'Klasör yerinde yok, yeniden seç.' : /quota|space/i.test(e.name + e.message) ? 'Telefonda yer kalmadı.' : 'Klasöre yazılamadı, yeniden seçmeyi dene.'; }
  finally { Y.is = false; yenile(); if (tekrar) { tekrar = false; esitle(); } }
}
export async function sec() { // düğmeye dokununca telefonun klasör penceresi açılır
  let k; try { k = await showDirectoryPicker({ id: 'marspdf', mode: 'readwrite', startIn: 'documents' }); } catch (e) { if (e.name !== 'AbortError') toast('Bu klasör kullanılamıyor. Belgeler\'in içinde yeni bir klasör oluşturup onu seç.', { error: true }); return false; }
  const kimlik = el && await el.isSameEntry(k).catch(() => false) ? Y.kimlik : crypto.randomUUID(); el = k; Object.assign(Y, { ad: k.name, kimlik, hata: '', izin: await izinNe() }); await depo('readwrite', s => s.put({ el: k, kimlik }, 'klasor')).catch(e => console.warn('yedek klasörü', e));
  if (Y.izin !== 'granted' && !await izinAl()) return false; yenile(); const l = await olmayan().catch(e => (console.warn(e), []));
  if (l.length && await ask({ title: `${l.length} belge geri alınsın mı?`, text: `"${Y.ad}" klasöründe uygulamada olmayan ${l.length} PDF var.`, ok: 'Geri al', cancel: 'Şimdi değil' })) await al(l); else if (B.belge.length) toast(`Belgelerin "${Y.ad}" klasörüne kopyalanıyor.`); esitle(true); return true;
}
let soruldu = false; export const izinIste = () => { if (el && Y.izin === 'prompt' && !Y.hata && !soruldu) { soruldu = true; izinAl(); } }; // Android'de izin uygulama kapanınca biter: tarama kaydedilirken bir kez istenir
export async function izinAl() { try { Y.izin = await el.requestPermission({ mode: 'readwrite' }); } catch (e) { console.warn('izin', e); } yenile(); if (Y.izin === 'granted') { esitle(true); return true; } toast('Klasöre yazma izni verilmedi, kopyalama bekliyor.'); return false; }
async function birak() { await depo('readwrite', s => s.delete('klasor')).catch(console.warn); el = null; Object.assign(Y, { ad: null, kimlik: null, izin: null, hata: '' }); yenile(); }

// ---------- yedekten geri alma ----------
async function* pdfler() { for await (const [ad, x] of el.entries()) { if (x.kind === 'file') { if (/\.pdf$/i.test(ad)) yield { y: ad, ad, k: null, x }; } else if (!ad.startsWith('.')) for await (const [ad2, x2] of x.entries()) if (x2.kind === 'file' && /\.pdf$/i.test(ad2)) yield { y: ad + '/' + ad2, ad: ad2, k: ad, x: x2 }; } }
async function olmayan() { // klasördeki PDF'lerden uygulamada bulunmayanlar
  const g = busy('Klasöre bakılıyor…', { stop: true }), o = [], bizde = new Set(B.belge.filter(b => b.yd?.k === Y.kimlik).map(b => kucuk(b.yd.y))), boylar = new Set(B.belge.map(b => b.boy));
  try { for await (const p of pdfler()) { if (g.stop() || o.length >= 1000) break; if (bizde.has(kucuk(p.y))) continue; const f = await p.x.getFile(); if (boylar.has(f.size)) { const oz = await ozetle(new Uint8Array(await f.arrayBuffer())); if (B.belge.some(b => b.oz === oz && b.boy === f.size)) continue; } o.push(p); } } finally { g.done(); } return o;
}
async function al(l) {
  const g = busy('Geri alınıyor…', { stop: true }); let n = 0, kotu = 0;
  try { for (const [i, p] of l.entries()) { if (g.stop()) break; g.set(`Geri alınıyor… ${i + 1} / ${l.length}`, i / l.length);
    try { const f = await p.x.getFile(), bytes = new Uint8Array(await f.arrayBuffer()); if (!new TextDecoder('latin1').decode(bytes.subarray(0, 1024)).includes('%PDF')) { kotu++; continue; } const k = p.k && (B.klasor.find(k => gecerli(k.ad) === p.k) || await klasorEkle(p.k)), b = await ekle(p.ad, bytes, { yeni: 1, zaman: f.lastModified || Date.now(), klasor: k?.id || null, tur: kucuk(p.ad).startsWith(kucuk(localStorage.scanAd || 'Tarama')) ? 'tarama' : 'pdf' }); await degis(b.id, { yd: { k: Y.kimlik, oz: b.oz, a: istenen(b), y: p.y } }); n++; } catch (e) { console.warn('geri alma', p.ad, e); kotu++; } } } finally { g.done(); }
  toast(n ? `${n} belge geri alındı.${kotu ? ` ${kotu} dosya okunamadı.` : ''}` : 'Geri alınan belge yok.', { ms: 6000 });
}
export function geriAl() { // Yedekten geri al
  const is = (ic, ad, alt, fn) => satir(ic, ad, alt, () => { y.kapat(); fn(); }), n = A.uzak().length, y = yaprak({ baslik: 'Yedekten geri al' }, klasorlu && is('folder-down', 'Telefondaki klasörden', Y.ad && Y.izin === 'granted' ? `"${Y.ad}" klasöründe uygulamada olmayan belgeler` : 'Kopyaların durduğu klasörü seç', async () => { if (!Y.ad || Y.izin !== 'granted') return sec(); const l = await olmayan(); if (!l.length) return toast('Klasördeki bütün belgeler uygulamada var.'); if (await ask({ title: `${l.length} belge geri alınsın mı?`, text: `"${Y.ad}" klasöründe uygulamada olmayan ${l.length} PDF var.`, ok: 'Geri al' })) await al(l); }),
    cloud.configured && is('cloud', 'Google Drive\'dan', cloud.signedIn ? n ? `Drive\'da olup telefonda olmayan ${n} belge` : 'Drive\'daki bütün belgeler telefonda var' : 'Google hesabınla giriş yap', () => cloud.signedIn ? n ? A.uzakAl() : toast('Drive\'daki bütün belgeler telefonda var.') : A.giris()),
    is('files', 'Dosya seçerek', 'İndirilenler ya da başka bir klasördeki PDF\'ler', A.dosyaAc), B.cop.length > 0 && is('trash-2', 'Son silinenler', `${B.cop.length} belge`, cop));
}

// ---------- Son silinenler ----------
export function cop() {
  const y = yaprak({ baslik: 'Son silinenler', cls: 'uzun' }), ic = y.el.querySelector('.yic'), kapak = b => { const u = resim(b); return h('span.kapak' + (u ? '' : '.bos'), {}, u ? h('img', { src: u, alt: '' }) : icon(b.kilit ? 'lock' : 'file-text', 24)); };
  const hepsi = async () => { if (await ask({ title: 'Son silinenler boşaltılsın mı?', text: `${B.cop.length} belge bu telefondan kalıcı olarak silinir. Klasörünün ya da Drive\'ının içindeki kopyalar kalır.`, ok: 'Boşalt', danger: true })) { await kaliciSil(B.cop.map(b => b.id)); ciz(); } };
  const ciz = () => ic.replaceChildren(...B.cop.length ? [h('p.not', {}, `Sildiğin belgeler ${COP_GUN} gün burada durur, sonra kalıcı olarak silinir.`), ...B.cop.map(b => h('div.satir.copb', {}, kapak(b), h('span', {}, h('b', {}, b.ad), h('small', {}, `${copKalan(b)} gün kaldı · ${fmtSize(b.boy)}`)), h('button.btn.sm', { type: 'button', 'aria-label': `${b.ad} geri al`, onclick: async () => { await copten([b.id]); toast(`"${b.ad}" geri geldi.`); ciz(); } }, 'Geri al'))),
    h('div.copalt', {}, h('button.btn', { type: 'button', onclick: async () => { const n = B.cop.length; await copten(B.cop.map(b => b.id)); toast(`${n} belge geri geldi.`); y.kapat(); } }, 'Hepsini geri al'), h('button.btn.duz', { type: 'button', onclick: hepsi }, 'Boşalt'))] : [h('div.bosluk', {}, h('i', {}, icon('trash-2', 32)), h('b', {}, 'Son silinenler boş'), h('p', {}, `Sildiğin belgeler ${COP_GUN} gün burada durur.`))]);
  ciz();
}

// ---------- Ayarlar'daki satırlar ve ana sayfadaki kart ----------
const DR = [['tara', 'Taradıklarım'], ['hepsi', 'Bütün belgeler'], ['yok', 'Yüklenmesin']], drive = () => localStorage.driveOto === '0' ? 'yok' : localStorage.driveHepsi === '1' ? 'hepsi' : 'tara';
export const driveHepsi = () => drive() === 'hepsi';
function driveSec() { const v = drive(), y = yaprak({ baslik: 'Google Drive\'a kendiliğinden yükle' }, DR.map(([d, ad]) => satir(d === v ? 'check' : 'circle', ad, { tara: 'Yeni taramalar', hepsi: 'Taradıkların, açtıkların ve düzenlediklerin', yok: 'Yalnızca sen gönderince' }[d], () => { localStorage.driveOto = d === 'yok' ? '0' : '1'; localStorage.driveHepsi = d === 'hepsi' ? '1' : '0'; y.kapat(); yenile(); if (d === 'hepsi') A.bosalt(); }, d === v ? 'secili' : ''))); }
const klasorAlt = () => { if (!Y.ad) return 'Kapalı. Uygulama silinse de kopya telefonunda kalır'; const n = bekleyen().length; return Y.hata || (Y.izin !== 'granted' ? `"${Y.ad}": ${n ? n + ' belge bekliyor, ' : ''}izin için dokun` : Y.is || n ? `"${Y.ad}" klasörüne kopyalanıyor, ${n} belge kaldı` : `"${Y.ad}" klasörü, hepsi kopyalandı`); };
function klasorSatiri() { if (!Y.ad || Y.hata) return sec(); if (Y.izin !== 'granted') return izinAl(); const y = yaprak({ baslik: `"${Y.ad}" klasörü` }, h('p.not', {}, 'Belgelerin bu klasöre de kopyalanır. Dosyalar uygulamasından açabilirsin.'), satir('folder-input', 'Başka klasör seç', null, () => { y.kapat(); sec(); }), satir('x', 'Kopyalamayı kapat', 'Klasördeki dosyalar silinmez', async () => { y.kapat(); await birak(); })); }
export function ayar() {
  return [klasorlu && satir('folder-down', 'Telefondaki klasöre kopyala', klasorAlt(), klasorSatiri), cloud.configured && (cloud.known ? satir('cloud-upload', 'Google Drive\'a yükle', DR.find(x => x[0] === drive())[1], driveSec) : satir('cloud', 'Google Drive\'a yedekle', 'Google hesabınla giriş yap', () => A.giris())),
    satir('history', 'Yedekten geri al', 'Klasörden ya da Drive\'dan', geriAl), satir('trash-2', 'Son silinenler', B.cop.length ? `${B.cop.length} belge, ${COP_GUN} gün saklanır` : 'Boş', cop),
    h('div.satir', {}, icon('shield-check', 22), h('span', {}, h('b', {}, 'Kalıcı saklama'), h('small', {}, Y.kalici === false ? 'Kapalı. MarsPDF\'i uygulama olarak yükleyince tarayıcı bu izni verir' : 'Açık. Telefonda yer azalsa da tarayıcı belgelerini silmez')))];
}
export function kart() { // ana sayfa: ikinci kopyası olmayan belgeler için bir kez; izin beklerken kısa hatırlatma
  const b = (cls, ad, fn) => h('button.btn.sm' + cls, { type: 'button', onclick: fn }, ad), kutu = (bas, alt, ...d) => h('section.kurk', {}, icon('shield-check', 30), h('div', {}, h('b', {}, bas), h('small', {}, alt), h('div.row', {}, d)));
  if (el && (Y.izin !== 'granted' || Y.hata)) { const n = bekleyen().length; return n ? kutu(`${n} belgenin kopyası bekliyor`, Y.hata || `"${Y.ad}" klasörüne yazmak için telefon izin istiyor.`, b('.primary', Y.hata ? 'Klasör seç' : 'Kopyala', Y.hata ? sec : izinAl)) : null; }
  if (cloud.known && drive() === 'tara' && localStorage.driveHepsi == null && B.belge.some(x => !x.bulut && x.tur !== 'tarama')) return kutu('Açtığın belgeler de yedeklensin mi?', 'Şimdi yalnızca taradıkların Google Drive\'ına yükleniyor. Telefonun bozulsa da belgelerin Drive\'da kalır.', b('.primary', 'Evet, hepsi', () => { localStorage.driveHepsi = '1'; yenile(); A.bosalt(); }), b('.duz', 'Yalnızca taramalar', () => { localStorage.driveHepsi = '0'; yenile(); }));
  if (el || !B.belge.length || localStorage.yedGec === '1' || cloud.known && drive() !== 'yok' || !klasorlu && !cloud.configured) return null;
  return kutu('Belgelerinin ikinci kopyası olsun', 'Şimdi yalnızca bu uygulamanın içindeler. Tarayıcının verileri temizlenirse silinirler.', klasorlu && b('.primary', 'Klasör seç', sec), cloud.configured && b(klasorlu ? '' : '.primary', 'Google Drive', () => A.giris()), b('.duz', 'Şimdi değil', () => { localStorage.yedGec = '1'; yenile(); }));
}
