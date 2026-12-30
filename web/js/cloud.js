// Google Drive bağlantısı. PC'de jetonu ana program verir (native), telefonda Google'ın kendi oturum penceresi.
import { WEB_CLIENT_ID, DRIVE } from './config.js';
import { native } from './ui.js';
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const F = 'id,name,modifiedTime,size,md5Checksum,appProperties';
let folder = null, tok = null;
try { tok = JSON.parse(localStorage.gtok || 'null'); } catch {}

export const cloud = {
  configured: false, 
  async init() {
    this.configured = native ? await native.google('configured') : !!(WEB_CLIENT_ID || globalThis.__TEST_TOKEN__);
    if (globalThis.__TEST_TOKEN__) tok = { t: globalThis.__TEST_TOKEN__, exp: Infinity };
    if (native) this._signed = await native.google('signedIn');
    else if (WEB_CLIENT_ID) loadGis().catch(() => {}); // düğmeye basınca pencere engellenmesin diye önceden yükle
  },
  get signedIn() { return native ? !!this._signed : !!tok && tok.exp > Date.now() + 30000; },
  get known() { return this.signedIn || !!tok; }, // daha önce bağlanmış, yalnızca yenileme gerekiyor
  async signIn() {
    if (native) { await native.google('signIn'); this._signed = true; return; }
    await loadGis();
    await new Promise((res, rej) => {
      google.accounts.oauth2.initTokenClient({ client_id: WEB_CLIENT_ID, scope: SCOPE, prompt: tok ? '' : undefined,
        callback: r => {
          if (r.error) return rej(new Error(r.error_description || r.error));
          if (!google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) return rej(new Error('Drive izni verilmedi. Tekrar bağlanıp kutuyu işaretle.'));
          tok = { t: r.access_token, exp: Date.now() + r.expires_in * 1000 }; localStorage.gtok = JSON.stringify(tok); res();
        },
        error_callback: e => rej(new Error(e.type === 'popup_failed_to_open' ? 'Google penceresi açılamadı. Açılır pencerelere izin ver.' : 'Google penceresi kapatıldı.')) }).requestAccessToken();
    });
  },
  async signOut() {
    if (native) { await native.google('signOut'); this._signed = false; }
    else { try { google.accounts.oauth2.revoke(tok.t); } catch {} tok = null; delete localStorage.gtok; }
    folder = null;
  },
  async list() {
    const q = `'${await getFolder()}' in parents and trashed=false and mimeType='application/pdf'`;
    let out = [], page = '';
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
let gis;
const loadGis = () => gis ||= new Promise((res, rej) => {
  const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client';
  s.onload = res; s.onerror = () => { gis = null; rej(new Error('Google\'a ulaşılamadı. İnternetini kontrol et.')); };
  document.head.append(s);
});
async function token(force) {
  if (native) return native.google('token', !!force).catch(e => {
    if (/sona erdi|giriş yap/i.test(e.message)) { cloud._signed = false; e.auth = true; } else if (/ulaşılamadı/.test(e.message)) e.offline = true;
    throw e;
  });
  if (!cloud.signedIn) throw Object.assign(new Error('Google oturumunun süresi doldu.'), { auth: true });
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
