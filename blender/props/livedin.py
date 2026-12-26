"""生活感小物與線材的產生器：輸出 cables.blend、lived_in.blend 與幾件可拿的小物（各自的 .blend）。
全部以程式建模、貼圖以程式繪製（自製）。座標用遊戲座標（x 右、y 上、z 朝門）書寫，寫入 Blender 時轉成 (x,-z,y)。

  blender -b --factory-startup --python blender/props/livedin.py      # 重建後再跑 export.py -- <名稱>
"""
import bpy, os, math, random, numpy as np
from mathutils import Vector as V, Matrix, Euler
HERE = os.path.dirname(os.path.abspath(__file__)); N = 256; rnd = random.Random(7); rs = np.random.RandomState(3)
# ── 圖集（4×4 格，每格 256） ───────────────────────────────────────────
yy, xx = np.mgrid[0:N, 0:N]; yy = N - 1 - yy  # yy 向上
def noise(k, seed=0):
    r = np.random.RandomState(seed + k); g = r.rand(k, k); g = np.pad(g, (0, 1), 'wrap'); t = np.arange(N) * k / N; i = t.astype(int); f = t - i; f = f * f * (3 - 2 * f)
    a = g[i][:, i] * (1 - f) + g[i][:, i + 1] * f; b = g[i + 1][:, i] * (1 - f) + g[i + 1][:, i + 1] * f; return a * (1 - f[:, None]) + b * f[:, None]
def fbm(k, s=0): return (noise(k, s) + noise(k * 2, s) * .5 + noise(k * 4, s) * .25) / 1.75
def solid(c, a=.06, k=8, s=0): return np.array(c)[None, None] * (1 - a + 2 * a * fbm(k, s))[..., None]
def weave(c, p, a): u = np.sin(xx * 2 * math.pi / p) * np.sin(yy * 2 * math.pi / p); return solid(c, .07) * (1 + a * u + a * .8 * (rs.rand(N, N) - .5))[..., None]
def line(im, pts, w, c):
    d = np.full((N, N), 1e9)
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        dx, dy = x1 - x0, y1 - y0; t = np.clip(((xx - x0) * dx + (yy - y0) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1); d = np.minimum(d, np.hypot(xx - x0 - t * dx, yy - y0 - t * dy))
    k = np.clip(w / 2 + .5 - d, 0, 1)[..., None]; im[:] = im * (1 - k) + np.array(c) * k
def rect(im, x, y, w, h, c): im[(xx >= x) & (xx < x + w) & (yy >= y) & (yy < y + h)] = c
DIG = {'0': [(0, 0), (1, 0), (1, 2), (0, 2), (0, 0)], '1': [(.3, 1.6), (.6, 2), (.6, 0)], '2': [(0, 2), (1, 2), (1, 1.1), (0, 0), (1, 0)], '3': [(0, 2), (1, 2), (.4, 1.1), (1, .8), (.8, 0), (0, 0)], '4': [(.8, 0), (.8, 2), (0, .7), (1, .7)], '5': [(1, 2), (0, 2), (0, 1.1), (1, 1), (.9, 0), (0, 0)], '6': [(1, 2), (0, 1), (0, 0), (1, 0), (1, 1), (0, 1)], '7': [(0, 2), (1, 2), (.4, 0)], '8': [(0, 0), (1, 0), (1, 1), (0, 1), (0, 2), (1, 2), (1, 1), (0, 1), (0, 0)], '9': [(1, 1), (0, 1), (0, 2), (1, 2), (1, 0)]}
def num(im, s, x, y, h, c, w=1.4):
    for ch in str(s): line(im, [(x + a * h * .42, y + b * h / 2) for a, b in DIG[ch]], w, c); x += h * .68
def scribble(im, x, y, w, c, lw=2.2):
    p = [(x, y)]
    while p[-1][0] < x + w: p.append((p[-1][0] + rs.randint(2, 6), y + rs.randint(-7, 9)))
    line(im, p, lw, c)
def art(c, shapes):
    im = solid(c, .03)
    for x, y, r, k in shapes: im[np.hypot(xx - x, yy - y) < r] = k
    return im
cells = [solid((1, 1, 1), .03)]
tw = weave((1, 1, 1), 5, .05); tw *= (1 + .07 * np.sin((xx + yy) * 2 * math.pi / 4))[..., None] * (.82 + .3 * fbm(5, 9))[..., None]; cells.append(tw * .92)
cells.append(weave((.83, .78, .67), 4, .07) * (.88 + .2 * fbm(5, 4))[..., None])
c = weave((.83, .78, .67), 4, .07); ink = (.16, .27, .25); line(c, [(128 + 52 * math.cos(a / 20 * math.pi), 150 + 52 * math.sin(a / 20 * math.pi)) for a in range(41)], 5, ink)
for i in range(3): line(c, [(50 + t, 92 - i * 17 + 8 * math.sin(t / 13 + i)) for t in range(0, 158, 4)], 5, ink)
cells.append(c)
c = solid((.95, .94, .90), .02); rect(c, 0, 122, N, 134, (.55, .68, .70)); h = 150 + 26 * np.sin(xx / 34) + 9 * np.sin(xx / 11); c[(yy > 122) & (yy < h)] = (.22, .38, .36); h2 = 140 + 14 * np.sin(xx / 21 + 2); c[(yy > 122) & (yy < h2)] = (.13, .25, .25); c[np.hypot(xx - 190, yy - 222) < 14] = (.95, .80, .55)
num(c, 12, 14, 94, 20, (.65, .22, .16), 2.6); line(c, [(12, 86), (244, 86)], 1, (.5, .5, .5))
for d in range(1, 32): k = d + 1; num(c, d, 16 + (k % 7) * 33, 70 - (k // 7) * 15, 9, (.65, .2, .15) if k % 7 in (0, 6) else (.2, .2, .2), 1.5)
line(c, [(182 + 11 * math.cos(a / 3), 45 + 9 * math.sin(a / 3)) for a in range(20)], 1.8, (.75, .2, .12)); cells.append(c)
c = art((.80, .42, .26), [(150, 96, 74, (.93, .80, .62)), (96, 70, 46, (.24, .33, .36))]); rect(c, 18, 212, 120, 20, (.96, .93, .86)); [scribble(c, 20, 192 - i * 12, 70 - i * 20, (.96, .93, .86), 2) for i in range(2)]; cells.append(c)
c = art((.74, .79, .76), [(70, 130, 40, (.35, .48, .42)), (170, 90, 60, (.88, .74, .42))]); rect(c, 18, 210, 90, 24, (.17, .22, .22)); scribble(c, 130, 24, 100, (.17, .22, .22), 2); cells.append(c)
cells.append(solid((1, 1, 1), .05) * (.86 + .14 * np.sin(xx * 2 * math.pi / 8))[..., None] * (.95 + .05 * np.sin(yy * 2 * math.pi / 5))[..., None])
c = solid((.68, .52, .36), .05, 12) * (1 + .025 * np.sin(yy * 2 * math.pi / 6))[..., None]; cells.append(c)
c = np.zeros((N, N, 3)); c[:] = (np.array((.05, .08, .13)) + np.array((.10, .10, .09)) * (yy / N)[..., None]); num(c, 21, 78, 186, 34, (.8, .85, .9), 3); num(c, 40, 138, 186, 34, (.8, .85, .9), 3); rect(c, 36, 80, 184, 40, (.17, .20, .25)); scribble(c, 52, 100, 110, (.6, .65, .7), 2.4); cells.append(c)
for col in ((.96, .85, .42), (.95, .66, .60)):
    c = solid(col, .03) * (.9 + .1 * np.clip((N - yy) / 120, 0, 1))[..., None]; [scribble(c, 34, 190 - i * 44, w, (.17, .2, .32), 4) for i, w in enumerate((170, 120, 150))]; cells.append(c)
cells.append(solid((1, 1, 1), .08) * (.80 + .20 * np.abs(np.sin(yy * math.pi / 16)) * (.75 + .25 * np.sin((xx + (yy // 16 % 2) * 8) * 2 * math.pi / 16)))[..., None])
dn = weave((.95, .97, 1), 3, .1) * (.75 + .4 * fbm(4, 7))[..., None]; cells.append(dn)
st = weave((.93, .91, .86), 4, .08); st[(xx % 64) < 20] *= (.42, .55, .62); cells.append(st)
f = fbm(9, 2); gx, gy = np.gradient(np.abs(f - .5)); cells.append(np.clip(.9 + 9 * (gx + gy), .6, 1)[..., None] * np.array((.96, .95, .91)))
A = np.ones((N * 4, N * 4, 4), 'f')
for i, c in enumerate(cells): A[(3 - i // 4) * N:(4 - i // 4) * N, i % 4 * N:(i % 4 + 1) * N, :3] = np.clip(c[::-1], 0, 1)
WHITE, TWILL, CANVAS, PRINT, CAL, MAGA, MAGB, KNIT, CARD, PHONE, NOTE1, NOTE2, ROPE, DENIM, STRIPE, CRUMP = range(16)
# ── 幾何 ─────────────────────────────────────────────────────────
class Geo:
    def __init__(s): s.v = []; s.f = []; s.uv = []; s.col = []; s.mat = []; s.sm = []
    def face(s, idx, uv, cell, tint, mat, smooth):
        s.f.append(idx); s.mat.append(mat); s.sm.append(smooth); m = .012
        for (u, w) in uv: s.uv.append((cell, m + (1 - 2 * m) * u, m + (1 - 2 * m) * w))
        s.col += [tint] * len(idx) if not isinstance(tint, list) else tint
    def grid(s, rows, cell=0, tint=(1, 1, 1), mat=0, smooth=True, close=False, ru=1, rv=1, shade=None):
        """rows：一列列的點；close 表示每列首尾相接。"""
        b = len(s.v); n = len(rows[0]); [s.v.extend(r) for r in rows]; m = len(rows); tri = lambda t: 1 - abs(t % 2 - 1)
        for j in range(m - 1):
            for i in range(n if close else n - 1):
                k = (i + 1) % n; u0, u1, v0, v1 = i / (n if close else n - 1) * ru, (i + 1) / (n if close else n - 1) * ru, j / (m - 1) * rv, (j + 1) / (m - 1) * rv
                cu = math.floor(min(u0, u1) + 1e-6); cv = math.floor(min(v0, v1) + 1e-6); q = [(j, i), (j, k), (j + 1, k), (j + 1, i)]
                t = [tuple(c * shade(a, e) for c in tint) for a, e in q] if shade else tint
                s.face([b + a * n + e for a, e in q], [(min(1, u0 - cu), min(1, v0 - cv)), (min(1, u1 - cu), min(1, v0 - cv)), (min(1, u1 - cu), min(1, v1 - cv)), (min(1, u0 - cu), min(1, v1 - cv))], cell, t, mat, smooth)
    def cap(s, ring, cell=0, tint=(1, 1, 1), mat=0):
        b = len(s.v); s.v += ring; n = len(ring); s.face(list(range(b, b + n)), [(.5 + .5 * math.cos(6.283 * i / n), .5 + .5 * math.sin(6.283 * i / n)) for i in range(n)], cell, tint, mat, False)
    def box(s, c, size, rot=(0, 0, 0), cell=0, tint=(1, 1, 1), mat=0, bev=.0015, top=None):
        """倒角盒；rot 為遊戲座標 XYZ 角度。top＝朝上那面另用的圖格。"""
        M = Euler([math.radians(a) for a in rot], 'XYZ').to_matrix(); h = [a / 2 for a in size]; bev = min(bev, min(h) * .6); c = V(c)
        for ax in range(3):
            for sg in (-1, 1):
                a, b = (ax + 1) % 3, (ax + 2) % 3; q = []
                for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    p = V((0, 0, 0)); p[ax] = sg * h[ax]; p[a] = su * (h[a] - bev); p[b] = sv * (h[b] - bev); q.append(p)
                if ax == 1: uvq = [((p.x / h[0] + 1) / 2, (-p.z / h[2] + 1) / 2) for p in q]
                elif ax == 0: uvq = [((p.z / h[2] + 1) / 2, (p.y / h[1] + 1) / 2) for p in q]
                else: uvq = [((p.x / h[0] + 1) / 2, (p.y / h[1] + 1) / 2) for p in q]
                if sg < 0: q.reverse(); uvq.reverse()
                n = len(s.v); s.v += [c + M @ p for p in q]; s.face([n, n + 1, n + 2, n + 3], uvq, top if top is not None and ax == 1 and sg > 0 else cell, tint, mat, False)
        if bev < .0008: return
        for ax in range(3):
            a, b = (ax + 1) % 3, (ax + 2) % 3
            for sa in (-1, 1):
                for sb in (-1, 1):
                    q = []
                    for t, (da, db) in ((-1, (0, 1)), (1, (0, 1)), (1, (1, 0)), (-1, (1, 0))):
                        p = V((0, 0, 0)); p[ax] = t * (h[ax] - bev); p[a] = sa * (h[a] - bev * da); p[b] = sb * (h[b] - bev * db); q.append(p)
                    if sa * sb > 0: q.reverse()
                    n = len(s.v); s.v += [c + M @ p for p in q]; s.face([n, n + 1, n + 2, n + 3], [(.1, .1), (.9, .1), (.9, .15), (.1, .15)], cell, tint, mat, False)
    def tube(s, pts, r, n=6, cell=0, tint=(.1, .1, .1), mat=1, seg=.03, flat=1, caps=True, rr=None):
        P = spline(pts, seg); up = V((0, 1, 0)); rows = []; side = None
        for i, p in enumerate(P):
            t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); side = t.cross(up if side is None else side.cross(t)) if side is not None or abs(t.y) < .95 else t.cross(V((1, 0, 0)))
            side = side.normalized(); u = side.cross(t).normalized(); q = rr(i / (len(P) - 1)) if rr else r
            rows.append([p + side * math.cos(6.2832 * k / n) * q + u * math.sin(6.2832 * k / n) * q * flat for k in range(n)])
        L = sum((a - b).length for a, b in zip(P, P[1:])); s.grid(rows, cell, tint, mat, close=True, rv=max(1, round(L / .25)))
        if caps: s.cap(rows[0], 0, tint, mat); s.cap(rows[-1][::-1], 0, tint, mat)
        return P
    def lathe(s, prof, c, n=24, cell=0, tint=(1, 1, 1), mat=0, ru=1, rv=1, M=None, flute=None):
        c = V(c); f = lambda p: c + (M @ p if M else p)
        s.grid([[f(V((r * math.cos(6.2832 * i / n) * (flute(i / n, y) if flute else 1), y, r * math.sin(6.2832 * i / n) * (flute(i / n, y) if flute else 1)))) for i in range(n)] for r, y in prof], cell, tint, mat, close=True, ru=ru, rv=rv)
def spline(p, seg):
    p = [V(q) for q in p]
    if len(p) == 2: p = [p[0], (p[0] + p[1]) / 2, p[1]]
    q = [2 * p[0] - p[1]] + p + [2 * p[-1] - p[-2]]; out = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1:i + 3]; n = max(2, round((c - b).length / seg))
        T0 = (b - a).length ** .5 or .01; T1 = (c - b).length ** .5 or .01; T2 = (d - c).length ** .5 or .01   # 向心參數，不會打圈
        m1 = ((b - a) / T0 - (c - a) / (T0 + T1) + (c - b) / T1) * T1; m2 = ((c - b) / T1 - (d - b) / (T1 + T2) + (d - c) / T2) * T1
        for k in range(n): t = k / n; out.append(b * (2 * t ** 3 - 3 * t * t + 1) + m1 * (t ** 3 - 2 * t * t + t) + c * (3 * t * t - 2 * t ** 3) + m2 * (t ** 3 - t * t))
    return out + [p[-1]]
def save(name, parts):
    """parts：{網格名: Geo}；第一件併入本體，其餘以 name__xxx 為活動部件。"""
    bpy.ops.wm.read_factory_settings(use_empty=True); mats = []
    use = sorted({q[0] for g in parts.values() for q in g.uv}); K = math.ceil(math.sqrt(len(use))); im = None   # 只帶用得到的圖格；全是素色就不帶貼圖
    if use != [WHITE]:
        B = np.ones((N * K, N * K, 4), 'f')
        for i, c in enumerate(use): B[(i // K) * N:(i // K + 1) * N, i % K * N:(i % K + 1) * N] = A[(3 - c // 4) * N:(4 - c // 4) * N, c % 4 * N:(c % 4 + 1) * N]
        im = bpy.data.images.new(name + '_atlas', N * K, N * K); im.pixels.foreach_set(B.ravel()); im.update(); im.pack()
    for nm, rough in (('lived_cloth', .93), ('lived_plastic', .42), ('lived_glass', .06)):
        m = bpy.data.materials.new(nm); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough
        if nm == 'lived_glass': b.inputs['Base Color'].default_value = (.93, .97, .97, 1); b.inputs['Alpha'].default_value = .22; m.surface_render_method = 'BLENDED'; mats.append(m); continue
        b.inputs['Base Color'].default_value = (1, 1, 1, 1)
        nt = m.node_tree; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; mx.inputs[6].default_value = (1, 1, 1, 1)
        va = nt.nodes.new('ShaderNodeVertexColor'); va.layer_name = 'Tint'; nt.links.new(va.outputs[0], mx.inputs[7]); nt.links.new(mx.outputs[2], b.inputs['Base Color'])   # 匯出器看到這個節點才會寫 COLOR_0
        if im: t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; nt.links.new(t.outputs[0], mx.inputs[6])
        mats.append(m)
    root = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(root)
    for pn, g in parts.items():
        me = bpy.data.meshes.new(pn + '_m'); me.from_pydata([(p[0], -p[2], p[1]) for p in g.v], [], g.f); me.uv_layers.new(name='UVMap').data.foreach_set('uv', [a for c, u, w in g.uv for a in ((use.index(c) % K + u) / K, (use.index(c) // K + w) / K)])
        used = sorted(set(g.mat)); [me.materials.append(mats[i]) for i in used]; me.polygons.foreach_set('material_index', [used.index(i) for i in g.mat]); me.polygons.foreach_set('use_smooth', g.sm)
        ca = me.color_attributes.new('Tint', 'FLOAT_COLOR', 'CORNER'); ca.data.foreach_set('color', [a for q in g.col for a in (*(min(1, max(0, c)) ** 2.2 for c in q), 1)]); me.color_attributes.active_color = ca; me.update()
        o = bpy.data.objects.new(pn + ('_body' if pn == name else ''), me); bpy.context.scene.collection.objects.link(o); o.parent = root
        if pn != name: o['_part'] = 1; o.name = pn
    tri = sum(len(f) - 2 for g in parts.values() for f in g.f); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, name + '.blend'), compress=True); print('SAVED', name, tri)
exec(open(os.path.join(HERE, 'livedin_items.py')).read())
