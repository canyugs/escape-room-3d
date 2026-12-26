# 自製布紋：平織（經緯紗交錯、粗細不一、竹節），可無縫重複。輸出 col / nrm
import os; import numpy as np; from PIL import Image
OUT = os.environ.get('FABRIC_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out'); TEX = os.path.join(OUT, 'tex'); os.makedirs(TEX, exist_ok=True)
def pnoise(rng, n, k0, k1, dims=2):   # 週期雜訊：頻帶內隨機相位
    f = np.fft.fftfreq(n) * n
    if dims == 1: s = np.fft.fft(rng.normal(size=n)) * ((abs(f) >= k0) & (abs(f) <= k1)); r = np.fft.ifft(s).real
    else: a = np.hypot(*np.meshgrid(f, f)); s = np.fft.fft2(rng.normal(size=(n, n))) * ((a >= k0) & (a <= k1)); r = np.fft.ifft2(s).real
    return r / r.std()
def weave(n, N, seed, slub, wob=.12):
    rng = np.random.default_rng(seed); y, x = np.mgrid[0:n, 0:n] / n
    def threads(u, v, sd):   # 沿 v 走的紗：回傳高度剖面、粗細、每根紗的亮度
        r = np.random.default_rng(sd); w = np.stack([pnoise(r, n, 1, 5, 1) for _ in range(N)]); th = np.clip(1 + .10 * r.normal(size=(N, 1)) + .07 * w + slub * np.maximum(np.stack([pnoise(r, n, 2, 14, 1) for _ in range(N)]) - 1.5, 0), .6, 1.9); tone = r.normal(size=N)
        sh = wob * np.stack([pnoise(r, n, 1, 6, 1) for _ in range(N)]); best = np.zeros((n, n)); T = np.zeros((n, n)); K = np.zeros((n, n), int); vi = np.minimum((v * n).astype(int), n - 1)
        for d in (-1, 0, 1):
            k = (np.floor(u * N).astype(int) + d) % N; c = np.floor(u * N) + d + .5 + sh[k, vi]; q = (u * N - c) / (.5 * th[k, vi]); h = np.sqrt(np.clip(1 - q * q, 0, 1)) * th[k, vi]; m = h > best; best = np.where(m, h, best); T = np.where(m, tone[k] + 1.2 * (th[k, vi] - 1) * 3, T); K = np.where(m, k, K)
        return best, T, K
    a, ta, ka = threads(x, y, seed + 1); b, tb, kb = threads(y, x, seed + 2); par = np.where((ka + kb) % 2, 1., -1.)
    ha = a * (1 + .55 * par * np.cos(np.pi * ((y * N) % 1 - .5))); hb = b * (1 - .55 * par * np.cos(np.pi * ((x * N) % 1 - .5))); top = ha > hb; return np.where(top, ha, hb), top, np.where(top, ta, tb), rng
def save(name, n, N, seed, slub, warp, weft, var, gap, fuzz, nrm=0, ss=2, mott=.02):
    m = n * ss; h, top, tone, rng = weave(m, N, seed, slub); c = np.where(top[..., None], warp, weft) * (1 + var * tone[..., None]); c *= (1 - gap * (1 - np.clip(h / 1.1, 0, 1)) ** 1.0)[..., None]; c *= (1 + fuzz * pnoise(rng, m, m // 12, m // 4) + mott * pnoise(rng, m, 2, 12))[..., None]
    c = c.reshape(n, ss, n, ss, 3).mean((1, 3)); h = h.reshape(n, ss, n, ss).mean((1, 3)); print(name, 'mean linear', c.mean((0, 1)).round(3)); c = np.clip(c, 0, 1); s = np.where(c < .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055); Image.fromarray((s * 255 + .5).astype('u1')).save(os.path.join(TEX, f'{name}_col.png'))
    if nrm: gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * nrm; gy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * -nrm; v = np.stack([-gx, gy, np.ones_like(gx)], -1); v /= np.linalg.norm(v, axis=-1, keepdims=True); Image.fromarray(((v * .5 + .5) * 255 + .5).astype('u1')).save(os.path.join(TEX, f'{name}_nrm.png'))
A = lambda *q: np.array(q)
save('curtain_linen', 512, 120, 3, .35, A(.80, .725, .60), A(.76, .68, .55), .05, .40, .03, nrm=.45)
save('duvet_chambray', 512, 150, 7, .30, A(.115, .195, .245), A(.27, .355, .40), .09, .35, .04)
save('percale', 512, 170, 11, .12, A(.80, .775, .72), A(.80, .775, .72), .035, .25, .03)
save('cushion_basket', 512, 64, 17, .25, A(.42, .115, .045), A(.34, .085, .03), .08, .6, .05, nrm=.4)
