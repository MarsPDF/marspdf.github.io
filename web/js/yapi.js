// Telefon deposunun yapısı (IndexedDB). Hem sayfa hem sw.js kullanır; sw.js importScripts ile aldığı için burada import ve export yok.
globalThis.DEPO = {
  ad: 'marspdf', surum: 5,
  // scan: süren taramanın sayfaları, sayfa: bitmiş taramaların fotoğrafları, belge: listedeki belgelerin bilgisi ve küçük resmi, icerik: belgelerin kendisi, yazi: belgelerin içindeki yazı (arama için), klasor: klasörler, shared: başka uygulamadan paylaşılan dosyalar, rec: kaydedilmemiş belgelerin yedeği
  kur(q, eski) {
    const d = q.result, t = q.transaction, al = (ad, o = { keyPath: 'id' }) => d.objectStoreNames.contains(ad) ? t.objectStore(ad) : d.createObjectStore(ad, o);
    for (const ad of ['scan', 'rec', 'sayfa', 'klasor', 'yazi']) al(ad); al('shared', { autoIncrement: true }); const belge = al('belge'), icerik = al('icerik');
    if (eski && eski < 4 && d.objectStoreNames.contains('queue')) t.objectStore('queue').openCursor().onsuccess = e => { // 0.5'ten önce taramalar "queue" içinde duruyordu
      const c = e.target.result; if (!c) return void d.deleteObjectStore('queue'); const { id, name, bytes, yerel, time, sayfa, elden } = c.value;
      icerik.put({ id, bytes }); belge.put({ id, ad: name.replace(/\.pdf$/i, ''), zaman: time || Date.now(), boy: bytes.length, tur: 'tarama', sayfa, elden, gonder: yerel ? 0 : 1 }); c.continue(); };
  },
  ac() { return new Promise((ok, hata) => { const q = indexedDB.open(this.ad, this.surum); q.onupgradeneeded = e => this.kur(q, e.oldVersion); q.onsuccess = () => ok(q.result); q.onerror = () => hata(q.error); }); },
};
