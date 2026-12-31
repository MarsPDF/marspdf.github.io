// Ayarlar
import { h, btn, ask, toast, native, DIL, busy } from './ui.js';
import { LANGS } from './ocr.js';
import { yerSatiri } from './aktar.js';
import * as GU from './guncelle.js';

let dilSec = async () => {};
export async function settings({ theme, forget, yollar }) {
  dilSec = async d => { if (d === 'en') localStorage.dil = 'en'; else delete localStorage.dil; if (!native) { setTimeout(() => location.reload(), 300); return; } await native.system('dil', { dil: d }).catch(() => {}); toast(d === 'en' ? 'Program yeniden açılınca İngilizce olacak.' : 'Program yeniden açılınca Türkçe olacak.', { ms: 0, actions: [['Sonra', () => {}], ['Şimdi yeniden aç', () => native.system('dil', { dil: d, ac: yollar?.() || [] }).catch(e => toast(e.message, { error: true }))]] }); };
  const s = native ? await native.system('state').catch(() => ({})) : {}, g = native && await native.gelenYer('durum').catch(() => null), run = (fn, ok) => async () => { try { await fn(); if (ok) toast(ok); } catch (e) { toast(e.message, { error: true }); } };
  const r = await ask({ title: 'Ayarlar', cls: 'ayar', fields: [
    { key: 'a', label: 'Adın (yorumlarında görünür)', value: localStorage.author, half: 1 }, { key: 't', label: 'Tema', type: 'select', half: 1, value: localStorage.theme || 'auto', options: [['auto', native ? 'Bilgisayarın ayarı' : 'Telefonun ayarı'], ['light', 'Açık'], ['dark', 'Koyu']] },
    { key: 'd', label: 'Dil / Language', type: 'select', half: 1, value: DIL ? 'en' : 'tr', options: [['tr', 'Türkçe (Turkish)'], ['en', 'English (İngilizce)']] }, { key: 'l', label: 'Taranmış belgelerin dili', type: 'select', half: 1, value: localStorage.ocrLang || 'tur+eng', options: LANGS }, { key: 'y', label: 'Belgeleri kaldığım sayfadan aç', type: 'checkbox', value: localStorage.yerAc !== '0' },
    s.win && { type: 'head', label: 'Windows' }, s.win && { key: 'm', label: 'Dosyalara sağ tıklayınca MarsPDF seçenekleri çıksın', type: 'checkbox', value: s.menu, hint: 'PDF\'ler için çevirme ve birleştirme, Word ve resimler için PDF yapma.' }, s.win && { key: 'e', label: 'Windows+Shift+Y ile ekrandan yazı al', type: 'checkbox', value: localStorage.ekranKisa !== '0', hint: 'MarsPDF açıkken her programda çalışır.' },
    s.win && { type: 'body', body: h('div.row', {}, btn('file-check', 'PDF\'leri hep MarsPDF ile aç', run(() => native.system('default')), 'sm'), btn('square-arrow-out-up-right', 'Masaüstüne kısayol koy', run(() => native.system('shortcut'), 'Kısayol masaüstüne kondu.'), 'sm')) },
    g && { type: 'head', label: 'Telefondan gelen belgeler' }, g && { type: 'body', body: yerSatiri({ hepsi: true }) }, g && { key: 'g', label: 'Her belgede nereye kaydedileceğini sor', type: 'checkbox', value: g.sor },
    native && { type: 'head', label: 'Güncelleme' }, native && { type: 'body', body: GU.kutu() }, native && { key: 'u', label: 'Yeni sürüm çıkınca haber ver', type: 'checkbox', value: GU.acik() },
    { type: 'head', label: 'Yapay zekâ ve gizlilik' }, { type: 'body', body: h('div.row', {}, btn('sparkles', 'Yapay zekâ anahtarı', async () => (await import('./yz.js')).options(), 'sm'), btn('eraser', 'Geçmişi temizle', async () => { if (await ask({ title: 'Geçmiş temizlensin mi?', text: 'Son açılanlar listesi, kaldığın sayfalar ve son aramalar silinir. Belgelerine dokunulmaz.', ok: 'Temizle' })) { await forget(); toast('Geçmiş temizlendi.'); } }, 'sm')) },
  ], ok: 'Kaydet' }); if (!r) return;
  if (r.d !== (DIL ? 'en' : 'tr')) await dilSec(r.d);
  localStorage.author = r.a.trim(); localStorage.theme = r.t; localStorage.ocrLang = r.l; if (r.y) delete localStorage.yerAc; else { localStorage.yerAc = '0'; delete localStorage.yerler; } theme(); if (native) GU.ayarla(r.u); if (s.win && r.e !== (localStorage.ekranKisa !== '0')) { if (r.e) delete localStorage.ekranKisa; else localStorage.ekranKisa = '0'; if (!await native.ekran('kisayol', r.e) && r.e) toast('Windows+Shift+Y başka bir programda kullanılıyor.', { error: true }); } if (g && r.g !== g.sor) await run(() => native.gelenYer('sor', r.g))(); if (s.win && r.m !== s.menu) await run(() => native.system('menu', r.m), r.m ? 'Sağ tık seçenekleri eklendi. Windows 11\'de "Diğer seçenekleri göster"in içinde çıkar.' : 'Sağ tık seçenekleri kaldırıldı.')();
}
