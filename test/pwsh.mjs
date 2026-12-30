#!/usr/bin/env node
// electron/ps içindeki gerçek betikleri sahte Office, tarayıcı ve Outlook ile çalıştırır (PowerShell 7 gerekir):
// PS=$PWD/test/pwsh.mjs SAHTE_LOG=/tmp/sahte.log node test/masaustu.mjs
import fs from 'fs'; import path from 'path'; import { spawnSync } from 'child_process'; const a = process.argv, [s, q] = a.slice(a.indexOf('-File') + 1), log = process.env.MARSPDF_TEST_LOG;
if (log) fs.appendFileSync(log, JSON.stringify({ name: path.basename(s, '.ps1'), q: JSON.parse(fs.readFileSync(q, 'utf8')) }) + '\n');
process.exit(spawnSync(process.env.PWSH || 'pwsh', ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', path.join(import.meta.dirname, 'sahtewin.ps1'), s, q], { stdio: 'inherit', env: { SAHTE_LOG: path.join(path.dirname(q), 'sahte.log'), ...process.env } }).status ?? 1);
