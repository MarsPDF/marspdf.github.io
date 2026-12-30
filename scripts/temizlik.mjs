// QR kodla aktarmanın geçici deposunda iki aydan uzun süre alınmamış belgeleri siler. "Temizlik" iş akışı haftada bir çalıştırır; uygulamalar da günde bir kez aynısını yapar (web/js/kopru.js, temizle).
// Gizli anahtar gerekmez: veritabanının kuralları (firebase/kurallar.json) yalnızca süresi dolmuş haftaların listelenmesine izin verir. Belgeler şifrelidir, burada açılamaz.
import fs from 'fs'; import path from 'path';
const K = process.env.KOPRU_ADRES || /KOPRU = '([^']+)'/.exec(fs.readFileSync(path.join(import.meta.dirname, '../web/js/config.js'), 'utf8'))[1], GUN = 864e5, HAFTA = 7 * GUN;
const db = async (is, yol) => { for (let i = 0; ; i++) { const r = await fetch(`${K}/${yol}.json${is === 'GET' ? '' : '?print=silent'}`, { method: is, signal: AbortSignal.timeout(60000) }).catch(e => ({ status: 0, ok: false, m: e.message })); if (r.ok) return is === 'GET' ? r.json() : null; if (i > 3 || r.status && r.status < 500 && r.status !== 429) throw new Error(`${is} ${yol.split('/')[0]}: ${r.status || r.m}`); await new Promise(k => setTimeout(k, 1000 * 3 ** i)); } };
let n = 0; for (let i = 0; i < 53; i++) { // bir yıl geriye kadar
  const h = Math.floor((Date.now() - 67 * GUN - i * HAFTA) / HAFTA) * HAFTA; for (const id of Object.keys(await db('GET', 'z/' + h) || {})) {
    if (!/^[0-9a-f]{32}$/.test(id)) continue; const oda = await db('GET', `d/${id}/99`); if (/^[0-9a-f]{32}$/.test(oda)) for (const y of ['a', 'b']) await db('DELETE', `k/${oda}/${y}/${id}`); for (const y of ['d/' + id, `k/${id}/p`, `k/${id}/t`]) await db('DELETE', y); await db('DELETE', `z/${h}/${id}`); n++; // listeden en son silinir: yarıda kalırsa gelecek sefer sürer
  }
}
console.log(n ? `${n} eski kayıt silindi.` : 'Silinecek eski kayıt yok.');
