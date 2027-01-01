// Bilgisayar programının kendini güncellemesi: yeni sürüm arkada iner, hazır olunca haber verilir, tek tıkla kurulur. İndirme, imza denetimi ve yerine koyma electron/guncel.js'te
import { h, btn, icon, toast, native, fmtDate } from './ui.js';
import { VERSION, WEB_URL } from './config.js';
import { NEWS } from './kilavuz.js';
import { yazi } from './logo.js';

export const durum = { yeni: null, tam: false, an: 0, hata: '' }; // yeni: { surum, notlar }; tam: bu sürüme ancak kurulum dosyasıyla geçilir; an: son başarılı bakış; hata: son bakıştaki sorun
const izleyen = new Set(), degisti = () => { for (const f of izleyen) f(); };
let A = null, bakan = null, soylendi = ''; const kisa = v => v.replace(/\.0$/, ''), SITE = new URL('..', WEB_URL).href, git = () => h('a', { href: SITE, target: '_blank', rel: 'noopener' }).click();
export const acik = () => localStorage.guncel !== '0', ayarla = on => { if (on) delete localStorage.guncel; else localStorage.guncel = '0'; };
export const bak = () => { if (bakan) return bakan; bakan = native.guncel('bak').then(r => { Object.assign(durum, { yeni: r.yeni, tam: r.tam, an: Date.now(), hata: '' }); A.yenile(); return r; }, e => { durum.hata = e.message; throw e; }).finally(() => { bakan = null; degisti(); }); degisti(); return bakan; };
export async function guncelle() { if (!durum.yeni) return; if (durum.tam) return git(); try { await native.guncel('kur', A.yollar()); } catch (e) { toast(e.message, { error: true }); } } // pencere kapanır (kaydedilmemiş belge varsa önce sorar), dosyalar değişir, program aynı belgelerle açılır
const neler = () => A.yenilikler(durum.yeni);
function haber() { const v = kisa(durum.yeni.surum); durum.tam ? toast(`MarsPDF ${v} çıktı. Bu sürüme bir kez kurulum dosyasıyla geçiliyor.`, { ms: 0, actions: [['Sonra', () => {}], ['Siteye git', git]] }) : toast(`MarsPDF ${v} hazır. Güncelleyince program birkaç saniye kapanıp yeniden açılır.`, { ms: 0, actions: [['Sonra', () => {}], ['Neler yeni?', neler], ['Güncelle', guncelle]] }); }
async function arka() { if (!acik()) return; try { const r = await bak(); if (r.yeni && soylendi !== r.yeni.surum) { soylendi = r.yeni.surum; haber(); } } catch (e) { console.warn('güncelleme', e.message); } } // ulaşılamazsa ses çıkarmaz, sonra yine dener
export async function kur(a, bakma) { // a: { yenile, yollar: açık belgelerin yolları, yenilikler(künye) }; bakma: ek pencere, yeni sürüme asıl pencere bakar
  A = a; if (bakma) return; const s = await native.guncel('son').catch(() => null); if (s?.hata) toast(`Güncelleme kurulamadı: ${s.hata} ${kisa(VERSION)} sürümü çalışmaya devam ediyor.`, { error: true, ms: 30000, action: 'Siteye git', onaction: git }); else if (s) toast(`MarsPDF ${kisa(VERSION)} sürümüne güncellendi.`, { ms: 15000, action: 'Neler yeni?', onaction: () => A.yenilikler() });
  setTimeout(arka, 5000); setInterval(arka, 4 * 36e5); addEventListener('online', () => setTimeout(arka, 5000));
}
export function kutu() { // Yardım › Hakkında ve Ayarlar'daki satır: elle bakma
  const k = h('div.gunc', { role: 'status' }), ciz = (yazi, ...d) => k.replaceChildren(h('span', {}, yazi), ...d), bakis = async () => { ciz('Bakılıyor…'); try { await bak(); goster(true); } catch (e) { ciz(e.message, btn('refresh-cw', 'Yeniden dene', bakis, 'sm')); } };
  const goster = bakildi => { const y = durum.yeni; if (!y) return ciz(bakildi ? `MarsPDF ${kisa(VERSION)} en yeni sürüm.` : `Sürüm ${kisa(VERSION)}`, bakildi ? '' : btn('refresh-cw', 'Yeni sürüm var mı?', bakis, 'sm')); ciz(durum.tam ? `MarsPDF ${kisa(y.surum)} çıktı. Bu sürüme bir kez kurulum dosyasıyla geçiliyor.` : `MarsPDF ${kisa(y.surum)} hazır.`, btn('download', durum.tam ? 'Siteye git' : 'Güncelle', guncelle, 'sm')); }; goster(); return k;
}
export function kart(hepsi) { // ana sayfadaki sürüm ve güncelleme alanı. hepsi: "Bütün yenilikler" düğmesi
  const k = h('section.kutu.surum', { 'aria-label': 'Sürüm ve güncelleme' }), hal = h('p.hal', { role: 'status' }), yer = h('div'), v = kisa(VERSION), n = NEWS.find(x => x[0] === VERSION && x[4] !== 'tel') || NEWS.find(x => x[4] !== 'tel');
  const ciz = () => { if (k.dataset.kuruldu && !k.isConnected) return izleyen.delete(ciz); const y = durum.yeni, [ic, yz, c, sub] = bakan ? ['refresh-cw', 'Yeni sürüme bakılıyor…', 'bak', ''] : y ? ['download', `MarsPDF ${kisa(y.surum)} ${durum.tam ? 'çıktı' : 'hazır'}`, 'yeni', durum.tam ? 'Bu sürüme bir kez kurulum dosyasıyla geçiliyor.' : 'Program birkaç saniye kapanıp açık belgelerinle yeniden açılır.'] : durum.hata ? ['wifi', 'Yeni sürüme bakılamadı', 'olmadi', durum.hata] : durum.an ? ['circle-check', 'En yeni sürümü kullanıyorsun', 'iyi', `Son bakış: ${fmtDate(durum.an)}`] : ['clock', acik() ? 'Birazdan kendisi bakacak' : 'Kendiliğinden bakma kapalı', '', ''];
    hal.className = 'hal ' + c; hal.replaceChildren(icon(ic, 18), h('span', {}, yz, sub && h('small', {}, sub))); yer.replaceChildren(y && !bakan ? h('div.row', {}, btn('download', durum.tam ? 'Siteye git' : 'Güncelle', guncelle, 'primary'), !durum.tam && btn('', 'Neler yeni?', neler)) : h('button.btn', { type: 'button', disabled: !!bakan, onclick: () => bak().catch(() => {}) }, icon('refresh-cw', 17), h('span', {}, 'Yeni sürüm var mı?'))); };
  k.append(h('header', {}, h('img', { src: 'icon.svg', alt: '', width: 46, height: 46 }), h('div', {}, yazi(14), h('b', {}, `Sürüm ${v}`))), hal, yer, h('div.syeni', {}, h('h3', {}, 'Bu sürümde yeni'), h('ul', {}, n[2].slice(0, 3).map(([t]) => h('li', {}, t))), h('button.link', { type: 'button', onclick: hepsi }, 'Bütün yenilikler'))); ciz(); izleyen.add(ciz); requestAnimationFrame(() => { k.dataset.kuruldu = 1; }); return k;
}
