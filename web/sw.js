// Çevrimdışı açılış ve Android "Paylaş" menüsünden dosya alma
importScripts('sw-liste.js'); // dosya listesi ve sürüm: scripts/liste.mjs
const C = 'marspdf-' + self.SURUM;
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(self.LISTE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => e.waitUntil((async () => { // eski sürümle açık kalan sayfa bir kez yenilenir, yoksa yenisi ancak ikinci açılışta görünür
  const k = await caches.keys(), eski = k.some(x => x !== C && x.startsWith('marspdf-')); await Promise.all(k.filter(x => x !== C).map(x => caches.delete(x))); await self.clients.claim();
  if (eski) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (u.origin !== location.origin) return;
  if (e.request.method === 'POST' && u.pathname.endsWith('/paylas')) { e.respondWith((async () => {
    const f = (await e.request.formData()).getAll('dosya'); const db = await new Promise((r, j) => { const q = indexedDB.open('marspdf', 3); q.onsuccess = () => r(q.result); q.onerror = j; q.onupgradeneeded = () => { const d = q.result, have = d.objectStoreNames; if (!have.contains('scan')) d.createObjectStore('scan', { keyPath: 'id' }); if (!have.contains('queue')) d.createObjectStore('queue', { keyPath: 'id' }); if (!have.contains('shared')) d.createObjectStore('shared', { autoIncrement: true }); if (!have.contains('rec')) d.createObjectStore('rec', { keyPath: 'id' }); if (!have.contains('sayfa')) d.createObjectStore('sayfa', { keyPath: 'id' }); }; });
    await new Promise((r, j) => { const t = db.transaction('shared', 'readwrite'); f.forEach(x => t.objectStore('shared').put(x)); t.oncomplete = r; t.onerror = j; }); return Response.redirect('./#paylas', 303); })()); return; }
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(n => { if (n.ok) { const k = n.clone(); caches.open(C).then(c => c.put(e.request, k)); } return n; })));
});
