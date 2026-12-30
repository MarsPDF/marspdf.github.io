// QR kodla aktarmanın geçici depolarında iki aydan uzun süre alınmamış belgeleri siler. "Temizlik" iş akışı haftada bir çalıştırır; uygulamalar da günde bir kez aynısını yapar (web/js/kopru.js, temizle).
// Gizli anahtar gerekmez: veritabanlarının kuralları (firebase/) yalnızca süresi dolmuş haftaların listelenmesine izin verir. Belgeler şifrelidir, burada açılamaz.
globalThis.__KOPRU_BASE__ = process.env.KOPRU_ADRES; globalThis.__KOPRU2_BASE__ = process.env.KOPRU2_ADRES; const { YOL, hafta, tekrar } = await import('../web/js/depo.js');
let n = 0, hata = 0; for (const [ad, D] of Object.entries(YOL)) try { for (let i = 0; i < 53; i++) { const h = hafta(Date.now() - (67 + 7 * i) * 864e5); for (let s; (s = await tekrar(() => D.temizle(h)));) n += s; } } catch (e) { console.error(ad, e.message); hata++; } // bir yıl geriye kadar
console.log(n ? `${n} eski kayıt silindi.` : 'Silinecek eski kayıt yok.'); process.exit(hata ? 1 : 0);
