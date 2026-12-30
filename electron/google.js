// Google girişi: sistem tarayıcısı + PKCE. Yenileme jetonu Windows'un kendi şifrelemesiyle saklanır.
const http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path');
const { app, shell, safeStorage } = require('electron');
const cfg = !app.isPackaged && process.env.MARSPDF_TEST_CFG ? JSON.parse(process.env.MARSPDF_TEST_CFG) : require('./google-config.json');
const T = app.isPackaged ? {} : process.env;
const AUTH = T.MARSPDF_TEST_AUTH || 'https://accounts.google.com/o/oauth2/v2/auth', TOKEN = T.MARSPDF_TEST_TOKEN || 'https://oauth2.googleapis.com/token';
const file = () => path.join(app.getPath('userData'), 'google.bin');
let refresh = null, access = null, pending = null;
function load() { if (refresh) return refresh; try { refresh = safeStorage.decryptString(fs.readFileSync(file())); } catch { refresh = null; } return refresh; }
async function post(body) {
  let r; try { r = await fetch(TOKEN, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: cfg.client_id, client_secret: cfg.client_secret, ...body }) }); } catch { throw new Error('Google\'a ulaşılamadı. İnternetini kontrol et.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { if (j.error === 'invalid_grant') { signOutLocal(); throw new Error('Google oturumu sona erdi. Çıkış yapıp yeniden giriş yap.'); } throw new Error('Google girişi başarısız: ' + (j.error_description || j.error || r.status)); }
  access = { t: j.access_token, exp: Date.now() + (j.expires_in - 60) * 1000 };
  if (j.refresh_token) { refresh = j.refresh_token; if (safeStorage.isEncryptionAvailable()) fs.writeFileSync(file(), safeStorage.encryptString(refresh)); }
  return j;
}
function signOutLocal() { refresh = access = null; fs.rmSync(file(), { force: true }); }
function signIn() {
  pending?.cancel();
  return new Promise((res, rej) => {
    const verifier = crypto.randomBytes(48).toString('base64url'), state = crypto.randomBytes(16).toString('hex'), scope = 'https://www.googleapis.com/auth/drive.file';
    let redirect; const srv = http.createServer(async (q, r) => {
      const u = new URL(q.url, redirect); if (u.pathname !== '/' || u.searchParams.get('state') !== state) { r.writeHead(404).end(); return; }
      const say = m => r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(`<!doctype html><title>MarsPDF</title><body style="font:18px system-ui;padding:60px;text-align:center">${m}`);
      try {
        if (!u.searchParams.get('code')) throw new Error('Google izni verilmedi.');
        const j = await post({ grant_type: 'authorization_code', code: u.searchParams.get('code'), code_verifier: verifier, redirect_uri: redirect });
        if (!String(j.scope || '').includes(scope)) { signOutLocal(); throw new Error('Drive izni verilmedi. Tekrar girip kutuyu işaretle.'); }
        say('Giriş tamam. Bu sekmeyi kapatıp MarsPDF\'e dönebilirsin.'); end(res);
      } catch (e) { say('Giriş tamamlanamadı. MarsPDF\'e dönüp tekrar dene.'); end(() => rej(e)); }
    });
    const end = f => { clearTimeout(t); pending = null; srv.close(); f(true); }, t = setTimeout(() => end(() => rej(new Error('Giriş süresi doldu, tekrar dene.'))), 180000);
    pending = { cancel: () => end(() => rej(new Error('Giriş yeniden başlatıldı.'))) };
    srv.on('error', e => end(() => rej(e)));
    srv.listen(0, '127.0.0.1', () => { redirect = `http://127.0.0.1:${srv.address().port}`;
      shell.openExternal(AUTH + '?' + new URLSearchParams({ client_id: cfg.client_id, redirect_uri: redirect, response_type: 'code', scope, state, access_type: 'offline', prompt: 'consent', code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256' })); });
  });
}
module.exports = {
  configured: () => !!cfg.client_id, signedIn: () => !!cfg.client_id && !!load(), signIn,
  async token(force) { if (!load()) throw new Error('Google ile giriş yap.'); if (force || !access || access.exp < Date.now()) await post({ grant_type: 'refresh_token', refresh_token: refresh }); return access.t; },
  async signOut() { const t = load(); signOutLocal(); if (t) await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', body: new URLSearchParams({ token: t }) }).catch(() => {}); },
};
