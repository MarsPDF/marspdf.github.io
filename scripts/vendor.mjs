// Kütüphaneleri node_modules'tan web/vendor içine hazırlar: npm run vendor
import fs from 'fs'; import path from 'path'; import { build } from 'esbuild'; import { execFileSync } from 'child_process'; import { gzipSync } from 'zlib';
process.chdir(path.join(import.meta.dirname, '..')); const N = 'node_modules/', V = 'web/vendor/', J = N + 'pdfjs-dist/', T = N + 'tesseract.js';
if (!fs.existsSync(V + 'fonts/LiberationSans-Regular.ttf')) throw new Error('web/vendor/fonts eksik: yazı tipleri kaynak kodla birlikte gelir, onları da kopyala.');
for (const d of fs.readdirSync(V)) if (d !== 'fonts') fs.rmSync(V + d, { recursive: true }); // yazı tipleri kaynakta durur, kalanı yeniden yapılır
for (const d of ['pdfjs', 'tess', 'tani']) fs.mkdirSync(V + d, { recursive: true });
const cp = (a, b) => fs.cpSync(a, V + b, { recursive: true });
cp(J + 'legacy/build/pdf.min.mjs', 'pdfjs/pdf.mjs'); cp(J + 'legacy/build/pdf.worker.min.mjs', 'pdfjs/pdf.worker.mjs'); for (const d of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) cp(J + d, 'pdfjs/' + d);
cp(N + '@cantoo/pdf-lib/dist/pdf-lib.esm.min.js', 'pdf-lib.js');
for (const f of ['tesseract.esm.min.js', 'worker.min.js']) cp(`${T}/dist/${f}`, 'tess/' + f); for (const f of ['', '-simd', '-relaxedsimd']) cp(`${T}-core/tesseract-core${f}-lstm.wasm.js`, `tess/tesseract-core${f}-lstm.wasm.js`);
for (const l of ['tur', 'eng', 'deu', 'fra', 'spa', 'ita', 'rus', 'ara']) cp(`${N}@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`, `tess/${l}.traineddata.gz`);
// yazı tanıma: modeller ve sözlükler kaynakla gelir (scripts/tani), çalıştıran ONNX Runtime Web paketten alınır
const O = N + 'onnxruntime-web/dist/'; for (const f of fs.readdirSync('scripts/tani')) if (f.endsWith('.gz')) cp('scripts/tani/' + f, 'tani/' + f); for (const f of ['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs']) fs.writeFileSync(V + 'tani/' + f, fs.readFileSync(O + f, 'utf8').replace(/^.*sourceMappingURL.*$/gm, '')); fs.writeFileSync(V + 'tani/ort.wasm.gz', gzipSync(fs.readFileSync(O + 'ort-wasm-simd-threaded.wasm'), { level: 9 }));
for (const f of ['fontkit', 'office', 'belge', 'tiff', 'forge', 'qr', 'qroku']) await build({ entryPoints: [`scripts/${f}.js`], outfile: `${V}${f}.js`, bundle: true, minify: true, format: 'esm', platform: 'browser', define: { global: 'globalThis' }, legalComments: 'eof', logLevel: 'error' });
for (const f of ['pdf-lib.js', 'fontkit.js']) fs.writeFileSync(V + f, fs.readFileSync(V + f, 'utf8').replace(/^.*sourceMappingURL.*$/gm, ''));
for (const s of ['icons', 'lisans', 'liste']) execFileSync(process.execPath, [`scripts/${s}.mjs`], { stdio: 'inherit' });
