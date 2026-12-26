# 床包：繃在床墊上的布。用法：blender -b --factory-startup -P sheet.py
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from lib import *
clean(); sc = bpy.context.scene; t0 = time.time(); MT = .445
def run(o, n, tag, every=20):
    sc.frame_start = 1; sc.frame_end = n
    for g in range(1, n + 1):
        sc.frame_set(g)
        if g % every == 0: p = pos(o); print(tag, g, f'{time.time() - t0:.0f}s', p.min(0).round(3), p.max(0).round(3), flush=True)
    return pos(o)
def noise(x, y, seed, scale):
    r = np.random.default_rng(seed); s = 0
    for i in range(10): a = r.uniform(0, 6.283); k = r.uniform(.6, 1.6) * 6.283 / scale; s = s + np.sin((x * math.cos(a) + y * math.sin(a)) * k + r.uniform(0, 6.283))
    return s / 10 ** .5
import bmesh; h = .0125; nx, ny, nz = int(1.15 / h), int(1.94 / h), int(.185 / h); z0 = MT - .185
b = bmesh.new(); x = np.linspace(-.575, .575, nx + 1); y = np.linspace(-.97, .97, ny + 1); zz = np.linspace(z0, MT + .003, nz + 1); vm = {}
def v(i, j, k): return vm.setdefault((i, j, k), None) or vm.__setitem__((i, j, k), b.verts.new((x[i], y[j], zz[k]))) or vm[(i, j, k)]
for i in range(nx):
    for j in range(ny): b.faces.new((v(i, j, nz), v(i + 1, j, nz), v(i + 1, j + 1, nz), v(i, j + 1, nz)))
for k in range(nz):
    for i in range(nx): b.faces.new((v(i, 0, k), v(i + 1, 0, k), v(i + 1, 0, k + 1), v(i, 0, k + 1))); b.faces.new((v(i + 1, ny, k), v(i, ny, k), v(i, ny, k + 1), v(i + 1, ny, k + 1)))
    for j in range(ny): b.faces.new((v(0, j + 1, k), v(0, j, k), v(0, j, k + 1), v(0, j + 1, k + 1))); b.faces.new((v(nx, j, k), v(nx, j + 1, k), v(nx, j + 1, k + 1), v(nx, j, k + 1)))
b.verts.index_update(); me = bpy.data.meshes.new('sheet'); b.to_mesh(me); b.free(); o = bpy.data.objects.new('sheet', me); sc.collection.objects.link(o); V = pos(o)
# 圓角：把方盒投影成圓角盒
R = .045; lo, hi = np.array([-.575, -.97, -1]) + R, np.array([.575, .97, MT + .003]) - R; q = np.clip(V, lo, hi); d = V - q; l = np.linalg.norm(d, axis=1, keepdims=True); W = np.where(l > 1e-9, q + d / np.maximum(l, 1e-9) * np.minimum(l, R), V); W[:, 2] += .0015 * noise(W[:, 0], W[:, 1], 21, .22); setpos(o, W)
collider(box('m', (-.572, -.967, .1), (.572, .967, MT - .002), .045, 6), .002, 6); pin = (V[:, 2] < z0 + .02).astype(float); cloth(o, pin, mass=.12, tension=22, shear=8, bend=.05, air=2, quality=8, dist=.002, shrink=-.016, damp=8); A = run(o, 70, 'sheet'); F = np.array([list(f.vertices) for f in o.data.polygons]); np.savez(os.path.join(OUT, 'sheet.npz'), V=A, F=F)
print('DONE')
