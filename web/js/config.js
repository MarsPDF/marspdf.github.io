// Google Cloud Console'dan alınan herkese açık istemci kimliği (telefon/web sayfası için).
export const WEB_CLIENT_ID = '568018247343-bl9hi7oumu12sb96sqqsgu4o1n65o27i.apps.googleusercontent.com';
// PC programındaki QR kodun açacağı adres.
export const WEB_URL = 'https://marspdf.github.io/telefon/';
// Google hesabı olmadan QR kodla aktarma: bağlantı kurma ve geçici, şifreli depo (Firebase). KOPRU2 Cloud Firestore'dur (kuralları firebase/firestore.rules), KOPRU 0.6 ile kurulmuş bağlantıların kullandığı Realtime Database (firebase/kurallar.json).
export const KOPRU = globalThis.__KOPRU_BASE__ || 'https://marspdf-default-rtdb.europe-west1.firebasedatabase.app', KOPRU2 = globalThis.__KOPRU2_BASE__ || 'https://firestore.googleapis.com', PROJE = 'marspdf';
export const DRIVE = globalThis.__DRIVE_BASE__ || 'https://www.googleapis.com';
export const VERSION = '0.10.0'; // package.json ile aynı olmalı
export const MAKER = 'SE Logic', MAIL = 'theselogic@gmail.com';
export const SOURCE = 'https://github.com/MarsPDF/marspdf.github.io';
