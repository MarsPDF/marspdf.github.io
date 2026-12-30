// Masaüstü denemelerinin açacağı program: ELECTRON ve APPDIR ile başka bir sürüm verilebilir (örneğin paketlenmiş olan)
import { createRequire } from 'module'; export const ELECTRON = process.env.ELECTRON || createRequire(import.meta.url)('electron'), APP = process.env.APPDIR || '.';
