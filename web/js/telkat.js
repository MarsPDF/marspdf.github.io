// Telefondaki araç kümeleri: belge ekranının alt menüsü ve Araçlar ekranı aynı listeyi kullanır
import { CMD, ICINDE } from './commands.js';
export const YAP = ['merge', 'fromimg', 'yeni', 'batch'];
export const KAT = {
  duzenle: { ad: 'Düzenle', ic: 'square-pen', uzun: 'Düzenle', is: ['edit', 'text', 'image', 'obj', 'white', 'crop', 'replace', 'code', 'link', 'pageno', 'watermark', 'bg', 'toc', 'attach'] },
  yorum: { ad: 'Yorum', ic: 'highlighter', uzun: 'Yorum ve çizim', is: ['hl', 'ul', 'st', 'note', 'ink', 'marker', 'silgi', 'sekil', 'callout', 'olc', 'notelist', 'yorumis'] },
  imzala: { ad: 'İmzala', ic: 'signature', uzun: 'Doldur ve imzala', is: ['sign', 'imzaiste', 'istekler', 'text', 'tick', 'stamp', 'csign', 'cverify', 'edevlet'] },
  sayfa: { ad: 'Sayfalar', ic: 'files', uzun: 'Sayfalar', is: ['rotl', 'rotr', 'del', 'dup', 'blankp', 'insert', 'taraekle', 'extract', 'split', 'replp', 'reverse', 'noblank', 'halve', 'weave', 'resize'] },
  donustur: { ad: 'Dönüştür', ic: 'arrow-right-left', uzun: 'Dönüştür ve küçült', is: ['ocr', 'temiz', 'word', 'excel', 'ppt', 'img', 'others', 'compress', 'topbel'] },
  koru: { ad: 'Koru', ic: 'shield', uzun: 'Koru ve gizle', is: ['parola', 'kimlik', 'redact', 'findred', 'redactgo', 'clean'] },
  form: { ad: 'Form', ic: 'square-check-big', uzun: 'Form', is: ['fauto', 'falan', 'fgo', 'fedit', 'fveri', 'flat'] },
  gorunum: { ad: 'İncele', ic: 'book-open', uzun: 'Oku ve incele', is: ['rahat', 'takvim', 'find', 'asearch', 'read', 'night', 'info', 'compare', 'mark', 'snap', 'ai', 'aitr', 'aifix'] },
};
const icinde = (l, id) => l.some(x => x === id || x === ICINDE[id] || CMD[x]?.menu?.includes(id));
export const katOf = id => Object.keys(KAT).find(k => icinde(KAT[k].is, id)), yapMi = id => icinde(YAP, id);
