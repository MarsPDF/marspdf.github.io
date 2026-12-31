// Google hesabı olmadan telefonla bilgisayar arasında belge taşır. Bilgisayardaki QR kodun içinde gizli bir sayı vardır; onu okutan telefonla bilgisayar eşleşir ve her çiftin kendi şifresi olur.
// İki cihaz birbirini görüyorsa (aynı Wi-Fi gibi) belge doğrudan gider (WebRTC). Görmüyorsa şifreli parçaları Google Firebase'e konur, karşı taraf alınca silinir, hiç alınmayan iki ay sonra temizlenir. Şifre hiçbir sunucuya gitmez.
// İki Google adresinden biri kullanılır (depo.js): yeni bağlantılar b'den kurulur, 0.6 sürümüyle kurulmuş olanlar a'dan sürer.
import { WEB_URL } from './config.js';
import { native } from './ui.js';
import { YOL, hafta, tekrar, bekle } from './depo.js';

const PC = !!native, BEN = PC ? 'p' : 't', OBUR = PC ? 't' : 'p', GIDEN = PC ? 'b' : 'a', GELEN = PC ? 'a' : 'b';
const GUN = 864e5, PARCA = 585 * 1024, AG = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
export const SINIR = 50 * 1048576; // doğrudan bağlantı yokken gidebilecek en büyük belge
const al = (k, v) => { try { return JSON.parse(localStorage[k]) ?? v; } catch { return v; } }, sakla = (k, v) => { localStorage[k] = JSON.stringify(v); };
const sure = (p, ms) => Promise.race([p, bekle(ms).then(() => null)]), vazgecti = () => Object.assign(new Error('Gönderme durduruldu.'), { vazgec: true });

// ---------- şifreleme ----------
const metin = new TextEncoder(), cozucu = new TextDecoder(), rast = n => crypto.getRandomValues(new Uint8Array(n)), hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
const kod = b => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); }, kodCoz = s => { const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < b.length; i++) b[i] = t.charCodeAt(i); return b; };
const adres64 = b => kod(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), adres64Coz = s => kodCoz(s.replace(/-/g, '+').replace(/_/g, '/'));
const sha = async b => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', b)));
async function turet(gizli) { // gizli sayıdan odanın adı ve şifre anahtarı; oda adından geriye dönülemez
  const g = await crypto.subtle.importKey('raw', gizli, 'HKDF', false, ['deriveBits', 'deriveKey']), o = i => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: metin.encode('marspdf ' + i) });
  return { oda: hex(new Uint8Array(await crypto.subtle.deriveBits(o('oda'), g, 128))), k: await crypto.subtle.deriveKey(o('anahtar'), g, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) };
}
async function kilitle(k, b, yer) { const iv = rast(12), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: metin.encode(yer) }, k, b)), o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); return kod(o); } // yer: parça başka yere taşınırsa açılmasın
async function coz(k, s, yer) { const b = kodCoz(s); return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: metin.encode(yer) }, k, b.subarray(12))); }
const kapa = (k, o, yer) => kilitle(k, metin.encode(JSON.stringify(o)), yer), ac = async (k, s, yer) => JSON.parse(cozucu.decode(await coz(k, s, yer)));

const birak = is => is.catch(e => console.warn('silinemedi', e.message)); // temizlik işi yarıda kalsa da aktarma sürer; kalanı haftalık temizlik alır

// ---------- eşler ----------
// K.geldi(belge): gelen belgeyi saklar, saklayamazsa hata verir. K.durum: ilerleme. K.ulasti: gönderilen belge karşıya geçti. K.degisti: bağlantı ya da liste değişti
export const K = { es: al('kopru', []), ad: PC ? 'Bilgisayar' : 'Telefon', acik: false, geldi: async () => { throw new Error('hazır değil'); }, durum() {}, ulasti() {}, degisti() {}, kaldirildi() {}, istek() {} };
export const kim = localStorage.kopruKim ||= hex(rast(16)); // bu cihazın değişmeyen adı: aynı telefon yeniden okutunca ikinci kez eklenmesin
const giden = al('kopruGiden', {}), gorulen = al('kopruGelen', []), hatlar = new Map(), suren = new Map(), yazEs = () => sakla('kopru', K.es);
export const hat = es => { let h = hatlar.get(es.id); if (!h) hatlar.set(es.id, h = new Hat(es)); return h; }, bagli = es => hat(es).bagli, uyanik = es => hat(es).uyanik, bekleyen = id => giden[id] || null;
function ekle(es) { const e = K.es.find(x => x.id === es.id); if (e) { if (e.yol !== es.yol) hatlar.get(e.id)?.kapat(); Object.assign(e, es); } else K.es.unshift(es); yazEs(); if (K.acik) hat(e || es).ac(); K.degisti(); return e || es; }
export async function kaldir(es, onlar) { // onlar: karşı taraf kaldırdı (haberi doğrudan bağlantıdan gelmiş olabilir, veritabanına yazdığı da varsın diye oda biraz sonra silinir)
  const h = hat(es); if (onlar) setTimeout(() => h.anahtar().then(({ oda }) => birak(h.d.sil(oda))), 1500); else { h.soyle({ t: 'kaldir' }); h.yaz(BEN, { kaldir: 1 }).then(async () => h.d.kayit(hafta(), (await h.anahtar()).oda)).catch(() => {}); } // karşı taraf bir daha açılmazsa haber iki ay sonra silinsin
  K.es = K.es.filter(e => e.id !== es.id); for (const id in giden) if (giden[id].es === es.id) delete giden[id]; sakla('kopruGiden', giden); yazEs(); setTimeout(() => { h.kapat(); hatlar.delete(es.id); }, onlar ? 0 : 400); K.degisti(); if (onlar) K.kaldirildi(es);
}
const temizAd = ad => String(ad || '').split(/[\\/]/).pop().replace(/[:*?"<>|\u0000-\u001f]/g, ' ').trim().slice(-160) || 'Belge.pdf';
const birlestir = (l, boy) => { const o = new Uint8Array(boy); let i = 0; for (const b of l) { if (i + b.length > boy) return new Uint8Array(); o.set(b, i); i += b.length; } return i === boy ? o : new Uint8Array(); };
function teslim(es, { id, ad, ozet, boy, onceki }, l, dogrudan) { // aynı belge iki yoldan gelse de bir kez saklanır
  if (gorulen.includes(id)) return Promise.resolve(); if (suren.has(id)) return suren.get(id);
  const p = (async () => { const bytes = birlestir(l, boy); if (bytes.length !== boy || await sha(bytes) !== ozet) throw Object.assign(new Error('Belge yolda bozuldu.'), { bozuk: true }); await K.geldi({ id, ad: temizAd(ad), bytes, es, dogrudan, onceki }); gorulen.push(id); sakla('kopruGelen', gorulen.splice(0, Math.max(0, gorulen.length - 300)) && gorulen); })().finally(() => suren.delete(id)); suren.set(id, p); return p;
}

class Hat { // bir eşle aradaki bağlantı
  constructor(es) { Object.assign(this, { es, pc: null, kanal: null, izleyen: null, veri: {}, tam: 0, sonSinyal: null, gorusme: null, cevap: null, sessiz: 0, gor: 0, dolayli: 0, kac: 0, soru: 0, alinan: null, yanit: new Map(), iniyor: new Set(), sira: Promise.resolve() }); }
  anahtar() { return this.a ||= turet(kodCoz(this.es.p)); }
  get d() { return YOL[this.es.yol || 'a']; }
  get bagli() { return this.kanal?.readyState === 'open' && this.pc?.connectionState !== 'disconnected'; }
  get uyanik() { return this.bagli || Date.now() - this.gor < 90000; } // karşı taraf açık mı: bağlı ya da az önce ses verdi
  async yaz(yer, o) { const { oda, k } = await this.anahtar(); return tekrar(async () => this.d.yaz(oda, yer, Date.now() + '.' + await kapa(k, o, `${oda}/${yer}`))); }
  async ac() { const { oda } = await this.anahtar(); if (this.izleyen || !K.acik || !K.es.includes(this.es)) return; let is = Promise.resolve(); this.izleyen = this.d.izle(oda, (v, tam) => { v = structuredClone(v); is = is.then(() => this.bak(v, tam)).catch(e => console.warn('köprü', e)); }, K.es.indexOf(this.es) > 2); } // aynı anda en çok üç eş canlı izlenir, ötekilere aralıklı bakılır
  kapat() { clearTimeout(this.soru); this.izleyen?.kapat(); this.izleyen = null; this.kopar(); }
  kopar() { const { pc, kanal } = this; this.pc = this.kanal = this.alinan = null; for (const f of this.yanit.values()) f({ t: 'koptu' }); this.yanit.clear(); try { kanal?.close(); pc?.close(); } catch {} if (kanal) { this.gor = 0; K.degisti(); } }

  // ----- odadaki değişiklikler -----
  async bak(v, tam) {
    this.veri = v; if (tam) this.tam = Date.now(); const s = v[OBUR];
    if (s && s !== this.sonSinyal) { this.sonSinyal = s; const { oda, k } = await this.anahtar(), i = s.indexOf('.'), o = await ac(k, s.slice(i + 1), `${oda}/${OBUR}`).catch(() => null); if (o?.kaldir) return kaldir(this.es, true); if (o?.istek) { if (!(tam && Math.abs(Date.now() - s.slice(0, i)) > 6e5)) { this.gor = Date.now(); K.istek(this.es, o.istek); } } else if (o && !(tam && Math.abs(Date.now() - s.slice(0, i)) > 3e5)) { this.gor = Date.now(); if (o.ad && o.ad !== this.es.ad) { this.es.ad = o.ad; yazEs(); } if (!PC) this.cevap?.(o); else if (o.o) this.cevapla(o).catch(e => console.warn('doğrudan bağlantı', e)); } }
    for (const [id, x] of Object.entries(v[GELEN] || {})) this.indir(id, x); let d = 0, belirsiz = false;
    for (const [id, x] of Object.entries(giden)) if (x.es === this.es.id && (x.y || 'a') === (this.es.yol || 'a')) { if (v[GIDEN]?.[id]) x.gor = 1; else if (x.gor || x.t && this.tam > x.t) { delete giden[id]; d = 1; if (!tam) this.gor = Date.now(); K.ulasti(id, this.es, Date.now() - x.t > 53 * GUN); } else if (x.t) belirsiz = true; } if (d) sakla('kopruGiden', giden); // üçüncü bilgi: belge alınmadan temizlenmiş olabilir
    if (belirsiz) { clearTimeout(this.soru); this.soru = setTimeout(() => this.izleyen?.bak(), 1200); } // künye hiç görülmeden kalkmış olabilir (iki değişiklik tek haberde birleşti): odanın son hâli sorulur
  }

  // ----- doğrudan bağlantı: telefon çağırır, bilgisayar yanıtlar -----
  baglan() { // -> bağlandı mı
    if (this.bagli) return Promise.resolve(true); if (PC || !globalThis.RTCPeerConnection || !navigator.onLine) return Promise.resolve(false);
    return this.gorusme ||= this.gorus().catch(e => { console.warn('doğrudan bağlantı:', e.message); return false; }).finally(() => { this.gorusme = null; this.cevap = null; K.degisti(); });
  }
  async gorus() {
    this.kopar(); const pc = this.pc = new RTCPeerConnection(AG), s = hex(rast(6)), k = pc.createDataChannel('belge'), { oda } = await this.anahtar(); this.kur(k, pc); await pc.setLocalDescription(); await topla(pc); await this.ac();
    const yanit = new Promise(r => { this.cevap = o => { if (o.s === s) r(o); }; }); await this.yaz('t', { s, o: pc.localDescription.sdp, ad: K.ad }); const o = await sure(yanit, 9000); if (this.pc !== pc) return this.bagli;
    if (!o) { this.sessiz = Date.now(); this.gor = 0; this.kopar(); birak(this.d.cikar(oda, 't')); return false; } this.sessiz = 0; K.degisti(); if (!o.y) { this.dolayli = Date.now(); this.kac++; this.kopar(); birak(this.d.cikar(oda, 't', 'p')); return false; } // y yoksa bilgisayar açık ama doğrudan bağlanamıyor
    await pc.setRemoteDescription({ type: 'answer', sdp: o.y }); const oldu = await sure(new Promise(r => { const d = () => { if (k.readyState === 'open') r(true); else if (['failed', 'closed'].includes(pc.connectionState) || k.readyState === 'closed') r(false); }; k.addEventListener('open', d); k.addEventListener('close', d); pc.addEventListener('connectionstatechange', d); d(); }), 8000);
    birak(this.d.cikar(oda, 't', 'p')); if (!oldu && this.pc === pc) this.kopar(); this.dolayli = oldu ? 0 : Date.now(); this.kac = oldu ? 0 : this.kac + 1; return !!oldu;
  }
  async cevapla({ s, o }) {
    let y = null, pc; try { this.kopar(); pc = this.pc = new RTCPeerConnection(AG); pc.ondatachannel = e => this.kur(e.channel, pc); await pc.setRemoteDescription({ type: 'offer', sdp: o.replace(/^a=candidate:.* \S+\.local .*\r?\n/gm, '') }); await pc.setLocalDescription(); await topla(pc); y = pc.localDescription.sdp; } catch (e) { console.warn('doğrudan bağlantı kurulamadı', e); } // .local adresler Windows'ta güvenlik duvarı sorusu çıkarır, onlarsız da bulunuyor
    await this.yaz('p', { s, y, ad: K.ad }); setTimeout(() => { if (this.pc === pc && !this.bagli) this.kopar(); }, 25000);
  }
  kur(k, pc) {
    k.binaryType = 'arraybuffer'; k.bufferedAmountLowThreshold = 1 << 20; const acildi = () => { if (this.pc !== pc) return; this.kanal = k; K.degisti(); }; k.addEventListener('open', acildi); if (k.readyState === 'open') acildi();
    k.addEventListener('close', () => { if (this.pc === pc) this.kopar(); }); pc.addEventListener('connectionstatechange', () => { if (this.pc === pc && ['failed', 'closed'].includes(pc.connectionState)) this.kopar(); });
    k.addEventListener('message', e => { if (this.kanal !== k) acildi(); if (typeof e.data === 'string') { let m; try { m = JSON.parse(e.data); } catch { return; } this.ileti(m); } else this.parca(new Uint8Array(e.data)); });
  }
  soyle(m) { try { if (this.bagli) this.kanal.send(JSON.stringify(m)); } catch (e) { console.warn(e); } }
  ileti(m) {
    if (m.t === 'dosya') { if (gorulen.includes(m.id)) return this.soyle({ t: 'var', id: m.id }); if (!(m.boy >= 0 && m.boy < 2 ** 31)) return this.soyle({ t: 'ret', id: m.id, m: 'Belge çok büyük.' }); this.alinan = { id: String(m.id), ad: m.ad, boy: m.boy, ozet: m.ozet, onceki: m.onceki, l: [], n: 0, bil: 0 }; this.soyle({ t: 'al', id: m.id }); if (!m.boy) this.parca(new Uint8Array()); return; }
    if (m.t === 'kaldir') return kaldir(this.es, true); if (m.t === 'istek') return K.istek(this.es, m); if (m.t === 'iptal') { if (this.alinan?.id === m.id) { this.alinan = null; K.durum({ id: m.id, yon: 'gelen', bitti: 1 }); } return; } this.yanit.get(m.id)?.(m);
  }
  parca(b) { const a = this.alinan; if (!a) return; a.l.push(b); a.n += b.length; const son = a.n >= a.boy; if (son || a.n - a.bil >= 262144) { a.bil = a.n; this.soyle({ t: 'n', id: a.id, n: a.n }); K.durum({ id: a.id, ad: temizAd(a.ad), yon: 'gelen', oran: a.boy ? a.n / a.boy : 1, es: this.es }); } if (!son) return; this.alinan = null; teslim(this.es, a, a.l, true).then(() => this.soyle({ t: 'tamam', id: a.id }), e => { console.error(e); this.soyle({ t: 'ret', id: a.id, m: e.message, dur: !e.bozuk }); }).finally(() => K.durum({ id: a.id, yon: 'gelen', bitti: 1 })); }

  // ----- gönderme -----
  gonder(d, ilerle, dur) { const is = this.sira.catch(() => {}).then(() => this.yolla(d, ilerle, dur)); this.sira = is; return is; }
  async yolla(d, ilerle, dur) {
    if (dur?.()) throw vazgecti(); d.ozet = await sha(d.bytes); const buyuk = d.bytes.length > SINIR; if (!this.bagli && !PC && (buyuk || Date.now() - this.sessiz > 60000 && Date.now() - this.dolayli > Math.min(36e5, 12e4 * 4 ** Math.max(0, this.kac - 1)))) await sure(this.baglan(), buyuk ? 20000 : 5000);
    if (this.bagli) try { await this.dogrudan(d, ilerle, dur); return 'dogrudan'; } catch (e) { if (e.vazgec || e.dur) throw e; console.warn('doğrudan gitmedi, internetten gönderiliyor:', e.message); }
    if (buyuk) throw Object.assign(new Error(`Bu belge ${Math.round(d.bytes.length / 1048576)} MB. 50 MB'tan büyük belgeler yalnızca iki cihaz aynı Wi-Fi'deyken ve MarsPDF ikisinde de açıkken gider.`), { buyuk: true }); await this.depola(d, ilerle, dur); return 'depo';
  }
  async dogrudan({ id, ad, bytes, ozet, onceki }, ilerle, dur) {
    const k = this.kanal, boy = bytes.length, P = Math.min(65536, this.pc.sctp?.maxMessageSize || 16384); let son = null, uyan = () => {}, an = Date.now(); this.yanit.set(id, m => { an = Date.now(); if (m.t === 'n') return ilerle(boy ? m.n / boy : 1); son = m; uyan(); });
    const bak = () => { if (dur?.()) { this.soyle({ t: 'iptal', id }); throw vazgecti(); } if (son && !['al', 'var', 'tamam'].includes(son.t)) throw Object.assign(new Error(son.m || 'Bağlantı koptu.'), { dur: son.dur }); }, yanit = async ms => { while (!son) { bak(); if (Date.now() - an > ms) throw new Error('Yanıt gelmedi.'); await Promise.race([new Promise(r => { uyan = r; }), bekle(400)]); } bak(); const t = son.t; son = null; return t; };
    try {
      this.soyle({ t: 'dosya', id, ad, boy, ozet, onceki }); if (await yanit(9000) === 'var') return; an = Date.now();
      for (let i = 0; i < boy; i += P) { bak(); while (k.bufferedAmount > 4e6) { await Promise.race([new Promise(r => k.addEventListener('bufferedamountlow', r, { once: true })), bekle(1000)]); bak(); if (k.readyState !== 'open' || Date.now() - an > 20000) throw new Error('Bağlantı koptu.'); } k.send(bytes.subarray(i, i + P)); }
      await yanit(30000);
    } catch (e) { if (!e.vazgec && !e.dur && this.kanal === k) this.kopar(); throw e; } finally { this.yanit.delete(id); }
  }
  async depola({ id, ad, bytes, ozet, onceki }, ilerle, dur) { // şifreli parçalar geçici depoya, en son künye
    const { oda, k } = await this.anahtar(), D = this.d, n = Math.max(1, Math.ceil(bytes.length / PARCA)), h = hafta(); let j = 0, b = 0, hata = null; ilerle(0);
    try {
      await D.kayit(h, id, oda);
      await Promise.all([0, 1, 2].map(async () => { while (j < n && !hata) { const i = j++; try { if (dur?.()) throw vazgecti(); const c = await kilitle(k, bytes.subarray(i * PARCA, (i + 1) * PARCA), `${id}/${i}`); await tekrar(() => D.parcaYaz(id, i, c), dur); ilerle(++b / n); } catch (e) { hata ||= e; } } })); if (hata) throw hata; if (dur?.()) throw vazgecti();
      giden[id] = { es: this.es.id, ad, t: 0, y: this.es.yol }; await this.yaz(`${GIDEN}/${id}`, { ad, boy: bytes.length, ozet, n, h, onceki }); if (giden[id]) Object.assign(giden[id], { t: Date.now(), h }); sakla('kopruGiden', giden);
    } catch (e) { delete giden[id]; if (e.vazgec) birak(D.bitir({ id, h })); throw e; }
  }
  async indir(id, s) { // karşının depoya bıraktığı belge
    if (this.iniyor.has(id)) return; this.iniyor.add(id); const { oda, k } = await this.anahtar(), D = this.d, yer = `${GELEN}/${id}`; let o = null;
    try {
      o = await ac(k, s.slice(s.indexOf('.') + 1), `${oda}/${yer}`).catch(() => null); if (!o) throw Object.assign(new Error('künye açılamadı'), { bozuk: true });
      if (!gorulen.includes(id)) { const l = []; let j = 0, b = 0, hata = null; await Promise.all([0, 1, 2].map(async () => { while (j < o.n && !hata) { const i = j++; try { const c = await tekrar(() => D.parcaOku(id, i)); if (c == null) throw Object.assign(new Error('parça yok'), { bozuk: true }); l[i] = await coz(k, c, `${id}/${i}`); K.durum({ id, ad: temizAd(o.ad), yon: 'gelen', oran: ++b / o.n, es: this.es }); } catch (e) { hata ||= e; } } })); if (hata) throw hata; await teslim(this.es, { ...o, id }, l, false); }
      await birak(D.bitir({ id, h: o.h, n: o.n, oda, alan: yer }));
    } catch (e) { console.warn('belge alınamadı', e); if (e.bozuk || e.kalici || e.name === 'OperationError') { await bekle(1500); if (!this.veri[GELEN]?.[id]) return void this.iniyor.delete(id); /* gönderen bu arada geri çekti */ await birak(D.bitir({ id, h: o?.h, oda, alan: yer })); K.durum({ id, ad: temizAd(o?.ad), yon: 'gelen', hata: e.kalici ? e.message : 'eksik', es: this.es }); } else setTimeout(() => { this.iniyor.delete(id); if (this.izleyen && this.veri[GELEN]?.[id]) this.indir(id, s); }, 20000); return; } finally { K.durum({ id, yon: 'gelen', bitti: 1 }); }
    this.iniyor.delete(id);
  }
}
const topla = pc => pc.iceGatheringState === 'complete' ? null : sure(new Promise(r => pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') r(); })), 1300); // cihazın ağdaki adresleri

// ---------- dışarıya açılan işler ----------
export function basla() { K.acik = true; for (const e of K.es) { const h = hat(e); h.ac().then(() => PC || h.baglan()).catch(e => console.warn(e)); } }
export function dur() { K.acik = false; for (const h of hatlar.values()) h.kapat(); }
export const tazele = () => { for (const h of hatlar.values()) { h.sessiz = h.dolayli = h.kac = 0; h.izleyen?.tazele(); } }; // ağ değişince
export const iste = (es, o) => { const h = hat(es); if (h.bagli) { h.soyle({ t: 'istek', ...o }); return Promise.resolve(); } return h.yaz(BEN, { istek: o, ad: K.ad }); }; // bilgisayar telefondan imza ya da sayfa ister; eski sürümler bu haberi görmezden gelir
export const yeniKimlik = () => hex(rast(16)), gonder = (es, { id = yeniKimlik(), ad, bytes, onceki }, { ilerle = () => {}, dur } = {}) => hat(es).gonder({ id, ad, bytes, onceki }, ilerle, dur); // -> 'dogrudan' ya da 'depo'
export async function geriAl(id) { // depoda bekleyen, henüz alınmamış belgeyi geri çeker -> geri alındı mı
  const x = giden[id], es = x && K.es.find(e => e.id === x.es); if (!es) return false; delete giden[id]; sakla('kopruGiden', giden); const { oda } = await hat(es).anahtar(); await birak(YOL[x.y || 'a'].bitir({ id, h: x.h || hafta(x.t), oda, alan: `${GIDEN}/${id}` })); return true;
}
export async function karekod(oldu) { // bilgisayar: QR kodun adresi. Telefon okutunca oldu(eş) çağrılır; kod bir kez kullanılır -> {url, kapat}
  const g = rast(16), { oda, k } = await turet(g), iz = [], kes = () => iz.forEach(x => x.kapat()); let bitti = false; const gel = async (yol, v) => {
    if (bitti || !v.t) return; const o = await ac(k, v.t, oda + '/t').catch(() => null); if (!o?.kim || bitti) return; bitti = true; const eski = K.es.find(e => e.kim === o.kim), p = eski?.p || kod(rast(32)), es = { id: eski?.id || (await turet(kodCoz(p))).oda, p, ad: String(o.ad || 'Telefon').slice(0, 60), kim: o.kim, yol, zaman: Date.now() };
    try { const c = await kapa(k, { p, ad: K.ad, kim }, oda + '/p'); await tekrar(() => YOL[yol].yaz(oda, 'p', c)); } catch (e) { console.warn(e); bitti = false; return; } kes(); setTimeout(() => birak(YOL[yol].sil(oda)), 30000); oldu(ekle(es));
  }; for (const y of ['b', 'a']) iz.push(YOL[y].izle(oda, v => gel(y, v))); // telefon hangisinden seslenirse bağlantı oradan kurulur
  return { url: WEB_URL + '#b=' + adres64(g), tazele() { if (!bitti) iz.forEach(x => x.tazele()); }, kapat() { if (!bitti) { bitti = true; kes(); } } };
}
export const kodMu = s => /^https:\/\/[^#]*\/telefon\/?#b=([\w-]{22})$/.exec(s || '')?.[1] || null; // okunan karekod bizim bağlantı kodumuz mu
export async function esles(s) { // telefon: karekoddaki sayıyla eşleşir -> eş
  if (!/^[\w-]{22}$/.test(s)) throw new Error('Bu, MarsPDF\'in bağlantı kodu değil.'); const { oda, k } = await turet(adres64Coz(s)), h = hafta(), c = await kapa(k, { ad: K.ad, kim }, oda + '/t'), iz = [], olmaz = new Promise(() => {}); let bitti = false;
  const seslen = async y => { const D = YOL[y], yaz = Promise.all([D.kayit(h, oda), tekrar(() => D.yaz(oda, 't', c))]), yanit = new Promise(r => iz.push([y, yaz, D.izle(oda, async v => { const o = v.p && await ac(k, v.p, oda + '/p').catch(() => null); if (o) r([y, o]); })])); await yaz; return yanit; };
  try {
    const b = seslen('b'), a = Promise.race([b.then(() => olmaz, () => {}), bekle(2500)]).then(() => bitti ? olmaz : seslen('a')), r = await sure(Promise.any([b, a]).catch(e => { throw e.errors[0].offline && navigator.onLine ? new Error('Telefonunun bağlı olduğu ağ bilgisayarla bağlantıyı engelliyor. Wi-Fi\'yi kapatıp mobil internetle kodu yeniden okut.') : e.errors[0]; }), 18000); // eski sürüm (0.6) yalnızca a'yı dinler
    if (!r) throw new Error('Bilgisayardan yanıt gelmedi. Bilgisayarında "Telefonu bağla" penceresi açıkken oradaki kodu yeniden okut. Yine olmazsa bilgisayara MarsPDF\'in son sürümünü kur.');
    const [yol, o] = r; return ekle({ id: (await turet(kodCoz(o.p))).oda, p: o.p, ad: String(o.ad || 'Bilgisayar').slice(0, 60), kim: o.kim, yol, zaman: Date.now() });
  } finally { bitti = true; for (const [y, yaz, i] of iz) { i.kapat(); yaz.catch(() => {}).then(() => { birak(YOL[y].sil(oda)); birak(YOL[y].kayitSil(h, oda)); }); } } // yazılanlar yerine varmadan silinmesin
}
export async function temizle() { // günde bir kez: iki aydan uzun süre alınmamış belgeleri siler (kendi belgemiz olması gerekmez, içlerini kimse okuyamaz)
  if (Date.now() - (+localStorage.kopruTemiz || 0) < GUN) return 0; let n = 0, hata = null; for (const D of Object.values(YOL)) try { for (let i = 0; i < 5; i++) n += await D.temizle(hafta(Date.now() - (67 + 7 * i) * GUN)); } catch (e) { hata ||= e; } if (hata && !n) throw hata; localStorage.kopruTemiz = Date.now(); return n;
}
