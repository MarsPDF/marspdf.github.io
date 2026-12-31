// Telefondaki araç kümeleri: belge ekranının alt menüsü ve Araçlar ekranı aynı listeyi kullanır
export const YAP = ['merge', 'fromimg', 'blank', 'clip', 'batch', 'zincir'];
export const KAT = {
  duzenle: { ad: 'Düzenle', ic: 'square-pen', uzun: 'Düzenle', is: ['edit', 'text', 'image', 'obj', 'white', 'crop', 'replace', 'code', 'link', 'autolink', 'pageno', 'headfoot', 'watermark', 'bg', 'toc', 'attach'] },
  yorum: { ad: 'Yorum', ic: 'highlighter', uzun: 'Yorum ve çizim', is: ['hl', 'ul', 'st', 'sq', 'note', 'ink', 'marker', 'callout', 'rect', 'ellipse', 'line', 'arrow', 'poly', 'dist', 'area', 'notelist', 'noteout', 'notein', 'noteclear'] },
  imzala: { ad: 'İmzala', ic: 'signature', uzun: 'Doldur ve imzala', is: ['sign', 'text', 'm_tick', 'm_cross', 'm_dot', 'm_ring', 'm_dash', 'm_date', 'stamp', 'csign', 'cverify', 'cids', 'edevlet'] },
  sayfa: { ad: 'Sayfalar', ic: 'files', uzun: 'Sayfalar', is: ['rotl', 'rotr', 'del', 'dup', 'blankp', 'insert', 'taraekle', 'extract', 'split', 'replp', 'reverse', 'noblank', 'halve', 'weave', 'nup', 'trimp', 'resize'] },
  donustur: { ad: 'Dönüştür', ic: 'arrow-right-left', uzun: 'Dönüştür ve küçült', is: ['ocr', 'gozden', 'word', 'excel', 'ppt', 'img', 'compress', 'zincir', 'topbel', 'txt', 'html', 'epub', 'rtf', 'md', 'csv', 'xml', 'pdfa', 'pics'] },
  koru: { ad: 'Koru', ic: 'shield', uzun: 'Koru ve gizle', is: ['lock', 'unlock', 'kimlik', 'redact', 'findred', 'redactgo', 'clean'] },
  form: { ad: 'Form', ic: 'square-check-big', uzun: 'Form', is: ['fauto', 'f_text', 'f_multi', 'f_check', 'f_radio', 'f_drop', 'fgo', 'fedit', 'fclear', 'fout', 'fin', 'flat'] },
  gorunum: { ad: 'İncele', ic: 'book-open', uzun: 'Oku ve incele', is: ['rahat', 'takvim', 'find', 'asearch', 'read', 'night', 'info', 'compare', 'mark', 'snap', 'ai', 'aitr', 'aifix'] },
};
export const katOf = id => Object.keys(KAT).find(k => KAT[k].is.includes(id));
