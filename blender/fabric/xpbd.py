# 小型位置動力學（XPBD）：可充氣的雙層布，單位為公尺／秒。長邊幾乎不可伸長，受壓就起皺。
import numpy as np, math, time
class Cloth:
    def __init__(s, X): s.x = X.astype('f8').copy(); s.v = np.zeros_like(s.x); s.b = []
    def add(s, i, j, L, alpha=0., mode=0):   # mode 0 等長 1 只拉 2 只推
        if len(i): s.b.append((np.asarray(i), np.asarray(j), np.asarray(L, 'f8'), alpha, mode))
    def grid(s, I, U, stretch=0., shear=2e-8, bend=4e-7):   # I: 編號 (nr,nc)；U: 靜止座標 (nr,nc,2)
        nr, nc = I.shape; S = slice; A = S(None)
        def batch(a, b, al):
            i, j = I[a].ravel(), I[b].ravel(); L = np.linalg.norm(U[a] - U[b], axis=-1).ravel(); k = i != j; s.add(i[k], j[k], L[k], al)
        for o in (0, 1):
            n = (nc - o) // 2; batch((A, S(o, o + 2 * n, 2)), (A, S(o + 1, o + 2 * n, 2)), stretch)
            n = (nr - o) // 2; batch((S(o, o + 2 * n, 2), A), (S(o + 1, o + 2 * n, 2), A), stretch)
            a, b = S(o, o + 2 * n, 2), S(o + 1, o + 2 * n, 2); batch((a, S(0, -1)), (b, S(1, None)), shear); batch((a, S(1, None)), (b, S(0, -1)), shear)
        for o in range(4):   # 隔一點的距離當作抗彎
            c = np.arange(o, nc - 2, 4); batch((A, c), (A, c + 2), bend); r = np.arange(o, nr - 2, 4); batch((r, A), (r + 2, A), bend)
    def step(s, dt, force=None, collide=(), damp=.5):
        s.v[:, 2] -= 9.81 * dt
        if force is not None: s.v += force * dt
        s.v *= max(0, 1 - damp * dt); sp = np.linalg.norm(s.v, axis=1, keepdims=True); s.v *= np.minimum(1, 1.5 / np.maximum(sp, 1e-9)); p = s.x.copy(); s.x += s.v * dt
        for i, j, L, al, mode in s.b:
            d = s.x[i] - s.x[j]; l = np.sqrt((d * d).sum(1)) + 1e-12; C = l - L
            if mode == 1: C = np.maximum(C, 0)
            elif mode == 2: C = np.minimum(C, 0)
            g = (C / (2 + al / dt ** 2) / l)[:, None] * d; s.x[i] -= g; s.x[j] += g
        for c in collide: c(s, p)
        s.v = (s.x - p) / dt
def fric(s, p, k, n, dep, mu):   # 接觸點的切向摩擦
    t = s.x[k] - p[k]; t = t - (t * n).sum(1, keepdims=True) * n; l = np.linalg.norm(t, axis=1); s.x[k] -= t * np.minimum(1, mu * dep / np.maximum(l, 1e-12))[:, None]
def plane(n, d, mu=.6):
    n = np.array(n, 'f8')
    def f(s, p): h = s.x @ n - d; k = np.where(h < 0)[0]; s.x[k] -= h[k][:, None] * n; fric(s, p, k, n[None], -h[k], mu)
    return f
def rbox(lo, hi, R, mu=.6):
    lo, hi = np.array(lo, 'f8') + R, np.array(hi, 'f8') - R; c = (lo + hi) / 2; H = (hi - lo) / 2
    def f(s, p):
        q = s.x - c; a = np.abs(q) - H; near = np.where((a < R).all(1))[0]; q = q[near]; a = a[near]; o = np.maximum(a, 0); l = np.linalg.norm(o, axis=1); sd = l + np.minimum(a.max(1), 0) - R; k = sd < 0
        if not k.any(): return
        q, a, o, l, sd, near = q[k], a[k], o[k], l[k], sd[k], near[k]; n = np.where(l[:, None] > 1e-9, o / np.maximum(l, 1e-9)[:, None], np.eye(3)[a.argmax(1)]) * np.where(q < 0, -1, 1); s.x[near] -= sd[:, None] * n; fric(s, p, near, n, -sd, mu)
    return f
def fnormals(x, F):   # 四邊形面：回傳面積向量與體積
    a, b, c, d = (x[F[:, i]] for i in range(4)); N = np.cross(c - a, d - b) * .5; return N, ((a + b + c + d) / 4 * N).sum() / 3
def vforce(N, F, n):
    out = np.zeros((n, 3))
    for i in range(4):
        for k in range(3): out[:, k] += np.bincount(F[:, i], N[:, k] / 4, n)
    return out
def G(nr, nc, I): return np.stack([I[:-1, :-1], I[:-1, 1:], I[1:, 1:], I[1:, :-1]], -1).reshape(-1, 4)
def noise(x, y, seed, scale):
    r = np.random.default_rng(seed); s = 0
    for i in range(10): a = r.uniform(0, 6.283); k = r.uniform(.6, 1.6) * 6.283 / scale; s = s + np.sin((x * math.cos(a) + y * math.sin(a)) * k + r.uniform(0, 6.283))
    return s / 10 ** .5
