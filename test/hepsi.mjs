// Bütün denemeler: npm test. Chrome kurulu olmalı. Paketlenmiş programı denemek için ELECTRON ve APPDIR ortam değişkenlerini ver.
import { spawnSync } from 'child_process'; const run = (...a) => { console.log('\n=== ' + a.join(' ')); return spawnSync(process.execPath, a, { stdio: 'inherit' }).status === 0; };
if (!run('test/ornekler.mjs')) process.exit(1); const bad = []; // sıra önemli: telefon denemesi taranmış belgeyi, "cevir" Word dosyasını üretir
for (const a of [['test/tel.mjs'], ['test/telefon.mjs'], ['test/kamera.mjs'], ...['yazi', 'liste', 'yorum', 'sayfa', 'cevir', 'koru', 'form', 'ek', 'diger', 'krom'].map(k => ['test/pc.mjs', k]), ['test/electron.mjs'], ['test/kurulum.mjs'], ['test/word.mjs'], ['test/masaustu.mjs'], ['test/yapay.mjs']]) if (!run(...a)) bad.push(a.join(' '));
console.log(bad.length ? `\nHATALI: ${bad.join(', ')}` : '\nHEPSI TAMAM'); process.exit(bad.length ? 1 : 0);
