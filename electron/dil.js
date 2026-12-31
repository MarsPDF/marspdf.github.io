// Windows'un kendi pencereleri (dosya aç, kaydet, klasör seç) ve giriş sayfası da arayüzün dilinde olsun. Sözlük arayüzle ortak: web/js/en.js
const fs = require('fs'), path = require('path'); let D = null, yer = '';
exports.yukle = (kok, veri) => { yer = path.join(veri, 'dil.txt'); try { if (fs.readFileSync(yer, 'utf8').trim() !== 'en') return; const s = fs.readFileSync(path.join(kok, 'web/js/en.js'), 'utf8'); D = new Map(JSON.parse(s.slice(s.indexOf('['), s.lastIndexOf(']') + 1))); } catch { /* dil seçilmemiş: Türkçe */ } };
const dl = exports.dl = t => D?.get(t) ?? t; exports.ingilizce = () => !!D;
exports.sec = dil => { if (dil === 'en') fs.writeFileSync(yer, 'en'); else fs.rmSync(yer, { force: true }); };
const cevir = o => o && D ? { ...o, ...Object.fromEntries(['title', 'buttonLabel', 'message', 'detail'].filter(k => o[k]).map(k => [k, dl(o[k])])), ...(o.filters && { filters: o.filters.map(f => ({ ...f, name: dl(f.name) })) }), ...(o.buttons && { buttons: o.buttons.map(dl) }) } : o;
exports.sarmala = dialog => { for (const k of ['showOpenDialog', 'showSaveDialog', 'showMessageBox']) { const f = dialog[k].bind(dialog); dialog[k] = (...a) => f(...a.map((x, i) => i === a.length - 1 ? cevir(x) : x)); } };
