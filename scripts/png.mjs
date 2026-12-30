// web/icon.svg ve simge çizimlerinden PNG simgeleri üretir: uygulama simgesi, kenarı kesilebilen (maskable) simge, iPhone simgesi, uzun basınca çıkan kısayollar
import { chromium } from 'playwright'; import fs from 'fs'; import path from 'path'; process.chdir(path.join(import.meta.dirname, '..'));
const b = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch()), p = await b.newPage(), s = fs.readFileSync('web/icon.svg', 'utf8'), ic = JSON.parse(fs.readFileSync('web/vendor/icons.js', 'utf8').replace(/^export default /, ''));
const cek = async (n, ic, ad) => { await p.setViewportSize({ width: n, height: n }); await p.setContent(`<style>body{margin:0}svg{display:block}</style>${ic}`); await p.screenshot({ path: 'web/' + ad, omitBackground: true }); };
const tam = k => s.replace(' rx="112"', '').replace(/(<rect[^>]*>)(.*)(<\/svg>)/s, `$1<g transform="translate(256 256) scale(${k}) translate(-256 -262)">$2</g>$3`), boy = (x, n) => x.replace('<svg ', `<svg width="${n}" height="${n}" `);
for (const n of [192, 512]) await cek(n, boy(s, n), `icon-${n}.png`);
await cek(512, boy(tam(.76), 512), 'icon-maske.png'); await cek(180, boy(tam(.88), 180), 'icon-apple.png');
for (const [ad, k] of [['tara', 'camera'], ['kimlik', 'id-card'], ['ac', 'folder-open']]) await cek(96, `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><circle cx="48" cy="48" r="48" fill="#f7e6df"/><g transform="translate(22 22) scale(2.1667)" fill="none" stroke="#b8432a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ic[k]}</g></svg>`, `kisayol-${ad}.png`);
await b.close();
