import { chromium } from 'playwright'; import fs from 'fs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }), p = await b.newPage(); const s = fs.readFileSync('web/icon.svg', 'utf8');
for (const n of [192, 512]) { await p.setViewportSize({ width: n, height: n }); await p.setContent(`<style>body{margin:0}svg{display:block;width:${n}px}</style>${s}`); await p.screenshot({ path: `web/icon-${n}.png`, omitBackground: true }); } await b.close();
