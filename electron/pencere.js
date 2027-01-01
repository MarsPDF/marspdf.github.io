// Pencereler: programın asıl penceresi ve sekmesi ayrılan belgelerin ek pencereleri. Belge, arayüzün verdiği hâliyle (değişiklikleri ve geri alma adımlarıyla) bellekten bellege geçer, diske yazılmaz.
// Telefonla bağlantı, izlenen klasör, güncelleme gibi tek olması gereken işler hep asıl penceredeki arayüzde çalışır; o kapatılınca ek pencere kaldıysa kapanmaz, gizlenir.
const { BrowserWindow, screen } = require('electron'), { AsyncLocalStorage } = require('async_hooks');
const akis = new AsyncLocalStorage(), D = new Map(), giden = new Map(); let asil = null, no = 0, sira = 0, yap = null, vazgecildi = () => {}, kapanis = false; // D: pencere -> durumu, giden: yoldaki belgeler

const sag = w => w && !w.isDestroyed(), ekler = () => [...D.keys()].filter(w => w !== asil && sag(w)), yolla = (w, k, ...a) => { if (sag(w) && !w.webContents.isDestroyed()) w.webContents.send(k, ...a); };
const pen = () => { const w = akis.getStore(); return sag(w) ? w : asil; }; // isteği yapan pencere
function goster(w) { if (!sag(w)) return; const s = D.get(w); if (s) s.gizli = false; if (w.isMinimized()) w.restore(); w.setAlwaysOnTop(true); w.show(); w.focus(); w.setAlwaysOnTop(false); } // Windows odağı başka programdan almaya izin vermese de pencere üste çıkar
const son = () => { const l = [...D].filter(([w, s]) => sag(w) && s.hazir && !s.gizli && (w === asil || w.isVisible())).sort((a, b) => b[1].on - a[1].on); return l[0]?.[0] || asil; }; // dışarıdan açılan belge en son kullanılan pencereye gelir

function kaydet(w, ana) {
  const s = { ok: false, sordu: 0, duydu: false, yollar: [], kuyruk: [], hazir: ana, gizli: false, on: ++sira, sonuc: null }; D.set(w, s); if (ana) asil = w; w.on('focus', () => { s.on = ++sira; });
  w.on('close', e => { // kaydedilmemiş belge varsa soruyu programın kendi penceresi sorar
    if (s.ok || w.webContents.isCrashed()) return; if (s.sordu && Date.now() - s.sordu > 4000 && !s.duydu) return; e.preventDefault(); s.sordu ||= Date.now(); s.duydu = false; yolla(w, 'closing'); });
  w.on('closed', () => { D.delete(w); for (const [k, g] of giden) if (g.w === w) { giden.delete(k); clearTimeout(g.t); g.red(new Error('Pencere kapandı.')); } s.sonuc?.(true); if (w !== asil && !ekler().length && sag(asil) && D.get(asil)?.gizli) { D.get(asil).ok = true; asil.close(); } });
}
function yanit(w, v) { // arayüzün "kapanabilir miyim" sorusuna yanıtı: true kapansın, false vazgeçildi, yoksa soru kullanıcıda
  const s = D.get(w); if (!s) return; s.duydu = true; if (v === false) { s.sordu = 0; kapanis = false; s.sonuc?.(false); vazgecildi(); } else if (v === true) { if (w === asil && ekler().length && !kapanis) { s.sordu = 0; s.gizli = true; w.hide(); yolla(w, 'pencere', { op: 'bosalt' }); return; } s.ok = true; w.close(); } }
async function hepsiniKapat() { // güncelleme ve dil değişikliği: her pencere kendi belgelerini sorar, birinde vazgeçilirse program açık kalır
  kapanis = true; for (const w of ekler()) { const s = D.get(w); if (!await new Promise(ok => { s.sonuc = ok; goster(w); w.close(); })) return false; } if (!kapanis) return false; goster(asil); asil.close(); return true; }

const ara = (v, a, b) => Math.round(Math.max(a, Math.min(b, v)));
function konum(w, pt) { // bırakılan yer; yoksa varsa öbür ekran, tek ekranda sağ yarı
  const bu = screen.getDisplayMatching(w.getBounds()), d = pt ? screen.getDisplayNearestPoint(pt) : screen.getAllDisplays().find(x => x.id !== bu.id) || bu, a = d.workArea; if (d.id !== bu.id) return { tam: true, b: { x: a.x + 40, y: a.y + 40, width: ara(a.width * .8, 760, 1320), height: ara(a.height * .85, 520, 900) } };
  const W = ara(pt ? Math.min(1120, a.width * .8) : a.width * .56, 760, a.width), H = ara(pt ? Math.min(900, a.height * .9) : a.height, 520, a.height); return { b: { x: ara(pt ? pt.x - 170 : a.x + a.width - W, a.x, Math.max(a.x, a.x + a.width - W)), y: ara(pt ? pt.y - 22 : a.y, a.y, Math.max(a.y, a.y + a.height - H)), width: W, height: H } };
}
const icinde = (b, p) => p.x >= b.x && p.x < b.x + b.width && p.y >= b.y && p.y < b.y + b.height;
function ver(w, m) { const s = D.get(w); return new Promise((ok, red) => { const k = ++no, t = setTimeout(() => { giden.delete(k); red(new Error('Öbür pencere yanıt vermedi.')); }, 90000); giden.set(k, { w, ok, red, t }); const x = { ...m, op: 'belge', no: k }; if (s.hazir) yolla(w, 'pencere', x); else s.kuyruk.push(x); }); }

async function istek(op, v = {}) {
  const w = pen(), s = D.get(w); if (!s) throw new Error('?');
  if (op === 'ayir') { // v: { belge, birak: fareyle dışarı bırakıldı, tek: penceredeki tek belge } -> true: taşındı, false: belge yerinde kalsın
    const pt = v.birak ? screen.getCursorScreenPoint() : null, hedef = pt && !icinde(w.getBounds(), pt) ? [...D].filter(([x, y]) => x !== w && sag(x) && x.isVisible() && !x.isMinimized() && !y.gizli && icinde(x.getBounds(), pt)).sort((a, b) => b[1].on - a[1].on)[0]?.[0] : null;
    if (hedef) { await ver(hedef, { belge: v.belge }); goster(hedef); return true; } const k = konum(w, pt); if (v.tek && w !== asil) { if (pt) { if (w.isMaximized()) w.unmaximize(); w.setBounds(k.b); if (k.tam) w.maximize(); } return false; }
    const y = yap(k.b); kaydet(y, false); try { await ver(y, { belge: v.belge }); } catch (e) { if (sag(y)) { D.get(y).ok = true; y.close(); } throw e; } if (k.tam) y.maximize(); goster(y); return true;
  }
  if (op === 'ana') { await ver(asil, { belge: v.belge, is: v.is }); goster(asil); return true; } // ek penceredeki belge asıl pencereye döner; is: orada başlatılacak işlem
  if (op === 'al') { s.hazir = true; return s.kuyruk.splice(0); }
  if (op === 'geldi') { const g = giden.get(v.no); if (g?.w === w) { giden.delete(v.no); clearTimeout(g.t); v.hata ? g.red(new Error(String(v.hata))) : g.ok(); } return true; }
  if (op === 'yollar') { s.yollar = (Array.isArray(v) ? v : []).filter(x => typeof x === 'string').slice(0, 500); return true; }
  if (op === 'nerede') { const o = [...D].find(([x, y]) => x !== w && sag(x) && y.yollar.includes(v)); if (!o) return false; yolla(o[0], 'pencere', { op: 'git', yol: v }); goster(o[0]); return true; } // aynı dosya iki pencerede ayrı ayrı değiştirilmesin
  if (op === 'say') return D.size; if (op === 'kapat') { s.ok = true; w.close(); return true; } if (op === 'anaGoster') { goster(asil); return true; } throw new Error('?');
}
module.exports = { kaydet, yanit, pen, son, goster, yolla, istek, hepsiniKapat, kur: o => { yap = o.yap; vazgecildi = o.vazgecildi; }, icinde: (w, f) => akis.run(w, f), gizli: w => !!D.get(w)?.gizli, yollar: () => ekler().flatMap(w => D.get(w).yollar) };
