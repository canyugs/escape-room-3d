# 把模擬結果做成 bed.blend / cushion.blend 裡的輕量網格＋烘好的法線與遮蔽。用法：build_bed.py -- <in.blend> <out.blend> bed|cushion
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); import bpy, numpy as np, bmesh, math; OUT = os.environ.get('FABRIC_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out')
a, b, what = sys.argv[-3:]; N = lambda f: np.load(os.path.join(OUT, f + '.npz')); E_ = lambda k, d: os.environ.get(k, d)
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(a)); S = bpy.context.scene; VL = bpy.context.view_layer
def smooth(P, it):   # P (nr,nc,3)
    for _ in range(it):
        Q = P.copy(); Q[1:-1] = P[1:-1] * .5 + (P[:-2] + P[2:]) * .25; R = Q.copy(); R[:, 1:-1] = Q[:, 1:-1] * .5 + (Q[:, :-2] + Q[:, 2:]) * .25; P = R
    return P
def img(name, f=None, size=None, data=False):
    old = bpy.data.images.get(name)
    if old: bpy.data.images.remove(old)
    if f: i = bpy.data.images.load(f); i.name = name; i.pack()
    else: i = bpy.data.images.new(name, size, size)
    i.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return i
def material(name, col, scale, nrm=None, ao=None, rough=.92, tint=(1, 1, 1), sheen=0, nscale=None, nstr=1):
    old = bpy.data.materials.get(name); m = bpy.data.materials.new(name + '_n'); m.use_nodes = True; t = m.node_tree; n = t.nodes; bs = n.get('Principled BSDF'); bs.inputs['Roughness'].default_value = rough; L = t.links.new
    uv = n.new('ShaderNodeUVMap'); uv.uv_map = 'UVMap'
    def tex(im, sc):
        x = n.new('ShaderNodeTexImage'); x.image = im
        if sc: mp = n.new('ShaderNodeMapping'); mp.vector_type = 'POINT'; mp.inputs['Scale'].default_value = (*sc, 1); L(uv.outputs[0], mp.inputs[0]); L(mp.outputs[0], x.inputs[0])
        else: L(uv.outputs[0], x.inputs[0])
        return x
    c = tex(col, scale)
    if tint != (1, 1, 1): mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; L(c.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*tint, 1); L(mx.outputs[2], bs.inputs['Base Color'])
    else: L(c.outputs[0], bs.inputs['Base Color'])
    if nrm: x = tex(nrm, nscale); q = n.new('ShaderNodeNormalMap'); q.inputs[0].default_value = nstr; L(x.outputs[0], q.inputs[1]); L(q.outputs[0], bs.inputs['Normal'])
    if ao:
        g = bpy.data.node_groups.get('glTF Material Output')
        if not g: g = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree'); g.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat'); g.nodes.new('NodeGroupInput')
        x = tex(ao, None); sp = n.new('ShaderNodeSeparateColor'); L(x.outputs[0], sp.inputs[0]); k = n.new('ShaderNodeGroup'); k.node_tree = g; L(sp.outputs[0], k.inputs[0])
    if sheen: bs.inputs['Sheen Weight'].default_value = sheen; bs.inputs['Sheen Roughness'].default_value = .5
    if old: old.user_remap(m); bpy.data.materials.remove(old)
    m.name = name; return m
def build(name, V, quads, uvs, mats, midx, parent, tris=None):   # uvs：每個面四角 (nf,4,2)
    F = np.asarray(quads); used = np.unique(F); mp = np.full(len(V), -1); mp[used] = np.arange(len(used)); me = bpy.data.meshes.new(name); me.from_pydata(V[used].tolist(), [], mp[F].tolist()); me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.asarray(uvs, 'f').ravel())
    old = bpy.data.objects.get(name)
    if old: bpy.data.objects.remove(old)
    o = bpy.data.objects.new(name, me); S.collection.objects.link(o); o.parent = parent; [me.materials.append(m) for m in mats]; me.polygons.foreach_set('material_index', np.asarray(midx, 'i')); me.polygons.foreach_set('use_smooth', [True] * len(F)); me.validate(); me.update(); return o
sub = lambda n, k: np.unique(np.r_[np.arange(0, n, k), n - 1])
def quads(I, UV, rs, cs, flip):   # 取樣列/欄 → 面、UV
    G = I[np.ix_(rs, cs)]; T = UV[np.ix_(rs, cs)]; P = lambda X: np.stack([X[:-1, :-1], X[:-1, 1:], X[1:, 1:], X[1:, :-1]], 2); f, t = P(G), P(T); f, t = f.reshape(-1, 4), t.reshape(-1, 4, 2); return (f[:, ::-1], t[:, ::-1]) if flip else (f, t)
def hires(name, V, F):
    me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], np.asarray(F).tolist()); me.polygons.foreach_set('use_smooth', [True] * len(F)); o = bpy.data.objects.new(name, me); S.collection.objects.link(o); m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = 1; return o
def bake(low, hi, nimg, aoimg, ext=.006, extra=()):
    S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.render.bake.margin = 8; bpy.ops.object.select_all(action='DESELECT')
    for i, (im, typ) in enumerate(((nimg, 'NORMAL'), (aoimg, 'AO'))):
        if not im: continue
        ts = []
        for m in low.data.materials: x = m.node_tree.nodes.new('ShaderNodeTexImage'); x.image = im; m.node_tree.nodes.active = x; ts.append((m, x))
        low.select_set(True); VL.objects.active = low; S.cycles.samples = 1 if i == 0 else 160
        if i == 0:   # 法線：高解析 → 低解析
            hi.hide_render = False; hi.select_set(True); bpy.ops.object.bake(type='NORMAL', use_selected_to_active=True, cage_extrusion=ext, max_ray_distance=ext * 2.5, normal_space='TANGENT'); hi.select_set(False); hi.hide_render = True
        else:
            S.world = S.world or bpy.data.worlds.new('w'); S.world.light_settings.distance = .22; bpy.ops.object.bake(type='AO')
            q = np.array(im.pixels[:], 'f').reshape(-1, 4); g = .3 + .7 * q[:, 0] ** 1.5; q[:, 0] = q[:, 1] = q[:, 2] = g; im.pixels.foreach_set(q.ravel())
        for m, x in ts: m.node_tree.nodes.remove(x)
        im.pack()
T = os.path.join(OUT, 'tex/'); temp = []; low = {}
def pillowy(z, V, step, inset_rows, A, base_v):   # 兩層充填物：上層在圖集下半、下層在上半
    I, J, U = z['I'], z['J'], z['U']; nr, nc = I.shape; rs, cs = sub(nr, step), sub(nc, step); W, H = np.ptp(U[..., 0]), np.ptp(U[..., 1]); ut = np.stack([(U[..., 0] - U[..., 0].min()) / A[0], (U[..., 1] - U[..., 1].min()) / A[1]], -1); ub = ut + [0, H / A[1] + .02]; fi, ti = quads(I, ut, rs, cs, False); fj, tj = quads(J, ub, rs, cs, True); return fi, ti, fj, tj
if what == 'bed':
    root = bpy.data.objects['bed']
    for n in ('bed.duvet_cuff', 'bed.pillow_piping'):
        o = bpy.data.objects.get(n)
        if o: bpy.data.objects.remove(o)
    # --- 被子
    z = N('duvet'); I, J, U, V = z['I'], z['J'], z['U'], z['V'].copy(); nr, nc = I.shape
    for Q in (I, J): V[Q] = smooth(V[Q], int(E_('SM', 2)))
    y = np.linspace(-1.15, .69, nr); x = np.linspace(-.79, .675, nc); X_, Y_ = np.meshgrid(x, y)
    for (cx, cy, rr) in ((.675, -1.15, .22), (-.79, -1.15, .16), (.675, .69, .1), (-.79, .69, .08), (.66, .405, .1), (-.60, .405, .16)):   # 布角擠成一團的地方抹順
        w = np.exp(-(((X_ - cx) ** 2 + (Y_ - cy) ** 2) / rr ** 2) ** 2)[..., None]
        for Q in (I, J): V[Q] = V[Q] * (1 - w) + smooth(V[Q], 14) * w
    yr = lambda v: int(np.argmin(abs(y - v)))
    for (cx, cy, rx, ry) in ((.13, -.55, .24, .24), (-.32, -.75, .07, .12)):   # 抱枕與遙控器壓著的地方略低
        for Q in (I,): P = V[Q]; w = np.exp(-(((P[..., 0] - cx) / rx) ** 2 + ((P[..., 1] - cy) / ry) ** 2) ** 2); m = P[..., 2] > .44; print('height at', cx, cy, P[..., 2][(w > .5) & m].mean().round(4)); P[..., 2] = np.where(m & (P[..., 2] > .468), P[..., 2] + (.468 - P[..., 2]) * .75 * w, P[..., 2]); V[Q] = P
    print('duvet bounds', V.min(0).round(3), V.max(0).round(3)); A = (1.52, 2.20); step = 2; cs = sub(nc, step); rI = yr(.42) // 2 * 2; rJ = yr(.20) // 2 * 2
    uu, vv = np.meshgrid((x - x[0] + .006) / A[0], y - y[0] + .006); uI = np.stack([uu, vv / A[1]], -1); uJ = np.stack([uu, (vv - vv[rJ] + vv[rI] + .015) / A[1]], -1)
    rows = sub(nr, step); f1, t1 = quads(I, uI, rows[rows <= rI], cs, False); f2, t2 = quads(J, uJ, rows[rows >= rJ], cs, True); f3 = []; t3 = []
    for Q, rr, fl in ((J, rows[rows <= rJ], True), (I, rows[rows >= rI], False)):   # 看得到的邊緣內側
        e = rows[:4] if fl else rows[-4:]
        for r_, c_ in ((e, cs), (rr, cs[:4]), (rr, cs[-4:])): f, t = quads(Q, uI, r_, c_, fl); f3.append(f); t3.append(t)
    f3, t3 = np.concatenate(f3), np.concatenate(t3); _, k = np.unique(np.sort(f3, 1), axis=0, return_index=True); mc = np.zeros((len(V), 2)); mc[J.ravel()] = mc[I.ravel()] = np.stack([X_, Y_], -1).reshape(-1, 2); k = k[np.hypot(*(mc[f3[k]].mean(1) - [.675, -1.15]).T) > .2]; f3, t3 = f3[k], t3[k] + 4.   # 內側的面放到 0-1 之外：烘焙時不會蓋掉外面
    col = img('duvet_chambray_col', T + 'duvet_chambray_col.png'); pc = img('percale_col', T + 'percale_col.png'); nm = img('duvet_nrm', size=1024, data=True); ao = img('duvet_ao', size=512, data=True); W = lambda A, t: (A[0] / t, A[1] / t)
    m1 = material('duvet_linen', col, W(A, .16), nm, ao, .93, sheen=.0); m2 = material('duvet_reverse', pc, W(A, .16), nm, ao, .93, (.97, .93, .86)); m3 = material('duvet_inside', pc, W(A, .16), None, None, .95, (.97, .93, .86))
    low['duvet'] = (build('bed.duvet', V, np.r_[f1, f2, f3], np.r_[t1, t2, t3], [m1, m2, m3], np.r_[np.zeros(len(f1)), np.ones(len(f2)), np.full(len(f3), 2)], root), hires('hi_duvet', V, z['F']), nm, ao)
    # --- 枕頭
    z = N('pillow'); V = z['V'].copy()
    for Q in (z['I'], z['J']): V[Q] = smooth(V[Q], 1)
    r = math.radians(-4); V[:, :2] = V[:, :2] @ np.array([[math.cos(r), math.sin(r)], [-math.sin(r), math.cos(r)]]) + [.02, .705]; V[:, 2] += .004; A = (.71, .94); f1, t1, f2, t2 = pillowy(z, V, 2, 0, A, 0); c2 = np.zeros(len(f2), bool)   # 底面中央看不到，只留邊緣
    P = z['U'].reshape(-1, 2); inv = np.zeros((len(V), 2)); inv[z['J'].ravel()] = P; cc = inv[f2].mean(1); c2 = (abs(cc[:, 0]) > .27) | (abs(cc[:, 1]) > .15); f2, t2 = f2[c2], t2[c2]
    nm = img('pillow_nrm', size=512, data=True); ao = img('pillow_ao', size=256, data=True); m = material('pillow_cotton', pc, W(A, .16), nm, ao, .92, (1, .985, .95)); low['pillow'] = (build('bed.pillow', V, np.r_[f1, f2], np.r_[t1, t2], [m], np.zeros(len(f1) + len(f2)), root), hires('hi_pillow', V, z['F']), nm, ao); print('pillow', V.min(0).round(3), V.max(0).round(3))
    # --- 床包：只留看得到的部分；整塊床墊留在檔案裡但不匯出
    z = N('sheet'); V, F = z['V'].copy(), z['F']; V[:, 0] *= np.where(abs(V[:, 0]) > .57, .985, 1) if False else 1; k = (V[:, 1] > .24); hi = hires('hi_sheet', V, F); hi.modifiers.clear(); me = hi.data.copy(); o = bpy.data.objects.new('bed.sheet', me); old = bpy.data.objects.get('bed.sheet')
    if old and old != o: bpy.data.objects.remove(old); o.name = 'bed.sheet'
    S.collection.objects.link(o); o.parent = root; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().y < .24], context='FACES'); bm.to_mesh(me); bm.free(); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = float(E_('SR', .10)); VL.objects.active = o; o.select_set(True); bpy.ops.object.modifier_apply(modifier='d'); o.select_set(False)
    A = 1.24; uv = me.uv_layers.new(name='UVMap') if not me.uv_layers else me.uv_layers[0]; uv.name = 'UVMap'
    for f in me.polygons:   # 方盒投影：上面、側面、兩端分開放，布紋密度一致
        n = f.normal
        for l in f.loop_indices:
            x, y_, z_ = me.vertices[me.loops[l].vertex_index].co
            if abs(n.z) > .6: q = (x + .61, y_ - .22)
            elif abs(n.x) > abs(n.y): q = ((y_ - .22) + (0 if n.x < 0 else .82 * 0 + .0), .80 + (z_ - .25) if n.x < 0 else 1.02 + (z_ - .25))
            else: q = (x + .61, 1.0 + 0 + (z_ - .25) * .0 + .22 + .0) if False else ((z_ - .25) + .84, .80 + (x + .61) * .34)
            uv.data[l].uv = (q[0] / A, q[1] / A)
    nm = img('sheet_nrm', size=512, data=True); ao = img('sheet_ao', size=512, data=True); m = material('sheet_cotton', pc, (A / .16, A / .16), nm, ao, .9, (1, .985, .95)); me.materials.clear(); me.materials.append(m); low['sheet'] = (o, hi, nm, ao)
    for n in ('bed.mattress', 'bed.piping', 'bed.piping.001'): q = bpy.data.objects.get(n); q.hide_render = n != 'bed.mattress' or True
else:
    root = bpy.data.objects['cushion']; z = N('cushion'); V = z['V'].copy(); I, J, U = z['I'], z['J'], z['U']; nr, nc = I.shape
    for Q in (I, J): V[Q] = smooth(V[Q], 1)
    ring = np.r_[I[0, :-1], I[:-1, -1], I[-1, :0:-1], I[:0:-1, 0]]; R = V[ring]; R0 = R.copy()
    for _ in range(30): R = R * .5 + (np.roll(R, 1, 0) + np.roll(R, -1, 0)) * .25   # 縫線：去掉不規則抖動
    V[ring] = R; V[:, 2] -= V[:, 2].min() - .001; R = V[ring]; print('cushion', V.min(0).round(3), V.max(0).round(3)); A = (.47, .95); f1, t1, f2, t2 = pillowy(z, V, 2, 0, A, 0)
    c, nw = img('cushion_basket_col', T + 'cushion_basket_col.png'), None; nm = img('cushion_nrm', size=512, data=True); ao = img('cushion_ao', size=256, data=True); m = material('cushion_weave', c, (A[0] / .12, A[1] / .12), nm, ao, .94); low['cushion'] = (build('cushion.cushion', V, np.r_[f1, f2], np.r_[t1, t2], [m], np.zeros(len(f1) + len(f2)), root), hires('hi_cushion', V, z['F']), nm, ao)
    C = R[::2]; n = len(C); t = np.roll(C, -1, 0) - np.roll(C, 1, 0); t /= np.linalg.norm(t, axis=1, keepdims=True); up = np.array([0, 0, 1.]); s_ = np.cross(t, up); s_ /= np.linalg.norm(s_, axis=1, keepdims=True); w = np.cross(s_, t); C = C + s_ * .0015 * (1 if ((C[0] - C.mean(0)) @ s_[0]) > 0 else -1); M = 6; th = np.arange(M) / M * 6.2832; P = (C[:, None] + .0036 * (np.cos(th)[None, :, None] * s_[:, None] + np.sin(th)[None, :, None] * w[:, None])).reshape(-1, 3); i = np.arange(n * M).reshape(n, M); f = np.stack([i, np.roll(i, -1, 1), np.roll(np.roll(i, -1, 0), -1, 1), np.roll(i, -1, 0)], -1).reshape(-1, 4)
    mats = [bpy.data.materials['piping_cord']]; build('cushion.cushion_piping', P, f, np.zeros((len(f), 4, 2)) + [[0, 0], [0, .1], [.1, .1], [.1, 0]], mats, np.zeros(len(f)), root); pc = bpy.data.objects['cushion.cushion_piping'].data; bm = bmesh.new(); bm.from_mesh(pc); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(pc); bm.free()
for k, (o, hi, nm, ao) in low.items(): hi.hide_render = True
VL.update()
for k, (o, hi, nm, ao) in low.items():
    bake(o, hi, nm, ao, ext={'sheet': .012, 'duvet': .007}.get(k, .008)); print('BAKED', k, sum(len(p.vertices) - 2 for p in o.data.polygons), 'tris', flush=True)
for k, (o, hi, nm, ao) in low.items(): d = hi.data; bpy.data.objects.remove(hi); bpy.data.meshes.remove(d)
for c in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.node_groups):
    for x in list(c):
        if not x.users and x.name != 'glTF Material Output': c.remove(x)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(b), compress=True); print('SAVED', b)
