# build_curtain.py -- <in.blend> <out.blend>：把兩片窗簾（五個開合形狀）放進 room.blend，並調整窗簾桿
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); import bpy, numpy as np; OUT = os.environ.get('FABRIC_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out')
a, b = sys.argv[-2:]; bpy.ops.wm.open_mainfile(filepath=os.path.abspath(a)); S = bpy.context.scene; ob = bpy.data.objects; TILE = .16; steel = bpy.data.materials['brushed_steel']
for n in ('curtain_l', 'curtain_r'):   # 重做時先拿掉舊的
    if n in ob: d = ob[n].data; bpy.data.objects.remove(ob[n]); bpy.data.meshes.remove(d)
for c, n in ((bpy.data.materials, 'curtain_linen'), (bpy.data.images, 'curtain_linen_col'), (bpy.data.images, 'curtain_linen_nrm')):
    if n in c: c.remove(c[n])
def img(n, data): i = bpy.data.images.load(os.path.join(OUT, 'tex', n + '.png')); i.name = n; i.pack(); i.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return i
m = bpy.data.materials.new('curtain_linen'); m.use_nodes = True; m.use_backface_culling = False; t = m.node_tree; n = t.nodes; bs = n['Principled BSDF']; bs.inputs['Roughness'].default_value = .96; c = n.new('ShaderNodeTexImage'); c.image = img('curtain_linen_col', False); t.links.new(c.outputs[0], bs.inputs['Base Color']); x = n.new('ShaderNodeTexImage'); x.image = img('curtain_linen_nrm', True); q = n.new('ShaderNodeNormalMap'); q.inputs[0].default_value = .7; t.links.new(x.outputs[0], q.inputs[1]); t.links.new(q.outputs[0], bs.inputs['Normal'])
KEYS = ('0.00', '0.25', '0.50', '0.75', '1.00')   # 檔內數字是「拉上」的程度
def smooth(P, it):
    for _ in range(it): Q = P.copy(); Q[1:-1] = P[1:-1] * .5 + (P[:-2] + P[2:]) * .25; P = Q
    return P
for side in 'lr':
    z = np.load(os.path.join(OUT, f'curtain_{side}.npz')); P0 = z['1.00']; nr, nc = P0.shape[:2]; rows = np.unique(np.r_[0, 2, 4, 6, 9, 12, 16, 20, 25, np.arange(30, 108, 5), 109, 111, 113, 115]); L = 2.29
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P0[60], axis=0), axis=1))]; uv = np.stack([np.repeat(d[None], len(rows), 0) / TILE, np.repeat(((1 - rows / (nr - 1)) * L)[:, None], nc, 1) / TILE], -1)
    shapes = [smooth(z[k], 2)[rows].reshape(-1, 3) for k in KEYS]; i = np.arange(len(rows) * nc).reshape(len(rows), nc); F = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); nm = np.cross(shapes[4][F[:, 2]] - shapes[4][F[:, 0]], shapes[4][F[:, 3]] - shapes[4][F[:, 1]]).sum(0)
    if nm[1] > 0: F = F[:, ::-1]
    M, K, R, r = 12, 4, .0202, .0018; rg = z['rings']; ph, th = np.meshgrid(np.arange(M) / M * 6.2832, np.arange(K) / K * 6.2832, indexing='ij'); T = np.stack([r * np.sin(th), (R + r * np.cos(th)) * np.cos(ph), (R + r * np.cos(th)) * np.sin(ph)], -1).reshape(-1, 3); j = np.arange(M * K).reshape(M, K); G = np.stack([j, np.roll(j, -1, 0), np.roll(np.roll(j, -1, 0), -1, 1), np.roll(j, -1, 1)], -1).reshape(-1, 4)
    nR = rg.shape[1]; base = len(i.ravel()); H = np.concatenate([G + base + k * M * K for k in range(nR)]); full = [np.r_[s, np.concatenate([T + [x + .002 * (1 if side == 'l' else -1), 2.0, 2.34 + .012 - R + r] for x in rg[k]])] for k, s in enumerate(shapes)]
    O = np.array([rg[0][0], 2.0, 2.311]); me = bpy.data.meshes.new('curtain_' + side); me.from_pydata((full[0] - O).tolist(), [], np.r_[F, H].tolist()); o = ob.new('curtain_' + side, me); S.collection.objects.link(o); o.location = O; me.materials.append(m); me.materials.append(steel); me.polygons.foreach_set('material_index', np.r_[np.zeros(len(F)), np.ones(len(H))].astype('i')); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); U = np.r_[uv.reshape(-1, 2), np.zeros((nR * M * K, 2))]; vi = np.empty(len(me.loops), 'i'); me.loops.foreach_get('vertex_index', vi); me.uv_layers.new(name='UVMap').data.foreach_set('uv', U[vi].astype('f').ravel())
    o.shape_key_add(name='Basis')
    for k, nme in enumerate(('open_75', 'open_50', 'open_25', 'open_0'), 1): sk = o.shape_key_add(name=nme); sk.data.foreach_set('co', (full[k] - O).astype('f').ravel()); sk.value = 0
    print('CURTAIN', side, len(F) * 2 + len(H) * 2, 'tris', full[0].min(0).round(3), full[0].max(0).round(3), full[4].min(0).round(3), full[4].max(0).round(3))
def verts(o, f): 
    for v in ob[o].data.vertices: v.co = f(v.co.copy())
    ob[o].data.update()
def rod(c): c.x = 1.97 if c.x > 1 else c.x; return c
def br(c): c.y = -.155 if c.y < 0 else c.y; return c
verts('curtain_rod', rod); verts('curtain_bracket_0', br)
if ob['curtain_bracket_1'].data != ob['curtain_bracket_0'].data: verts('curtain_bracket_1', br)
for k in ('curtain_rod', 'curtain_finial_0', 'curtain_finial_1'): ob[k].location.y = 2.0
ob['curtain_finial_1'].location.x = .63; ob['curtain_bracket_1'].location.x = .585
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(b), compress=True); print('SAVED')
