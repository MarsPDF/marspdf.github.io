// Telefonda bilgisayara bağlanma ve belge gönderme ekranları (altyapısı kopru.js). Gönderilecek belgeler listede bekler; uygulama kapansa da internet kesilse de kaldığı yerden sürer.
// Belgenin pc alanı: { id: aktarma kimliği, es: hangi bilgisayar, d: 'sira' | 'depo' | 'tamam' | 'hata', onceki: bilgisayardaki eski hâli }
import { $, h, icon, iconBtn, ask, toast, busy, yaprak, satir, pickFiles, pdfName } from './ui.js';
import { K, hat, bagli, uyanik as acikMi, basla, dur, tazele, gonder, esles, kodMu, kaldir, geriAl, yeniKimlik } from './kopru.js';
import { ilerleme, gunluk } from './aktar.js';
import { cloud } from './cloud.js';
import { WEB_URL } from './config.js';
import * as L from './belgelik.js';

let A, calisiyor = false, gizli = null, gizZaman = 0, tek = null, son = 0, istenen = null, bagYaprak = null, imzaPen = null; const oran = new Map(), bekle = ms => new Promise(r => setTimeout(r, ms)), esi = id => K.es.find(e => e.id === id);
export const pcler = () => K.es, bagliMi = () => K.es.some(acikMi), oto = () => localStorage.pcKendi === '1' && K.es.length > 0; // kapalı gelir: kullanıcı açmadıkça tarama yalnızca "Bilgisayara gönder"le gider

export async function kur(a) {
  A = a; delete localStorage.pcOto; Object.assign(K, { geldi, ulasti, istek, degisti: () => A.yenile(), kaldirildi: es => toast(`${es.ad} bu telefonu listesinden çıkardı.`), durum: d => { if (d.hata) return toast(`"${d.ad}" eksik geldi. Bilgisayarından yeniden gönder.`, { error: true }); ilerleme(d.id, d.bitti ? null : `Bilgisayarından geliyor: ${d.ad}`, d.oran); } }); K.ad = await cihaz();
  document.addEventListener('visibilitychange', () => { clearTimeout(gizli); if (document.hidden) { gizZaman = Date.now(); gizli = setTimeout(() => { if (!calisiyor) dur(); }, 20000); } else if (K.es.length) { if (Date.now() - gizZaman > 30000) tazele(); basla(); sira(); } });
  const agDegisti = () => { if (!K.es.length || document.hidden) return; tazele(); basla(); sira(); }; addEventListener('online', agDegisti); let ag = navigator.connection?.type; navigator.connection?.addEventListener?.('change', () => { const y = navigator.connection.type; if (y !== ag && y !== 'none') setTimeout(agDegisti, 1200); ag = y; }); if (K.es.length) { basla(); sira(); } gunluk();
}
async function cihaz() { const u = navigator.userAgent; if (/iPhone|iPod/.test(u)) return 'iPhone'; if (/iPad|Macintosh/.test(u)) return 'iPad'; const m = await (navigator.userAgentData?.getHighEntropyValues?.(['model']) || Promise.resolve({})).then(x => x.model, () => ''); return m ? `Android telefon (${m})` : 'Android telefon'; }

// ---------- bağlanma ----------
export async function bagla(s, { sessiz } = {}) { // s: karekoddaki sayı -> bağlanan bilgisayar ya da null
  if (!navigator.onLine) { toast('Bağlanmak için internet gerekiyor. Telefonun çevrimdışı görünüyor.', { error: true }); return null; } const b = busy('Bilgisayara bağlanılıyor…'), eski = new Map(K.es.map(e => [e.id, e.yol])); let es;
  try { es = await esles(s); } catch (e) { console.warn(e); toast(e.message, { error: true, ms: 14000, action: 'Kodu okut', onaction: () => okut() }); return null; } finally { b.done(); }
  basla(); A.yenile(); if (eski.has(es.id) && eski.get(es.id) !== es.yol) { const l = L.B.belge.filter(b => b.pc?.es === es.id && b.pc.d === 'depo'); if (l.length) sirala(es, l); } // bilgisayar artık öteki adresi dinliyor, bekleyenler oradan yeniden gider
  if (!sessiz) baglandi(es); return es;
}
const otoSatir = () => { const alt = h('small'), e = h('button.satir', { type: 'button', role: 'switch', onclick: () => { localStorage.pcKendi = oto() ? '0' : '1'; yaz(); A.yenile(); } }, icon('monitor-up', 22), h('span', {}, h('b', {}, 'Taradıklarım kendiliğinden gitsin'), alt), h('i.anahtar')), yaz = () => { e.setAttribute('aria-checked', oto()); alt.textContent = oto() ? 'Kaydettiğin her tarama bilgisayarında açılır' : 'Kapalı. Yalnızca senin gönderdiklerin gider.'; }; yaz(); return e; };
const isler = (es, kapat) => { const is = (ic, ad, alt, fn, cls) => satir(ic, ad, alt, () => { kapat(); fn(); }, cls); return [is('camera', 'Kâğıt tara ve gönder', 'Kaydedince bilgisayarında açılır', () => { tek = es.id; A.tara({ camera: true }); }), is('file-up', 'Telefondan dosya gönder', 'PDF, resim, Word, Excel ve diğerleri', () => dosyaGonder(es)), L.B.belge.length > 0 && is('files', 'MarsPDF\'teki belgelerden gönder', null, () => secGonder(es))]; };
function baglandi(es) { const y = bagYaprak = yaprak({ bas: h('div.bagbas', {}, icon('circle-check', 36), h('div', {}, h('h2', {}, `${es.ad} bağlandı`), h('small', {}, 'Bundan sonra kod okutman gerekmez.'))) }, ...isler(es, () => y.kapat()).filter(Boolean), h('hr'), otoSatir()); }
export function bilgisayar(es) { // bağlı bilgisayarın sayfası
  if (!es) { if (!K.es.length) return okut(); if (K.es.length > 1) { const y = yaprak({ baslik: 'Bilgisayarların' }, K.es.map(e => satir('monitor', e.ad, hal(e), () => { y.kapat(); bilgisayar(e); })), satir('scan-qr-code', 'Başka bilgisayar bağla', null, () => { y.kapat(); okut(); })); return; } es = K.es[0]; }
  const y = yaprak({ bas: h('div.bagbas', {}, icon('monitor', 32), h('div', {}, h('h2', {}, es.ad), h('small', {}, hal(es)))) }, ...isler(es, () => y.kapat()).filter(Boolean), h('hr'), otoSatir(), satir('scan-qr-code', 'Başka bilgisayar bağla', null, () => { y.kapat(); okut(); }), satir('trash-2', 'Bağlantıyı kaldır', 'Belgelerin silinmez', async () => { y.kapat(); if (await ask({ title: 'Bağlantı kaldırılsın mı?', text: `Bu telefon "${es.ad}" bilgisayarına artık belge göndermez. Yeniden bağlamak için kodu okutman yeterli.`, ok: 'Kaldır', danger: true })) { await kaldir(es); for (const b of L.B.belge.filter(b => b.pc?.es === es.id && b.pc.d !== 'tamam')) await L.degis(b.id, { pc: null }); toast('Bağlantı kaldırıldı.'); } }, 'danger'));
}
const hal = es => bagli(es) ? 'Şu an bağlı' : acikMi(es) ? 'Açık, belgeler hemen gider' : 'QR kodla bağlandı. Kapalıysa belgeler açılınca iner.';
export function ayar() { // Ayarlar'daki satırlar
  return [...K.es.map(es => satir('monitor', es.ad, bagli(es) ? 'Şu an bağlı' : acikMi(es) ? 'Şu an açık' : 'QR kodla bağlandı', () => bilgisayar(es))), satir('scan-qr-code', K.es.length ? 'Başka bilgisayar bağla' : 'Bilgisayara bağlan', K.es.length ? null : 'QR kod okut, Google hesabı gerekmez', () => okut()), K.es.length > 0 && otoSatir()];
}

// ---------- karekod okuma ----------
async function kodOkur() { // telefonun kendi okuyucusu, yoksa (iPhone) jsQR -> görüntüdeki yazı
  try { if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('qr_code')) { const d = new BarcodeDetector({ formats: ['qr_code'] }); return async v => (await d.detect(v))[0]?.rawValue || null; } } catch (e) { console.warn(e); }
  const { oku } = await import('../vendor/qroku.js'), c = h('canvas'), x = c.getContext('2d', { willReadFrequently: true }); return async v => { const W = v.videoWidth, H = v.videoHeight, k = Math.min(1, 900 / Math.max(W, H)); c.width = W * k; c.height = H * k; x.drawImage(v, 0, 0, c.width, c.height); return oku(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height); };
}
const okuyucu = () => new Promise(ok => { // -> bağlantı kodu ya da null
  let akis = null, bitti = false, sonuc = null; const NASIL = 'Bilgisayarında MarsPDF\'i aç, "Telefonu bağla"ya tıkla. Çıkan kodu çerçevenin içine al.', v = h('video', { playsInline: true, muted: true, autoplay: true }), not = h('p', { role: 'status' }, NASIL), d = h('dialog.okuyucu', { 'aria-label': 'QR kod okut' }, v, h('div.okust', {}, iconBtn('x', 'Kapat', () => d.close()), h('b', {}, 'QR kod okut')), h('i.okc'), not); d.querySelector('.ibtn').replaceChildren(icon('x', 24));
  const kes = () => akis?.getTracks().forEach(t => t.stop()); d.addEventListener('close', () => { bitti = true; kes(); d.remove(); ok(sonuc); }); document.body.append(d); d.showModal();
  (async () => {
    try { akis = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, ...(localStorage.kamAna ? { deviceId: { ideal: localStorage.kamAna } } : {}), width: { ideal: 1280 }, height: { ideal: 720 } } }); } catch (e) { console.warn(e); d.classList.add('yok'); not.textContent = `${/NotAllowed|Permission/i.test(e.name) ? 'Kamera izni kapalı.' : 'Kamera açılamadı.'} Telefonunun kendi kamerasını koda tutup çıkan bağlantıya dokunman da yeterli.`; return; }
    if (bitti) return kes(); v.srcObject = akis; await v.play().catch(() => {}); const bul = await kodOkur(); let yanlis = 0;
    while (!bitti) { await bekle(160); if (!v.videoWidth || document.hidden) continue; const m = await bul(v).catch(e => { console.warn(e); return null; }); if (bitti) return; if (!m) { if (yanlis && Date.now() - yanlis > 3000) { yanlis = 0; not.textContent = NASIL; } continue; } const s = kodMu(m); if (s) { sonuc = s; navigator.vibrate?.(30); d.close(); return; } yanlis = Date.now(); not.textContent = m.startsWith(WEB_URL) ? 'Bu kod yalnızca uygulamayı açar. Bilgisayardaki programda "Telefonu bağla"ya tıklayınca çıkan kodu okut.' : 'Bu, MarsPDF\'in bağlantı kodu değil. ' + NASIL; }
  })();
});
export async function okut(o) { const s = await okuyucu(); return s ? bagla(s, o) : null; }
export async function kameradan(s) { const es = await bagla(s, { sessiz: true }); if (es) toast(`${es.ad} bağlandı. Kaydedince "Bilgisayara gönder" seçeneği çıkar.`, { ms: 6000 }); return es; } // tarama ekranı açıkken görülen bağlantı kodu

// ---------- belge gönderme ----------
function hangi() { // -> bilgisayar | 'drive' | null; bağlı bir yer yoksa bağlanmayı önerir
  if (K.es.length) return hangiPc(); if (cloud.known) return 'drive';
  return new Promise(ok => { let s = null; const sec = v => () => { s = v; y.kapat(); }, y = yaprak({ baslik: 'Bilgisayarına nasıl gitsin?', kapaninca: async () => ok(s === 'okut' ? await okut({ sessiz: true }) : s === 'giris' ? (A.giris(), null) : null) }, satir('scan-qr-code', 'QR kod okut', 'Bilgisayarındaki MarsPDF\'te "Telefonu bağla"ya tıkla. Google hesabı gerekmez.', sec('okut')), cloud.configured && satir('cloud', 'Google ile giriş yap', 'İki cihazda aynı hesap açıksa belgelerin bilgisayarında da görünür', sec('giris'))); });
}
async function istek(es, { is, id }) { // bilgisayar imza ya da sayfa istedi: imza ekranı ya da kamera kendiliğinden açılır
  id = String(id); if (is === 'iptal') { if (imzaPen?.id === id) imzaPen.kapat(); if (istenen === id) istenen = null; return; } if (!/^\w{12}$/.test(id) || !['imza', 'sayfa'].includes(is) || localStorage.istekSon === id) return; localStorage.istekSon = id; bagYaprak?.kapat(); bagYaprak = null; navigator.vibrate?.(40);
  const basla2 = () => is === 'imza' ? imzala(es, id) : (tek = es.id, istenen = id, A.tara({ camera: true })); await bekle(250); if ($('dialog[open]') || A.taraniyor()) return void toast(is === 'imza' ? `${es.ad} imzanı bekliyor.` : `${es.ad} sayfa bekliyor.`, { ms: 30000, action: is === 'imza' ? 'İmzala' : 'Fotoğraf çek', onaction: basla2 }); basla2();
}
async function imzala(es, id) {
  const { imzaAl } = await import('./commands.js'), g = await imzaAl({ title: 'İmzanı at', text: `İmzan "${es.ad}" bilgisayarında açık olan belgeye konacak.`, ok: 'Bilgisayara gönder', onopen: a => { imzaPen = { id, kapat: () => a.close() }; } }); imzaPen = null; if (!g) return;
  const b = Uint8Array.from(atob(g.src.split(',')[1]), c => c.charCodeAt(0)), u = busy('İmza gönderiliyor…'); try { await gonder(es, { ad: `marspdf-imza-${id}.png`, bytes: b }); toast('İmzan bilgisayarındaki belgede.', { ms: 5000 }); } catch (e) { console.error(e); toast('İmza gönderilemedi: ' + e.message, { error: true, ms: 12000 }); } finally { u.done(); }
}
export async function pcye(l) { l = l.filter(Boolean); if (!l.length) return; const y = await hangi(); if (!y) return; if (y === 'drive') { for (const b of l) await A.drive(b); return; } await sirala(y, l); }
export async function sirala(es, l, ek) { for (const b of l) { if (b.pc?.d === 'depo') await geriAl(b.pc.id); await L.degis(b.id, { pc: { id: yeniKimlik(), es: es.id, d: 'sira', ...ek } }); } sira(); }
export function tarandi(b) { // tarama kaydedildi; b yoksa vazgeçildi. -> bilgisayara gidiyorsa true
  const es = esi(tek) || oto() && K.es[0], d = b?.pc?.d, ist = istenen; tek = istenen = null; if (!b) return false; if (ist && es) { sirala(es, [b], { istek: ist }); return true; } if (d === 'depo' || d === 'tamam' && es) { yenilendi(b); return true; } if (es) { sirala(es, [b]); return true; }
  if (d === 'tamam') L.degis(b.id, { pc: null }); return d === 'sira'; // bilgisayarda artık eski hâli var
}
export async function yenilendi(b) { // gönderilmiş taramanın yazısı tanındı ya da kendisi düzeltildi: bilgisayardaki kopya da yenilensin
  const p = b?.pc; if (!p || p.istek || !['depo', 'tamam'].includes(p.d) || !esi(p.es)) return; const geri = p.d === 'depo' && await geriAl(p.id); await L.degis(b.id, { pc: { id: yeniKimlik(), es: p.es, d: 'sira', onceki: geri ? p.onceki : p.id, sessiz: 1 } }); sira();
}
export async function duzenlendi(b) { if (b?.pc?.d === 'depo') return yenilendi(b); if (b?.pc?.d === 'tamam') await L.degis(b.id, { pc: null }); } // bilgisayarda artık eski hâli var
async function secGonder(es) { const s = await A.secici({ baslik: 'Hangi belgeler gitsin?', cok: true }); if (s === 'telefon') return dosyaGonder(es); if (s?.length) sirala(es, s); }
async function dosyaGonder(es) { dosyalar(await pickFiles({ multiple: true, telefondan: true }), es); }
export async function dosyalar(l, es) { if (!l.length || !(es ||= await hangiPc())) return; for (const f of l) await dosyaYolla(f, es); }
async function dosyaYolla(f, es) { // listede durmayan dosya: seçilen, çevrilen ya da başka uygulamadan gelen
  const id = yeniKimlik(), kilit = kilitle(); let durdu = false; try { const bytes = new Uint8Array(await f.arrayBuffer()), yol = await gonder(es, { id, ad: f.name, bytes }, { ilerle: o => ilerleme(id, `Bilgisayara gidiyor: ${f.name}`, o, () => { durdu = true; }), dur: () => durdu }); ilerleme(id, null); if (yol === 'dogrudan') toast(`Bilgisayarına ulaştı: ${f.name}`); else beklet(id, f.name, es); }
  catch (e) { ilerleme(id, null); if (!e.vazgec) { console.error(e); toast(`${f.name} gönderilemedi: ${e.message}`, { error: true, ms: 12000 }); } } finally { kilit(); }
}
const hangiPc = async () => K.es.length === 1 ? K.es[0] : !K.es.length ? okut({ sessiz: true }) : new Promise(ok => { let s = null; const y = yaprak({ baslik: 'Hangi bilgisayara?', kapaninca: () => ok(s) }, K.es.map(e => satir('monitor', e.ad, hal(e), () => { s = e; y.kapat(); }))); });
const beklenen = new Map(); function beklet(id, ad, es) { const x = { ad }; beklenen.set(id, x); const bak = () => { if (!beklenen.has(id)) return; if (acikMi(es)) return setTimeout(bak, 3000); x.t = toast(`Gönderildi: ${ad}. Bilgisayarında MarsPDF açılınca inecek.`, { ms: 7000 }); A.yenile(); }; setTimeout(bak, 5000); } // bilgisayar açıksa birkaç saniyede alır, o zaman yalnızca "ulaştı" denir
function kilitle() { let k = null, bitti = false; navigator.wakeLock?.request('screen').then(x => { if (bitti) x.release(); else k = x; }, () => {}); return () => { bitti = true; k?.release().catch(() => {}); }; } // gönderirken ekran kapanmasın
export async function sira() { // bekleyen belgeleri sırayla yollar
  if (calisiyor || !K.es.length) return; calisiyor = true; let kilit = null; try {
    for (;;) {
      const b = L.B.belge.filter(b => b.pc?.d === 'sira').sort((a, c) => a.zaman - c.zaman)[0]; if (!b) break; const { id, sessiz, onceki, istek: ist } = b.pc, es = esi(b.pc.es), yaz = v => L.bul(b.id)?.pc?.id === id && L.degis(b.id, { pc: v && { ...b.pc, ...v } }); if (!es) { await yaz(null); continue; } if (!navigator.onLine && !bagli(es)) break; kilit ||= kilitle(); let durdu = false; const oz = b.oz, ad = b.ad; oran.set(id, 0); A.yenile();
      try {
        const yol = await gonder(es, { id, ad: ist ? `marspdf-sayfa-${ist}.pdf` : pdfName(ad), bytes: await L.icerik(b.id), onceki }, { ilerle: o => { oran.set(id, o); if (!sessiz) ilerleme(id, `Bilgisayara gidiyor: ${ad}`, o, () => { durdu = true; }); if (Date.now() - son > 350) { son = Date.now(); A.yenile(); } }, dur: () => durdu || !L.bul(b.id) }); oran.delete(id); ilerleme(id, null);
        await yaz(ist && yol === 'dogrudan' ? null : { d: yol === 'dogrudan' ? 'tamam' : 'depo', sessiz: 0 }); if (!sessiz) { if (yol === 'dogrudan') toast(`Bilgisayarına ulaştı: ${ad}`); else beklet(id, ad, es); } const y = L.bul(b.id); if (y && y.oz !== oz) await yenilendi(y); // giderken değiştiyse son hâli de gitsin
      } catch (e) { oran.delete(id); ilerleme(id, null); if (e.vazgec) { await yaz(null); continue; } console.warn('gönderilemedi', e); if (e.offline || e.status >= 500 || e.status === 429) { if (!sessiz) toast('Şu an gönderilemedi. Bağlantı gelince kendiliğinden gidecek.', { ms: 6000 }); setTimeout(sira, 45000); break; } await yaz({ d: 'hata' }); toast(`${ad} gönderilemedi: ${e.message}`, { error: true, ms: 12000 }); }
    }
  } finally { calisiyor = false; kilit?.(); A.yenile(); if (document.hidden) gizli = setTimeout(dur, 15000); }
}
function ulasti(id, es, eski) { const b = L.B.belge.find(b => b.pc?.id === id), x = beklenen.get(id), ad = b?.ad || x?.ad; if (eski) { if (b) L.degis(b.id, { pc: { ...b.pc, d: 'hata' } }); return; } beklenen.delete(id); if (b) L.degis(b.id, { pc: { ...b.pc, d: 'tamam' } }); const yeni = x && (!x.t || x.t.isConnected); x?.t?.remove(); if (ad && (yeni || !b)) toast(`Bilgisayarına ulaştı: ${ad}`); }
async function geldi({ ad, bytes }) { const y = await L.ekle(ad, bytes, { yeni: 1 }); toast(`Bilgisayarından geldi: ${y.ad}`, { action: 'Aç', onaction: () => A.ac(y), ms: 15000 }); }
export function durum(b) { // listede belgenin altındaki kısa bilgi
  const p = b.pc; if (!p) return null; const o = oran.get(p.id); if (p.d === 'sira') return p.sessiz ? ['monitor-check', 'Bilgisayarında'] : ['monitor-up', o != null ? `Bilgisayara gidiyor, %${Math.round(o * 100)}` : navigator.onLine ? 'Bilgisayara gidecek' : 'İnternet gelince bilgisayara gidecek']; return p.d === 'depo' ? ['monitor-up', esi(p.es) && acikMi(esi(p.es)) ? 'Bilgisayarına iniyor' : 'Bilgisayarın açılınca inecek'] : p.d === 'tamam' ? ['monitor-check', 'Bilgisayarında'] : ['triangle-alert', 'Bilgisayara gönderilemedi'];
}
