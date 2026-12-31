# Yazı tanıma modelini web için paketler: tani-paketle.py <model.onnx> <çıkış.gz> [harfler.txt] [--tam]
# Büyük ağırlıklar kanal başına ölçekli 8 bit, küçükler 32 bit saklanır; tani-is.js açarken 32 bite geri çevirir.
import sys, json, gzip, struct, os, numpy as np, onnx
from onnx import numpy_helper as nh
src, dst = sys.argv[1:3]; harf = next((a for a in sys.argv[3:] if not a.startswith('--')), None); tam = '--tam' in sys.argv
m = onnx.load(src); I = {i.name: i for i in m.graph.initializer}; rol = {}; del m.graph.value_info[:]
for o in m.graph.output: # harf sayısı değişmiş olabilir
    for d in o.type.tensor_type.shape.dim: d.ClearField('dim_value'); d.dim_param = d.dim_param or 'n'
for n in m.graph.node:
    if n.op_type in ('Conv', 'ConvTranspose'): g = next((a.i for a in n.attribute if a.name == 'group'), 1); rol[n.input[1]] = (1 if n.op_type == 'ConvTranspose' else 0) if g == 1 else None
    if n.op_type == 'MatMul':
        for i in n.input: rol[i] = 1 if i in I else None
W = []
for ad, i in I.items():
    if i.data_type != 1: continue
    a = nh.to_array(i).astype(np.float32)
    if a.size < 64: continue
    mark = np.random.default_rng(len(W) + 1).integers(0, 2**31 - 1, a.size, np.int32).tobytes(); W.append((ad, a, mark)); i.ClearField('float_data'); i.raw_data = mark
b = m.SerializeToString(); parts = []; agir = []; out = bytearray(); son = 0; yer = []
for ad, a, mark in W: p = b.find(mark[:16]); assert p >= 0 and b[p:p + len(mark)] == mark and b.find(mark[:16], p + 1) < 0; yer.append((p, ad, a))
yer.sort(key=lambda t: t[0])
for p, ad, a in yer:
    out += b[son:p]; son = p + 4 * a.size; ek = rol.get(ad)
    if not tam and ek is not None and a.size >= 4096 and a.ndim in (2, 4) and (ek == 0 or a.ndim == 2):
        c = a.shape[ek]; r = a.reshape(c, -1) if ek == 0 else a; s = np.abs(r).max(1 if ek == 0 else 0) / 127; s[s == 0] = 1e-9; q = np.clip(np.round(r / (s[:, None] if ek == 0 else s[None])), -127, 127).astype(np.int8); parts += [s.astype('<f4').tobytes(), q.tobytes()]; agir.append([p, a.size, 1, c, ek])
    else: parts.append(a.astype('<f4').tobytes()); agir.append([p, a.size, 0, 0, 0])
out += b[son:]; M = {'boy': len(b), 'govde': len(out), 'agir': agir}
if harf: M['harf'] = open(harf, encoding='utf8').read().split('\n')
j = json.dumps(M, ensure_ascii=False, separators=(',', ':')).encode(); j += b' ' * (-(4 + len(j)) % 4)
with open(dst, 'wb') as f: f.write(gzip.compress(struct.pack('<I', len(j)) + j + bytes(out) + b''.join(parts), 9, mtime=0))
print(dst, f'{os.path.getsize(dst) / 1e6:.2f} MB')
