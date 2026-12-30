// Aktarmanın görüşme yeri ve geçici deposu: Google'ın iki ayrı veritabanı, aynı işler (kopru.js kullanır).
// B: Cloud Firestore, googleapis.com üzerinden. Bazı şirket ve okul ağları A'nın adresini kapatır, bunu kapatmaz; yeni bağlantılar B'den kurulur. A: Realtime Database, 0.6 sürümüyle kurulmuş bağlantılar için.
// k/<oda> görüşme yeri (p bilgisayarın, t telefonun bağlantı bilgisi; a telefondan, b bilgisayardan giden belgelerin künyesi), d/<belge> şifreli parçalar, z/<hafta> temizlik listesi. Kuralları: firebase/
import { KOPRU, KOPRU2, PROJE } from './config.js';

const GUN = 864e5, HAFTA = 7 * GUN, H32 = /^[0-9a-f]{32}$/, IZ = 99; // IZ: A'da parçaların yanına yazılan oda adı, temizlikte künye de silinebilsin diye
export const hafta = (t = Date.now()) => String(Math.floor(t / HAFTA) * HAFTA), bekle = ms => new Promise(r => setTimeout(r, ms));
export const erisim = { a: null, b: null, degisti() {} }; // bu ağdan ulaşılıyor mu: true, false, null (daha denenmedi)
const ulasti = (y, v) => { if (erisim[y] !== v) { erisim[y] = v; erisim.degisti(); } };
export async function tekrar(fn, dur) { for (let i = 0; ; i++) try { return await fn(); } catch (e) { if (i > 2 || dur?.() || e.status && e.status < 500 && ![409, 429].includes(e.status)) throw e; await bekle(600 * 3 ** i); } }
async function iste(y, adres, is = 'GET', veri) { // -> yanıt; aranan şey yoksa null
  let r, j; try { r = await fetch(adres, { method: is, body: veri === undefined ? undefined : JSON.stringify(veri), cache: 'no-store', signal: AbortSignal.timeout(90000) }); j = r.status === 204 ? null : await r.json(); } catch { ulasti(y, false); throw Object.assign(new Error(globalThis.navigator?.onLine === false ? 'İnternet bağlantısı yok.' : 'Aktarma hizmetine ulaşılamıyor. İnternetini kontrol et.'), { offline: true }); }
  ulasti(y, true); if (r.ok) return j; if (r.status === 404) return null;
  throw Object.assign(new Error([401, 403].includes(r.status) ? 'Aktarma reddedildi. Cihazın tarih ve saat ayarını kontrol et.' : 'Aktarma hizmeti şu an yanıt vermiyor. Biraz sonra yeniden dene ya da iki cihazı aynı Wi-Fi\'ye bağla.'), { status: r.status });
}

// ---------- A: Realtime Database ----------
const ra = (is, yol, veri) => iste('a', `${KOPRU}/${yol}.json${is === 'GET' ? '' : '?print=silent'}`, is, veri), sil = (...l) => Promise.all(l.map(y => tekrar(() => ra('DELETE', y))));
export const A = {
  yaz: (oda, alan, s) => ra('PUT', `k/${oda}/${alan}`, s), cikar: (oda, ...alan) => sil(...alan.map(x => `k/${oda}/${x}`)), oku: async oda => await ra('GET', 'k/' + oda) || {}, sil: oda => sil('k/' + oda),
  parcaYaz: (id, i, s) => ra('PUT', `d/${id}/${i}`, s), parcaOku: (id, i) => ra('GET', `d/${id}/${i}`),
  async kayit(h, id, oda) { await tekrar(() => ra('PUT', `z/${h}/${id}`, true)); if (oda) await tekrar(() => ra('PUT', `d/${id}/${IZ}`, oda)); }, // oda yoksa id'nin kendisi bir oda adıdır
  kayitSil: (h, id) => sil(`z/${h}/${id}`), bitir: ({ id, h, oda, alan }) => sil(...oda ? [`k/${oda}/${alan}`] : [], `d/${id}`, ...h ? [`z/${h}/${id}`] : []), // belgenin bütün izleri
  async temizle(h) { const l = Object.keys(await ra('GET', 'z/' + h) || {}).filter(x => H32.test(x)).slice(0, 300); for (const id of l) { const oda = await ra('GET', `d/${id}/${IZ}`); if (H32.test(oda)) await sil(`k/${oda}/a/${id}`, `k/${oda}/b/${id}`); await sil(`d/${id}`, `k/${id}/p`, `k/${id}/t`); await ra('DELETE', `z/${h}/${id}`); } return l.length; }, // listeden en son silinir: yarıda kalırsa gelecek sefer sürer
  izle(oda, gel, seyrek) {
    let akis = null, veri = {}, kapali = false, zam, nobet, yok, n = 0; const nobetci = () => { clearTimeout(nobet); nobet = setTimeout(yeniden, 80000); }; // sunucu yarım dakikada bir ses verir
    const bak = () => A.oku(oda).then(v => { if (!kapali) gel(veri = v, true); }).catch(() => {}), kes = () => { akis?.close(); akis = null; clearTimeout(zam); clearTimeout(nobet); clearInterval(yok); };
    const yeniden = () => { kes(); if (kapali) return; if (n > 1) bak(); zam = setTimeout(baslat, Math.min(60000, 1500 * 2 ** n++)); };
    const isle = e => { nobetci(); clearInterval(yok); n = 0; ulasti('a', true); const { path, data } = JSON.parse(e.data), y = path.split('/').filter(Boolean); for (const [k, d] of e.type === 'patch' ? Object.entries(data) : [[null, data]]) { const z = k == null ? y : [...y, ...k.split('/')]; if (!z.length) { veri = d || {}; continue; } let o = veri; for (const q of z.slice(0, -1)) o = o[q] && typeof o[q] === 'object' ? o[q] : o[q] = {}; if (d === null) delete o[z.at(-1)]; else o[z.at(-1)] = d; } gel(veri, !y.length); };
    const baslat = () => { if (seyrek) { bak(); zam = setTimeout(baslat, 20000); return; } akis = new EventSource(`${KOPRU}/k/${oda}.json`); nobetci(); yok = setInterval(bak, 5000); /* bazı ağlar canlı yayını tutup geçirmez, ses gelene dek sorarak bakılır */ for (const t of ['put', 'patch']) akis.addEventListener(t, isle); akis.addEventListener('keep-alive', nobetci); for (const t of ['cancel', 'auth_revoked']) akis.addEventListener(t, yeniden); akis.onerror = () => { if (akis?.readyState === 2) yeniden(); }; };
    baslat(); return { bak, kapat() { kapali = true; kes(); }, tazele() { n = 0; kes(); baslat(); } };
  },
};

// ---------- B: Cloud Firestore ----------
// Yazmalar tek bir POST ile gider: ön izin sorusu (CORS) gerekmez, PUT ve DELETE'e izin vermeyen ağlardan da geçer.
const VT = `projects/${PROJE}/databases/(default)`, BD = `${KOPRU2}/v1/${VT}/documents`, ad = yol => `${VT}/documents/${yol}`, yazi = s => ({ stringValue: s }), alanYolu = x => { const [a, id] = x.split('/'); return id ? `${a}.\`${id}\`` : a; };
const isle = (...writes) => iste('b', BD + ':commit', 'POST', { writes }), cikarma = (oda, alan) => ({ update: { name: ad('k/' + oda), fields: {} }, updateMask: { fieldPaths: alan.map(alanYolu) }, currentDocument: { exists: true } }), silme = yol => ({ delete: ad(yol) });
const parcalar = async id => (await iste('b', `${BD}/d/${id}/p?pageSize=100&mask.fieldPaths=_`))?.documents?.map(d => ({ delete: d.name })) || [];
const odaCoz = f => { const o = {}; for (const [k, v] of Object.entries(f || {})) o[k] = v.mapValue ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([i, x]) => [i, x.stringValue])) : v.stringValue; return o; };
export const B = {
  yaz(oda, alan, s) { const [a, id] = alan.split('/'); return isle({ update: { name: ad('k/' + oda), fields: { [a]: id ? { mapValue: { fields: { [id]: yazi(s) } } } : yazi(s) } }, updateMask: { fieldPaths: [alanYolu(alan)] } }); },
  cikar: (oda, ...alan) => tekrar(() => isle(cikarma(oda, alan))), oku: async oda => odaCoz((await iste('b', `${BD}/k/${oda}`))?.fields), sil: oda => tekrar(() => isle(silme('k/' + oda))),
  parcaYaz: (id, i, s) => isle({ update: { name: ad(`d/${id}/p/${i}`), fields: { v: { bytesValue: s } } } }), parcaOku: async (id, i) => (await iste('b', `${BD}/d/${id}/p/${i}`))?.fields.v.bytesValue ?? null,
  kayit: (h, id, oda) => tekrar(() => isle({ update: { name: ad(`z/${h}/l/${id}`), fields: oda ? { o: yazi(oda) } : {} } })), kayitSil: (h, id) => tekrar(() => isle(silme(`z/${h}/l/${id}`))),
  async bitir({ id, h, oda, alan, n }) { const l = n ? Array.from({ length: n }, (_, i) => silme(`d/${id}/p/${i}`)) : await tekrar(() => parcalar(id)); if (h) l.push(silme(`z/${h}/l/${id}`)); if (oda && await tekrar(() => isle(cikarma(oda, [alan]), ...l))) return; if (l.length) await tekrar(() => isle(...l)); }, // oda çoktan silinmişse yalnızca parçalar
  async temizle(h) { const l = (await iste('b', `${BD}/z/${h}/l?pageSize=300`))?.documents || []; for (const d of l) { const id = d.name.split('/').pop(), oda = d.fields?.o?.stringValue; if (H32.test(oda)) await B.cikar(oda, 'a/' + id, 'b/' + id); else await B.cikar(id, 'p', 't'); await tekrar(async () => isle(...await parcalar(id), silme(`z/${h}/l/${id}`))); } return l.length; },
  izle(oda, gel, seyrek) { // Firestore'un dinleme kanalı: sunucu bir değişiklik olana dek yanıtı bekletir, her yanıttan sonra yeniden sorulur. Yayını biriktiren vekil sunuculardan da geçer
    let kapali = false, kes = null, zam, n = 0; const K = `${KOPRU2}/google.firestore.v1.Firestore/Listen/channel?VER=8&database=${encodeURIComponent(VT)}`, bak = () => B.oku(oda).then(v => { if (!kapali) gel(v, true); }).catch(() => {});
    const yeniden = () => { if (!kapali) zam = setTimeout(baslat, Math.min(60000, 1500 * 2 ** n++)); };
    const baslat = async () => {
      clearTimeout(zam); kes?.abort(); if (kapali) return; if (seyrek) { bak(); zam = setTimeout(baslat, 60000); return; } const ben = kes = new AbortController(); let nobet, v = {}, tam = false, son = 0;
      const sor = async (ek, govde) => { clearTimeout(nobet); nobet = setTimeout(() => ben.abort('süre'), 120000); const r = await fetch(`${K}${ek}&zx=${Math.random().toString(36).slice(2)}&t=1`, { method: govde ? 'POST' : 'GET', body: govde, cache: 'no-store', signal: ben.signal }), s = await r.text(), l = []; if (!r.ok) throw Object.assign(new Error('dinleme ' + r.status), { yanit: 1 }); for (let i = 0; i < s.length;) { const j = s.indexOf('\n', i), u = +s.slice(i, j); if (j < 0 || !(u > 0)) throw new Error('beklenmeyen yanıt'); l.push(...JSON.parse(s.slice(j + 1, j + 1 + u))); i = j + 1 + u; } return [l, r]; };
      try {
        const [l, r] = await sor(`&RID=${1 + Math.floor(Math.random() * 99998)}&CVER=22&X-HTTP-Session-Id=gsessionid`, new URLSearchParams({ headers: 'Content-Type:text/plain\r\n', count: 1, ofs: 0, req0___data__: JSON.stringify({ database: VT, addTarget: { documents: { documents: [ad('k/' + oda)] }, targetId: 2 } }) })), oturum = `&gsessionid=${encodeURIComponent(r.headers.get('x-http-session-id') || '')}&SID=${encodeURIComponent(l[0][1][1])}&RID=rpc&CI=1&TYPE=xmlhttp`;
        for (;;) { const [l] = await sor(`${oturum}&AID=${son}`); if (kapali) return; ulasti('b', true); let degisti = false;
          for (const [i, m] of l) { son = i; for (const o of m) { const t = o.targetChange; if (o.documentChange) { v = odaCoz(o.documentChange.document.fields); degisti = true; } else if (o.documentDelete || o.documentRemove) { v = {}; degisti = true; } else if (t?.targetChangeType === 'CURRENT') { if (!tam) { tam = true; degisti = false; n = 0; gel(v, true); } } else if (o === 'close' || o === 'stop' || o.error || t && ['REMOVE', 'RESET'].includes(t.targetChangeType)) throw Object.assign(new Error('dinleme kesildi ' + JSON.stringify(o).slice(0, 200)), { yanit: 1 }); } }
          if (degisti && tam) gel(v, false);
        }
      } catch (e) { if (kapali || kes !== ben) return; if (e.yanit) console.warn('köprü', e.message); else if (!tam) ulasti('b', false); yeniden(); /* çalışan bir dinleme kesildiyse ağ engelli sayılmaz: bazı vekil sunucular uzun süren isteği keser */ } finally { clearTimeout(nobet); }
    };
    baslat(); return { bak, kapat() { kapali = true; clearTimeout(zam); kes?.abort(); }, tazele() { n = 0; baslat(); } };
  },
};
export const YOL = { a: A, b: B };
