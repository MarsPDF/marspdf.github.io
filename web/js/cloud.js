// Google Drive bağlantısı. PC'de jetonu ana program verir (native). Telefonda Google'ın giriş sayfasına gidilir, oturum.html'e dönülür; bir saatlik izin gizli bir çerçevede yenilenir.
import { WEB_CLIENT_ID, DRIVE } from './config.js';
import { native, h } from './ui.js';
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const F = 'id,name,modifiedTime,size,md5Checksum,appProperties';
let folder = null, tok = null, yen = null, denendi = 0;
try { tok = JSON.parse(localStorage.gtok || 'null'); } catch {}

export const cloud = {
  configured: false, hata: null,
  async init() { // Google'ın giriş sayfasından yeni dönüldüyse true
    this.configured = native ? await native.google('configured') : !!(WEB_CLIENT_ID || globalThis.__TEST_TOKEN__);
    if (globalThis.__TEST_TOKEN__) tok = { t: globalThis.__TEST_TOKEN__, exp: Infinity };
    if (native) { this._signed = await native.google('signedIn'); return false; }
    const { gdonus: d, gdurum: s } = localStorage; delete localStorage.gdonus; delete localStorage.gdurum; if (!d) return false;
    try { al(d, s); return true; } catch (e) { this.hata = e.message; return false; }
  },
  get signedIn() { return native ? !!this._signed : !!tok && tok.exp > Date.now() + 60000; },
  get known() { return this.signedIn || !!tok; }, // daha önce bağlanmış, yalnızca yenileme gerekiyor
  get hesap() { return localStorage.ghesap || ''; },
  async hazirla() { // istek göndermeden önce: izin bittiyse sessizce yeniler, olmazsa false
    if (this.signedIn) return true; if (native || !tok || !navigator.onLine || !yen && Date.now() - denendi < 3e5) return false; denendi = Date.now();
    try { await yenile(); return true; } catch (e) { console.warn('Google oturumu sessizce yenilenemedi:', e.message); return false; }
  },
  async signIn() {
    if (native) { if (!await native.google('signIn', this.hesap)) return false; this._signed = true; delete localStorage.ghesap; return; } // false: kullanıcı vazgeçti
    const s = crypto.randomUUID(); localStorage.gdurum = s; location.assign(adres(s, this.hesap ? { login_hint: this.hesap } : { prompt: 'select_account' })); await new Promise(r => addEventListener('pageshow', r, { once: true })); throw new Error('Google girişi yarım kaldı.'); // sayfa Google'a gider; geri tuşuyla dönülürse buraya düşer
  },
  async signOut() { // izin Google hesabında kalır: geri alınsa öbür cihazdaki oturum da kapanırdı
    if (native) { await native.google('signOut'); this._signed = false; } else { tok = null; delete localStorage.gtok; } delete localStorage.ghesap; folder = null;
  },
  async list() {
    const q = `'${await getFolder()}' in parents and trashed=false and mimeType='application/pdf'`;
    let out = [], page = ''; if (!this.hesap) j('/drive/v3/about?fields=user(emailAddress)').then(r => { localStorage.ghesap = r.user.emailAddress; dispatchEvent(new Event('ghesap')); }).catch(() => {});
    do {
      const r = await j(`/drive/v3/files?q=${enc(q)}&orderBy=modifiedTime%20desc&pageSize=200&fields=${enc(`nextPageToken,files(${F})`)}${page && '&pageToken=' + enc(page)}`);
      out.push(...r.files); page = r.nextPageToken;
    } while (page);
    return out;
  },
  meta: id => j(`/drive/v3/files/${id}?fields=${enc(F + ',trashed')}`),
  async download(id) { return new Uint8Array(await (await req(`/drive/v3/files/${id}?alt=media`)).arrayBuffer()); },
  async create(name, bytes, props = {}) {
    return upload('POST', '/upload/drive/v3/files', { name, mimeType: 'application/pdf', parents: [await getFolder()], appProperties: props }, bytes);
  },
  // Başka cihaz bu arada değiştirdiyse üstüne yazmaz, {conflict:true} döner
  async update(id, bytes, md5) {
    const m = await this.meta(id).catch(e => { if (e.status === 404) return { trashed: true }; throw e; });
    if (m.trashed || (md5 && m.md5Checksum !== md5)) return { conflict: true };
    return upload('PATCH', `/upload/drive/v3/files/${id}`, {}, bytes);
  },
  rename: (id, name) => j(`/drive/v3/files/${id}?fields=${enc(F)}`, { method: 'PATCH', body: JSON.stringify({ name }), headers: { 'Content-Type': 'application/json' } }),
  trash: id => j(`/drive/v3/files/${id}`, { method: 'PATCH', body: '{"trashed":true}', headers: { 'Content-Type': 'application/json' } }),
};
const enc = encodeURIComponent;
const adres = (state, o) => 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: WEB_CLIENT_ID, redirect_uri: new URL('oturum.html', location.href.replace(/[?#].*/, '')).href, response_type: 'token', scope: SCOPE, state, ...o });
function al(donus, durum) { // Google'ın adresin sonuna yazdığı yanıt
  const p = new URLSearchParams(donus.replace(/^#/, '')), e = p.get('error'); if (!durum || p.get('state') !== durum) throw new Error('Google girişi tamamlanamadı, tekrar dene.');
  if (e) throw new Error(e === 'access_denied' ? 'Google izni verilmedi.' : `Google girişi tamamlanamadı (${e}).`); if (!(p.get('scope') || '').split(' ').includes(SCOPE)) throw new Error('Drive izni verilmedi. Tekrar girip kutuyu işaretle.');
  tok = { t: p.get('access_token'), exp: Date.now() + p.get('expires_in') * 1000 }; localStorage.gtok = JSON.stringify(tok);
}
const yenile = () => yen ||= new Promise((res, rej) => { // tarayıcıda Google oturumu açıksa pencere açılmadan yeni izin gelir
  const s = crypto.randomUUID(), f = h('iframe', { hidden: true, title: 'Google oturumu' }), son = e => { clearTimeout(t); removeEventListener('message', gel); f.remove(); yen = null; if (e) rej(e); else res(); }, t = setTimeout(() => son(new Error('yanıt gelmedi')), 12000);
  const gel = m => { if (m.origin !== location.origin || m.source !== f.contentWindow || typeof m.data?.gdonus !== 'string') return; try { al(m.data.gdonus, s); son(); } catch (e) { son(e); } };
  addEventListener('message', gel); f.addEventListener('load', () => setTimeout(() => f.isConnected && son(new Error('çerçeve açılmadı')), 2000)); f.src = adres(s, { prompt: 'none', ...cloud.hesap && { login_hint: cloud.hesap } }); document.body.append(f);
});
async function token(force) {
  if (native) return native.google('token', !!force).catch(e => {
    if (/sona erdi|giriş yap/i.test(e.message)) { cloud._signed = false; e.auth = true; } else if (/ulaşılamadı/.test(e.message)) e.offline = true;
    throw e;
  });
  if (!await cloud.hazirla()) throw Object.assign(new Error('Google oturumunun süresi doldu.'), { auth: true });
  return tok.t;
}
async function req(url, o = {}, retry = true) {
  let r;
  const t = await token(!retry);
  try { r = await fetch(url.startsWith('http') ? url : DRIVE + url, { ...o, headers: { ...o.headers, Authorization: 'Bearer ' + t } }); }
  catch { throw Object.assign(new Error('İnternet bağlantısı yok.'), { offline: true }); }
  if (r.status === 401 && retry && native) return req(url, o, false);
  if (r.status === 401) { if (tok) tok.exp = 0; throw Object.assign(new Error('Google oturumunun süresi doldu.'), { auth: true }); }
  if (!r.ok) {
    const reason = await r.json().then(x => x.error?.errors?.[0]?.reason || x.error?.message, () => '');
    throw Object.assign(new Error(reason === 'storageQuotaExceeded' ? 'Google Drive alanın dolmuş.' : `Google Drive hatası (${r.status}) ${reason || ''}`), { status: r.status });
  }
  return r;
}
const j = (u, o) => req(u, o).then(r => r.status === 204 ? {} : r.json());
async function getFolder() {
  if (folder) return folder;
  return folder = await (getFolder.p ||= (async () => {
    const q = "mimeType='application/vnd.google-apps.folder' and trashed=false and appProperties has { key='marspdf' and value='folder' }";
    const r = await j(`/drive/v3/files?q=${enc(q)}&orderBy=createdTime&fields=files(id)`);
    if (r.files[0]) return r.files[0].id;
    return (await j('/drive/v3/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'MarsPDF', mimeType: 'application/vnd.google-apps.folder', appProperties: { marspdf: 'folder' } }) })).id;
  })().finally(() => { getFolder.p = null; }));
}
async function upload(method, path, meta, bytes) {
  const r = await req(`${path}?uploadType=resumable&fields=${enc(F)}`, { method, body: JSON.stringify(meta),
    headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'application/pdf' } });
  return j(r.headers.get('Location'), { method: 'PUT', body: new Blob([bytes], { type: 'application/pdf' }) });
}
