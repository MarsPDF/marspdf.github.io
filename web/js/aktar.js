// QR kodla aktarmanın ekrandaki yüzü (altyapısı kopru.js): ilerleme çubuğu, bilgisayardaki "Telefonu bağla" penceresi, telefondan gelen belge ve "Telefona gönder". Telefonun ekranları telaktar.js'te
import { $, h, icon, iconBtn, ask, toast, kapaDug, native, tel } from './ui.js';
import { K, hat, bagli, uyanik, basla, gonder, karekod, kaldir, temizle, tazele, iste, yeniKimlik } from './kopru.js';
import { erisim } from './depo.js';

export const al = (k, v) => { try { return JSON.parse(localStorage[k]) ?? v; } catch { return v; } };
const cubuklar = new Map();
export function ilerleme(id, yazi, oran, dur) { // altta duran ilerleme çubuğu; yazi null ise kalkar. Çok kısa süren işlerde hiç görünmez
  let c = cubuklar.get(id); if (yazi == null) { if (c) { clearTimeout(c.t); c.el.remove(); cubuklar.delete(id); } return; }
  if (!c) { const s = h('span'), d = h('i'), el = h('div.toast.ilr', { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100 }, s, dur && h('button', { type: 'button', onclick: () => { ilerleme(id, null); dur(); } }, 'Durdur'), kapaDug(() => el.remove()), h('div.ilc', {}, d)); c = { el, s, d, t: setTimeout(() => { if (cubuklar.has(id)) $('#toasts').append(el); }, 400) }; cubuklar.set(id, c); }
  const y = Math.max(0, Math.min(100, Math.round((oran || 0) * 100))); c.s.textContent = yazi; c.d.style.width = Math.max(3, y) + '%'; c.el.setAttribute('aria-valuenow', y); c.el.setAttribute('aria-label', yazi);
}
export const zaman = t => { if (!t) return ''; const d = new Date(t), b = new Date(); b.setHours(0, 0, 0, 0); const s = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }); return t >= +b ? 'bugün ' + s : t >= b - 864e5 ? 'dün ' + s : d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }); };
export const gunluk = () => setTimeout(() => temizle().catch(e => console.warn('temizlik', e.message)), 90000); // iki aydan eski, alınmamış belgeler

// ---------- bilgisayar ----------
let A, acik = null; // acik: "Telefonu bağla" penceresi
export async function kur(a) { // a: main.js'in verdiği işler
  A = a; K.geldi = geldi; K.degisti = () => { acik?.ciz(); A.yenile(); }; K.ulasti = (id, es) => toast(`${es.ad} belgeyi aldı.`); K.kaldirildi = es => toast(`${es.ad} bu bilgisayarı listesinden çıkardı.`);
  K.durum = d => { if (d.hata) return toast(d.hata === 'eksik' ? `"${d.ad}" eksik geldi. Telefonundan yeniden gönder.` : `"${d.ad}" alınmadı: ${d.hata}`, { error: true, ms: 12000 }); ilerleme(d.id, d.bitti ? null : `Telefonundan geliyor: ${d.ad}`, d.oran); };
  K.ad = (await native.system('state').catch(() => ({}))).ad || 'Bilgisayar'; basla(); addEventListener('online', tazele); gunluk(); setInterval(gunluk, 864e5);
}
export function ozet() { // ana sayfadaki kartın kısa satırı; aynı telefon iki kez eşleşmişse adı bir kez yazılır, ikiden çoksa yalnızca sayısı
  const b = K.es.filter(bagli), l = b.length ? b : K.es, ad = [...new Set(l.map(e => e.ad))]; if (ad.length > 2) return b.length ? `${l.length} telefon bağlı` : `${l.length} telefon kayıtlı`;
  return ad.length ? (b.length ? 'Bağlı: ' : 'Kayıtlı: ') + ad.join(', ') : '';
}
export const telefonlar = () => K.es, bagliMi = () => K.es.some(bagli), geldiMi = f => al('kopruBoy', []).some(([boy, z]) => boy === +f.size && Date.now() - z < 864e5); // telefon hem QR hem Drive ile gönderiyorsa aynı belge ikinci kez haber verilmez
async function geldi({ id, ad, bytes, es, onceki }) { // telefondan gelen belge önce diske yazılır, sonra gösterilir
  const ist = /^marspdf-(imza|sayfa)-(\w{12})\.(png|pdf)$/.exec(ad); if (ist) { es.son = Date.now(); if (beklenen?.id === ist[2]) return void beklenen.al(bytes); ad = ist[1] === 'imza' ? 'Telefondan imza.png' : 'Telefondan sayfa.pdf'; } // istenen imza ya da sayfa açık belgeye düşer; pencere kapatılmışsa öbür belgeler gibi kaydedilir
  const yer = al('kopruYer', []), e = onceki && yer.find(x => x[0] === onceki), r = await native.gelen(ad, bytes, e ? { yol: e[1], boy: e[2], zaman: e[3] } : null); localStorage.kopruYer = JSON.stringify([[id, r.path, r.boy, r.zaman], ...yer.filter(x => x !== e)].slice(0, 100)); es.son = Date.now(); localStorage.kopruBoy = JSON.stringify([[r.boy, Date.now()], ...al('kopruBoy', [])].slice(0, 60));
  setTimeout(() => r.yerine ? A.tazele(r.path, bytes) : goster(r));
}
const kisalt = s => { const l = s.split('\\'); return s.length > 52 && l.length > 4 ? [l[0], '…', ...l.slice(-2)].join('\\') : s; };
export async function klasorSec() { try { return await native.gelenYer('sec'); } catch (e) { toast(e.message, { error: true }); return null; } }
export function yerSatiri({ hepsi } = {}) { // "Gelenler şuraya kaydedilir: … Değiştir". hepsi: Ayarlar'da klasörü açma ve ilk hâline dönme de olsun
  const ad = h('b'), ek = h('button.link', { type: 'button', hidden: true, onclick: async () => bas(await native.gelenYer('asil')) }, 'Belgeler\\MarsPDF olsun'), bas = y => { if (!y) return; ad.textContent = kisalt(y.ad); ad.title = y.yol; ek.hidden = !hepsi || y.asil; };
  const el = h('div.yers', {}, icon('folder-open', 18), h('div', {}, 'Gelenler şuraya kaydedilir: ', ad, ' ', h('button.link', { type: 'button', onclick: async () => bas(await klasorSec()) }, 'Değiştir'), ' ', hepsi && h('button.link', { type: 'button', onclick: () => native.gelenYer('ac').catch(e => toast(e.message, { error: true })) }, 'Klasörü aç'), ' ', ek)); native.gelenYer('durum').then(bas).catch(() => el.remove()); return el;
}
async function tasi(r) { // gelmiş belgeyi başka yere koyma; vazgeçilirse yerinde kalır
  let y; try { y = await native.gelenYer('tasi', r.path); } catch (e) { toast(e.message, { error: true }); } if (!y || y.path === r.path) return r;
  localStorage.kopruYer = JSON.stringify(al('kopruYer', []).map(x => x[1] === r.path ? [x[0], y.path, y.boy, y.zaman] : x)); await A.tasindi(r.path, y.path); return { ...r, ...y, yedek: false };
}
const yanlar = r => [['Klasörde göster', () => native.showPath(r.path)], ['Taşı', async () => { const y = await tasi(r); if (y !== r) toast(`Taşındı: ${kisalt(y.yer)}`, { actions: yanlar(y), ms: 9000 }); }]];
let sira = Promise.resolve(); // birkaç belge birden gelirse "Nereye kaydedilsin?" pencereleri üst üste binmesin
const goster = r => sira = sira.then(() => goster1(r)).catch(console.error);
async function goster1(r) {
  native.notify('MarsPDF', `Telefonundan geldi: ${r.name}`); if (acik) acik.kapat(); if (r.sor) r = await tasi(r); const pdf = /\.pdf$/i.test(r.name), pencere = $('dialog[open]:not(.bagla)');
  if (r.yedek) toast(`Seçtiğin klasöre ulaşılamadı. ${r.name} şuraya kaydedildi: ${r.yer}`, { error: true, ms: 30000, actions: [['Klasör seç', klasorSec], ['Klasörde göster', () => native.showPath(r.path)]] });
  if (pdf && !A.belgeAcik() && !pencere) { await A.ac(r.path); return r.yedek || toast(`Telefonundan geldi. Kaydedildiği yer: ${kisalt(r.yer)}`, { actions: yanlar(r), ms: 9000 }); }
  if (!r.yedek) toast(`Telefonundan geldi: ${r.name}`, { ms: 20000, actions: [pdf ? ['Aç', () => A.ac(r.path)] : A.cevrilir(r.name) && ['PDF yap', () => A.cevir(r)], ...yanlar(r)].filter(Boolean) });
}
const satirlar = () => K.es.map(es => h('div.es', {}, icon('smartphone', 22), h('span', {}, h('b', {}, es.ad), h('small', {}, bagli(es) ? 'Şu an doğrudan bağlı' : 'Kayıtlı. Telefonda MarsPDF açılınca belgeler gelir.')), bagli(es) && h('i.yesil', { title: 'Şu an bağlı' }), iconBtn('trash-2', `${es.ad} bağlantısını kaldır`, async () => { if (await ask({ title: 'Telefon kaldırılsın mı?', text: `"${es.ad}" artık bu bilgisayara belge gönderemez. Yeniden bağlamak için kodu okutman yeterli.`, ok: 'Kaldır', danger: true })) { await kaldir(es); acik?.ciz(); } })));
export async function pencere({ sonra } = {}) { // sonra(eş): telefon bağlanınca yapılacak iş (gönderilmeyi bekleyen belge gibi)
  if (acik) return; const kare = h('div.kodk', {}, h('i.spin')), sag = h('div'), durum = h('p.kodd', { role: 'status' }), liste = h('div.esler'), kok = h('div.baglak', {}, h('div.baglau', {}, kare, sag), durum, !sonra && yerSatiri(), liste); let kod = null, bitti = false, api = null, gec = false;
  const adim = l => sag.replaceChildren(h('ol', {}, l.map(x => h('li', {}, x)))), ciz = () => { const l = satirlar(); liste.replaceChildren(...(l.length ? [h('h3', {}, 'Bağlı telefonlar'), ...l] : [])); };
  const hal = () => { // kodun altındaki yazı: bu ağdan Google'a ulaşılıyor mu
    if (bitti) return; const kapali = navigator.onLine && !erisim.a && !erisim.b && (gec || erisim.a === false && erisim.b === false); kare.classList.toggle('kapali', kapali || !navigator.onLine); if (durum.dataset.kapali && kapali) return; durum.dataset.kapali = kapali ? 1 : '';
    durum.replaceChildren(...!navigator.onLine ? ['İnternet bağlantısı yok. Bağlanınca kod çalışır.'] : kapali ? [h('b', {}, 'Bu ağ telefonla bağlantıyı engelliyor.'), ' Kod başka bir ağda çalışır. Bu ağda da çalışması için ağı yöneten kişiden firestore.googleapis.com adresine izin vermesini isteyebilirsin. ', h('button.link', { type: 'button', onclick: () => { gec = false; durum.dataset.kapali = ''; durum.replaceChildren('Yeniden deneniyor…'); kod?.tazele(); setTimeout(() => { gec = true; hal(); }, 8000); } }, 'Yeniden dene')] : [erisim.a || erisim.b ? 'Telefon bekleniyor. Google hesabı ve aynı Wi-Fi gerekmez.' : 'Bağlantı hazırlanıyor…']);
  };
  const yeni = async () => {
    adim(sonra ? ['Telefonunun kamerasını bu koda tut.', 'Çıkan bağlantıya dokun.', 'Belge telefonuna gider.'] : ['Telefonunun kamerasını bu koda tut.', 'Çıkan bağlantıya dokun, MarsPDF telefonunda açılsın.', 'Belgeyi telefonundan "Bilgisayara gönder" ile yolla, burada açılır.']); hal();
    const { drawCode } = await import('./ekle.js'); kod?.kapat(); kod = await karekod(es => { bitti = true; ciz(); kare.replaceChildren(h('i.tamam', {}, icon('circle-check', 72))); sag.replaceChildren(h('b.bas', {}, `${es.ad} bağlandı`), h('p', {}, sonra ? 'Belge gönderiliyor.' : 'Şimdi telefonunda "Kâğıt tara ve gönder"i ya da bir dosyayı seç. Gönderdiğin belge burada açılır.'), h('p.muted', {}, 'Bundan sonra kodu yeniden okutman gerekmez.')); durum.replaceChildren(); if (sonra) { const f = sonra; sonra = null; setTimeout(() => { api?.close(); f(es); }, 900); } });
    if (!api?.el.isConnected && api) return kod.kapat(); const c = await drawCode({ k: 'yazi', yazi: kod.url }); if (!bitti) kare.replaceChildren(h('img.qr', { src: c.toDataURL(), alt: 'QR kod' }));
  };
  acik = { ciz, kapat: () => api?.close() }; ciz(); const p = ask({ title: sonra ? 'Telefona gönder' : 'Telefonu bağla', cls: 'bagla', body: kok, cancel: null, ok: 'Kapat', onopen: a => { api = a; yeni().catch(e => { console.error(e); durum.textContent = 'QR kod hazırlanamadı: ' + e.message; }); } }); addEventListener('online', hal); addEventListener('offline', hal); erisim.degisti = hal; const zam = setTimeout(() => { gec = true; hal(); }, 15000); // yanıt da ret de gelmiyorsa
  await p; removeEventListener('online', hal); removeEventListener('offline', hal); erisim.degisti = () => {}; clearTimeout(zam); acik = null; kod?.kapat(); A.yenile();
}
let beklenen = null;
export async function telefondan(is, yerlestir) { // is: 'imza' | 'sayfa'. Telefonda imza ya da kamera ekranını açtırır, gelen imzayı ya da sayfaları yerlestir(baytlar) belgeye koyar
  if (acik || beklenen) return; const id = yeniKimlik().slice(0, 12), imza = is === 'imza', kare = h('div.kodk', {}, h('i.spin')), sag = h('div'), durum = h('p.kodd', { role: 'status' }), kok = h('div.baglak', {}, h('div.baglau', {}, kare, sag), durum); let api = null, kod = null, gelen = null, yolda = false;
  const soyle = es => iste(es, { is, id }).catch(e => { console.warn(e); durum.textContent = 'Telefona ulaşılamadı. Kodu telefonunla okut.'; }), hazir = () => K.es.some(uyanik), yaz = () => { if (yolda) return; sag.replaceChildren(h('ol', {}, (K.es.length ? [hazir() ? 'Telefonuna bak: ekran açıldı.' : 'Telefonunda MarsPDF\'i aç ya da bu kodu telefonunun kamerasıyla okut.', imza ? 'İmzanı parmağınla at.' : 'Sayfanın fotoğrafını çek, "Kaydet"e dokun.', imza ? '"Bilgisayara gönder"e dokun.' : 'Sayfa bu belgeye eklenir.'] : ['Telefonunun kamerasını bu koda tut, çıkan bağlantıya dokun.', imza ? 'Açılan ekranda imzanı parmağınla at.' : 'Açılan kamerayla sayfanın fotoğrafını çek.', imza ? 'İmza açık belgeye düşer.' : 'Kaydedince sayfa bu belgeye eklenir.']).map(x => h('li', {}, x)))); };
  yaz(); beklenen = { id, al: b => { gelen = b; api?.close(); } }; const eski = K.degisti; K.degisti = () => { eski(); yaz(); }; for (const es of K.es) soyle(es); const ilgi = setInterval(yaz, 2000);
  const p = ask({ title: imza ? 'Telefondan imzala' : 'Telefondan sayfa ekle', cls: 'bagla', body: kok, cancel: null, ok: 'Vazgeç', onopen: async a => { api = a; try { const { drawCode } = await import('./ekle.js'); kod = await karekod(es => { yolda = true; kare.replaceChildren(h('i.tamam', {}, icon('circle-check', 72))); sag.replaceChildren(h('b.bas', {}, `${es.ad} bağlandı`), h('p', {}, imza ? 'İmza ekranı telefonunda açılıyor. İmzanı atıp gönder.' : 'Kamera telefonunda açılıyor. Sayfanın fotoğrafını çekip kaydet.')); setTimeout(() => soyle(es), 700); }); if (!api.el.isConnected) return kod.kapat(); const c = await drawCode({ k: 'yazi', yazi: kod.url }); if (!yolda) kare.replaceChildren(h('img.qr', { src: c.toDataURL(), alt: 'QR kod' })); } catch (e) { console.error(e); durum.textContent = 'QR kod hazırlanamadı: ' + e.message; } } });
  await p; clearInterval(ilgi); K.degisti = eski; beklenen = null; kod?.kapat(); if (gelen) return yerlestir(gelen); for (const es of K.es) iste(es, { is: 'iptal', id }).catch(() => {});
}
export async function telefona(ad, icerik) { // açık belgeyi telefona yollar; icerik(): belgenin baytları
  const yolla = async es => {
    const id = crypto.randomUUID(); let dur = false; try { const bytes = await icerik(); if (!bytes) return; const yol = await gonder(es, { ad, bytes }, { ilerle: o => ilerleme(id, 'Telefonuna gidiyor: ' + ad, o, () => { dur = true; }), dur: () => dur }); toast(yol === 'dogrudan' ? `${es.ad} belgeyi aldı.` : 'Gönderildi. Telefonunda MarsPDF\'i açınca belgelerinde olacak.', { ms: 8000 }); }
    catch (e) { if (!e.vazgec) { console.error(e); toast('Gönderilemedi: ' + e.message, { error: true, ms: 12000 }); } } finally { ilerleme(id, null); }
  };
  if (!K.es.length) return pencere({ sonra: yolla }); if (K.es.length === 1) return yolla(K.es[0]);
  const r = await ask({ title: 'Hangi telefona?', fields: [{ key: 'k', type: 'cards', label: '', options: K.es.map(e => [e.id, e.ad, bagli(e) ? 'Şu an bağlı' : e.zaman && `Bağlandığı gün: ${zaman(e.zaman)}`, 'smartphone']) }], ok: 'Gönder', extra: [['yeni', 'Başka telefon bağla']] }); if (!r) return; if (r.button === 'yeni') return pencere({ sonra: yolla }); yolla(K.es.find(e => e.id === r.k));
}
