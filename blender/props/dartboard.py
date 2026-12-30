"""飛鏢靶的產生器：輸出 dartboard.blend。靶面、數字、飛鏢與貼圖都以程式自製，沒有品牌。

  blender -b --factory-startup --python blender/props/dartboard.py
  blender -b --factory-startup --python blender/props/export.py -- dartboard

尺寸單位公尺，用遊戲座標寫：x 往右、y 往上、z 離牆往外；原點在靶心的背面（貼牆那一面）。
分區尺寸照比賽規格（中心到線圈外緣）：雙倍圈 170、三倍圈 107、圈寬 8、外牛眼直徑 31.8、內牛眼直徑 12.7，外徑 453（公釐）。
插著的三支鏢是活動部件 dartboard__dart_1～3：原點在鏢尖，鏢身往自己的 +Z 伸出去（鏢尖朝 -Z）。
"""
import bpy, os, math, numpy as np
from mathutils import Vector as V, Matrix as M, Euler
HERE = os.path.dirname(os.path.abspath(__file__)); NAME = 'dartboard'; N = 512; rs = np.random.RandomState(7)
R, FACE = .2265, .038                          # 半徑、靶面離牆多遠
ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]
BLACK, CREAM, RED, GREEN = range(4)
blend = lambda p: V((p[0], -p[2], p[1]))
# ── 貼圖：四種顏色的劍麻各一欄，下排較新、上排針孔較多。一欄是 5.6 × 11.2 公分。最上面一條是其他零件的顏色 ──────────
TOP = 16; W, H = N // 4, (N - TOP) // 2; WIDE, TALL = .056, .112
def smooth(a, k):
    for ax in (0, 1): a = sum(np.roll(a, i, ax) for i in range(-k, k + 1)) / (2 * k + 1)
    return a
im = np.ones((N, N, 4), 'f'); yy, xx = np.mgrid[0:H, 0:W]
for c, col in enumerate(((.185, .178, .168), (.900, .815, .640), (.690, .145, .110), (.100, .400, .245))):
    for row, holes in enumerate((26, 110)):
        k = 1 + (rs.rand(H, W) - .5) * .20 + (smooth(rs.rand(H, W), 1) - .5) * .45 + (smooth(rs.rand(H, W), 9) - .5) * .9
        for _ in range(holes):                 # 鏢拔走以後留下的小孔
            y, x, s = rs.rand() * H, rs.rand() * W, .8 + rs.rand() * .5; d = np.hypot(yy - y, xx - x); k *= 1 - .62 * np.exp(-(d / s) ** 2); k += .10 * np.exp(-((d - 2.4) / .9) ** 2)
        im[row * H:(row + 1) * H, c * W:(c + 1) * W, :3] = np.clip(np.array(col) * k[..., None], 0, 1)
WIRE, BRASS, RIM, SHAFT, FLIGHT = range(5); SISAL = 5; METAL = (WIRE, BRASS); COLORS = ((.62, .62, .60), (.70, .50, .24), (.030, .030, .032), (.022, .022, .025), (.015, .27, 1.0))   # 鏢翼用素色的藍：靶上沒有這個顏色，遠看也認得出來
for i, c in enumerate(COLORS): im[H * 2:, i * N // 5:(i + 1) * N // 5, :3] = [1.055 * x ** (1 / 2.4) - .055 for x in c]
MATS = [('sisal', .95, 0), ('metal', .36, 1), ('matte', .55, 0)]   # 三種材質共用一張貼圖，畫的次數才少
class Mesh:
    def __init__(s): s.v = []; s.f = []; s.uv = []; s.mat = []; s.sm = []
    def face(s, ids, mat, sm=True, uv=None): s.f.append(ids); s.uv += uv or [((mat + .5) / 5, 1 - TOP / 2 / N)] * len(ids); s.mat.append(0 if mat == SISAL else 1 if mat in METAL else 2); s.sm.append(sm)
    def poly(s, pts, mat, uv=None): b = len(s.v); s.v += [V(p) for p in pts]; s.face(list(range(b, b + len(pts))), mat, False, uv)
    def sweep(s, rings, mat, around=True, along=False, sm=True):
        k, m, b = len(rings[0]), len(rings), len(s.v)
        for r in rings: s.v += [V(p) for p in r]
        for j in range(m if along else m - 1):
            for i in range(k if around else k - 1): s.face([b + a % m * k + e % k for a, e in ((j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i))], mat, sm)
at = lambda r, a, z: V((r * math.sin(a), r * math.cos(a), z))   # a 從正上方順時針
SEC = 2 * math.pi / 20
# ── 靶面 ─────────────────────────────────────────────────────────
board = Mesh()
def patch(r0, r1, a0, a1, color, worn=0, n=3):
    mid = (a0 + a1) / 2; lift = .002 + rs.rand() * max(0, TALL - .004 - (r1 - r0)); q = lambda r, a: ((color + .5 + max(-.48, min(.48, r * (a - mid) / WIDE))) / 4, (worn + (lift + r - r0) / TALL) * H / N)
    for i in range(n):
        a, b = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n; c = [(r0, b), (r0, a), (r1, a), (r1, b)]; board.poly([at(*p, FACE) for p in c], SISAL, [q(*p) for p in c])
for i, num in enumerate(ORDER):
    a0, a1 = (i - .5) * SEC, (i + .5) * SEC; dark = i % 2 == 0; one, two = (BLACK, RED) if dark else (CREAM, GREEN); worn = int(num in (20, 1, 5, 18, 12, 19))
    patch(.0159, .099, a0, a1, one, worn); patch(.099, .107, a0, a1, two, worn); patch(.107, .162, a0, a1, one, worn); patch(.162, .170, a0, a1, two)
    for h in range(2): patch(.170, .2235, a0 + h * SEC / 2, a0 + (h + 1) * SEC / 2, BLACK, int(num in (20, 1, 5) and h), 2)
    patch(.00635, .0159, a0, a1, GREEN, 1, 1); patch(.0001, .00635, a0, a1, RED, 1, 1)
K = 60; turn = lambda r, z: [at(r, -2 * math.pi * i / K, z) for i in range(K)]
board.sweep([turn(.2235, FACE), turn(.2240, FACE + .0012), turn(.2256, FACE + .0012), turn(R, FACE)], RIM); board.sweep([turn(R, FACE), turn(R, 0)], RIM)
# ── 鐵絲 ─────────────────────────────────────────────────────────
def hoop(r, k, w=.00055, h=.0011, z=FACE): board.sweep([[at(r - w, a, z), at(r, a, z + h), at(r + w, a, z)] for a in (2 * math.pi * j / k for j in range(k))], WIRE, around=False, along=True)
for r, k in ((.170, 80), (.162, 80), (.107, 60), (.099, 60), (.0159, 24), (.00635, 16)): hoop(r, k)
for i in range(20):
    a = (i + .5) * SEC; d, s = at(1, a, 0), at(1, a + math.pi / 2, 0) * .00055; p, q = d * .0159, d * .1725; z, t = V((0, 0, FACE)), V((0, 0, FACE + .0012)); board.sweep([[p - s + z, p + t, p + s + z], [q - s + z, q + t, q + s + z]], WIRE, around=False)
def arc(cx, cy, rx, ry, a, b, n): return [(cx + rx * math.cos(math.radians(a + (b - a) * i / n)), cy + ry * math.sin(math.radians(a + (b - a) * i / n))) for i in range(n + 1)]
SIX = [[(.52, .98)] + arc(.62, .34, .60, .60, 125, 180, 3)[:-1] + arc(.30, .30, .28, .30, 180, 540, 10)]
DIGIT = {0: [arc(.30, .5, .28, .5, 90, 450, 12)], 1: [[(.10, .78), (.30, 1), (.30, 0)]], 2: [arc(.30, .72, .27, .28, 165, -35, 6) + [(.03, 0), (.59, 0)]], 3: [arc(.28, .75, .25, .25, 150, -80, 6) + arc(.28, .27, .30, .27, 80, -150, 7)],
         4: [[(.44, 0), (.44, 1), (.02, .30), (.60, .30)]], 5: [[(.55, 1), (.10, 1), (.06, .56)] + arc(.28, .32, .30, .32, 120, -145, 8)], 6: SIX, 7: [[(.03, 1), (.58, 1), (.22, 0)]], 8: [arc(.30, .76, .23, .24, -90, 270, 9), arc(.30, .27, .28, .27, 90, 450, 10)], 9: [[(.60 - x, 1 - y) for x, y in s] for s in SIX]}
HIGH, THICK = .0235, .00085
def tube(pts, z):
    rings = []
    for i, p in enumerate(pts):
        a, b = V(pts[max(0, i - 1)]), V(pts[min(len(pts) - 1, i + 1)]); d = (b - a).normalized(); n = V((-d.y, d.x, 0)); c = V((*p[:2], z)); rings.append([c + n * THICK, c + V((0, 0, THICK * 1.1)), c - n * THICK])
    board.sweep(rings, WIRE, around=False)
hoop(.1835, 80, .0006, .0012); hoop(.2115, 80, .0006, .0012)   # 固定數字的兩圈鐵絲
for i, num in enumerate(ORDER):
    a = i * SEC; flip = 6 <= i <= 14; t = -a + (math.pi if flip else 0); digits = [int(c) for c in str(num)]; step = .74; wide = (len(digits) - 1) * step + .6
    for k, g in enumerate(digits):
        for s in DIGIT[g]:
            pts = []
            for x, y in s: p = V(((x + k * step - wide / 2) * HIGH * .92, (y - .5) * HIGH, 0)); p.rotate(M.Rotation(t, 3, 'Z')); pts.append(p + at(.1975, a, 0))
            tube([(p.x, p.y) for p in pts], FACE + .0010)
# ── 飛鏢：全長 158 公釐 ──────────────────────────────────────────────
dart = Mesh(); C = 10; circ = lambda r, z: [(r * math.cos(2 * math.pi * i / C), r * math.sin(2 * math.pi * i / C), z) for i in range(C)]
def lathe(ps, mat): dart.sweep([circ(r, z) for z, r in ps], mat)
lathe([(0, .0001), (.004, .0007), (.010, .00115), (.032, .00115)], WIRE)
grip = [(.032, .0012), (.0325, .0022), (.036, .0031)]
for i in range(9): z = .040 + i * .0034; grip += [(z, .0033), (z + .0004, .0029), (z + .0012, .0029), (z + .0016, .0033)]
lathe(grip + [(.077, .0033), (.0822, .0027), (.0827, .0012)], BRASS); lathe([(.0825, .0021), (.084, .0025), (.100, .0021), (.114, .0024), (.1225, .0022), (.123, .0001)], SHAFT)
for i in range(4):
    a = math.radians(45 + 90 * i); d, n = V((math.cos(a), math.sin(a), 0)), V((-math.sin(a), math.cos(a), 0)) * .00012
    for prof, mat in (([(.0005, .113), (.0025, .113), (.0175, .1235), (.0193, .130), (.0193, .143), (.0005, .143)], FLIGHT), ([(.0005, .143), (.0193, .143), (.0180, .153), (.0145, .158), (.0005, .158)], FLIGHT)):
        p = [d * x + V((0, 0, z)) for x, z in prof]; dart.poly([q + n for q in p], mat); dart.poly([q - n for q in p[::-1]], mat)
# 插在哪裡：(x, y) 靶面上的位置、插多深、鏢尾往上與往右偏幾度、自轉
STUCK = [((-.021, .121), .010, 9, -4, 12), ((.034, .083), .008, 5, 6, 50), ((-.071, -.052), .007, -3, -7, 27)]
# ── 存檔 ─────────────────────────────────────────────────────────
bpy.ops.wm.read_factory_settings(use_empty=True); img = bpy.data.images.new(NAME, N, N); img.pixels.foreach_set(im.ravel()); img.update(); img.pack(); mats = []
for nm, rough, metal in MATS:
    m = bpy.data.materials.new(nm); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; m.node_tree.links.new(t.outputs[0], b.inputs['Base Color'])
    mats.append(m)
link = lambda o, parent: (bpy.context.scene.collection.objects.link(o), setattr(o, 'parent', parent))
def mesh(name, g, parent):
    me = bpy.data.meshes.new(name); me.from_pydata([blend(p) for p in g.v], [], g.f); me.uv_layers.new(name='UVMap').data.foreach_set('uv', [a for q in g.uv for a in q]); used = sorted(set(g.mat))
    for i in used: me.materials.append(mats[i])
    me.polygons.foreach_set('material_index', [used.index(i) for i in g.mat]); me.polygons.foreach_set('use_smooth', g.sm); me.update(); o = bpy.data.objects.new(name, me); link(o, parent)
root = bpy.data.objects.new(NAME, None); link(root, None); mesh(NAME + '_face', board, root); Cv = M(((1, 0, 0), (0, 0, -1), (0, 1, 0)))
for i, ((x, y), deep, up, side, roll) in enumerate(STUCK):
    e = bpy.data.objects.new(f'{NAME}__dart_{i + 1}', None); e.empty_display_size = .02; link(e, root); r = Euler((math.radians(-up), math.radians(side), 0), 'XYZ').to_matrix() @ M.Rotation(math.radians(roll), 3, 'Z')
    e.matrix_basis = M.Translation(blend((x, y, FACE - deep))) @ (Cv @ r @ Cv.transposed()).to_4x4(); mesh(f'dart_{i + 1}', dart, e)
for area in (a for s in bpy.data.screens for a in s.areas):   # 檔案瀏覽器會把存檔的資料夾記進 .blend，換成別的面板就不會帶到電腦路徑
    for space in area.spaces:
        if space.type == 'FILE_BROWSER' and space.params: space.params.directory = b'/' * 1000; space.params.directory = b'//'   # 先填滿，舊路徑才不會殘留在後面
    if area.type == 'FILE_BROWSER': area.type = 'INFO'
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, NAME + '.blend'), compress=True)
tri = lambda g: sum(len(f) - 2 for f in g.f); print('SAVED', NAME, 'board', tri(board), 'dart', tri(dart))
