import sys, logging
from pypdf import PdfReader
logging.disable(0); r=PdfReader(sys.argv[1], strict=True)
if r.is_encrypted: r.decrypt('mars1')
for p in r.pages: p.extract_text(); p.get('/Annots')
out=[]
for gen in list(r.xref.values()):
    for n in gen:
        o=r.get_object(n)
        if hasattr(o,'get_data') and o.get('/Subtype')!='/Image': out.append(o.get_data().decode('latin1'))
        else: out.append(str(o))
if len(sys.argv)>2: print('\n'.join(out))
