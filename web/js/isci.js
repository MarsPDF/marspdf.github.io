// Tarama işlerini ayrı iş parçacığına yollar; olmazsa sayfada yapar.
const uygun = (() => { try { return typeof Worker !== 'undefined' && !!new OffscreenCanvas(2, 2).getContext('2d'); } catch { return false; } })();
export function isci() {
  let w = null, no = 0, kapali = false; const bek = new Map(), sayfada = async (is, v) => (await import('./tarama-is.js')).ISLER[is](v);
  const dus = m => { w?.terminate(); w = null; for (const [, j] of bek.values()) j(new Error(m)); bek.clear(); };
  const hazir = new Promise(r => { // işçi "hazırım" demeden iş verilmez: açılamazsa işler kaybolmadan sayfada yapılır
    if (!uygun) return r(); try { w = new Worker(new URL('./tarama-is.js', import.meta.url), { type: 'module' }); } catch { return r(); } let acildi = false; const vaz = () => { if (acildi) return; acildi = true; w?.terminate(); w = null; r(); }; setTimeout(vaz, 9000);
    w.onmessage = ({ data }) => { if (data.hazir) { acildi = true; return r(); } const b = bek.get(data.no); bek.delete(data.no); if (b) data.hata ? b[1](new Error(data.hata)) : b[0](data.r); }; w.onerror = e => { e.preventDefault?.(); console.warn('işçi', e.message); vaz(); };
  });
  return {
    async cagir(is, v, aktar = []) { await hazir; if (kapali) throw new Error('kapandı'); return w ? new Promise((r, j) => { bek.set(++no, [r, j]); w.postMessage({ no, is, veri: v }, aktar); }) : sayfada(is, v); },
    get ayri() { return !!w; }, kapat: () => { kapali = true; dus('kapandı'); }
  };
}
let ortak; export const is = (ad, v, aktar) => (ortak ||= isci()).cagir(ad, v, aktar); // fotoğraf işleyen tek işçi
