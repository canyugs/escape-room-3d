# 窗簾：Blender 布料模擬，從拉上到收攏，存下五個開合形狀。用法：blender -b --factory-startup -P curtain.py -- l|r
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from lib import *
side = sys.argv[-1]; S = -1 if side == 'l' else 1; rng = np.random.default_rng(11 if S < 0 else 29); clean()
ROD = 2.0; N = 10 if S < 0 else 9; J = 16; LEN = 2.29; TOP = 2.311; X0 = -1.325 if S < 0 else .555; W0, W1 = (.30, 1.035) if S < 0 else (.265, .865); NR = 116
bays = np.clip(rng.normal(1, .2, N), .68, 1.4); bays /= bays.mean(); AV = rng.uniform(.72, 1.2, N); PH = rng.uniform(0, 6.28, (N, 2)); SW = rng.uniform(0, 6.28); jit = rng.normal(0, .004, N + 1); jit[[0, -1]] = 0
FL = .034   # 指褶深
def arc(P, n):   # 依弧長重新取點
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = np.linspace(0, d[-1], n); return np.stack([np.interp(t, d, P[:, i]) for i in range(2)], 1)
def amp(w, L):
    a, b = 0, .2; u = np.linspace(0, 1, 60)
    for _ in range(30):
        m = (a + b) / 2; l = np.hypot(np.diff(u * w), np.diff(m * np.sin(np.pi * u))).sum(); a, b = (m, b) if l < L else (a, m)
    return a
def ringx(c):   # 每個環的位置（離桿端的距離）
    d = (W0 + (W1 - W0) * c) * np.r_[0, np.cumsum(bays * (.35 * (1 - c) + .65) + (1 - (bays * (.35 * (1 - c) + .65)).mean()))] / N; return .012 + d + jit * (.4 + c)
def head(c):   # 褶頭剖面：指褶朝房內（-y），中間的布往窗側鼓
    X = ringx(c); out = []
    for i in range(N):
        a, b = X[i], X[i + 1]; w = b - a - .009; u = np.linspace(0, 1, 40); A = amp(w, .128 * (bays[i] * .5 + .5))
        P = np.r_[[[a, -FL]], [[a + .0045, -FL * .8]], [[a + .0045, 0]], np.c_[a + .0045 + u * w, A * np.sin(np.pi * u) ** .9], [[b - .0045, 0]], [[b - .0045, -FL * .8]], [[b, -FL]]]; out.append(arc(P, J + 1)[:-1])
    return np.r_[np.concatenate(out), [[X[-1], -FL]]]
def body(c, v):   # 布的走向：下方較圓、寬窄深淺不一，收攏時下襬微微散開
    X = ringx(c); mid = X.mean(); X = mid + (X - mid) * (1 + .11 * (1 - c) * v / LEN) + (.010 + .008 * c) * v / LEN * np.sin(PH[:, 0].tolist() + [PH[0, 1]] + v * np.r_[PH[:, 1] * .3, .8]) + .010 * np.sin(v * 1.9 + SW) * v / LEN; X = np.maximum.accumulate(np.maximum(X, .004) + np.arange(N + 1) * 1e-4); out = []
    for i in range(N):
        a, b = X[i], X[i + 1]; w = b - a; u = np.linspace(0, 1, 60); L = .2 * (bays[i] * .5 + .5); A = amp(w, L) * .5 * (AV[i] + .14 * np.sin(v * 2.3 + PH[i, 0])); q = u + .055 * np.sin(2 * np.pi * u) * np.sin(PH[i, 1] + v); out.append(arc(np.c_[a + q * w, -A * np.cos(2 * np.pi * u) * (1 + .15 * np.cos(4 * np.pi * u)) + .010 * np.sin(PH[i, 0] + 1.3 * v)], J + 1)[:-1])
    return np.r_[np.concatenate(out), [[X[-1], out[-1][-1][1] + .012]]]
def shape(c):
    H = head(c); V = np.zeros((NR, NC, 3))
    for r, v in enumerate(vs):
        k = np.clip((v * LEN - .085) / .22, 0, 1); k = k * k * (3 - 2 * k); P = H * (1 - k) + (body(c, v * LEN) * k if k else 0); V[r] = np.c_[X0 - S * P[:, 0], ROD + P[:, 1], np.full(NC, TOP - v * LEN)]
    return V
vs = np.linspace(0, 1, NR); NC = N * J + 1; V = shape(1.)
o = mesh('curtain', V.reshape(-1, 3), grid(NR, NC)); o.shape_key_add(name='Basis'); hr = int(round(.085 / LEN * (NR - 1)))
pin = np.zeros(NR * NC); pin[:(hr + 1) * NC] = 1; pin[(hr + 1) * NC:(hr + 2) * NC] = .5; G = float(os.environ.get('G', .01)); pin[pin == 0] = G; q = pin.reshape(NR, NC); q[hr + 2:, -5:] = G * 3; pin = q.ravel()
KN = 24   # 頭部動畫：很多中間形狀鍵，讓褶頭平順收攏
for k in range(1, KN + 1):
    c = 1 - k / KN; Q = shape(c); sk = o.shape_key_add(name=f'k{k}'); sk.data.foreach_set('co', Q.reshape(-1, 3).astype('f').ravel())
SETTLE, MOVE, HOLD = 40, 45, 25; caps = {}; f = SETTLE; caps[f] = 1.; plan = [(1, 1.), (SETTLE, 1.)]
for q in range(1, 5): plan += [(f + MOVE, 1 - q / 4)]; f += MOVE + HOLD + (30 if q == 4 else 0); plan += [(f, 1 - q / 4)]; caps[f] = 1 - q / 4
sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = f; keys = o.data.shape_keys.key_blocks
for k in range(1, KN + 1):
    fr = lambda c: np.clip(1 - abs((1 - c) * KN - k), 0, 1)
    for g in range(1, f + 1, 2):
        c = np.interp(g, [p[0] for p in plan], [p[1] for p in plan]); keys[k].value = float(fr(c)); keys[k].keyframe_insert('value', frame=g)
collider(box('sill', (-1.1, 2.07, .87), (.5, 2.3, .9)), .003); collider(box('wall', (-2, 2.2, -.1), (2, 2.4, 2.6)), .003); collider(box('floor', (-2, 1, -.2), (2, 2.4, 0)), .003)
if S > 0: collider(box('mattress', (.595, .2, .1), (1.75, 2.17, .452), .03), .003); collider(box('rail', (.565, .2, .1), (1.78, 2.19, .262), .006), .003)
cloth(o, pin, mass=.12, tension=25, shear=12, bend=.35, air=2.0, quality=9, dist=.003, selfd=.0035, damp=8)
t = time.time(); out = {}
for g in range(1, f + 1):
    sc.frame_set(g)
    if g in caps: out[f'{caps[g]:.2f}'] = pos(o).reshape(NR, NC, 3); print('KEY', g, caps[g], f'{time.time() - t:.0f}s', out[f'{caps[g]:.2f}'].reshape(-1, 3).min(0), out[f'{caps[g]:.2f}'].reshape(-1, 3).max(0), flush=True)
    elif g % 20 == 0: print(g, f'{time.time() - t:.0f}s', flush=True)
np.savez(os.path.join(OUT, f'curtain_{side}.npz'), rings=np.array([X0 - S * ringx(c) for c in (0, .25, .5, .75, 1)]), **out); print('DONE')
