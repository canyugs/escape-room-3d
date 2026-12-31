# 把窗牆的窗換成落地門，直接改寫 room.blend；再把原本放窗臺上的兩樣東西搬走（lived_in.blend）。已經換過就什麼都不做。
#   blender -b blender/room.blend --python-exit-code 1 -P blender/balcony_door.py
import bpy, os, math
from mathutils import Vector as V
D = bpy.data; HERE = os.path.dirname(os.path.abspath(__file__))
X0, X1, ZT = -1.05, .45, 2.2
if D.objects.get('window_sill'):
    white, steel, lac, glass = (D.materials[n] for n in ('white_plastic', 'brushed_steel', 'white_lacquer', 'glass')); C = D.objects['wall_window'].users_collection[0]
    c = D.objects['cut_wall_window']; c.location.z = (ZT - .2) / 2; c.scale.z *= (ZT + .2) / 1.3
    for o in list(D.objects):
        if o.name.startswith('window_') or o.name == 'skirting_window': D.objects.remove(o)
    def box(name, lo, hi, m, bev=.003):
        h = [(b - a) / 2 for a, b in zip(lo, hi)]; me = D.meshes.new(name); me.from_pydata([(x * h[0], y * h[1], z * h[2]) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]); me.uv_layers.new(name='UVMap'); me.materials.append(m)
        o = D.objects.new(name, me); C.objects.link(o); o.location = [(a + b) / 2 for a, b in zip(lo, hi)]
        if bev: b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 1
    box('skirting_window_0', (-1.8, 2.188, 0), (X0, 2.2, .08), lac, 0); box('skirting_window_1', (X1, 2.188, 0), (1.8, 2.2, .08), lac, 0)
    F0, F1, w = 2.205, 2.325, .045
    box('window_frame_left', (X0, F0, 0), (X0 + w, F1, ZT), white); box('window_frame_right', (X1 - w, F0, 0), (X1, F1, ZT), white); box('window_frame_top', (X0 + w, F0, ZT - w), (X1 - w, F1, ZT), white); box('window_frame_bottom', (X0 + w, F0, -.03), (X1 - w, F1, .02), white)
    for i, y in enumerate((2.236, 2.292)): box(f'window_track_{i}', (X0 + w, y - .004, .02), (X1 - w, y + .004, .028), steel, 0)
    def leaf(i, x0, x1, y, lx):   # 一扇門：四根框、玻璃、把手
        z0, z1, s = .028, ZT - w, .055
        for k, (lo, hi) in enumerate((((x0, y - .016, z0), (x0 + s, y + .016, z1)), ((x1 - s, y - .016, z0), (x1, y + .016, z1)), ((x0 + s, y - .016, z0), (x1 - s, y + .016, z0 + .09)), ((x0 + s, y - .016, z1 - s), (x1 - s, y + .016, z1)))): box(f'window_sash_{i}_{k}', lo, hi, white)
        box(f'window_glass_{i}', (x0 + s, y - .003, z0 + .09), (x1 - s, y + .003, z1 - s), glass, 0); box(f'window_latch_{i}', (lx - .011, y - .03, .95), (lx + .011, y - .016, 1.15), steel)
    mid = (X0 + X1) / 2; leaf(0, X0 + w, mid + .028, 2.292, X0 + .075); leaf(1, X0 + .10, mid + .083, 2.236, mid + .055)   # 右扇推到左邊，右半開著
    bpy.ops.wm.save_mainfile(compress=True); print('DOOR_OK')
# 保溫瓶搬到書桌，小多肉搬到陽臺的矮花架
f = os.path.join(HERE, 'props/lived_in.blend'); bpy.ops.wm.open_mainfile(filepath=f); moved = 0
MOVE = {'thermos': ((-.7, 2.135), (-1.46, .37, .741)), 'succulent': ((.13, 2.14), (-.15, 2.66, .229))}
for (cx, cy), to in MOVE.values():
    hit = []
    for o in bpy.data.objects:
        if o.type != 'MESH' or o.data.users > 1 and o.data.library: continue
        ids = [(v, o.matrix_world @ v.co) for v in o.data.vertices]; hit += [(o, v, p) for v, p in ids if math.hypot(p.x - cx, p.y - cy) < .09 and .85 < p.z < 1.35]
    if not hit: continue
    d = V(to) - V((cx, cy, min(p.z for _, _, p in hit))); moved += len(hit)
    for o, v, p in hit: v.co = o.matrix_world.inverted() @ (p + d)
if moved: bpy.ops.wm.save_mainfile(compress=True)
print('MOVED', moved)
