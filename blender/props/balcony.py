"""產生 balcony.blend：門外的窄陽臺（地板、欄杆、矮花架、三盆植物），光也一起烘好。植物從 plant.blend 改。
  blender -b --factory-startup --python-exit-code 1 -P blender/props/balcony.py     （SPP 可調取樣數；最後加 -- --low 改用 CPU，記憶體用得少）
頂點色 tint 是顏色；UV 'Light' 的圖存三種光：R 白天、G 房裡的吸頂燈、B 只有天光（黃昏和晚上用）。怎麼用見 src/balcony.js。"""
import bpy, os, sys, math, numpy as np
from mathutils import Vector as V, Matrix
HERE = os.path.dirname(os.path.abspath(__file__)) + '/'; bpy.ops.wm.read_factory_settings(use_empty=True); D = bpy.data; S = bpy.context.scene; C = S.collection; N = 512
root = D.objects.new('balcony', None); C.objects.link(root); parts = []; X0, X1, Y0, Y1, FL = -1.35, .75, 2.34, 3.02, -.03
def mat(n, img=None):
    m = D.materials.new(n); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .7
    if img: x = t.nodes.new('ShaderNodeTexImage'); x.image = img; t.links.new(x.outputs[0], b.inputs['Base Color'])
    return m
def add(name, me, m, tint, M=None):
    me = me.copy(); [me.color_attributes.remove(a) for a in list(me.color_attributes)]; me.materials.clear(); me.materials.append(m)
    if M: me.transform(M)
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    me.uv_layers[0].name = 'UVMap'; me.color_attributes.new('tint', 'FLOAT_COLOR', 'CORNER').data.foreach_set('color', [*tint, 1] * len(me.loops)); me.polygons.foreach_set('material_index', [0] * len(me.polygons))
    o = D.objects.new(name, me); C.objects.link(o); parts.append(o); return o
paint = mat('balcony')
def box(lo, hi, tint, m=None, skip=()):   # skip：看不到的面不做
    v = [(x, y, z) for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])]; f = {'l': (0, 1, 3, 2), 'r': (4, 6, 7, 5), 'n': (0, 4, 5, 1), 'f': (2, 3, 7, 6), 'b': (0, 2, 6, 4), 't': (1, 5, 7, 3)}
    me = D.meshes.new('b'); me.from_pydata(v, [], [q for k, q in f.items() if k not in skip]); uv = me.uv_layers.new(name='UVMap'); [setattr(uv.data[l.index], 'uv', (me.vertices[l.vertex_index].co.x / .4, me.vertices[l.vertex_index].co.y / .4)) for l in me.loops]; return add('b', me, m or paint, tint)
# 磨石子地：自己算的石粒
rng = np.random.default_rng(5); g = 256; p = rng.random((900, 2)) * g; col = np.array([(.50, .48, .43), (.30, .29, .27), (.58, .52, .43), (.40, .36, .32)])[rng.integers(0, 4, 900)]; size = rng.uniform(1.2, 5, 900); yy, xx = np.mgrid[0:g, 0:g]; a = np.full((g, g, 4), 1.); a[..., :3] = (.42, .41, .38)
for (x, y), c, r in zip(p, col, size): dx = np.abs(xx - x); dy = np.abs(yy - y); a[(np.minimum(dx, g - dx) ** 2 + np.minimum(dy, g - dy) ** 2 * 1.6) < r * r, :3] = c
im = D.images.new('terrazzo', g, g); im.pixels.foreach_set((a ** np.array([1 / 2.2] * 3 + [1])).astype('f').ravel()); im.pack(); floor = mat('terrazzo', im)
box((X0, Y0 - .02, -.10), (X1, Y1, FL), (1, 1, 1), floor, 'bn'); box((X0, Y0 - .02, -.2), (X1, Y1, -.10), (.45, .43, .40), skip='tn')
IRON = (.030, .075, .058)
def bar(a, b, w, tint=IRON, skip=()): box([min(p, q) - (w if i < 2 else 0) for i, (p, q) in enumerate(zip(a, b))], [max(p, q) + (w if i < 2 else 0) for i, (p, q) in enumerate(zip(a, b))], tint, skip=skip)
e = .045; T0, T1 = FL + .07, FL + 1.10; pts = [(X0 + e, Y0 + .02), (X0 + e, Y1 - e), (X1 - e, Y1 - e), (X1 - e, Y0 + .02)]
for k, ((ax, ay), (bx, by)) in enumerate(zip(pts, pts[1:])):
    j = k % 2 * .0008; n = round(math.hypot(bx - ax, by - ay) / .105); bar((ax, ay, T1 - .03 - j), (bx, by, T1 - j), .021 - j); bar((ax, ay, T0 + j), (bx, by, T0 + .024 - j), .012 - j); bar((ax, ay, T1 - .16 + j), (bx, by, T1 - .14 - j), .012 - j)
    for i in range(n + 1):
        if i or not k: x, y = ax + (bx - ax) * i / n, ay + (by - ay) * i / n; post = i in (0, n); bar((x, y, FL if post else T0), (x, y, T1 - .02), .017 if post else .007, skip='tb')
for i in range(5): box((-.72, 2.52 + i * .075, .21), (-.08, 2.58 + i * .075, .228), (.30, .17, .09))   # 矮花架
for x in (-.69, -.13):
    for y in (2.54, 2.86): box((x, y, FL), (x + .024, y + .024, .21), IRON, skip='tb')
    box((x, 2.564, .186), (x + .024, 2.86, .21), IRON, skip='nft')
# 植物：葉和盆從 plant.blend 來，面數減半
with D.libraries.load(HERE + 'plant.blend') as (a, b): b.objects = [n for n in a.objects if n.startswith('plant')]
P = [o for o in b.objects if o.type == 'MESH']; [C.objects.link(o) for o in b.objects]; KEEP = {'leaf': .5, 'petiole': .4, 'trunk': .4, 'pot': .3, 'saucer': .3, 'soil': 1}; bpy.context.view_layer.update(); dg = None
for o in P: m = o.modifiers.new('few', 'DECIMATE'); m.ratio = KEEP[o.name.split('.')[1]]
dg = bpy.context.evaluated_depsgraph_get(); dg.update(); SRC = [(o.name.split('.')[1], D.meshes.new_from_object(o.evaluated_get(dg)), o.matrix_world.copy()) for o in P]; img = {k: next(n.image for n in D.materials[k].node_tree.nodes if n.type == 'TEX_IMAGE' and n.outputs[0].links and n.outputs[0].links[0].to_socket.name in ('Base Color', 'Color')) for k in ('leaf', 'terracotta', 'stem')}
for b in b.objects: D.objects.remove(b)
for n in list(D.materials):
    if n.name in ('leaf', 'terracotta', 'stem'): n.name += '_old'
M = {k: mat(k, i) for k, i in img.items()}
def at(x, y, z, s, rz=0, tx=0, ty=0): return Matrix.Translation((x, y, z)) @ Matrix.Rotation(tx, 4, 'X') @ Matrix.Rotation(ty, 4, 'Y') @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Scale(s, 4)
def pot(T, tint=None):
    for k, me, w in SRC:
        if k in ('pot', 'saucer'): add(k, me, paint if tint else M['terracotta'], tint or (1, 1, 1), T @ w)
        if k == 'soil': add(k, me, paint, (.045, .030, .020), T @ w)
def crown(T, y=0, sq=1):
    q = Matrix.Translation((0, y, 0)) @ Matrix.Diagonal((1, sq, 1, 1)) @ Matrix.Translation((0, -y, 0))
    for k, me, w in SRC:
        if k in ('leaf', 'petiole', 'trunk'): add(k, me, M['leaf' if k == 'leaf' else 'stem'], (1, 1, 1), q @ T @ w)
x, y = .20, 2.70; pot(at(x, y, FL, 2.35, .4)); low = Matrix.Translation((0, 0, -.1))   # 主角：連盆約 127 公分
for s, rz, tx, ty, sq in ((3.1, .5, 0, 0, .58), (2.6, 2.5, .08, -.1, .58), (2.0, 4.4, -.1, .1, .6)): crown(at(x, y, FL + .25, s, rz, tx, ty) @ low, y, sq)
for x, s, rz, tint in ((-.59, 1.0, 1.1, (.55, .56, .53)), (-.34, .85, 3, (.05, .14, .16))): T = at(x, 2.70, .228, s, rz); pot(T, tint); crown(T)
# 合併成一個物件、攤開光照用的 UV、烘
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in parts]; bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); j = bpy.context.object; j.name = 'balcony_all'; j.parent = root; me = j.data
me.uv_layers.new(name='Light'); me.uv_layers.active = me.uv_layers['Light']; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.001); bpy.ops.object.mode_set(mode='OBJECT')
im = D.images.new('light', N, N, float_buffer=True); keep = set(D.objects)
for m in me.materials: n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; m.node_tree.nodes.active = n
def wall(lo, hi, c, k={}):
    m = k.setdefault(c, D.materials.new('w')); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1); bpy.ops.mesh.primitive_cube_add(size=1, location=[(p + q) / 2 for p, q in zip(lo, hi)]); o = bpy.context.object; o.scale = [q - p for p, q in zip(lo, hi)]; o.data.materials.append(m)
W, F = (.55, .53, .48), (.32, .20, .11)   # 房間的殼（門洞開著）和對面的樓，只用來擋光、反光
for lo, hi, c in (((-1.95, -2.4, -.15), (1.95, 2.34, -.03), F), ((-1.95, -2.4, 2.5), (1.95, 2.34, 2.65), W), ((-1.95, -2.4, 0), (-1.8, 2.34, 2.5), W), ((1.8, -2.4, 0), (1.95, 2.34, 2.5), W), ((-1.95, -2.4, 0), (1.95, -2.3, 2.5), W), ((-13, 2.2, -9.6), (-1.05, 2.34, 6), W), ((.45, 2.2, -9.6), (13, 2.34, 6), W), ((-1.05, 2.2, 2.2), (.45, 2.34, 6), W), ((-1.05, 2.2, -9.6), (.45, 2.34, -.03), W), ((-14, 9, -9.6), (-4.5, 18, 4), W)): wall(lo, hi, c)
S.render.engine = 'CYCLES'; S.cycles.samples = int(os.environ.get('SPP', '384')); S.cycles.sample_clamp_indirect = 1; S.cycles.max_bounces = 4; S.render.threads_mode = 'FIXED'; S.render.threads = 4; S.render.bake.margin = 3
try:
    assert '--low' not in sys.argv, '省記憶體模式（--low）：只用 CPU，4 條執行緒'
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(x, 'use', x.type == 'METAL') for x in p.devices]; S.cycles.device = 'GPU'
except Exception as x: print('改用 CPU', x)
S.world = w = D.worlds.new('w'); w.use_nodes = True; bg = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value = (1, 1, 1, 1)
def bake(sky, light=None):
    bg.inputs[1].default_value = sky; o = None
    if light: kind, e, r = light; l = D.lights.new('l', kind); l.energy = e; o = D.objects.new('l', l); C.objects.link(o); o.location = (0, 0, 2.3)
    if light and kind == 'SUN': l.angle = .012; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = V((-3.5, -7, -6)).to_track_quat('-Z', 'Y')
    if light and kind == 'POINT': l.shadow_soft_size = r
    bpy.ops.object.select_all(action='DESELECT'); j.select_set(True); bpy.context.view_layer.objects.active = j; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, use_clear=True); a = np.empty(N * N * 4, 'f'); im.pixels.foreach_get(a)
    if o: D.objects.remove(o)
    return a.reshape(N, N, 4)[..., :3].mean(2)
a = np.dstack([bake(.8, ('SUN', 4, 0)), bake(0, ('POINT', 75, .15)), bake(1)]); top = [float(np.percentile(a[..., i][a[..., i] > 1e-4], 99)) for i in range(3)]; print('TOP', top)
a = np.sqrt(np.clip(a / np.array(top), 0, 1)); out = D.images.new('balcony_light', N, N); out.colorspace_settings.name = 'Non-Color'; out.pixels.foreach_set(np.dstack([a, np.ones((N, N))]).astype('f').ravel()); out.pack()
for o in set(D.objects) - keep: D.objects.remove(o)
for m in me.materials:
    t = m.node_tree; b = t.nodes['Principled BSDF']; n = next(n for n in t.nodes if n.type == 'TEX_IMAGE' and n.image == im); n.image = out; u = t.nodes.new('ShaderNodeUVMap'); u.uv_map = 'Light'; t.links.new(u.outputs[0], n.inputs[0]); t.links.new(n.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1
me.uv_layers.active = me.uv_layers['UVMap']; me.calc_loop_triangles(); print('TRIS', len(me.loop_triangles), [m.name for m in me.materials])
D.orphans_purge(do_recursive=True); D.libraries.write(HERE + 'balcony.blend', {S}, path_remap='NONE', fake_user=False, compress=True); print('BALCONY_OK')   # 只寫場景：另存新檔會把這台電腦的資料夾記進視窗設定
