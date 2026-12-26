# 由 livedin.py 執行：每件物品的形狀與位置（遊戲座標，公尺）。
BLK = (.045, .045, .05); GRY = (.30, .31, .32); WHT = (.86, .86, .84); wob = lambda a, s=0: math.sin(a * 3 + s) * .5 + math.sin(a * 7 + s * 2.3) * .3 + math.sin(a * 11 + s * 5) * .2
# ── 線材：只接固定的東西（桌、螢幕、檯燈、電視、櫃、牆） ─────────────────────
g = Geo(); LX = -1.7935; LY = .0835   # 踢腳板上緣：線靠在這條窄邊上
def plug(x, y, z, sx, tint=BLK): g.box((x + sx * .013, y, z), (.026, .030, .034), tint=tint, mat=1, bev=.004); g.tube([(x + sx * .022, y - .010, z), (x + sx * .026, y - .030, z)], .0052, 6, tint=tint)
# 延長線：左牆插座 → 踢腳板上緣 → 桌下
plug(-1.79, .3005, -.0745, 1, WHT)
g.tube([(-1.766, .268, -.0745), (-1.768, .20, -.082), (-1.784, .12, -.115), (LX, LY + .003, -.17), (LX, LY + .003, -.40), (LX, LY + .003, -.69), (-1.785, LY + .004, -.735), (-1.776, .066, -.765), (-1.768, .020, -.788), (-1.752, .0045, -.806), (-1.722, .012, -.835), (-1.72, .018, -.855)], .0036, 6, tint=WHT)
g.box((-1.72, .0185, -1.0), (.052, .034, .29), tint=WHT, mat=1, bev=.005); g.box((-1.72, .0365, -.875), (.016, .006, .022), tint=(.62, .10, .07), mat=1, bev=.001)
for i in range(4):
    z = -.93 - i * .055; g.box((-1.72, .0358, z), (.036, .0012, .040), tint=(.72, .72, .70), mat=1, bev=.0003)
    for d in (-.007, .007): g.box((-1.72, .0365, z + d), (.009, .001, .0025), tint=(.03, .03, .03), mat=1, bev=.0002)
def strip_plug(i, tint=BLK): z = -.93 - i * .055; g.box((-1.72, .050, z), (.030, .027, .030), tint=tint, mat=1, bev=.004); return z
# 電腦主機
cx, cz = -1.45, -.525; TW = (.062, .064, .068)
g.box((cx, .222, cz), (.40, .405, .19), tint=TW, mat=1, bev=.005); [g.box((cx + a, .010, cz + b), (.05, .020, .024), tint=(.03, .03, .03), mat=1, bev=.002) for a in (-.15, .15) for b in (-.07, .07)]
g.box((cx + .2015, .222, cz), (.006, .385, .172), tint=(.035, .036, .04), mat=1, bev=.002); [g.box((cx + .2052, .065 + i * .0155, cz), (.002, .006, .140), tint=(.10, .10, .105), mat=1, bev=.0004) for i in range(14)]
g.box((cx + .205, .385, cz + .055), (.004, .014, .014), tint=(.5, .52, .54), mat=1, bev=.002); [g.box((cx + .205, .385, cz + .02 - i * .022), (.003, .006, .013), tint=(.01, .01, .01), mat=1, bev=.0005) for i in range(2)]
bx = cx - .2; g.box((bx - .001, .35, cz - .035), (.004, .12, .045), tint=(.35, .36, .37), mat=1, bev=.0008); g.box((bx - .001, .085, cz), (.004, .075, .15), tint=(.16, .16, .17), mat=1, bev=.0008)
g.box((bx - .014, .085, cz - .04), (.026, .024, .028), tint=BLK, mat=1, bev=.003); g.box((bx - .013, .355, cz - .035), (.024, .012, .030), tint=BLK, mat=1, bev=.002)
z = strip_plug(0); g.tube([(bx - .026, .085, cz - .04), (bx - .055, .078, cz - .046), (-1.735, .022, cz - .11), (-1.70, .0045, -.72), (-1.668, .0045, -.82), (-1.672, .022, z + .02), (-1.70, .055, z), (-1.712, .053, z)], .0036, 6, tint=BLK)
# 螢幕：電源與影像線，貼著支架往下、越過桌緣、落進桌子與牆之間
for k, (zz, end) in enumerate(((-1.012, 'p'), (-.988, 'v'))):
    s = -1 if k == 0 else 1; g.box((-1.664, .985, zz), (.018, .024, .017), tint=BLK, mat=1, bev=.003)
    top = [(-1.664, .974, zz), (-1.668, .93, zz + s * .003), (-1.675, .85, zz + s * .006), (-1.692, .775, zz + s * .012), (-1.728, .7475, zz + s * .02), (-1.765, .7475, zz + s * .03), (-1.7885, .738, zz + s * .035), (-1.7925, .70, zz + s * .04)]
    if k == 0: z = strip_plug(2); g.tube(top + [(-1.791, .45, zz - .05), (-1.785, .16, -1.07), (-1.775, .055, z - .012), (-1.750, .046, z), (-1.728, .053, z)], .0034, 6, tint=BLK)
    else: g.tube(top + [(-1.788, .52, -.90), (-1.765, .33, -.77), (-1.735, .275, -.66), (-1.70, .315, cz - .055), (bx - .032, .352, cz - .037), (bx - .022, .355, cz - .035)], .0036, 6, tint=BLK)
# 檯燈：桌面 → 窗邊插座
plug(-1.79, 1.0, -1.7245, 1); g.tube([(-1.690, .748, -1.572), (-1.712, .7465, -1.588), (-1.738, .7455, -1.622), (-1.756, .7455, -1.660), (-1.764, .752, -1.686), (-1.768, .80, -1.708), (-1.766, .88, -1.724), (-1.764, .966, -1.7245)], .0030, 6, tint=BLK)
# 手機充電線：留在桌上，手機拿走後接頭仍躺在桌面
g.box((-1.7765, 1.0, -1.7755), (.027, .040, .036), tint=WHT, mat=1, bev=.005)
g.tube([(-1.770, .980, -1.7755), (-1.768, .93, -1.776), (-1.770, .84, -1.758), (-1.768, .765, -1.715), (-1.750, .7450, -1.688), (-1.66, .7440, -1.691), (-1.53, .7440, -1.690), (-1.40, .7440, -1.692), (-1.31, .7440, -1.680), (-1.262, .7440, -1.645), (-1.262, .7440, -1.600), (-1.235, .7440, -1.572), (-1.2215, .7455, -1.555)], .0019, 5, tint=WHT); g.box((-1.2185, .7462, -1.5475), (.009, .0052, .019), (0, 10, 0), tint=WHT, mat=1, bev=.0012)
# 電視：背後往下，沿踢腳板到右牆插座
g.box((1.10, .66, 2.040), (.030, .022, .014), tint=BLK, mat=1, bev=.002); plug(1.79, .3005, 1.3245, -1)
g.tube([(1.10, .650, 2.046), (1.105, .615, 2.060), (1.13, .54, 2.115), (1.16, .5085, 2.160), (1.19, .492, 2.189), (1.23, .36, 2.1935), (1.29, .17, 2.1935), (1.36, .092, 2.1935), (1.45, LY + .003, 2.1935), (1.62, LY + .003, 2.1935), (1.752, LY + .003, 2.1925), (1.788, LY + .003, 2.176), (1.7935, LY + .003, 2.13), (1.7935, LY + .003, 1.80), (1.7935, LY + .003, 1.47), (1.787, .110, 1.385), (1.770, .190, 1.342), (1.764, .268, 1.3245)], .0034, 6, tint=BLK)
save('cables', {'cables': g})
# ── 不會動的生活痕跡：合成一件，省繪圖呼叫 ────────────────────────────
g = Geo()
# 門上掛鉤與外套
hx, hy, dz = -1.0, 1.735, 2.2065
g.box((hx, hy, 2.2125), (.26, .036, .006), tint=(.60, .52, .42), bev=.002, cell=ROPE)
for a in (-.09, 0, .09): g.tube([(hx + a, hy + .005, 2.2095), (hx + a, hy + .001, 2.185), (hx + a, hy + .008, 2.168), (hx + a, hy + .024, 2.163)], .0036, 6, tint=(.12, .12, .12)); g.box((hx + a, hy, 2.2085), (.016, .026, .003), tint=(.12, .12, .12), mat=1)
def lerp(t, k): 
    for (a, *p), (b, *q) in zip(k, k[1:]):
        if t <= b: f = (t - a) / (b - a); f = f * f * (3 - 2 * f); return [x + (y - x) * f for x, y in zip(p, q)]
    return k[-1][1:]
NAVY = (.235, .270, .315); LIN = (.33, .30, .27); ty = hy + .004
body = [(0, .030, .030, .0), (.05, .062, .050, .0), (.12, .108, .062, .25), (.22, .142, .074, .6), (.40, .160, .082, 1.0), (.56, .178, .090, 1.3), (.70, .190, .086, 1.5)]
def bodyp(a, t, off=0):
    w, d, f = lerp(t, body); fold = 1 + f * .11 * math.sin(a * 6 + 1.3 + t * 2.2) * (1 if math.sin(a) > -.2 else .3) + f * .06 * math.sin(a * 13 + t * 5); c, s = math.cos(a), math.sin(a)
    x = (w * fold + off) * c + .016 * math.sin(t * 6); z = dz - .010 - d - (d * fold + off) * s; return V((hx + x, ty - t - t * (.012 * math.sin(a * 2 + 1) + .035 * c), min(z, dz - .003 if t > .1 else dz - .014)))
T = [i * .70 / 26 for i in range(27)]; NA = 44
shade = lambda t: (lambda k: k)(1)
g.grid([[bodyp(6.2832 * i / NA, t) for i in range(NA)] for t in T], TWILL, NAVY, close=True, ru=3, rv=4, shade=lambda j, i: .72 + .28 * (.5 + .5 * math.sin(6.2832 * i / NA * 6 + 1.3 + T[j] * 2.2)))
g.grid([[bodyp(6.2832 * i / NA, .70 - e, -o) for i in range(NA)] for e, o in ((0, 0), (.004, .008), (.10, .012))], TWILL, (.14, .15, .17), close=True, ru=3)
mid = math.pi / 2 + .10
g.grid([[bodyp(mid + d, t, o) for d, o in ((-.10, .0035), (-.09, .0065), (.07, .0065), (.08, .003))] for t in T[3:]], TWILL, (.215, .25, .295), rv=4)
for t in (.16, .27, .38, .49, .60): p = bodyp(mid, t, .0085); g.box(p, (.013, .013, .004), (0, 0, 30), tint=(.62, .50, .34), mat=1, bev=.003)
for sd in (-1, 1):
    for u0, u1, v0, v1 in ((.42, 1.02, .42, .56),): g.grid([[bodyp(math.pi / 2 + sd * (u0 + (u1 - u0) * u / 5), v0 + (v1 - v0) * v / 4, .006 if 0 < u < 5 and 0 < v < 4 else .001) for u in range(6)] for v in range(5)], TWILL, (.215, .25, .295))
    e = .022 if sd > 0 else -.012   # 掛著的人不會對稱：一肩低、一袖往前晃
    pts = [(hx + sd * .070, ty - .085 - e, dz - .070), (hx + sd * .125, ty - .16 - e, dz - .082), (hx + sd * .165, ty - .31 - e, dz - .088 - e), (hx + sd * .188, ty - .46 - e, dz - .092 - e * 1.5), (hx + sd * (.176 if sd < 0 else .206), ty - .64 - e, dz - .118 - e * 2)]
    P = spline(pts, .022); rows = []
    for i, p in enumerate(P):
        t = i / (len(P) - 1); r = .058 * (1 - .32 * t) * (.55 + .45 * min(1, t * 5)); rows.append([p + V((math.cos(a) * r * .82 * (1 + .10 * math.sin(a * 3 + t * 22)), .008 * math.sin(a * 2 + t * 30), min(math.sin(a) * r * (1 + .08 * math.sin(t * 34 + a)), dz - .004 - p.z))) for a in [6.2832 * k / 14 for k in range(14)]])
    g.grid(rows, TWILL, NAVY, close=True, ru=2, rv=3, shade=lambda j, i: .80 + .2 * math.sin(j * 1.35 + i)); q = rows[-1]; c0 = sum(q, V()) / 14
    g.grid([[c0 + (p - c0) * k + V((0, y, 0)) for p in q] for k, y in ((1.0, .012), (1.07, .010), (1.05, -.034), (.90, -.036), (.80, .03))], TWILL, (.20, .235, .28), close=True, ru=2)
# 領子（翻領向前塌）
for off, tt, tint in ((0, .075, (.25, .285, .33)),): g.grid([[V((hx + math.cos(a) * (.046 + .030 * k + .010 * math.sin(a * 5)), ty + .012 - tt * k + .020 * math.cos(a * 2) * k, min(dz - .040 - math.sin(a) * (.034 + .036 * k), dz - .003))) for a in [6.2832 * i / 26 for i in range(26)]] for k in (0, .12, .35, .65, 1)], TWILL, tint, close=True, ru=2, shade=lambda j, i: 1 - .07 * (4 - j))
# 雨傘：靠在門邊牆角
M = Matrix.Rotation(math.radians(8.5), 3, 'Z') @ Matrix.Rotation(math.radians(4), 3, 'X'); U = V((-1.625, .012, 2.075)); GRN = (.13, .24, .22)
g.lathe([(.003, 0), (.004, .045), (.010, .05), (.022, .12), (.033, .30), (.036, .48), (.030, .60), (.013, .665), (.006, .67)], U, 24, TWILL, GRN, M=M, flute=lambda u, y: 1 + .20 * math.sin(u * 6.2832 * 8 + y * 5) if y > .05 else 1, rv=3)
g.lathe([(.0315, .515), (.039, .518), (.039, .538), (.0315, .541)], U, 16, TWILL, (.10, .19, .175), M=M)
g.tube([U + M @ V(p) for p in ((0, .66, 0), (0, .80, 0), (0, .862, 0), (.012, .893, 0), (.040, .905, 0), (.066, .888, 0), (.072, .850, 0))], .0085, 8, tint=(.38, .22, .12), seg=.012)
# 帆布袋：靠右牆，袋口塌下
bz, rows = .115, []
for j in range(13):
    t = j / 12; y = .37 * t - .035 * t ** 4; hw = .150 + .016 * math.sin(t * 3); dp = .060 * (1 - t) ** .6 + .012; cx = 1.722 + .030 * t; row = []
    for i in range(32):
        a = 6.2832 * i / 32; c, s = math.cos(a), math.sin(a); e = .38; z = hw * math.copysign(abs(c) ** e, c); x = dp * math.copysign(abs(s) ** .55, s); x += .008 * math.sin(z * 31 + t * 6) * t + .006 * math.sin(z * 60 + 2) * t; row.append(V((min(cx - x, 1.797), y - .030 * t ** 3 * (.5 + .5 * math.cos(z * 14 + .8)), bz + z)))
    rows.append(row)
g.cap(rows[0], CANVAS); g.grid(rows, CANVAS, close=True, ru=4, rv=2, shade=lambda j, i: .72 + .28 * min(1, j / 4)); g.grid([[p + V((.003, -.0, 0)) for p in rows[-1]], [V((1.752 + (p.x - 1.752) * .5, p.y - .10, p.z)) for p in rows[-1]]], CANVAS, (.45, .42, .37), close=True, ru=4)
def tote(z, y): t = min(1, y / .335); dp = .060 * (1 - t) ** .6 + .012; return V((1.722 + .030 * t - dp - .003 - .008 * abs(math.sin(z * 31 + t * 6)) * t, y, bz + z))
g.grid([[tote(-.085 + .17 * i / 8, .085 + .17 * j / 8) for i in range(9)] for j in range(9)], PRINT, (.97, .95, .92))
for xo, dy, sg in ((-.016, -.115, -1), (.012, .11, 1)): g.tube([(1.75 + xo, .26, bz - .07), (1.75 + xo, .325, bz - .066), (1.75 + xo + sg * .014, .335 + max(dy, 0) * .5, bz - .055), (1.75 + xo + sg * .020, .33 + dy, bz + .002), (1.75 + xo + sg * .014, .335 + max(dy, 0) * .5, bz + .05), (1.75 + xo, .325, bz + .062), (1.75 + xo, .26, bz + .066)], .011, 6, CANVAS, (.93, .90, .84), 0, flat=.28, seg=.02)
# 月曆與便利貼（左牆）
kx = -1.7985
def sheet(y, z, h, w, rot, cell, curl, tint=(1, 1, 1), n=6):
    c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot)); g.grid([[V((kx + .0012 + curl * (1 - j / n) ** 2 * (1 + .4 * (i / n - .5)), y + (j / n - .5) * h * c + (.5 - i / n) * w * s * -1, z + (.5 - i / n) * w * c + (j / n - .5) * h * s)) for i in range(n + 1)] for j in range(n + 1)], cell, tint)
for k in range(3): sheet(1.47 - .0015 * k, .52, .40, .28, -.8, CAL if k == 0 else WHITE, .012 - .004 * k, (1, 1, 1) if k == 0 else (.8, .8, .78))
g.box((kx + .004, 1.669, .5225), (.009, .018, .286), (.8, 0, 0), tint=(.32, .22, .15), mat=1, bev=.002); g.tube([(kx + .004, 1.676, .57), (kx + .003, 1.715, .522), (kx + .004, 1.676, .475)], .0012, 5, tint=(.4, .4, .4), seg=.05); g.box((kx + .006, 1.716, .522), (.012, .006, .006), tint=(.5, .5, .5), mat=1)
for y, z, r, c, k in ((1.20, -.43, 3, NOTE1, .010), (1.215, -.338, -4, NOTE2, .014), (1.112, -.40, -2, NOTE1, .007)): sheet(y, z, .076, .076, r, c, k)
# 洗衣籃旁的襪子、地上的雜誌
def sock(c, yaw, tint, bend=.05):
    M = Matrix.Rotation(math.radians(yaw), 3, 'Y'); c = V(c); P = [V((0, .014, 0)), V((.055, .015, .004)), V((.11, .017, .0)), V((.142, .017, bend * .5)), V((.158, .014, bend * 1.6)), V((.152, .012, bend * 2.3))]; Q = spline(P, .012); rows = []
    for i, p in enumerate(Q):
        t = i / (len(Q) - 1); d = (Q[min(i + 1, len(Q) - 1)] - Q[max(0, i - 1)]).normalized(); sd = V((-d.z, 0, d.x)); w = .037 * (1 if t < .85 else max(.25, math.sqrt(max(0, 1 - ((t - .85) / .16) ** 2)))); rows.append([c + M @ (p + sd * w * math.cos(a) + V((0, max(-p.y + .001, math.sin(a) * .012 * (1 + .35 * math.sin(t * 26 + a * 2))), 0))) for a in [6.2832 * k / 12 for k in range(12)]])
    g.grid(rows, KNIT, tint, close=True, ru=2, rv=2); g.cap(rows[-1], KNIT, tint); g.cap([p * .999 for p in rows[0]], KNIT, tuple(a * .35 for a in tint)); g.grid([[p + V((0, .001, 0)) for p in r] for r in rows[:3]], KNIT, (.62, .30, .20), close=True, ru=2)
sock((-1.30, 0, .84), 118, (.62, .62, .60)); sock((-1.19, 0, .74), 28, (.62, .62, .60), -.045)
def mag(c, yaw, cell, h=.006, y=0): g.box((c[0], y + h / 2, c[1]), (.205, h, .272), (0, yaw, 0), tint=(.92, .91, .88), top=cell, bev=.0012)
mag((.335, -1.52), 8, CRUMP, .008); mag((.345, -1.505), -9, MAGB, .006, .0082)
# 窗台：保溫瓶與小多肉
S = V((-.70, .9005, -2.135)); g.lathe([(.0, 0), (.030, 0), (.033, .004), (.033, .150), (.029, .162), (.027, .165)], S, 24, WHITE, (.24, .36, .35), 1); g.lathe([(.0285, .164), (.0285, .205), (.026, .209), (0, .210)], S, 24, WHITE, (.10, .11, .11), 1)
S = V((.13, .9005, -2.14)); g.lathe([(0, 0), (.031, 0), (.040, .060), (.042, .062), (.042, .068), (.037, .068), (.036, .058)], S, 24, WHITE, (.72, .42, .30)); g.lathe([(.037, .058), (.018, .061), (0, .060)], S, 12, CRUMP, (.16, .11, .08))
for ring, (n, r, tilt, L) in enumerate(((8, .012, 62, .050), (7, .009, 40, .046), (5, .005, 18, .040))):
    for i in range(n):
        a = 6.2832 * (i + ring * .5) / n; d = V((math.cos(a), 0, math.sin(a))); t = math.radians(tilt); ax = d * math.sin(t) + V((0, math.cos(t), 0)); b = S + V((0, .058, 0)) + d * r; sd = V((-d.z, 0, d.x)); nn = ax.cross(sd)
        rows = [[b + ax * L * q + sd * w * math.cos(e) + nn * w * .45 * math.sin(e) for e in [6.2832 * k / 6 for k in range(6)]] for q, w in ((0, .005), (.35, .0100), (.68, .0092), (.92, .004), (1, .0006))]; g.grid(rows, WHITE, (.36, .50, .36), close=True, shade=lambda j, i: .7 + .09 * j)
# 紙箱：開著、裡面有揉過的紙
bx, bz, w, d, h = -1.585, 1.60, .27, .36, .20; Y = 7
R = Matrix.Rotation(math.radians(Y), 3, 'Y'); L = lambda x, y, z: V((bx, 0, bz)) + R @ V((x, y, z)); K = (.98, .96, .92)
def slab(p, q, r, th=.004, tint=K): n = (q - p).cross(r - p).normalized() * th; a, b, c, e = p, q, q + r - p, r; g.grid([[a, b], [e, c]], CARD, tint); g.grid([[a + n, b + n], [e + n, c + n]], CARD, tint); g.grid([[a, b, c, e], [a + n, b + n, c + n, e + n]], CARD, tuple(t * .8 for t in tint), close=True, smooth=False)
hw, hd = w / 2, d / 2
slab(L(-hw, .001, -hd), L(hw, .001, -hd), L(-hw, .001, hd), tint=(.6, .58, .55))
for sx in (-1, 1): slab(L(sx * hw, 0, -hd), L(sx * hw, 0, hd), L(sx * hw, h, -hd), sx * .004); ang = math.radians(38 if sx > 0 else 78); slab(L(sx * hw, h, -hd + .004), L(sx * hw, h, hd - .004), L(sx * (hw + .125 * math.cos(ang) * (1 if sx > 0 else .35)), h + (-.125 * math.sin(ang) * .5 if sx > 0 else .122), -hd + .004), .003)
for sz in (-1, 1): slab(L(-hw, 0, sz * hd), L(hw, 0, sz * hd), L(-hw, h, sz * hd), -sz * .004); a = math.radians(-28 if sz < 0 else 25); slab(L(-hw + .004, h, sz * hd), L(hw - .004, h, sz * hd), L(-hw + .004, h + .125 * math.sin(a), sz * (hd + .125 * math.cos(a))), .003)
g.grid([[L(-hw + .006 + (w - .012) * i / 9, .10 + .035 * fbm(9, 2)[(i * 27) % 256, (j * 27) % 256] * 2 + .012 * wob(i * 1.1 + j * .7), -hd + .006 + (d - .012) * j / 10) for i in range(10)] for j in range(11)], CRUMP, (.80, .74, .62), smooth=False, ru=2, rv=2)
g.grid([[L(hw + .0045, .06 + .055 * j, -.05 + .085 * i) for i in (0, 1)] for j in (0, 1)], WHITE, (.93, .93, .91)); [g.grid([[L(hw + .005, .072 + .012 * r + .005 * j, -.043 + ln * i) for i in (0, 1)] for j in (0, 1)], WHITE, (.25, .25, .25)) for r, ln in enumerate((.055, .068, .04))]
save('lived_in', {'lived_in': g})
# ── 洗衣籃（自己一件，有碰撞） ───────────────────────────────────────
g = Geo(); O = V((0, 0, 0)); ROP = (.80, .74, .63)
g.lathe([(0, .003), (.150, .003), (.162, .012), (.172, .10), (.182, .25), (.188, .355), (.192, .366), (.188, .374), (.180, .366), (.172, .22)], O, 36, ROPE, ROP, ru=5, rv=3)
for s in (-1, 1): g.tube([(s * .187, .285, -.050), (s * .199, .335, -.047), (s * .205, .378, -.022), (s * .205, .386, 0), (s * .205, .378, .022), (s * .199, .335, .047), (s * .187, .285, .050)], .0065, 6, ROPE, (.48, .34, .23), 0, seg=.02)
def heap(r, y, hgt, cell, tint, sd, n=30, m=9, ru=2):
    g.grid([[V((math.cos(a) * r * k, y + hgt * (1 - k ** 2.2) + .017 * wob(a, sd) * k * (1.2 - k) * 3 + .012 * math.sin(k * 14 + a * 2 + sd), math.sin(a) * r * k)) for a in [6.2832 * i / n for i in range(n)]] for k in [j / m for j in range(m + 1)]], cell, tint, close=True, ru=ru, rv=1, shade=lambda j, i: 1 - .4 * (j / m) ** 4)
heap(.176, .325, .062, DENIM, (.40, .47, .56), 1.0)
g.grid([[p + V((.03 * k, .012 + .020 * math.sin(k * 2.2) - .02 * k * k, 0)) for p in [V((-.13 + .03 * wob(i * .35, 2), .362 + .018 * wob(i * .5, 1), -.13 + .26 * i / 20)) for i in range(21)]] for k in [j / 2 for j in range(9)]], CANVAS, (.86, .84, .80), ru=2, shade=lambda j, i: .84 + .16 * math.sin(j * 1.3 + i * .5))
def drape(path, w, cell, tint, sd, amp=.012):   # 搭在籃緣的衣物：沿路徑的布帶加皺褶
    P = spline(path, .02); rows = []
    for i, p in enumerate(P):
        t = i / (len(P) - 1); d = (P[min(i + 1, len(P) - 1)] - P[max(0, i - 1)]).normalized(); sd_ = d.cross(V((0, 1, 0))) if abs(d.y) < .9 else sd_; sd_ = sd_.normalized(); n = sd_.cross(d).normalized()
        rows.append([p + sd_ * (u - .5) * w * (1 + .08 * math.sin(t * 9 + sd)) + n * (amp * math.sin(u * 15 + sd + t * 3) + amp * .6 * math.sin(u * 29 + t * 7)) for u in [k / 12 for k in range(13)]])
    g.grid(rows, cell, tint, ru=1, rv=2, shade=lambda j, i: .80 + .2 * (.5 + .5 * math.sin(i * 1.25 + sd + j * .15)))
drape([(-.08, .392, -.05), (.02, .415, -.01), (.11, .412, .03), (.178, .402, .06), (.212, .372, .072), (.216, .30, .074), (.214, .20, .078)], .17, STRIPE, (1, 1, 1), .5)
drape([(.05, .405, -.10), (-.02, .428, -.03), (-.07, .418, .05), (-.10, .388, .13)], .16, KNIT, (.72, .47, .38), 2.2, .007)
save('laundry_basket', {'laundry_basket': g})
# ── 可拿起的小物 ───────────────────────────────────────────────
g = Geo(); g.box((0, .0045, 0), (.073, .008, .152), tint=(.10, .11, .12), mat=1, bev=.0022); g.grid([[V((x, .00866, z)) for x in (-.0335, .0335)] for z in (.073, -.073)], PHONE, (1, 1, 1), 1); save('phone', {'phone': g})
g = Geo(); g.lathe([(0, .008), (.0285, .008), (.0305, .062), (.0298, .063), (0, .063)], O, 20, WHITE, (.62, .72, .74), 1)
q = Geo(); q.lathe([(0, 0), (.029, 0), (.031, .003), (.0355, .112), (.0345, .113), (.0337, .112), (.0297, .009), (0, .0075)], O, 24, WHITE, (1, 1, 1), 2); save('water_cup', {'water_cup': g, 'water_cup__glass': q})
g = Geo(); g.box((0, .0045, 0), (.205, .008, .272), tint=(.92, .91, .88), top=MAGA, bev=.0014); save('magazine', {'magazine': g})
g = Geo(); rows = []
for j in range(9):
    b = math.pi * j / 8 - math.pi / 2; rows.append([V((math.cos(b) * math.cos(a), math.sin(b), math.cos(b) * math.sin(a))) * (.032 + (.007 * wob(a + j, j * 1.7) if 0 < j < 8 else 0)) for a in [6.2832 * i / 12 for i in range(12)]])
lo = min(p.y for r in rows for p in r); g.grid([[p - V((0, lo, 0)) for p in r] for r in rows], CRUMP, (1, 1, 1), close=True, smooth=False, ru=2, rv=1); save('paper_ball', {'paper_ball': g})
