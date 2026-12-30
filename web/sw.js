// Çevrimdışı açılış ve Android "Paylaş" menüsünden dosya alma
importScripts('sw-liste.js', 'js/yapi.js'); // dosya listesi ve sürüm: scripts/liste.mjs
const C = 'mars-' + self.SURUM, E = 'mars-ek-' + self.EK; // 0.5'ten önce "marspdf-" idi. E: istenince inen büyük dosyalar, yeni sürümde yeniden inmez
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(self.LISTE.map(u => new Request(u + '?v=' + self.SURUM, { cache: 'reload' })))).then(() => self.skipWaiting()))); // v: yayın değişirken eski ve yeni dosyalar karışmasın
self.addEventListener('activate', e => e.waitUntil((async () => {
  const k = await caches.keys(), eski = k.some(x => x.startsWith('marspdf-')); await Promise.all(k.filter(x => x !== C && x !== E).map(x => caches.delete(x))); await self.clients.claim();
  if (eski) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {}); // eski sayfa kendini yenilemeyi bilmiyor, bir kez biz yenileriz
})()));
async function paylasilan(istek) { // WhatsApp, Gmail ve başka uygulamalardan gelen dosyalar depoya konur, sayfa açılınca oradan alır
  let n = 0; try { const f = (await istek.formData()).getAll('dosya').filter(x => x instanceof Blob && x.size); n = f.length; const db = await DEPO.ac(); await new Promise((r, j) => { const t = db.transaction('shared', 'readwrite'); f.forEach(x => t.objectStore('shared').put(x)); t.oncomplete = r; t.onerror = t.onabort = () => j(t.error); }); db.close(); } catch (e) { console.error(e); n = 0; }
  return Response.redirect(n ? './#paylas' : './#paylas-olmadi', 303);
}
async function ek(yol) { const c = await caches.open(E), r = await c.match(yol); if (r) return r; const n = await fetch(yol + '?v=' + self.EK); if (n.ok) c.put(yol, n.clone()).catch(() => {}); return n; }
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (u.origin !== location.origin) return;
  if (e.request.method === 'POST' && u.pathname.endsWith('/paylas')) return e.respondWith(paylasilan(e.request));
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(C).then(c => c.match(e.request, { ignoreSearch: true }).then(r => r || (u.pathname.includes('/vendor/') ? ek(u.pathname) : fetch(e.request).then(n => { if (n.ok) c.put(e.request, n.clone()).catch(() => {}); return n; })))));
});
