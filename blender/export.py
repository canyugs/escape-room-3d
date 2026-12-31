# 讀取 room.blend → 輸出 room.glb 與 lightmap。只在記憶體裡處理，絕不存回 .blend。
import bpy, os, sys, json, math, time, hashlib, tempfile
import numpy as np
out = os.path.abspath(sys.argv[sys.argv.index('--') + 1]); fast = '--fast' in sys.argv; low = '--low' in sys.argv; os.makedirs(out, exist_ok=True)
SKIP = ('window_glass', 'curtain_l', 'curtain_r')   # 不進光照圖：玻璃、會動的窗簾
S = bpy.context.scene; VL = bpy.context.view_layer; dg = bpy.context.evaluated_depsgraph_get()
new = {o: bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg) for o in S.objects if o.type == 'MESH' and not o.hide_render and not o.data.shape_keys}   # 有形狀鍵的（窗簾）原樣輸出
for o, m in new.items(): o.modifiers.clear(); o.data = m; [m.materials.__setitem__(i, m.materials[0]) for i, x in enumerate(m.materials) if x is None and m.materials[0]]
import bmesh   # 牆、地板、天花板朝外的面看不到：刪掉，光照圖才夠細
for o, m in new.items():
    if not o.name.startswith(('wall_', 'floor', 'ceiling')): continue
    b = bmesh.new(); b.from_mesh(m); M = o.matrix_world; N = M.to_3x3().inverted().transposed(); bad = []
    for f in b.faces:
        c = M @ f.calc_center_median(); n = (N @ f.normal).normalized()
        if (abs(c.x) > 1.83 and n.x * c.x > .5 * abs(c.x)) or (abs(c.y) > 2.23 and n.y * c.y > .5 * abs(c.y)) or (c.z > 2.53 and n.z > .5) or (c.z < -.02 and n.z < -.5): bad.append(f)
    bmesh.ops.delete(b, geom=bad, context='FACES'); b.to_mesh(m); b.free()
for o in [o for o in S.objects if o.hide_render]: bpy.data.objects.remove(o)
info = os.path.join(out, 'lightmap.json')
if fast: json.dump({'intensity': None}, open(info, 'w'))
else:
    st = [o for o in S.objects if o.type == 'MESH' and not o.name.startswith(SKIP) and o.data.materials]
    bpy.ops.object.select_all(action='DESELECT')
    for o in st:
        o.data.uv_layers.active = o.data.uv_layers.get('Lightmap') or o.data.uv_layers.new(name='Lightmap'); o['baked'] = True; o.select_set(True)
    VL.objects.active = st[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.0015); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(shape_method='CONVEX', rotate=True, scale=True, margin_method='FRACTION', margin=.002); bpy.ops.object.mode_set(mode='OBJECT')
    im = bpy.data.images.new('lightmap', 1024, 1024, float_buffer=True)
    for m in {m for o in st for m in o.data.materials}: n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; m.node_tree.nodes.active = n
    for o in S.objects:
        if o.name.startswith('window_glass'): o.visible_shadow = False
    S.render.engine = 'CYCLES'; S.cycles.samples = int(os.environ.get('SPP', 768)); S.render.threads_mode = 'FIXED'; S.render.threads = 4; S.cycles.sample_clamp_indirect = .6; S.cycles.caustics_reflective = S.cycles.caustics_refractive = False; S.render.bake.margin = 6
    try:
        assert not low, '省記憶體模式（--low）：只用 CPU，4 條執行緒'
        p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(x, 'use', x.type == 'METAL') for x in p.devices]; S.cycles.device = 'GPU'
    except Exception as e: print('改用 CPU', e)
    keep = set(S.objects)
    # 先複製並合併成一個物件，只烘一次（逐一烘 170 多個物件會慢上百倍）
    bpy.ops.object.select_all(action='DESELECT'); cp = []
    for o in st: c = o.copy(); c.data = o.data.copy(); c.parent = None; c.matrix_world = o.matrix_world.copy(); S.collection.objects.link(c); c.select_set(True); cp.append(c); o.hide_render = True
    VL.objects.active = cp[0]; bpy.ops.object.join(); j = VL.objects.active; j.data.uv_layers.active = j.data.uv_layers['Lightmap']
    # 把傢俱依 room.json 擺進來，只用來擋光（不會存檔）
    cfgf = os.path.join(os.path.dirname(bpy.data.filepath), '../src/config/room.json'); cfg = json.load(open(cfgf)); extra = []
    for it in cfg['objects']:
        if it.get('loose') or it.get('in') or it['name'] in ('ceiling_light', 'wall_switch'): continue
        e = bpy.data.objects.new('p', None); S.collection.objects.link(e); x, y, z = it['pos']; e.location = (x, -z, y); e.rotation_euler.z = math.radians(it['rot']); f = os.path.join(out, 'props', it['name'] + '.glb'); old = set(S.objects)
        if os.path.exists(f): bpy.ops.import_scene.gltf(filepath=f)
        else: w, d, h = it['size']; bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, h / 2)); bpy.context.object.scale = (w, d, h * .97)
        for o in set(S.objects) - old:
            if not o.parent: o.parent = e
    # 門外的陽臺也會擋光、反光；它自己的光是另外烘好的，這裡不能讓它發亮
    f = os.path.join(out, 'props', 'balcony.glb')
    if os.path.exists(f):
        old = set(bpy.data.materials); bpy.ops.import_scene.gltf(filepath=f)
        for m in set(bpy.data.materials) - old:
            for n in m.node_tree.nodes:
                if n.type == 'BSDF_PRINCIPLED': [m.node_tree.links.remove(l) for l in list(n.inputs['Emission Color'].links)]; n.inputs['Emission Strength'].default_value = 0
        print('BALCONY_IN')
    # 遮光殼：包住整個房間、只留窗洞，外側的面才不會吃到天光、從接縫漏進來
    from mathutils import Vector as V
    def span(pre): c = [o.matrix_world @ V(q) for o in st if o.name.startswith(pre) for q in o.bound_box]; return [(min(v[i] for v in c), max(v[i] for v in c)) for i in range(3)]
    (wx0, wx1), _, (wz0, wz1) = span('window_frame'); Y = max(span('wall_window')[1][1], span('window_frame')[1][1]) + .01
    def slab(a, b): bpy.ops.mesh.primitive_cube_add(size=1, location=[(p + q) / 2 for p, q in zip(a, b)]); bpy.context.object.scale = [abs(q - p) for p, q in zip(a, b)]
    X, B, D, U, t = 2.4, -2.8, -.4, 2.9, .05
    for a, b in [((-X, B, U), (X, Y, U + t)), ((-X, B, D - t), (X, Y, D)), ((-X - t, B, D), (-X, Y, U)), ((X, B, D), (X + t, Y, U)), ((-X, B - t, D), (X, B, U)), ((-X, Y, D), (wx0, Y + t, U)), ((wx1, Y, D), (X, Y + t, U)), ((wx0, Y, D), (wx1, Y + t, wz0)), ((wx0, Y, wz1), (wx1, Y + t, U))]: slab(a, b)
    bpy.ops.object.select_all(action='DESELECT'); j.select_set(True); VL.objects.active = j
    S.world = W = bpy.data.worlds.new('w'); W.use_nodes = True; bg = W.node_tree.nodes.get('Background') or W.node_tree.nodes.new('ShaderNodeBackground')
    # 省記憶體模式比較慢：取樣拆成小批（每批換亂數種子，最後平均），烘好一批存一批；時間快到就先停（結束代碼 3），同一行指令再跑一次會接下去。場景有改就不會沿用
    uv = np.empty(len(j.data.loops) * 2, 'f'); j.data.uv_layers.active.data.foreach_get('uv', uv); vs = np.empty(len(j.data.vertices) * 3, 'f'); j.data.vertices.foreach_get('co', vs); key = hashlib.sha256(uv.tobytes() + vs.tobytes() + str(S.cycles.samples).encode() + open(__file__, 'rb').read())
    for q in [cfgf, *(os.path.join(out, 'props', i['name'] + '.glb') for i in cfg['objects']), os.path.join(out, 'props', 'balcony.glb')]: key.update(open(q, 'rb').read() if os.path.exists(q) else b'-')
    tmp = os.path.join(tempfile.gettempdir(), 'room-bake-' + key.hexdigest()[:16]); done = []; print('BAKE_KEY', tmp)
    def bake(*a):
        n = max(1, math.ceil(S.cycles.samples / 256)) if low else 1; total = 0; i = len(done); done.append(i); spp = S.cycles.samples; S.cycles.samples = math.ceil(spp / n)
        for c in range(n):
            f = f'{tmp}/{i}-{c}.npy'
            if low and os.path.exists(f): total = total + np.load(f); continue
            if low and T0[1] and time.time() - T0[0] + T0[1] * 1.15 > 540: print('BAKE_MORE 停在第', i + 1, '種光第', c + 1, '批，再跑一次接著烘', flush=True); sys.exit(3)
            t = time.time(); S.cycles.seed = c; r = bake1(*a); T0[1] = max(T0[1], time.time() - t); print('BAKED', i + 1, c + 1, round(time.time() - t), 's', flush=True); total = total + r
            if low: os.makedirs(tmp, exist_ok=True); np.save(f, r)
        S.cycles.samples = spp; return total / n
    T0 = [time.time(), 0]
    def bake1(sky, light, passes):
        bg.inputs[1].default_value = sky; bg.inputs[0].default_value = (1, 1, 1, 1); o = None
        if light: kind, e, loc = light; l = bpy.data.lights.new('l', kind); l.energy = e; o = bpy.data.objects.new('l', l); S.collection.objects.link(o); o.location = loc
        if light and kind == 'SUN': from mathutils import Vector as V; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = V((-.5, -1, -.85)).to_track_quat('-Z', 'Y')
        if light and kind == 'POINT': l.shadow_soft_size = .15
        VL.objects.active = j; j.select_set(True); bpy.ops.object.bake(type='DIFFUSE', pass_filter=passes, use_clear=True); a = np.empty(1024 * 1024 * 4, 'f'); im.pixels.foreach_get(a)
        if o: bpy.data.objects.remove(o)
        return a.reshape(1024, 1024, 4)[..., :3].mean(2)
    # 一張圖存三種光：R=白天、G=吸頂燈、B=檯燈。遊戲裡依開關調整比例。
    a = np.dstack([bake(1.6, None, {'DIRECT', 'INDIRECT'}) + bake(0, ('SUN', 3.2, (0, 0, 5)), {'INDIRECT'}), bake(0, ('POINT', 75, (0, 0, 2.3)), {'INDIRECT'}), bake(0, ('POINT', 14, (-1.45, 1.45, 1.1)), {'INDIRECT'})]).astype('f')
    # 去雜訊：先用中位數去亮斑，再做只看有效像素的模糊
    ok = (a.max(2) > 1e-4)[..., None].astype('f')
    a = np.median(np.stack([np.roll(a, (i, j), (0, 1)) for i in (-1, 0, 1) for j in (-1, 0, 1)]), 0) * ok
    for ax in (0, 1):
        s = sum(np.roll(a, i, ax) for i in range(-2, 3)); w = sum(np.roll(ok, i, ax) for i in range(-2, 3)); a = s / np.maximum(w, 1) * ok
    for _ in range(3):   # 保邊平滑：只跟亮度相近的鄰點平均，陰影邊界不會糊掉
        s = a * ok; w = np.repeat(ok, 3, 2)
        for i in range(-3, 4):
            for q in range(-3, 4):
                if i or q: b = np.roll(a, (i, q), (0, 1)); g = np.exp(-((b - a) / (.09 * a + 1e-5)) ** 2) * np.roll(ok, (i, q), (0, 1)); s = s + b * g; w = w + g
        a = s / np.maximum(w, 1) * ok
    for _ in range(8):   # 邊緣外推，取樣時才不會混到黑色
        P = lambda q: [np.roll(q, (i, j), (0, 1)) for i in (-1, 0, 1) for j in (-1, 0, 1)]; w = sum(P(ok)); s = sum(P(a * ok)); a = np.where(ok > 0, a, s / np.maximum(w, 1)); ok = np.maximum(ok, (w > 0).astype('f'))
    inside = a[..., 1] > a[..., 1].max() * .02; k = [float(min(np.percentile(a[..., i][inside], 99), (6, 6, 30)[i] * np.median(a[..., i][inside]))) for i in range(3)]   # 只用照得到吸頂燈的室內面決定亮度範圍
    a = np.sqrt(np.clip(a / np.array(k, 'f'), 0, 1))
    o8 = bpy.data.images.new('lm8', 1024, 1024); o8.pixels.foreach_set(np.dstack([a, np.ones((1024, 1024), 'f')]).astype('f').ravel()); o8.filepath_raw = os.path.join(out, 'lightmap.webp'); o8.file_format = 'WEBP'; o8.save(quality=96)
    json.dump({'intensity': [v * math.pi for v in k]}, open(info, 'w'))
    for o in set(S.objects) - keep: bpy.data.objects.remove(o)   # 擋光用的傢俱與複本不匯出
    for m in bpy.data.materials:
        for n in [n for n in m.node_tree.nodes if getattr(n, 'image', None) == im]: m.node_tree.nodes.remove(n)
bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'room.glb'), export_format='GLB', export_image_format='WEBP', export_lights=True, export_import_convert_lighting_mode='COMPAT', export_extras=True, export_yup=True, export_morph_normal=False)
print('EXPORT_OK', len(new))
