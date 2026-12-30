// Google girişinden buraya dönülür. Gizli çerçevedeyse yanıt sayfaya verilir, değilse uygulama açılıp yanıtı oradan alır.
const yanit = location.hash; history.replaceState(null, '', location.pathname);
if (parent !== self) parent.postMessage({ gdonus: yanit }, location.origin);
else { if (yanit.length > 1) localStorage.gdonus = yanit; location.replace('./'); }
