"""筷子槍的產生器：輸出 chopstick_gun.blend。竹筷加橡皮筋的手作玩具，形狀與貼圖都以程式自製。

  blender -b --factory-startup --python blender/props/chopstick_gun.py
  blender -b --factory-startup --python blender/props/export.py -- chopstick_gun

尺寸用「槍的座標」(f, u, s) 寫，單位公尺：f 往槍口、u 往上、s 往側邊。
模型側躺著存（放在桌上、地上就是這個樣子）：f → 遊戲 +Z、u → 遊戲 +X、s → 遊戲 +Y。
活動部件 chopstick_gun__trigger 的原點就是轉軸；扣扳機是 rotation.y 往負值轉（下端往後、上端往前倒）。
標記點 chopstick_gun__hook_front 是槍口的溝，chopstick_gun__hook_rear 是扳機上端後面的缺口，會跟著扳機轉。
"""
import bpy, os, math, numpy as np
from mathutils import Vector as V
HERE = os.path.dirname(os.path.abspath(__file__)); NAME = 'chopstick_gun'; N = 256; rs = np.random.RandomState(11)
LIE = .0092                                   # 側躺時，中心離桌面多高
MID = (-.0248, .1675)                          # 外框中心 (u, f)，放到物件原點
PIVOT = V((.110, 0, 0))                       # 扳機的轉軸
def game(p): return V((p[1] - MID[0], p[2] + LIE, p[0] - MID[1]))
def blend(p): g = game(p); return V((g.x, -g.z, g.y))
# ── 貼圖：下面 3/4 是八條竹片（纖維沿 u），上面 1/4 是橡皮筋的兩種顏色 ──────────
STRIPS = 8; H = N * 3 // 4 // STRIPS
def smooth(a, k): return sum(np.roll(a, i, 0) for i in range(-k, k + 1)) / (2 * k + 1)
im = np.ones((N, N, 4), 'f')
for i in range(STRIPS):
    base = np.array((.845, .715, .495)) * (1 + (rs.rand() - .5) * .10) * np.array((1, 1 + (rs.rand() - .5) * .03, 1 + (rs.rand() - .5) * .09))
    fibre = rs.rand(H, 1) * .6 + rs.rand(H, N // 32).repeat(32, 1) * .4; fibre = np.array([np.convolve(np.pad(r, 12, 'edge'), np.ones(25) / 25, 'valid') for r in fibre])
    k = 1 + (fibre - .5) * .20
    for _ in range(16):                       # 竹子切面的深色短纖維
        y, x, w = rs.randint(H), rs.randint(N), rs.randint(14, 60); k[y, x:x + w] *= .84
    if i in (1, 4, 6):                        # 竹節
        x = rs.randint(70, 180); d = np.abs(np.arange(N) - x - 1.5 * np.sin(np.arange(H) / 3)[:, None]); k *= 1 - .22 * np.exp(-(d / 2.2) ** 2) - .06 * np.exp(-(d / 9) ** 2)
    im[i * H:(i + 1) * H, :, :3] = np.clip(base * k[..., None], 0, 1)
RED, TAN = 0, 1
for c, col in ((RED, (.70, .27, .21)), (TAN, (.80, .62, .33))): im[H * STRIPS:, c * N // 2:(c + 1) * N // 2, :3] = np.array(col) * (1 + (smooth(rs.rand(N - H * STRIPS, N // 2), 2) - .5) * .12)[..., None]
class Mesh:
    def __init__(s): s.v = []; s.f = []; s.uv = []; s.mat = []; s.sm = []
    def face(s, ids, uv, mat, sm=True): s.f.append(ids); s.uv += uv; s.mat.append(mat); s.sm.append(sm)
    def sweep(s, rings, uv, mat, across=True, along=False):
        """把一圈圈的點接成面。across：每圈頭尾相接；along：最後一圈接回第一圈。"""
        k = len(rings[0]); m = len(rings); b = len(s.v)
        for r in rings: s.v += r
        for j in range(m if along else m - 1):
            for i in range(k if across else k - 1):
                q = [(j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i)]; s.face([b + a % m * k + e % k for a, e in q], [uv(a, e) for a, e in q], mat)
    def cap(s, ring, uv, mat): b = len(s.v); s.v += ring; s.face(list(range(b, b + len(ring))), [uv] * len(ring), mat, False)
def frame(a, b, side):                         # 沿著 a→b 的方向，與兩個截面方向
    d = (b - a).normalized(); x = (side - d * side.dot(d)).normalized(); return d, x, d.cross(x)
SQ = 12
def section(w, h):                             # 圓角方形
    out = []
    for i in range(SQ):
        t = 2 * math.pi * (i + .5) / SQ; c, q = math.cos(t), math.sin(t); k = (abs(c) ** 4.5 + abs(q) ** 4.5) ** (-1 / 4.5); out.append((c * k * w, q * k * h))
    return out
def stick(m, a, b, ra, rb, strip, side=(0, 0, 1), cut=(1, 1), scale=1, off=(0, 0), notch=None, u0=0):
    """一截竹筷。ra、rb 是兩端的半寬；cut 是兩端削圓的程度；notch=(離 a 多遠, 哪一側, 多深) 是削出來的缺口。"""
    a, b = V(a), V(b); d, x, y = frame(a, b, V(side)); L = (b - a).length; e = .0007
    st = [(0, .74 if cut[0] else 1), (e, 1)] + [(L * k, 1) for k in (.33, .67)] + [(L - e, 1), (L, .74 if cut[1] else 1)]
    if notch: at, sg, deep = notch; st = sorted([q for q in st if abs(q[0] - at) > .004] + [(at - .0021, 1), (at - .0007, 1), (at + .0007, 1), (at + .0021, 1)])
    rings = []
    for t, k in st:
        r = ra + (rb - ra) * t / L; r1 = r * k * scale; ring = []
        for p, q in section(r * k, r1):
            if notch and abs(t - at) < .001 and q * sg > r * -.2: q = sg * min(abs(q), max(0, r - deep)) if q * sg > 0 else q
            ring.append(a + d * t + x * (p + off[0]) + y * (q + off[1]))
        rings.append(ring)
    v0 = (strip * H + 1.5) / N; dv = (H - 3) / N; uv = lambda j, i: (min(.995, max(.005, u0 + st[j][0] / .23)), v0 + dv * i / SQ)
    m.sweep(rings, uv, 0); m.cap(rings[0][::-1], (.5, v0 + dv * .5), 0); m.cap(rings[-1], (.5, v0 + dv * .5), 0)
def loop(m, c, ax, ay, w, h, color, r=.0009, thin=.5, lean=0, corner=.0022, full=False):
    """一圈橡皮筋：在 ax、ay 平面上貼著 2w × 2h 的外框繞一圈。lean：沿第三個方向，上面往前、下面往後斜著繞。full：看得到內側的才做內側。"""
    ax, ay = V(ax).normalized(), V(ay).normalized(); n = ax.cross(ay); o = r * thin; pts = []; W, K = w + o, h + o; q = min(corner, W * .9, K * .9)
    for sx, sy, t0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for k in range(3):
            t = math.radians(t0 + 45 * k); nx, ny = math.cos(t), math.sin(t); pts.append((sx * (W - q) + q * nx, sy * (K - q) + q * ny, nx, ny))
    rings = []
    for x, y, nx, ny in pts:
        p = V(c) + ax * x + ay * y + n * (lean * y / K); out = ax * nx + ay * ny; rings.append([p + n * r, p + out * o, p - n * r] + [p - out * o] * full)
    u0 = (color + .06) / 2; v0 = (H * STRIPS + 3) / N; m.sweep(rings, lambda j, i: (u0 + .42 * j / len(pts), v0 + (1 - v0 - .01) * i / (3 + full - 1 + full)), 1, across=full, along=True)
def wraps(m, f, n, color, w, h, gap=.0017):
    for i in range(n): loop(m, (f + (i - (n - 1) / 2) * gap, 0, 0), (0, 0, 1), (0, 1, 0), w + (.0003 if i % 2 else 0), h + (.0002 if i % 3 == 1 else 0), color, lean=(rs.rand() - .5) * .0014)
# ── 零件 ─────────────────────────────────────────────────────────
body, trig = Mesh(), Mesh(); T, B = .0024, .0028    # 細端、粗端的半寬
RAIL = .0053; IN = RAIL + .0027
for sg, k in ((-1, 0), (1, 1)): stick(body, (0, 0, sg * RAIL), (.210, 0, sg * RAIL), T, .00265, k)
SLOT = .0007; DEEP = .0055; TIP = .335                # 槍口劈一道溝，橡皮筋前端卡在裡面
stick(body, (.125, 0, 0), (TIP - DEEP, 0, 0), .0025, B, 2, cut=(1, 0))
for sg in (-1, 1):
    h = (B - SLOT) / 2; stick(body, (TIP - DEEP, 0, 0), (TIP, 0, 0), B, B, 2, cut=(0, 1), scale=h / B, off=(0, -sg * (SLOT + h)), u0=.75)
CROSS = -(B + .0024); stick(body, (.3225, CROSS, -LIE), (.3225, CROSS, LIE), .0024, .0024, 3, side=(1, 0, 0))   # 槍口下面的短橫木
FRONT = ((.078, .010), (.0095, -.080)); REAR = ((.031, .010), (.0025, -.080))   # 握把：兩截半根的，下端併攏
for (p, q), k in ((FRONT, 4), (REAR, 5)): stick(body, (*p, 0), (*q, 0), .0024, .0026, k)
wraps(body, .200, 4, RED, IN, .0028); wraps(body, .133, 3, RED, IN, .0027)
wraps(body, .0135, 3, RED, IN, .0026); wraps(body, .0425, 3, RED, IN, .0026); wraps(body, .0575, 2, RED, IN, .0026); wraps(body, .0835, 3, RED, IN, .0026)
for sg in (-1, 1):
    for i in range(2): loop(body, (.3225 + (i - .5) * .0011, CROSS / 2, (i - .5) * .0011 * -sg), (1, 0, sg), (0, 1, 0), .0041, (B + .0024 + B) / 2 + .00115, RED, full=True)
    for i in range(2): loop(body, (PIVOT.x + (i - .5) * .0012, 0, 0), (0, 0, 1), (0, 1, 0), IN + .0002 * (sg > 0), .0028, TAN, lean=sg * .0046, full=True)   # 扳機綁得鬆，會轉
low = [V((*p[1], 0)) for p in (FRONT, REAR)]; dirs = [(V((*p[0], 0)) - V((*p[1], 0))).normalized() for p in (FRONT, REAR)]
for i in range(4):                                    # 握把下端綁在一起
    t = .008 + i * .00145; a, b = (l + d * t for l, d in zip(low, dirs)); x = (a - b).normalized(); loop(body, (a + b) / 2, x, (0, 0, 1), (a - b).length / 2 + .0027, .0027, RED)
LEAN = math.radians(20); up = V((-math.sin(LEAN), math.cos(LEAN), 0)); TOP, LOW = .033, .055; HOOK = .0042
stick(trig, PIVOT - up * LOW, PIVOT + up * TOP, .0024, .0024, 6, notch=(LOW + TOP - HOOK, -1, .0016))
# ── 存檔 ─────────────────────────────────────────────────────────
bpy.ops.wm.read_factory_settings(use_empty=True); img = bpy.data.images.new(NAME, N, N); img.pixels.foreach_set(im.ravel()); img.update(); img.pack(); mats = []
for nm, rough in (('bamboo', .66), ('rubber', .62)):
    m = bpy.data.materials.new(nm); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough
    t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; m.node_tree.links.new(t.outputs[0], b.inputs['Base Color']); mats.append(m)
def empty(name, at, parent=None, origin=V((0, 0, 0))):
    o = bpy.data.objects.new(name, None); o.empty_display_size = .01; bpy.context.scene.collection.objects.link(o); o.parent = parent; o.location = at - origin; return o
def mesh(name, g, parent, origin):
    me = bpy.data.meshes.new(name); me.from_pydata([blend(p) - origin for p in g.v], [], g.f); me.uv_layers.new(name='UVMap').data.foreach_set('uv', [a for q in g.uv for a in q]); used = sorted(set(g.mat))
    for i in used: me.materials.append(mats[i])
    me.polygons.foreach_set('material_index', [used.index(i) for i in g.mat]); me.polygons.foreach_set('use_smooth', g.sm); me.update(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.parent = parent
root = empty(NAME, V((0, 0, 0))); mesh(NAME + '_body', body, root, V((0, 0, 0)))
P = blend(PIVOT); t = empty(NAME + '__trigger', P, root); mesh(NAME + '_trigger_stick', trig, t, P)
back = up.cross(V((0, 0, 1))) * -1                    # 扳機的後面
empty(NAME + '__hook_front', blend((TIP - DEEP + .0007, 0, 0)), root); empty(NAME + '__hook_rear', blend(PIVOT + up * (TOP - HOOK) + back * .0008), t, P)
for area in (a for s in bpy.data.screens for a in s.areas):   # 檔案瀏覽器會把存檔的資料夾記進 .blend，換成別的面板就不會帶到電腦路徑
    for space in area.spaces:
        if space.type == 'FILE_BROWSER' and space.params: space.params.directory = b'/' * 1000; space.params.directory = b'//'   # 先填滿，舊路徑才不會殘留在後面
    if area.type == 'FILE_BROWSER': area.type = 'INFO'
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, NAME + '.blend'), compress=True)
q = [game(p) for g in (body, trig) for p in g.v]; print('SAVED', NAME, sum(len(f) - 2 for g in (body, trig) for f in g.f), [[round(k(p[i] for p in q), 4) for k in (min, max)] for i in range(3)], 'back', back)
