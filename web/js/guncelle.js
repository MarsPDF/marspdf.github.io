// Bilgisayar programının kendini güncellemesi: yeni sürüm arkada iner, hazır olunca haber verilir, tek tıkla kurulur. İndirme, imza denetimi ve yerine koyma electron/guncel.js'te
import { h, btn, toast, native } from './ui.js';
import { VERSION, WEB_URL } from './config.js';

export const durum = { yeni: null, tam: false }; // yeni: { surum, notlar }; tam: bu sürüme ancak kurulum dosyasıyla geçilir
let A = null, bakan = null, soylendi = ''; const kisa = v => v.replace(/\.0$/, ''), SITE = new URL('..', WEB_URL).href, git = () => h('a', { href: SITE, target: '_blank', rel: 'noopener' }).click();
export const acik = () => localStorage.guncel !== '0', ayarla = on => { if (on) delete localStorage.guncel; else localStorage.guncel = '0'; };
export const bak = () => bakan ||= native.guncel('bak').then(r => { durum.yeni = r.yeni; durum.tam = r.tam; A.yenile(); return r; }).finally(() => { bakan = null; });
export async function guncelle() { if (!durum.yeni) return; if (durum.tam) return git(); try { await native.guncel('kur', A.yollar()); } catch (e) { toast(e.message, { error: true }); } } // pencere kapanır (kaydedilmemiş belge varsa önce sorar), dosyalar değişir, program aynı belgelerle açılır
const neler = () => A.yenilikler(durum.yeni);
function haber() { const v = kisa(durum.yeni.surum); durum.tam ? toast(`MarsPDF ${v} çıktı. Bu sürüme bir kez kurulum dosyasıyla geçiliyor.`, { ms: 0, actions: [['Sonra', () => {}], ['Siteye git', git]] }) : toast(`MarsPDF ${v} hazır. Güncelleyince program birkaç saniye kapanıp yeniden açılır.`, { ms: 0, actions: [['Sonra', () => {}], ['Neler yeni?', neler], ['Güncelle', guncelle]] }); }
async function arka() { if (!acik()) return; try { const r = await bak(); if (r.yeni && soylendi !== r.yeni.surum) { soylendi = r.yeni.surum; haber(); } } catch (e) { console.warn('güncelleme', e.message); } } // ulaşılamazsa ses çıkarmaz, sonra yine dener
export async function kur(a) { // a: { yenile, yollar: açık belgelerin yolları, yenilikler(künye) }
  A = a; const s = await native.guncel('son').catch(() => null); if (s?.hata) toast(`Güncelleme kurulamadı: ${s.hata} ${kisa(VERSION)} sürümü çalışmaya devam ediyor.`, { error: true, ms: 30000, action: 'Siteye git', onaction: git }); else if (s) toast(`MarsPDF ${kisa(VERSION)} sürümüne güncellendi.`, { ms: 15000, action: 'Neler yeni?', onaction: () => A.yenilikler() });
  setTimeout(arka, 5000); setInterval(arka, 4 * 36e5); addEventListener('online', () => setTimeout(arka, 5000));
}
export function kutu() { // Yardım › Hakkında ve Ayarlar'daki satır: elle bakma
  const k = h('div.gunc', { role: 'status' }), ciz = (yazi, ...d) => k.replaceChildren(h('span', {}, yazi), ...d), bakis = async () => { ciz('Bakılıyor…'); try { await bak(); goster(true); } catch (e) { ciz(e.message, btn('refresh-cw', 'Yeniden dene', bakis, 'sm')); } };
  const goster = bakildi => { const y = durum.yeni; if (!y) return ciz(bakildi ? `MarsPDF ${kisa(VERSION)} en yeni sürüm.` : `Sürüm ${kisa(VERSION)}`, bakildi ? '' : btn('refresh-cw', 'Yeni sürüm var mı?', bakis, 'sm')); ciz(durum.tam ? `MarsPDF ${kisa(y.surum)} çıktı. Bu sürüme bir kez kurulum dosyasıyla geçiliyor.` : `MarsPDF ${kisa(y.surum)} hazır.`, btn('download', durum.tam ? 'Siteye git' : 'Güncelle', guncelle, 'sm')); }; goster(); return k;
}
