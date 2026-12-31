// Google girişi: sistem tarayıcısı + PKCE. İstekler net.fetch ile gider: Windows'un vekil sunucu ve sertifika ayarlarına uyar (şirket ağları). Yenileme jetonu Windows'un kendi şifrelemesiyle saklanır.
const { dl, ingilizce } = require('./dil.js');
const http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path');
const { app, shell, safeStorage, net } = require('electron');
const cfg = !app.isPackaged && process.env.MARSPDF_TEST_CFG ? JSON.parse(process.env.MARSPDF_TEST_CFG) : require('./google-config.json');
const T = app.isPackaged ? {} : process.env;
const AUTH = T.MARSPDF_TEST_AUTH || 'https://accounts.google.com/o/oauth2/v2/auth', TOKEN = T.MARSPDF_TEST_TOKEN || 'https://oauth2.googleapis.com/token';
const file = () => path.join(app.getPath('userData'), 'google.bin'), LOGO = fs.readFileSync(path.join(__dirname, '../web/icon.svg'), 'utf8');
let refresh = null, access = null, pending = null;
function load() { if (refresh) return refresh; try { refresh = safeStorage.decryptString(fs.readFileSync(file())); } catch { refresh = null; } return refresh; }
async function post(body) {
  let r; try { r = await net.fetch(TOKEN, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: cfg.client_id, ...cfg.client_secret && { client_secret: cfg.client_secret }, ...body }).toString() }); } catch { throw new Error('Google\'a ulaşılamadı. İnternetini kontrol et.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { if (j.error === 'invalid_grant') { signOutLocal(); throw new Error('Google oturumu sona erdi. Çıkış yapıp yeniden giriş yap.'); } throw new Error('Google girişi başarısız: ' + (j.error_description || j.error || r.status)); }
  access = { t: j.access_token, exp: Date.now() + (j.expires_in - 60) * 1000 };
  if (j.refresh_token) { refresh = j.refresh_token; if (safeStorage.isEncryptionAvailable()) fs.writeFileSync(file(), safeStorage.encryptString(refresh)); }
  return j;
}
function signOutLocal() { refresh = access = null; fs.rmSync(file(), { force: true }); }
function signIn(hesap) { // hesap: oturumu bitmiş hesabı yeniden seçtirmemek için; vazgeçilirse false döner
  pending?.cancel();
  return new Promise((res, rej) => {
    const verifier = crypto.randomBytes(48).toString('base64url'), state = crypto.randomBytes(16).toString('hex'), scope = 'https://www.googleapis.com/auth/drive.file';
    let redirect; const srv = http.createServer(async (q, r) => {
      const u = new URL(q.url, redirect); if (u.pathname !== '/' || u.searchParams.get('state') !== state) { r.writeHead(404).end(); return; }
      const say = (b, m) => r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(`<!doctype html><html lang="${ingilizce() ? 'en' : 'tr'}"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MarsPDF</title><style>:root{color-scheme:light dark}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f6f3f1;color:#241b19;font:17px/1.5 'Segoe UI',system-ui,sans-serif}main{text-align:center;padding:32px}svg{width:76px;height:76px;border-radius:18px}h1{font-size:25px;margin:18px 0 6px}p{margin:0;color:#6b5d58}@media(prefers-color-scheme:dark){body{background:#1d1614;color:#f3ebe8}p{color:#b6a7a1}}</style><main>${LOGO}<h1>${dl(b)}</h1><p>${dl(m)}</p></main></html>`);
      try {
        if (!u.searchParams.get('code')) throw new Error('Google izni verilmedi.');
        const j = await post({ grant_type: 'authorization_code', code: u.searchParams.get('code'), code_verifier: verifier, redirect_uri: redirect }); if (bitti) { signOutLocal(); return say('Giriş iptal edildi', 'Bu sekmeyi kapatabilirsin.'); }
        if (!String(j.scope || '').includes(scope)) { signOutLocal(); throw new Error('Drive izni verilmedi. Tekrar girip kutuyu işaretle.'); }
        say('Giriş tamam', 'Bu sekmeyi kapatıp MarsPDF\'e dönebilirsin.'); end(res);
      } catch (e) { say('Giriş tamamlanamadı', 'MarsPDF\'e dönüp tekrar dene.'); end(() => rej(e)); }
    });
    let bitti = false; const end = f => { if (bitti) return; bitti = true; clearTimeout(t); if (pending === ben) pending = null; srv.close(); f(true); }, t = setTimeout(() => end(() => rej(new Error('Giriş süresi doldu, tekrar dene.'))), 600000), ac = () => shell.openExternal(ben.url).catch(() => end(() => rej(new Error('Tarayıcın açılamadı. Windows\'ta varsayılan bir tarayıcı seçip tekrar dene.'))));
    const ben = pending = { cancel: () => end(() => res(false)), ac };
    srv.on('error', e => end(() => rej(e)));
    srv.listen(0, '127.0.0.1', () => { if (bitti) return; redirect = `http://127.0.0.1:${srv.address().port}`;
      ben.url = AUTH + '?' + new URLSearchParams({ client_id: cfg.client_id, redirect_uri: redirect, response_type: 'code', scope, state, access_type: 'offline', ...(hesap ? { login_hint: hesap, prompt: 'consent' } : { prompt: 'select_account consent' }), code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256' }); ac(); });
  });
}
module.exports = {
  configured: () => !!cfg.client_id, signedIn: () => !!cfg.client_id && !!load(), signIn, cancel: () => pending?.cancel(), reopen: () => { if (pending?.url) pending.ac(); },
  async token(force) { if (!load()) throw new Error('Google ile giriş yap.'); if (force || !access || access.exp < Date.now()) await post({ grant_type: 'refresh_token', refresh_token: refresh }); return access.t; },
  signOut: async () => signOutLocal(), // izin Google hesabında kalır: geri alınsa telefondaki oturum da kapanırdı
};
