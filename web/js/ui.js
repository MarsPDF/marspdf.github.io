import ICONS from '../vendor/icons.js';
export const $ = (s, r = document) => r.querySelector(s);
export const native = window.native || null;
export const isTouch = matchMedia('(pointer:coarse)').matches;
export const tel = document.documentElement.classList.contains('tel'); // telefon uygulaması (giris.js belirler)
export const DIL = (globalThis.marsDil || localStorage.dil) === 'en' ? await import('./dil.js') : null; if (DIL) await DIL.baslat(tel).catch(e => console.error('dil', e)); // İngilizce arayüz: kodda Türkçe yazılan metinler ekrana çevrilerek gelir
export const dl = t => DIL ? DIL.cevir(t) : t, yeniAd = t => DIL ? DIL.ad(t) : t; // dl: belgeye yazılan hazır metinler, yeniAd: programın ürettiği dosya adları
const CEV = new Set(['title', 'aria-label', 'placeholder', 'alt', 'label']);

export function icon(name, size = 20) {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  return t.content.firstChild;
}
// h('button.cls', {onclick}, 'metin', el)  -> metinler her zaman textContent olarak eklenir
export function h(tag, props = {}, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name);
  if (cls.length) el.className = cls.join(' ');
  for (let [k, v] of Object.entries(props || {})) {
    if (DIL && typeof v === 'string' && CEV.has(k)) v = DIL.cevir(v);
    if (k.startsWith('aria-') && typeof v === 'boolean') { el.setAttribute(k, v); continue; }
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') Object.assign(el.style, v);
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter(k => k != null && k !== false).map(k => DIL && typeof k === 'string' ? DIL.cevir(k, true) : k));
  return el;
}
export const btn = (ic, label, onclick, cls = '') =>
  h('button.btn' + (cls ? '.' + cls : ''), { type: 'button', onclick }, ic && icon(ic, 18), h('span', {}, label));
export const iconBtn = (ic, label, onclick, cls = '') =>
  h('button.ibtn' + (cls ? '.' + cls : ''), { type: 'button', title: label, 'aria-label': label, onclick }, icon(ic));

// Parmakla çizilen ya da sürüklenen yüzeyler: dokunuşu tarayıcıya bırakmaz. Bırakınca Android hızlı bir çizimden hemen sonraki ilk dokunuşu yutuyor
export const cizilir = e => { if (isTouch) e.addEventListener('touchmove', x => { if (x.cancelable) x.preventDefault(); }, { passive: false }); return e; };
// Telefonda fare, sekme ve yan panel yok: yazılar ona göre değişir ("tıkla" yerine "dokun" gibi)
const SOZ = [['sonuç yeni (bir )?sekmede açılır, (eldeki|elindeki) belge değişmez', 'sonuç ayrı bir belge olarak belgelerine eklenir, eldeki belge değişmez'], ['beğendiysen kaydet', 'belgelerine eklendi'], ['yandaki sekmede duruyor', 'belgelerinde duruyor'], ['sırayı soldaki sayfalardan da değiştirebilirsin', 'sırayı "Sayfalar" menüsünden değiştirebilirsin'], ['yandaki içindekiler paneline', 'İçindekiler listesine'], ['yandaki paneldeki', 'listedeki'], ['yan panelde', 'listede'], ['bu bilgisayarda', 'bu telefonda'],
  ['çift tıklay', 'iki kez dokun'], ['çift tıkla', 'iki kez dokun'], ['sağ tıkla', 'basılı tut'], ['tıklayınca', 'dokununca'], ['tıklayıp', 'dokunup'], ['tıklayarak', 'dokunarak'], ['tıklayabil', 'dokunabil'], ['tıkladığın', 'dokunduğun'], ['tıkla(?![a-zçğıöşü])', 'dokun'], ["ya da Enter'a bas", ''], ['fareyle ', '']].map(([a, b]) => [new RegExp(a, 'gi'), b]);
export const soz = DIL ? t => t : tel ? t => typeof t === 'string' ? SOZ.reduce((s, [a, b]) => s.replace(a, m => /^[A-ZÇĞİÖŞÜ]/.test(m) ? b.charAt(0).toLocaleUpperCase('tr') + b.slice(1) : b), t) : t : t => t;
export const kapaDug = fn => tel && h('button.kapa', { type: 'button', 'aria-label': 'Bildirimi kapat', onclick: fn }, icon('x', 20)); // telefonda her bildirimin yanında durur
export function toast(msg, { action, onaction, actions, error, ms = tel && !action && !actions ? 3500 : 5000 } = {}) { // actions: [[yazı, işlev], ...]
  msg = soz(msg); const t = h('div.toast' + (error ? '.err' : ''), {}, h('span', {}, msg),
    (actions || (action ? [[action, onaction]] : [])).map(([l, f]) => h('button', { type: 'button', onclick: () => { t.remove(); f(); } }, l)), kapaDug(() => t.remove()));
  const box = $('#toasts'); for (const o of [...box.children]) if (o.firstChild.textContent === msg) o.remove(); const eski = [...box.querySelectorAll('.toast:not(.ilr)')].filter(o => !tel || o.matches('.err') || o.querySelector('button:not(.kapa)') || void o.remove()); for (let i = 0; i < eski.length - (tel ? 1 : 2); i++) eski[i].remove(); box.append(t); // telefonda bilgi yazıları üst üste birikmez, düğmeli olan bir süre daha durur
  if (ms) setTimeout(() => t.remove(), error ? Math.max(9000, ms) : ms);
  return t;
}
let tipT, tipEl; const hideTip = () => { clearTimeout(tipT); tipEl?.remove(); tipEl = null; };
export function tip(b, title, text, key) { // düğmenin ne işe yaradığını anlatan balon
  b.setAttribute('aria-description', text || ''); if (isTouch) return b; b.addEventListener('pointerenter', () => { hideTip(); tipT = setTimeout(() => { if (!b.isConnected) return; tipEl = h('div.tip', { role: 'tooltip' }, h('b', {}, title, key && h('kbd', {}, key)), text && h('span', {}, text)); document.body.append(tipEl); const r = b.getBoundingClientRect(), w = tipEl.offsetWidth; tipEl.style.left = Math.max(6, Math.min(r.left, innerWidth - w - 6)) + 'px'; tipEl.style.top = r.bottom + 6 + 'px'; }, 450); });
  for (const e of ['pointerleave', 'pointerdown']) b.addEventListener(e, hideTip); return b;
}
// Pencere: fields = [{key,label,type,value,options,hint,half,adv,show(v)}]; sonuç nesnesi ya da null döner. check(v): sorun varsa iletisini döndürür, pencere kapanmaz
// Başlık üstte, uyarı ve düğmeler altta hep görünür; içerik sığmazsa yalnızca ortası (.dic) kayar
export function ask({ title, text, body, fields = [], ok = 'Tamam', cancel = 'Vazgeç', extra, danger, wide, cls, check, onchange, onopen }) {
  extra ||= []; // koşullu yazılınca false gelebilir
  return new Promise(res => {
    const inputs = {}, rows = new Map(), err = h('p.ferr', { role: 'alert', hidden: true }), read = () => Object.fromEntries(fields.filter(f => f.key && inputs[f.key]).map(f => [f.key, inputs[f.key].get()]));
    const d = h('dialog.dlg' + (wide ? '.wide' : '') + (cls ? '.' + cls : '') + (fields.some(Boolean) || body ? '.form' : '.yalin')); hideTip(); let result = null; const close = v => { result = v; d.close(); };
    const sync = () => { const v = read(); for (const [f, el] of rows) if (f.show) el.hidden = !f.show(v); err.hidden = true; onchange?.(v, api); }, api = { set: (k, v) => { inputs[k].set(v); sync(); }, read, close, el: d, input: k => inputs[k].el };
    const make = f => {
      if (f.type === 'head') return h('h3.fhead', {}, f.label); if (f.type === 'note') return h('p.fnote', {}, f.label); if (f.type === 'body') return f.body;
      const p = { id: 'f_' + f.key }, hint = f.hint && h('small.fhint', {}, soz(f.hint)), half = f.half ? '.half' : '';
      if (f.type === 'cards') { const l = f.options.map(([v, t, s, ic]) => h('label.card', {}, h('input', { type: 'radio', name: 'f_' + f.key, value: v, checked: v === (f.value ?? f.options[0][0]), onchange: sync }), ic && icon(ic, 20), h('span', {}, h('b', {}, t), s && h('small', {}, soz(s))))); inputs[f.key] = { el: l[0], get: () => l.map(x => x.firstChild).find(x => x.checked)?.value, set: v => l.forEach(x => { x.firstChild.checked = x.firstChild.value === v; }) }; return h('div.field' + half, { role: 'radiogroup', 'aria-label': f.label || title }, f.label && h('span', {}, f.label), h('div.cards' + (f.cols ? '.c' + f.cols : ''), {}, l), hint); }
      if (f.type === 'multi') { const on = new Set(f.value || []), l = f.options.map(([v, t]) => h('label.chip', {}, h('input', { type: 'checkbox', value: v, checked: on.has(v), onchange: sync }), h('span', {}, t))); inputs[f.key] = { el: l[0], get: () => l.map(x => x.firstChild).filter(x => x.checked).map(x => x.value), set: v => l.forEach(x => { x.firstChild.checked = v.includes(x.firstChild.value); }) }; return h('div.field' + half, { role: 'group', 'aria-label': f.label }, h('span', {}, f.label), h('div.chips', {}, l), hint); }
      const i = f.type === 'textarea' ? h('textarea', { ...p, rows: f.rows || 5, value: f.value ?? '', placeholder: f.placeholder || '' })
        : f.type === 'select' ? h('select', p, f.options.map(([v, l]) => h('option', { value: v, selected: v === f.value }, l)))
        : f.type === 'checkbox' ? h('input', { ...p, type: 'checkbox', checked: !!f.value })
        : h('input', { ...p, ...(tel && (f.type || 'text') === 'text' ? { type: 'search', role: 'textbox', enterKeyHint: 'done' } : { type: f.type || 'text' }), /* arama kutusunda telefon, klavyenin üstüne parola ve kart çubuğu koymaz */ value: f.value ?? '', min: f.min, max: f.max, step: f.step || (f.type === 'number' ? 'any' : null), placeholder: f.placeholder || '', autocomplete: f.type === 'password' ? 'new-password' : 'off', spellcheck: false });
      i.addEventListener('input', sync); inputs[f.key] = f.type === 'checkbox' ? { el: i, get: () => i.checked, set: v => { i.checked = v; } } : { el: i, get: () => i.value, set: v => { i.value = v; } };
      return h('label.field' + (f.type === 'checkbox' ? '.chk' : '') + half, {}, h('span', {}, soz(f.label), f.type === 'checkbox' ? hint : null), i, f.type === 'checkbox' ? null : hint);
    };
    const put = l => l.filter(Boolean).map(f => { const el = make(f); rows.set(f, el); return el; }); fields = fields.filter(Boolean); const main = put(fields.filter(f => !f.adv)), adv = put(fields.filter(f => f.adv)), done = async v => { const m = v && await check?.(v); if (m) { err.textContent = m; err.hidden = false; return; } close(v); };
    const dal = main.length || adv.length ? h('div.dal', {}, main.length ? h('div.fields', {}, main) : null, adv.length ? h('details.adv', { ontoggle: e => { localStorage.advOpen = e.target.open ? 1 : ''; }, open: !!localStorage.advOpen }, h('summary', {}, 'Daha fazla ayar'), h('div.fields', {}, adv)) : null) : null, dic = h('div.dic', {}, text && h('p', {}, soz(text)), body, dal);
    const kenar = () => { let ust = false, alt = false; for (const x of [dic, dal]) if (x && /auto|scroll/.test(getComputedStyle(x).overflowY)) { ust ||= x.scrollTop > 1; alt ||= x.scrollHeight - x.scrollTop - x.clientHeight > 1; } d.classList.toggle('ustu', ust); d.classList.toggle('alti', alt); }; dic.addEventListener('scroll', kenar, { capture: true, passive: true }); const ro = new ResizeObserver(kenar); for (const x of [dic, ...dic.children, ...(dal?.children || [])]) ro.observe(x);
    d.append(h('form', { onsubmit: e => { e.preventDefault(); done({ ...read(), button: 'ok' }); } },
      h('h2', {}, title), dic.childNodes.length ? dic : null, h('div.dalt', {}, err, h('div.row.end', {},
        cancel && h('button.btn', { type: 'button', onclick: () => close(null) }, cancel),
        extra.map(([id, l, cls]) => h('button.btn' + (cls ? '.' + cls : ''), { type: 'button', onclick: () => close({ ...read(), button: id }) }, l)),
        ok && h('button.btn.primary' + (danger ? '.danger' : ''), { type: 'submit' }, ok)))));
    d.addEventListener('close', () => { ro.disconnect(); d.remove(); res(result); });
    document.body.append(d); if (tel && (body || fields.length > 1 || !main.length)) Object.assign(d.querySelector('h2'), { tabIndex: -1, autofocus: true }); d.showModal(); sync(); /* telefonda klavye yalnızca tek bir şey yazılacaksa kendiliğinden açılır */
    if (!d.querySelector('[autofocus]')) { const ilk = [...d.querySelectorAll('.dic :is(input,select,textarea,button,a[href],[tabindex="0"]),.dalt button')].find(x => !x.disabled && x.offsetParent); (ilk?.type === 'radio' && [...d.querySelectorAll('input[type=radio]:checked')].find(x => x.name === ilk.name) || ilk)?.focus({ preventScroll: true }); } onopen?.(api); // kayan bölüm odağı kapmasın, ilk alana gitsin
  });
}
export function busy(msg, { stop, alt, ek, dur = 'Durdur' } = {}) { // stop: durdurma düğmesi (işlevse basılınca çağrılır); alt: başlığın altına açıklama; ek: [yazı, işlev] ikinci düğme; set(yazı, oran) ilerleme çubuğunu doldurur
  let quit = false; const label = h('span', {}, msg), fill = h('b'), bar = h('div.pbar', { hidden: true }, fill), b = stop && h('button.btn.sm', { type: 'button', onclick: () => { quit = true; b.disabled = true; if (!alt) label.textContent = 'Durduruluyor…'; if (typeof stop === 'function') stop(); } }, dur);
  const o = h('div.busy', {}, alt ? h('div.box.anlat', { role: 'alertdialog', onkeydown: e => { if (e.key === 'Escape') b?.click(); } }, h('i.spin'), h('div.btxt', {}, label, h('p', {}, alt), bar, h('div.bdug', {}, b, ek && h('button.btn.sm', { type: 'button', onclick: ek[1] }, ek[0])))) : h('div.box', {}, h('i.spin'), h('div.btxt', {}, label, bar), b)); document.body.append(o); if (alt) o.querySelector('button:last-child')?.focus();
  return { set: (m, r) => { if (quit) return; if (m) label.textContent = m; bar.hidden = r == null; if (r != null) fill.style.width = Math.max(2, Math.min(100, r * 100)) + '%'; }, stop: () => quit, done: () => o.remove() };
}
// Telefonda alttan açılan sayfa: tutamağı aşağı çekince, dışına dokununca ya da geri tuşuyla kapanır -> {el, kapat}
export function yaprak({ baslik, bas, cls, kapaninca } = {}, ...ic) {
  const d = h('dialog.dlg.yap' + (cls ? '.' + cls : ''), { 'aria-label': baslik || 'Seçenekler' }), kapat = () => d.close(), ust = h('div.yust', {}, h('i.tut'), bas || baslik && h('h2', {}, baslik)); let y0 = null, dy = 0;
  cizilir(ust).onpointerdown = e => { if (e.target.closest('button,input')) return; y0 = e.clientY; dy = 0; ust.setPointerCapture(e.pointerId); d.classList.add('cekiliyor'); }; ust.onpointermove = e => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); d.style.translate = `0 ${dy}px`; };
  ust.onpointerup = ust.onpointercancel = () => { if (y0 == null) return; y0 = null; d.classList.remove('cekiliyor'); if (dy > 80) kapat(); else d.style.translate = ''; };
  d.append(ust, h('div.yic', {}, ...ic)); d.onclick = e => { if (e.target === d) kapat(); }; d.addEventListener('close', () => { d.remove(); kapaninca?.(); }); document.body.append(d); d.showModal(); d.focus(); return { el: d, kapat };
}
export const satir = (ic, ad, alt, fn, cls = '') => h('button.satir' + (cls ? '.' + cls : ''), { type: 'button', onclick: fn }, icon(ic, 22), h('span', {}, h('b', {}, ad), alt && h('small', {}, alt)));
export function menu(anchor, items, baslik) {
  if (tel) { const y = yaprak({ baslik }, items.filter(Boolean).map(([ic, l, fn, cls]) => satir(ic, l, null, () => { y.kapat(); fn(); }, cls))); return; }
  document.querySelectorAll('.menu').forEach(m => m.remove());
  const m = h('div.menu', { role: 'menu' }, items.filter(Boolean).map(([ic, l, fn, cls]) =>
    h('button' + (cls ? '.' + cls : ''), { type: 'button', role: 'menuitem', onclick: () => { m.remove(); fn(); } }, icon(ic, 17), h('span', {}, l))));
  document.body.append(m);
  const r = anchor.getBoundingClientRect(), b = m.getBoundingClientRect();
  m.style.left = Math.max(6, Math.min(r.left, innerWidth - b.width - 6)) + 'px';
  m.style.top = (r.bottom + b.height + 6 > innerHeight ? Math.max(6, r.top - b.height - 4) : r.bottom + 4) + 'px';
  setTimeout(() => addEventListener('pointerdown', function f(e) { if (!m.contains(e.target)) m.remove(); if (!m.isConnected) removeEventListener('pointerdown', f, true); }, true));
}
export function pickFiles({ accept, multiple, capture, telefondan } = {}) { // telefonda PDF istenince önce uygulamadaki belgeler gösterilir
  if (tel && !telefondan && /pdf/.test(accept || '')) return import('./tel.js').then(t => t.dosyaSec({ accept, multiple }));
  return new Promise(res => {
    const i = h('input', { type: 'file', accept, multiple, style: { display: 'none' } });
    if (capture) i.setAttribute('capture', 'environment');
    i.addEventListener('change', () => { res([...i.files]); i.remove(); });
    i.addEventListener('cancel', () => { res([]); i.remove(); });
    document.body.append(i); i.click();
  });
}
const cikan = []; let cikT; // telefonda üretilen dosyalar: birlikte çıkanlar tek pencerede gösterilir, oradan paylaşılır ya da kaydedilir
export function downloadBytes(name, bytes, type = 'application/pdf') {
  name = yeniAd(name);   if (!tel) return indir(name, bytes, type); cikan.push([name, bytes, type]); clearTimeout(cikT); cikT = setTimeout(async () => (await import('./posta.js')).cikti(cikan.splice(0)), 450);
}
export function indir(name, bytes, type = 'application/pdf') {
  const u = URL.createObjectURL(new Blob([bytes], { type }));
  const a = h('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}
export const fmtSize = n => n > 1073741824 ? (n / 1073741824).toFixed(1).replace('.', ',') + ' GB' : n > 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
export const fmtDate = d => new Date(d).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const pdfName = n => { n = (n || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').trim() || 'Belge'; return /\.pdf$/i.test(n) ? n : n + '.pdf'; };
export async function toImage(blob) { // EXIF yönü uygulanmış bitmap
  try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); }
  catch { const im = new Image(); im.src = URL.createObjectURL(blob); await im.decode(); return im; }
}
