// Yardım: aranabilir kılavuz, kısayollar, yenilikler, bütün araçlar, hakkında ve bize yazma
import { h, icon, btn, iconBtn, ask, toast, native, isTouch } from './ui.js';
import { fold } from './ara.js';
import { CMD, TABS } from './commands.js';
import { GUIDE, KEYS, NEWS } from './kilavuz.js';
import { VERSION, MAIL, MAKER, SOURCE } from './config.js';
import { KAT, YAP, katOf } from './telkat.js';
import { kutu, guncelle } from './guncelle.js';
import { yazi } from './logo.js';

const here = a => native ? !a.tel : !a.pc, say = t => fold(t), web = u => { const a = h('a', { href: u, target: '_blank', rel: 'noopener' }); a.click(); };
const kbd = k => h('span.keys', {}, k.split(/(\+| \/ )/).filter(Boolean).map(x => x === '+' || x === ' / ' ? h('i', {}, x.trim()) : h('kbd', {}, x)));
let start; export function setup(fn) { start = fn; } // main.js verir: komutu (gerekirse belge seçtirerek) çalıştırır
// Adımlar bilgisayardaki sekmelere göre yazılı; telefonda düğmenin bulunduğu alt menünün adı konur, "tıkla" yerine "dokun" denir
const yeri = ad => { const id = Object.keys(CMD).find(k => CMD[k].l === ad), k = id && katOf(id); return k ? `${KAT[k].ad} › ${ad}` : YAP.includes(id) ? `Araçlar › ${ad}` : ad; };
const telce = t => t && t.replace(/"[^"›]+ › (?:[^"›]+ › )?([^"›]+)"/g, (m, ad) => m.startsWith('"Ayarlar') ? m : `"${yeri(ad)}"`).replace(/ \(Ctrl\+[^)]+\)/g, '').replace(/üstteki çubuk/g, 'alttaki çubuk').replace(/Üstteki çubuk/g, 'Alttaki çubuk').replace(/sekmesinde/g, 'menüsünde').replace(/yeni sekmede/g, 'ayrı bir belge olarak').replace(/(?<!\p{L})(bas|tıkla)(?!\p{L})/gu, 'dokun').replace(/(?<!\p{L})(basıp|tıklayıp)(?!\p{L})/gu, 'dokunup').replace(/(?<!\p{L})(basınca|tıklayınca)(?!\p{L})/gu, 'dokununca').replace(/tıklarsan/g, 'dokunursan').replace(/tıklanacak/g, 'dokunulacak');
const pick = l => l.filter(here).map(a => native ? a : { ...a, q: a.qt || a.q, s: (a.st || a.s).map(telce), n: telce(a.nt ?? a.n) });
export const topics = () => GUIDE.flatMap(g => pick(g.l).map(a => ({ ...a, g: g.t, id: g.id }))); // komut arama penceresi için

export async function info() { const s = native ? await native.system('state').catch(() => ({})) : {}; return [`MarsPDF ${VERSION}`, s.os || navigator.userAgent.replace(/^Mozilla\/5\.0 /, '').slice(0, 120), s.electron && `Electron ${s.electron}`, native && `Office: ${s.office?.word ? 'var' : 'yok'}`].filter(Boolean); }

export async function feedback() {
  const l = await info(), r = await ask({ title: 'Bize yaz', text: 'Hata, istek ya da sorunu yaz. E-posta programında hazır bir ileti açılır, göndermek sana kalır.', fields: [{ key: 'k', type: 'cards', label: 'Konu', cols: 3, options: [['Hata', 'Hata', 'Bir şey yanlış çalışıyor', 'triangle-alert'], ['İstek', 'İstek', 'Şu da olsun', 'lightbulb'], ['Soru', 'Soru', 'Nasıl yapılır', 'message-circle-question-mark']] }, { key: 't', label: 'Ne oldu, ne istersin?', type: 'textarea', rows: 6 }, { key: 'i', type: 'checkbox', label: 'Sürüm bilgisini ekle', value: true, hint: l.join(', ') }], ok: 'E-postayı aç', extra: [['kopya', 'Yazıyı kopyala']], check: v => v.t.trim() ? null : 'Birkaç sözcük yaz.' });
  if (!r) return; const body = r.t.trim() + (r.i ? '\n\n---\n' + l.join('\n') : ''); if (r.button === 'kopya') { await navigator.clipboard.writeText(`Kime: ${MAIL}\n\n${body}`); return toast('Kopyalandı. E-posta sayfanda yeni bir iletiye yapıştırabilirsin.', { ms: 7000 }); }
  web(`mailto:${MAIL}?subject=${encodeURIComponent('MarsPDF: ' + r.k)}&body=${encodeURIComponent(body)}`); toast(`E-posta açılmadıysa ${MAIL} adresine kendin yazabilirsin.`, { action: 'Adresi kopyala', onaction: copyMail, ms: 12000 });
}
const copyMail = () => navigator.clipboard.writeText(MAIL).then(() => toast('Adres kopyalandı.', { ms: 1800 }));
async function text(name, title) { const t = await fetch(new URL('../' + name, import.meta.url)).then(r => r.ok ? r.text() : Promise.reject(new Error('Dosya bulunamadı.'))).catch(e => { toast(e.message, { error: true }); return null; }); if (t) ask({ title, body: h('pre.licence', { tabIndex: 0 }, t), cancel: null, ok: 'Kapat', wide: true }); }

// ---------- sayfalar ----------
function article(a, close, open) {
  const can = a.c && (a.c === 'open' || a.c === 'palette' || CMD[a.c] && !CMD[a.c].hide?.());
  return h('details.qa', { open }, h('summary', {}, icon('chevron-right', 16), h('span', {}, a.q)), h('div', {}, a.s.length > 1 ? h('ol', {}, a.s.map(t => h('li', {}, t))) : h('p', {}, a.s[0]), a.n && h('p.tipn', {}, icon('lightbulb', 16), h('span', {}, a.n)), can && btn('play', a.c === 'settings' ? 'Ayarları aç' : a.c === 'feedback' ? 'Bize yaz' : 'Şimdi yap', () => { close(); start(a.c); }, 'sm')));
}
const tools = close => Object.entries(TABS).filter(([t]) => t !== 'Yardım').map(([t, groups]) => h('section', {}, h('h3', {}, t), h('ul.tools', {}, [...new Set(groups.flatMap(g => g[1]))].filter(id => CMD[id] && !CMD[id].hide?.()).flatMap(id => CMD[id].menu ? CMD[id].menu : [id]).map(id => { const c = CMD[id]; return h('li', {}, h('button', { type: 'button', onclick: () => { close(); start(id); } }, icon(c.ic, 18), h('span', {}, h('b', {}, c.l), h('small', {}, c.d)), c.key && h('kbd', {}, c.key))); }))));
const keys = () => [h('div.kgrid', {}, KEYS.map(([t, l]) => h('section', {}, h('h3', {}, t), h('dl', {}, l.flatMap(([k, d]) => [h('dt', {}, kbd(k)), h('dd', {}, d)])))))];
const news = yeni => [...yeni ? [[yeni.surum.replace(/\.0$/, ''), 'hazır bekliyor', yeni.notlar, btn('download', 'Güncelle', guncelle, 'sm')]] : [], ...NEWS.filter(n => n[4] !== (native ? 'tel' : 'pc'))].map(([v, when, l, dug]) => h('section', {}, h('h3', {}, `Sürüm ${v}`, h('small', {}, when)), dug || '', h('ul.news', {}, l.map(([t, d]) => h('li', {}, h('b', {}, t), h('span', {}, d))))));
function about() {
  return [h('div.abt', {}, h('img', { src: 'icon.svg', alt: '', width: 76, height: 76 }), h('div', {}, h('h3', {}, yazi(20)), native ? '' : h('p', {}, `Sürüm ${VERSION}`), h('p', {}, 'PDF okuyucu, düzenleyici ve dönüştürücü'), native && kutu())),
    h('div.facts', {}, h('section', {}, icon('code-xml', 22), h('div', {}, h('h4', {}, 'Açık kaynak'), h('p', {}, 'MarsPDF açık kaynaklı ve ücretsiz bir programdır. Kodunu inceleyebilir, değiştirebilir ve paylaşabilirsin (MIT lisansı).'), h('div.row', {}, SOURCE && btn('external-link', 'Kaynak koda git', () => web(SOURCE), 'sm'), native && btn('folder-open', 'Kaynak kodu aç', () => native.system('source').catch(e => toast(e.message, { error: true })), 'sm'), btn('scale', 'Lisans', () => text('LICENSE.txt', 'MarsPDF lisansı'), 'sm'), btn('heart-handshake', 'Kullanılan yazılımlar', () => text('LICENSES.txt', 'Kullanılan açık kaynak yazılımlar'), 'sm')))),
      h('section', {}, icon('badge-info', 22), h('div', {}, h('h4', {}, 'Yapan'), h('p', {}, `${MAKER} tarafından yapıldı.`))),
      h('section', {}, icon('mail', 22), h('div', {}, h('h4', {}, 'İletişim'), h('p', {}, h('a', { href: 'mailto:' + MAIL, target: '_blank', rel: 'noopener' }, MAIL)), h('div.row', {}, btn('send', 'Bize yaz', () => feedback(), 'sm'), btn('copy', 'Adresi kopyala', copyMail, 'sm')))),
      h('section', {}, icon('shield-check', 22), h('div', {}, h('h4', {}, 'Gizlilik'), h('p', {}, 'Belgelerin bu cihazda açılır ve işlenir. Yalnızca sen istersen dışarı gider: Drive\'a gönderdiğinde Google Drive\'ına, yapay zekâya bir şey sorduğunda Google Gemini\'ye.' + (native ? ' Program arada bir yeni sürümü çıkmış mı diye bakar, bunu yaparken seninle ya da belgelerinle ilgili bir şey göndermez.' : '') + ' Program kullanım bilgisi toplamaz, reklam göstermez.')))),
    h('p.muted.ver', {}, h('span', {}, `MarsPDF ${VERSION}`), iconBtn('copy', 'Sürüm bilgisini kopyala', async () => { await navigator.clipboard.writeText((await info()).join('\n')); toast('Kopyalandı.', { ms: 1500 }); }))];
}

export function help(at = 'basla', yeni) { // yeni: hazır bekleyen sürümün künyesi, Yenilikler'in başında gösterilir
  document.querySelector('dialog.help')?.close(); const d = h('dialog.dlg.help', { 'aria-label': 'Yardım' }), close = () => d.close(), groups = GUIDE.map(g => ({ ...g, l: pick(g.l) })).filter(g => g.l.length), all = groups.flatMap(g => g.l.map(a => ({ a, g, k: say(`${a.q} ${a.k || ''} ${g.t}`), full: say(a.s.join(' ') + ' ' + (a.n || '')) })));
  const extra = [['keys', 'Klavye kısayolları', 'keyboard'], ['tools', 'Bütün araçlar', 'layout-grid'], ['news', 'Yenilikler', 'sparkles'], ['about', 'Hakkında', 'badge-info']].filter(x => !(x[0] === 'keys' && isTouch)), body = h('div.hbody', { tabIndex: -1 }), nav = h('nav.hnav', { 'aria-label': 'Konular' });
  const q = h('input', { type: 'search', placeholder: 'Ne arıyorsun? Örneğin: imza, tablo, parola', 'aria-label': 'Yardımda ara', oninput: () => { const w = say(q.value).split(/\s+/).filter(Boolean); if (!w.length) return show(at); nav.querySelectorAll('.on').forEach(b => b.classList.remove('on')); const hits = all.map(x => ({ ...x, n: w.every(t => x.k.includes(t)) ? 2 : w.every(t => x.k.includes(t) || x.full.includes(t)) ? 1 : 0 })).filter(x => x.n).sort((x, y) => y.n - x.n), cmds = Object.entries(CMD).filter(([, c]) => !c.hide?.() && w.every(t => say(`${c.l} ${c.d}`).includes(t))).slice(0, 8);
    body.replaceChildren(h('h2', {}, 'Arama sonuçları'), ...hits.map((x, i) => article(x.a, close, i === 0 && hits.length < 4)), cmds.length ? h('section', {}, h('h3', {}, 'Düğmeler'), h('ul.tools', {}, cmds.map(([id, c]) => h('li', {}, h('button', { type: 'button', onclick: () => { close(); start(id); } }, icon(c.ic, 18), h('span', {}, h('b', {}, c.l), h('small', {}, c.d))))))) : '', hits.length || cmds.length ? '' : h('div.none', {}, h('p', {}, 'Bununla ilgili bir şey bulunamadı. Başka bir sözcükle dene ya da bize sor.'), btn('send', 'Bize yaz', () => { close(); feedback(); }, 'sm'))); body.scrollTop = 0; } });
  function show(id) { at = id; q.value = ''; nav.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.id === id); if (b.dataset.id === id) { b.setAttribute('aria-current', 'page'); b.scrollIntoView({ block: 'nearest', inline: 'center' }); } else b.removeAttribute('aria-current'); }); const g = groups.find(x => x.id === id), x = extra.find(e => e[0] === id); body.replaceChildren(h('h2', {}, g?.t || x[1]), ...(g ? g.l.map((a, i) => article(a, close, i === 0)) : { keys, tools: () => tools(close), news: () => news(yeni), about }[id]())); body.scrollTop = 0; }
  const item = ([id, t, ic]) => h('button', { type: 'button', 'data-id': id, onclick: () => show(id) }, icon(ic, 18), h('span', {}, t)); nav.append(...groups.map(g => item([g.id, g.t, g.ic])), h('hr'), ...extra.map(item));
  d.append(h('header', {}, h('b', {}, 'Yardım'), h('label.hseek', {}, icon('search', 16), q), iconBtn('x', 'Kapat', close)), nav, body); d.onclick = e => { if (e.target === d) close(); }; d.addEventListener('close', () => d.remove()); d.addEventListener('keydown', e => e.stopPropagation()); document.body.append(d); d.showModal(); show(groups.some(g => g.id === at) || extra.some(e => e[0] === at) ? at : 'basla'); (isTouch ? body : q).focus(); // telefonda klavye kendiliğinden açılmasın
}
export function yardimAra(s) { help(); const q = document.querySelector('dialog.help input[type=search]'); if (s) { q.value = s; q.dispatchEvent(new Event('input')); } }
export const calistir = id => start(id);
export function openTopic(a) { help(a.id); const d = document.querySelector('dialog.help'); for (const x of d.querySelectorAll('.qa')) { x.open = x.querySelector('summary').textContent === a.q; if (x.open) x.scrollIntoView({ block: 'nearest' }); } }
