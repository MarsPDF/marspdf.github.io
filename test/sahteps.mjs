#!/usr/bin/env node
// Denemeler için sahte PowerShell: gerçek betiklerin çıktı biçimini taklit eder
import fs from 'fs'; import path from 'path'; const a = process.argv, name = path.basename(a[a.indexOf('-File') + 1], '.ps1'), q = JSON.parse(fs.readFileSync(a.at(-1), 'utf8')), say = o => console.log(JSON.stringify(o)), log = process.env.MARSPDF_TEST_LOG;
if (log) fs.appendFileSync(log, JSON.stringify({ name, q }) + '\n');
if (name === 'pano') say(process.env.MARSPDF_TEST_NOPANO ? { ok: false, err: 'yok' } : { ok: true });
else if (name === 'posta') say(process.env.MARSPDF_TEST_NOMAIL ? { ok: false, err: 'yok' } : { ok: true, via: 'outlook' });
else if (name === 'tara') { const D = [{ id: 'a', name: 'Canon LiDE 300' }]; if (q.op === 'list') say({ devices: D }); else if (q.op === 'caps') say({ feeder: true, flatbed: true, duplex: true, res: [100, 200, 300, 600], bedW: 8500, bedH: 11700, ready: true }); else { const l = fs.readdirSync(process.env.MARSPDF_TEST_SCANS).filter(f => f.endsWith('.bmp')).sort(); let n = 0; for (const f of l) { const o = path.join(q.dir, `s${++n}.bmp`); fs.copyFileSync(path.join(process.env.MARSPDF_TEST_SCANS, f), o); say({ page: n, file: o, dpi: q.dpi }); } say({ done: n }); } }
else if (name === 'ofis') { say({ pids: [] }); for (const [i, j] of q.jobs.entries()) { const src = process.env.MARSPDF_TEST_OFFICE; if (src && j.kind !== 'image') { fs.copyFileSync(src, j.out); say({ i, ok: true }); } else say({ i, ok: false, err: 'Dosya açılamadı.', hr: -1 }); } }
else if (name === 'yazici') say({ name: 'PDF Yazıcı', color: true, duplex: true, papers: [] });
else if (name === 'imza') say(q.op === 'list' ? { certs: [] } : { err: 'yok' });
