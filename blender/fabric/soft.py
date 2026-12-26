# 被子、枕頭、抱枕：充氣雙層布模擬（xpbd.py）。用法：blender -b --factory-startup -P soft.py -- duvet|pillow|cushion，參數見 make.sh
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from xpbd import *
what = [a for a in sys.argv if a in ('pillow', 'cushion', 'duvet')][0]; MT = .445; t0 = time.time(); DT = 1 / 240
E_ = lambda k, d: float(os.environ.get(k, d)); OUT = os.environ.get('FABRIC_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out')
if what != 'duvet':
    pil = what == 'pillow'; W, H, h = (.70, .455, .0088) if pil else (.46, .46, .0072); nc, nr = int(W / h) + 1, int(H / h) + 1; U = np.stack(np.meshgrid(np.linspace(-W / 2, W / 2, nc), np.linspace(-H / 2, H / 2, nr)), -1)
    R0 = E_('RC', .055); a, b = (np.maximum(np.abs(U[..., k]) - (S / 2 - R0), 0) / R0 for k, S in ((0, W), (1, H)))   # 裁片的角是圓的，充填後不會擠成尖角
    U = U - np.sign(U) * np.stack([a * (1 - np.sqrt(1 - b * b / 2)), b * (1 - np.sqrt(1 - a * a / 2))], -1) * R0
    e = np.zeros((nr, nc), bool); e[[0, -1]] = True; e[:, [0, -1]] = True; I = np.arange(nr * nc).reshape(nr, nc); J = I.copy(); J[~e] = nr * nc + np.arange((~e).sum()); n1 = .0015 * noise(U[..., 0], U[..., 1], 4, .09) + E_('LUMP', .004) * noise(U[..., 0], U[..., 1], 8, .22) * ~e
    P = np.r_[np.dstack([U, .006 * ~e + n1]).reshape(-1, 3), np.dstack([U, -.006 * ~e + n1])[~e]]; base = MT if pil else 0; P[:, 2] += base + .05
    s = Cloth(P); ew = E_('SEAM', .965 if pil else .975)
    for Q in (I, J): s.grid(Q, U * E_('EXC', 1.), shear=E_('SH', 1.5e-7), bend=E_('BE', 3e-7))
    LO = E_('LO', 0)
    if LO:   # 棉花撐開兩層布：高度圖加上團塊，布比棉花大一點，多出來的布自己起皺
        u, w = np.abs(U[..., 0]) / (W / 2), np.abs(U[..., 1]) / (H / 2); hh = LO * (np.clip(1 - u ** 3.2, 0, 1) * np.clip(1 - w ** 2.6, 0, 1)) ** .5 * (1 + E_('LN', .09) * noise(U[..., 0], U[..., 1], 31, .2))
        if pil: hh *= 1 - E_('DD', .42) * np.exp(-(((U[..., 0] - .05) / .15) ** 2 + ((U[..., 1] + .01) / .125) ** 2) ** 1.4)
        k = ~e; s.add(I[k], J[k], hh[k], 1e-7, 2); s.add(I[k], J[k], hh[k] * 1.12 + .004, 1e-7, 1)
    # 縫線比布面略短：接縫旁自然起小皺
    ring = np.r_[I[0, :-1], I[:-1, -1], I[-1, :0:-1], I[:0:-1, 0]]; ur = U.reshape(-1, 2)[ring]; nx = np.roll(ring, -1); L = np.linalg.norm(ur - np.roll(ur, -1, 0), axis=1) * ew; q = np.arange(len(ring))
    for rep in (0, 1):
        for o in (0, 1): k = q[o::2]; s.add(ring[k], nx[k], L[k])
    F = np.r_[G(nr, nc, I), G(nr, nc, J)[:, ::-1]]; Vt = E_('VOL', .0150 if pil else .0098); m = .45 / len(P); col = [plane((0, 0, 1), base + .001, .8)]; T = int(E_('T', 900 if pil else 700)); hc = np.array([.05, -.02, 0])
    for it in range(T):
        N, V = fnormals(s.x, F); Vt += E_('VEND', 0) * 1e-3 / T; pr = np.clip(E_('PR', 900) * (Vt / V - 1), -200, 400) * min(1, it / 60); fo = vforce(N, F, len(P)) * (E_('PI', 6) if LO else pr) / m; press = []
        if pil and it > 350 and not LO:   # 頭枕過的凹痕
            R = np.array([.15, .115, .11]); d = min(1, (it - 350) / 250); ce = hc + [0, 0, base + .32 - E_('DENT', .165) * d]
            def head(c, p): q = (c.x - ce) / R; l = np.linalg.norm(q, axis=1); k = np.where(l < 1)[0]; c.x[k] = ce + q[k] / l[k][:, None] * R
            press = [head]
        s.step(DT, fo, col + press, damp=6 if it < T * .7 else 14)
        if it % 100 == 0: print(what, it, f'{time.time() - t0:.0f}s V={V * 1e3:.2f}L p={pr:.0f}', s.x.min(0).round(3), s.x.max(0).round(3), flush=True)
else:
    h = E_('H', .0125); x0, x1, y0, y1 = -.79, .675, -1.15, .69; nc = int((x1 - x0) / h) + 1; nr = int((y1 - y0) / h) + 1; ux = np.linspace(x0, x1, nc); uy = np.linspace(y0, y1, nr); U = np.stack(np.meshgrid(ux, uy), -1); YF = .405; T0 = E_('LOFT', .034)
    e = np.zeros((nr, nc), bool); e[[0, -1]] = True; e[:, [0, -1]] = True; I = np.arange(nr * nc).reshape(nr, nc); J = I.copy(); J[~e] = nr * nc + np.arange((~e).sum())
    R0 = .10; q1, q2 = np.maximum(x0 + R0 - U[..., 0], 0) / R0, np.maximum(y0 + R0 - U[..., 1], 0) / R0; U = U + np.stack([q1 * (1 - np.sqrt(1 - q2 * q2 / 2)), q2 * (1 - np.sqrt(1 - q1 * q1 / 2))], -1) * R0 * 1.0   # 床尾外側的角略圓
    # 起始：平鋪，頭端向上翻折。a=沿長度的位置；n 朝被面（藍色），翻折後朝下
    a = U[..., 1]; wob = .012 * noise(U[..., 0], a, 5, .7); Z = E_('RUM', .03); fold = YF + .018 * np.sin(ux * 2.6 + .6) + .03 * ux; r = .024; on = a >= fold; th = np.clip((a - fold) / r, 0, math.pi); past = np.maximum(a - fold - math.pi * r, 0)
    yy = np.where(on, fold + r * np.sin(th) - past, a); zz = r * (1 - np.cos(th)); M = np.stack([U[..., 0] + wob * .6, yy + wob * .5, zz + MT + .05 + .006 * noise(U[..., 0], yy, 3, .4)], -1); n = np.stack([0 * th, -np.sin(th), np.cos(th)], -1); g = .008 * ~e[..., None]
    P = np.zeros((J.max() + 1, 3)); P[J] = M - n * g; P[I] = M + n * g
    P[:, :2] += Z * .5 * np.stack([noise(P[:, 0], P[:, 1], 21, .5), noise(P[:, 0], P[:, 1], 22, .45)], -1) * [.6, 1]; U = U * (1 + Z)   # 鋪得隨意：布比鋪的面積多一點
    s = Cloth(P); s.grid(I, U * E_('EXC', 1.02), shear=E_('SH', 2.5e-7), bend=E_('BE', 1.2e-6)); s.grid(J, U, shear=E_('SH', 2.5e-7), bend=E_('BE', 1.2e-6))
    k = ~e; ed = np.minimum(np.minimum(U[..., 0] - x0, x1 - U[..., 0]), np.minimum(a - y0, y1 - a)); loft = T0 * (1 + .22 * noise(U[..., 0], a, 12, E_('NS', .28))) * np.clip(ed / .05, .25, 1) ** .5; s.add(I[k], J[k], loft[k], 0., 1); s.add(I[k], J[k], loft[k] * .55, 1e-7, 2)
    F = np.r_[G(nr, nc, I), G(nr, nc, J)[:, ::-1]]; m = 1.3 * (x1 - x0) * (y1 - y0) / len(P)
    col = [rbox((-.572, -.968, .1), (.572, .968, MT + .002), .045, .9), rbox((-.60, -1.0, .1), (.60, 1.0, .252), .008, .5), plane((-1, 0, 0), -.628, .3)]
    rf = int(round((YF - y0) / h)); fr = np.arange(rf + 3, nr); fi, fj = I[fr], J[fr]; W1 = range(-6, 7); W2 = range(-4, 5); near = {'t': 99}; cols = np.arange(nc)
    def flap(c, p):   # 翻過來的被面不能穿過下面的被面
        X = c.x[fi]
        if near['t'] >= 6:
            near['t'] = 0; best = np.full(X.shape[:2], 9.); bi = np.zeros(X.shape[:2], int)
            for d1 in W1:
                for d2 in W2:
                    rr = np.clip(2 * rf + 5 - fr + d1, 1, rf - 1)[:, None]; cc = np.clip(cols + d2, 1, nc - 2)[None]; q = I[rr, cc]; d = ((c.x[q] - X) ** 2).sum(-1); b = d < best; best[b] = d[b]; bi[b] = q[b]
            near['i'] = bi
        near['t'] += 1; rr, cc = np.divmod(near['i'], nc); Q = c.x[near['i']]; nn = np.cross(c.x[I[rr, cc + 1]] - c.x[I[rr, cc - 1]], c.x[I[rr + 1, cc]] - c.x[I[rr - 1, cc]]); nn /= np.linalg.norm(nn, axis=-1, keepdims=True) + 1e-12
        dep = .003 - ((X - Q) * nn).sum(-1); k = (dep > 0) & (dep < .05); D = (nn * dep[..., None])[k]; c.x[fi[k]] += D * .7; c.x[near['i'][k]] -= D * .2; t = c.x[fi[k]] - p[fi[k]]; c.x[fi[k]] -= .3 * t
    T = int(E_('T', 640)); PR = E_('PR', 22)
    for it in range(T):
        N, V = fnormals(s.x, F); fo = vforce(N, F, len(P)) * PR * min(1, it / 80) / m; s.step(DT, fo, col + [flap], damp=3 if it < T * .7 else 9)
        if it % 40 == 0: print('duvet', it, f'{time.time() - t0:.0f}s V={V * 1e3:.1f}L', s.x.min(0).round(3), s.x.max(0).round(3), flush=True)
np.savez(os.path.join(OUT, what + '.npz'), V=s.x, F=F, I=I, J=J, U=U); print('DONE')
