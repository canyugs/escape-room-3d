"""把 outside.glb、balcony.glb 的頂點改成 16／8 位元整數（KHR_mesh_quantization，Three.js 原生支援）並拿掉用不到的法線。匯出 outside 之後執行：
  python3 blender/props/quantize.py public/models/props/outside.glb   # 或 balcony.glb
"""
import json, struct, sys, os, array
path = sys.argv[1]; d = open(path, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); bin_ = d[28 + n:]
if 'KHR_mesh_quantization' in j.get('extensionsRequired', []): sys.exit('已經量化過')
raw = lambda v: bin_[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
size = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}; out = bytearray(); views = []; acc = []
def add(b, a, target=None):
    while len(out) % 4: out.append(0)
    v = {'buffer': 0, 'byteOffset': len(out), 'byteLength': len(b)}
    if target: v['target'] = target
    out.extend(b); views.append(v); a['bufferView'] = len(views) - 1; acc.append(a); return len(acc) - 1
def floats(i):
    a = j['accessors'][i]; k, w, top = {5126: ('f', 4, 1), 5121: ('B', 1, 255), 5123: ('H', 2, 65535)}[a['componentType']]; f = array.array(k)
    f.frombytes(raw(j['bufferViews'][a['bufferView']])[:a['count'] * size[a['type']] * w]); return f if k == 'f' else [x / top for x in f], size[a['type']], a['count']
node = next(x for x in j['nodes'] if 'mesh' in x); assert len(j['meshes']) == 1
P = [floats(p['attributes']['POSITION'])[0] for p in j['meshes'][0]['primitives']]; lo = [min(min(f[k::3]) for f in P) for k in range(3)]; ext = max(max(max(f[k::3]) for f in P) - lo[k] for k in range(3))   # 每種材質共用同一個範圍
assert not any(k in node for k in ('rotation', 'scale', 'matrix')); t = node.get('translation', [0, 0, 0]); node['translation'] = [t[k] + lo[k] for k in range(3)]; node['scale'] = [ext] * 3
for p in j['meshes'][0]['primitives']:
    at = p['attributes']; at.pop('NORMAL', None); f, _, c = floats(at['POSITION']); q = array.array('H')
    for i in range(c): q.extend([round((f[i * 3 + k] - lo[k]) / ext * 65535) for k in range(3)] + [0])
    v = add(q.tobytes(), {'componentType': 5123, 'normalized': True, 'count': c, 'type': 'VEC3', 'min': [min(q[k::4]) for k in range(3)], 'max': [max(q[k::4]) for k in range(3)]}, 34962); views[-1]['byteStride'] = 8; at['POSITION'] = v
    for k in [k for k in at if k.startswith('TEXCOORD')]:   # 會重複鋪的貼圖座標超出 0～1，照原樣留著
        f, _, c = floats(at[k]); at[k] = add(array.array('H', [round(min(1, max(0, x)) * 65535) for x in f]).tobytes(), {'componentType': 5123, 'normalized': True, 'count': c, 'type': 'VEC2'}, 34962) if min(f) > -.001 and max(f) < 1.001 else add(f.tobytes(), {'componentType': 5126, 'count': c, 'type': 'VEC2'}, 34962)
    if 'COLOR_1' in at: at['COLOR_0'] = at.pop('COLOR_1')   # 匯出時前面多一組全白的，真正的顏色在第二組
    if 'COLOR_0' in at: f, m, c = floats(at['COLOR_0']); at['COLOR_0'] = add(bytes(round(min(1, max(0, f[i * m + k])) * 255) if k < 3 else 255 for i in range(c) for k in range(4)), {'componentType': 5121, 'normalized': True, 'count': c, 'type': 'VEC4'}, 34962)
    a = dict(j['accessors'][p['indices']]); b = raw(j['bufferViews'][a.pop('bufferView')]); p['indices'] = add(b, a, 34963)
for im in j['images']:
    while len(out) % 4: out.append(0)
    b = raw(j['bufferViews'][im['bufferView']]); views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(b)}); out.extend(b); im['bufferView'] = len(views) - 1
while len(out) % 4: out.append(0)
j['accessors'], j['bufferViews'], j['buffers'] = acc, views, [{'byteLength': len(out)}]
for k in ('extensionsUsed', 'extensionsRequired'): j[k] = sorted(set(j.get(k, [])) | {'KHR_mesh_quantization'})
t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); tmp = path + '.tmp'
open(tmp, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(t) + len(out)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(out), b'BIN\0') + out); os.replace(tmp, path)
mp = os.path.join(os.path.dirname(path), 'manifest.json'); m = json.load(open(mp))
for x in m['models']:
    if x['file'] == os.path.basename(path): x['bytes'] = os.path.getsize(path)
open(mp, 'w').write(json.dumps(m, ensure_ascii=False, indent=1)); print('QUANTIZED', len(d) // 1024, '→', os.path.getsize(path) // 1024, 'KB')
