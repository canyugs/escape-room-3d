# 建模與貼圖工具（room_initial.py 使用）
import bpy, bmesh, math, os, sys, random
import numpy as np
from mathutils import Vector as V, Matrix
random.seed(4); RNG = np.random.default_rng(7); D = bpy.data
# ── 貼圖（全部用程式算出來，可無縫拼接）──
def noise(n, fx, fy):
    k = np.fft.fftfreq(n, 1 / n)
    f = np.fft.ifft2(np.fft.fft2(RNG.standard_normal((n, n))) * np.exp(-(k[None] / fx) ** 2 - (k[:, None] / fy) ** 2)).real
    return (f - f.mean()) / f.std()
def grid(n): a = (np.arange(n) + .5) / n; return np.meshgrid(a, a)
def lerp(a, b, t): t = np.clip(t, 0, 1)[..., None]; return np.array(a) * (1 - t) + np.array(b) * t
def image(name, rgb, data=False):
    h, w = rgb.shape[:2]; im = D.images.new(name, w, h)
    if data: im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(np.dstack([np.clip(rgb, 0, 1), np.ones((h, w))]).astype('f').ravel()); im.update(); im.pack(); return im
def material(name, color, rough=.5, metal=0, height=None, bump=3, emit=0, alpha=1):
    m = D.materials.new(name); m.use_nodes = True; nt = m.node_tree; p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    def tex(im): t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; return t.outputs[0]
    if isinstance(color, np.ndarray):
        c = tex(image(name + '_color', color)); nt.links.new(c, p.inputs['Base Color'])
        if emit: nt.links.new(c, p.inputs['Emission Color'])
    else: p.inputs['Base Color'].default_value = p.inputs['Emission Color'].default_value = (*color, 1)
    p.inputs['Emission Strength'].default_value = emit; p.inputs['Metallic'].default_value = metal; p.inputs['Alpha'].default_value = alpha
    if isinstance(rough, np.ndarray):
        s = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(tex(image(name + '_rough', np.repeat(rough[..., None], 3, 2), True)), s.inputs[0]); nt.links.new(s.outputs[1], p.inputs['Roughness'])
    else: p.inputs['Roughness'].default_value = rough
    if height is not None:
        gx = (np.roll(height, 1, 1) - np.roll(height, -1, 1)) * bump; gy = (np.roll(height, 1, 0) - np.roll(height, -1, 0)) * bump
        l = np.sqrt(gx ** 2 + gy ** 2 + 1); nm = nt.nodes.new('ShaderNodeNormalMap')
        nt.links.new(tex(image(name + '_normal', np.dstack([gx / l, gy / l, 1 / l]) * .5 + .5, True)), nm.inputs['Color']); nt.links.new(nm.outputs[0], p.inputs['Normal'])
    return m
def wood(name, a, b, n=512, planks=0):
    x, y = grid(n); r = np.sin(2 * np.pi * (y * 7 + noise(n, 2, 5) * .5)); f = noise(n, 5, 150); t = .5 + .2 * r + .17 * f; h = .1 * r + .12 * f; k = 1
    if planks:
        i = (y * planks).astype(int); sh = RNG.integers(0, n, planks); br = RNG.uniform(-.25, .25, planks); en = RNG.uniform(.1, .9, planks)
        for j in range(planks): q = i[:, 0] == j; t[q] = np.roll(t[q], sh[j], 1) + br[j]; h[q] = np.roll(h[q], sh[j], 1)
        e = np.minimum((y * planks) % 1, 1 - (y * planks) % 1) / planks; e = np.minimum(e, abs(x - en[i])); gap = np.clip(e / .0035, 0, 1); h = h + gap * 2; k = (.25 + .75 * gap)[..., None]
    return material(name, lerp(a, b, t) * k, np.clip(.5 + .07 * f + .06 * noise(n, 8, 8), .25, .9), 0, h, 1.5)
def fabric(name, a, b, w=64, n=512):
    x, y = grid(n); h = np.sin(2 * np.pi * x * w) * np.sin(2 * np.pi * y * w); return material(name, lerp(a, b, .5 + .2 * h + .14 * noise(n, 12, 12) + .08 * noise(n, 200, 200)), .92, 0, h + .3 * noise(n, 150, 150), .6)
# ── 建模工具（單位：公尺）──
def link(name, me, mat, loc=(0, 0, 0), parent=None, bevel=0, smooth=False):
    o = D.objects.new(name, me); bpy.context.collection.objects.link(o); o.location = loc
    if mat: me.materials.append(mat)
    if smooth: me.shade_smooth()
    if bevel: b = o.modifiers.new('Bevel', 'BEVEL'); b.width = bevel; b.segments = 2; b.harden_normals = True; me.shade_smooth()
    if parent: bpy.context.view_layer.update(); o.parent = parent; o.matrix_parent_inverse = parent.matrix_world.inverted()
    return o
def boxuv(me, tile=1.):
    uv = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap'); c = np.array([v.co for v in me.vertices]); g = int(np.argmax(np.ptp(c, 0))); off = random.random()
    for p in me.polygons:
        a = max(range(3), key=lambda i: abs(p.normal[i])); ax = [i for i in range(3) if i != a]
        if g in ax: ax.remove(g); ax.insert(0, g)
        for l in p.loop_indices: co = me.vertices[me.loops[l].vertex_index].co; uv.data[l].uv = (co[ax[0]] / tile + off, co[ax[1]] / tile + off)
def mesh(name, vs, fs, mat, loc=(0, 0, 0), tile=1., **k):
    me = D.meshes.new(name); me.from_pydata(vs, [], fs); b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free(); boxuv(me, tile); return link(name, me, mat, loc, **k)
def box(name, s, loc, mat, bevel=.004, parent=None, tile=1.):
    a, b, c = (i / 2 for i in s); vs = [(i, j, k) for i in (-a, a) for j in (-b, b) for k in (-c, c)]
    return mesh(name, vs, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat, loc, tile, bevel=bevel, parent=parent)
def lathe(name, prof, loc, mat, axis=(0, 0, 1), seg=40, parent=None, tile=.5):
    vs = [(r * math.cos(t), r * math.sin(t), z) for r, z in prof for t in (2 * math.pi * i / seg for i in range(seg))]
    fs = [(j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i) for j in range(len(prof) - 1) for i in range(seg)]
    o = mesh(name, vs, fs, mat, loc, tile, smooth=True); e = o.modifiers.new('Edge', 'EDGE_SPLIT'); e.split_angle = .7; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = V(axis).to_track_quat('Z', 'Y')
    if parent: bpy.context.view_layer.update(); o.parent = parent; o.matrix_parent_inverse = parent.matrix_world.inverted()
    return o
def rod(name, a, b, r, mat, parent=None, r2=None): a, b = V(a), V(b); L = (b - a).length; return lathe(name, [(0, 0), (r, 0), (r2 or r, L), (0, L)], a, mat, b - a, 16, parent)
def prism(name, pts, d, loc, mat, plane='xy', bevel=0, parent=None, tile=.5):
    f = (lambda x, y, z: (x, y, z)) if plane == 'xy' else (lambda x, y, z: (x, z, y)); n = len(pts)
    return mesh(name, [f(x, y, z) for z in (0, d) for x, y in pts], [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], mat, loc, tile, bevel=bevel, parent=parent)
def hole(o, s, loc): c = box('cut_' + o.name, s, loc, None, 0); c.hide_render = True; c.hide_set(True); c.display_type = 'WIRE'; m = o.modifiers.new('Hole', 'BOOLEAN'); m.object = c; m.solver = 'EXACT'

