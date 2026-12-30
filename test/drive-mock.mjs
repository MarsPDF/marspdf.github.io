// Google Drive API'sinin kullanılan kısmını taklit eder + web klasörünü sunar (yalnızca test)
import http from 'http'; import fs from 'fs'; import path from 'path'; import crypto from 'crypto';
const W = path.resolve(import.meta.dirname, '../web'), T = { mjs: 'text/javascript', js: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', png: 'image/png', wasm: 'application/wasm', ttf: 'font/ttf', webmanifest: 'application/manifest+json' };
export const users = {}, state = { offline: false };
export const srv = http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x'); const ch = []; for await (const c of q) ch.push(c); const body = Buffer.concat(ch);
  const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*', 'Access-Control-Expose-Headers': 'Location' };
  if (q.method === 'OPTIONS') return r.writeHead(204, H).end();
  const js = (o, s = 200, h = {}) => r.writeHead(s, { ...H, 'Content-Type': 'application/json', ...h }).end(JSON.stringify(o));
  if (!/^\/(upload\/)?drive/.test(u.pathname)) { let f = path.join(W, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) return r.writeHead(404).end();
    let b = fs.readFileSync(f); if (f.endsWith('index.html')) b = Buffer.from(b.toString().replace(/connect-src /, `connect-src http://localhost:${srv.address().port} `)); return r.writeHead(200, { 'Content-Type': T[f.split('.').pop()] || 'application/octet-stream' }).end(b); }
  if (state.offline) return q.socket.destroy();
  const tk = (q.headers.authorization || '').slice(7); if (!tk.startsWith('user')) return js({}, 401);
  if (u.pathname.endsWith('/about')) return js({ user: { emailAddress: tk === 'user-a' ? 'deneme@ornek.com' : 'baska@ornek.com' } });
  const fsx = users[tk] ||= new Map(), id = u.pathname.split('/files/')[1], out = f => { const { data, ...x } = f; return x; };
  const store = (f, d) => Object.assign(f, { data: d, size: String(d.length), md5Checksum: crypto.createHash('md5').update(d).digest('hex'), modifiedTime: new Date().toISOString() });
  if (q.method === 'PUT') { const f = u.searchParams.get('new') ? JSON.parse(Buffer.from(u.searchParams.get('new'), 'base64url')) : fsx.get(id); store(f, body); fsx.set(f.id, f); return js(out(f)); }
  if (u.pathname.startsWith('/upload')) { const m = JSON.parse(body); const nid = id || crypto.randomUUID(); return js({}, 200, { Location: `http://localhost:${srv.address().port}/upload/drive/v3/files/${nid}` + (id ? '' : '?new=' + Buffer.from(JSON.stringify({ ...m, id: nid, trashed: false })).toString('base64url')) }); }
  if (q.method === 'POST') { const f = { ...JSON.parse(body), id: crypto.randomUUID(), trashed: false }; fsx.set(f.id, f); return js(out(f)); }
  if (id) { const f = fsx.get(id); if (!f) return js({}, 404); if (q.method === 'PATCH') { Object.assign(f, JSON.parse(body)); return js(out(f)); } if (u.searchParams.get('alt') === 'media') return r.writeHead(200, H).end(f.data); return js(out(f)); }
  const qq = u.searchParams.get('q'), folder = qq.includes('vnd.google-apps.folder'), par = qq.match(/^'([^']+)' in parents/)?.[1];
  js({ files: [...fsx.values()].filter(f => !f.trashed && (folder ? f.mimeType.includes('folder') : f.parents?.includes(par))).sort((a, b) => (b.modifiedTime || '').localeCompare(a.modifiedTime || '')).map(out) });
});
