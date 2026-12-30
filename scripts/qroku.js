// Karekod okuma (jsQR): telefonun kendi okuyucusu yoksa kullanılır (örneğin iPhone)
import jsQR from 'jsqr'; export const oku = (veri, w, h) => jsQR(veri, w, h, { inversionAttempts: 'dontInvert' })?.data || null;
