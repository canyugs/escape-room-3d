// 兩隻手拉一張紙，哪裡先裂、往哪裡裂：把紙當成彈性薄片，兩手是一對大小相等、方向相反的力。只有力學，不管手勢和畫面。
// 座標跟紙片一樣是原紙上的位置（0.1 公釐）；只看方向和比例，所以力的大小一律當作 1。a、b：兩手捏的點，T：b 那隻手拉的方向（a 受的力剛好相反）。
import { nearest } from './rip.js';
import { inside, part, rnd } from './sheet.js';
const NU = .3, KAPPA = (3 - NU) / (1 + NU), PAD = 60, STEP = 24, FIBRE = 80;   // 紙的波松比；PAD：指腹半徑；STEP：每一小段多長；FIBRE：纖維拉著裂口，走這麼長才轉得過去
const unit = (x, y) => { const d = Math.hypot(x, y) || 1; return [x / d, y / d]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1], left = ([x, y]) => [-y, x], minus = (a, b) => [a[0] - b[0], a[1] - b[1]];
// 從一點往一個方向走，多遠會碰到紙邊、碰到第幾條邊
const ray = (p, [x, y], [dx, dy], from = .5) => { let far = Infinity, e = -1; for (let i = 0, n = p.length; i < n; i += 2) { const j = (i + 2) % n, ex = p[j] - p[i], ey = p[j + 1] - p[i + 1], d = dx * ey - dy * ex; if (Math.abs(d) < 1e-9) continue; const qx = p[i] - x, qy = p[i + 1] - y, t = (qx * ey - qy * ex) / d, s = (qx * dy - qy * dx) / d; if (t > from && t < far && s >= 0 && s <= 1) { far = t; e = i / 2; } } return [far, e]; };
// 還連著的那一段（從 tip 往 e，長 L）要扛的力：拉開 N、錯開 V、扳開 M。兩手的反作用各算一半，所以只看兩手的中點。s：b 在裂口的左邊是 1，右邊是 -1
const load = (tip, e, L, a, b, T, s) => { const n = left(e), F = [T[0] * s, T[1] * s], q = [(a[0] + b[0]) / 2 - tip[0] - e[0] * L / 2, (a[1] + b[1]) / 2 - tip[1] - e[1] * L / 2], N = dot(F, n), V = dot(F, e); return { N, V, M: dot(q, n) * V - dot(q, e) * N }; };
// 一隻手附近的紙被它帶著：手的後面拉緊，前面推鬆（無限大薄片裡一個力的解）。回傳跨過 n 這個方向、[張開, 錯開] 的應力
const near = (tip, q, F, e, n) => { const x = minus(tip, q), d = Math.hypot(...x), R = Math.max(d, PAD), r = unit(...x), t = left(r), fr = dot(F, r) / (4 * Math.PI * R), ft = dot(F, t) / (4 * Math.PI * R), rr = -(3 + NU) * fr, tt = (1 - NU) * fr, rt = -(1 - NU) * ft, nr = dot(n, r), nt = dot(n, t), a = rr * nr + rt * nt, b = rt * nr + tt * nt; return [a * nr + b * nt, a * dot(e, r) + b * dot(e, t), R]; };
// 裂口尖端的應力強度：K1 把裂口拉開，K2 把兩邊錯開。還連著的那一段分攤的（深裂口的標準解），加上離手近時手直接帶到的
const tension = (tip, e, L, a, b, T, side) => { const n = left(e), { N, V, M } = load(tip, e, L, a, b, T, side), clear = (q, s) => { const v = minus(q, tip); return Math.min(1, Math.max(0, .5 + s * dot(v, n) / (2 * PAD), -dot(v, e) / PAD)); }, share = clear(a, -side) * clear(b, side), k = share * Math.sqrt(2 / (Math.PI * L));   // share：手在裂口後面，哪一邊早就分好了；還在前方、又會落到同一邊的，前面那一段就不必扛
  let K1 = k * N + share * 3.975 * M / L ** 1.5, K2 = k * V; for (const [q, F] of [[a, [-T[0], -T[1]]], [b, T]]) { const [s, t, R] = near(tip, q, F, e, n), w = Math.sqrt(Math.PI * Math.min(R, L)); K1 += s * w; K2 += t * w; } return [K1, K2]; };
// 裂口往張力最大的方向轉（最大環向應力）
const kink = ([K1, K2]) => (Math.abs(K2) < 1e-9 ? 0 : -Math.sign(K2) * 2 * Math.atan((Math.sqrt(K1 * K1 + 8 * K2 * K2) - K1) / (4 * Math.abs(K2))));
// 兩手正中間那一點，哪個方向被拉得最緊（無限大薄片裡一對集中力的解）
const pullAt = (a, b, T) => { const f = unit(...minus(b, a)), A = Math.atan2(f[1], f[0]), B = Math.atan2(T[1], T[0]), k = (1 - NU) / (1 + NU), c = Math.cos(B - A), t = Math.atan2(k * Math.sin(A + B) + c * Math.sin(2 * A), k * Math.cos(A + B) + c * Math.cos(2 * A)) / 2, o = [Math.cos(t), Math.sin(t)]; return dot(o, f) < 0 ? [-o[0], -o[1]] : o; };
// 紙裡面一個力，讓直的紙邊沿著邊被拉緊多少（半無限薄片的解）。x 沿著邊、y 往紙裡面
const reach = ([x, y], [X, Y]) => { const r = x * x + y * y + PAD * PAD; return (1 + NU) / (2 * Math.PI) * (X * (KAPPA * x / r + (x * x * x - 3 * x * y * y) / (r * r)) + Y * (-KAPPA * y / r + (3 * x * x * y - y * y * y) / (r * r))); };
// 沿著紙邊找最緊的地方，由緊到鬆回傳 [{ at, e, dir, pull }]。每一點的張力＝兩手直接傳到這裡的，加上從這裡橫切過去、整個斷面分攤的拉力和扳力
export function starts(p, a, b, T) {
  T = unit(...T); const o = pullAt(a, b, T), f = minus(b, a), between = (s, v) => dot(minus(a, s), v) < 0 && dot(minus(b, s), v) > 0, n = p.length, len = [], pts = []; let all = 0; for (let i = 0; i < n; i += 2) { const d = Math.hypot(p[(i + 2) % n] - p[i], p[(i + 3) % n] - p[i + 1]); len.push([all, d]); all += d; }
  const m = Math.max(12, Math.round(all / 20)), h = all / m, w = Math.max(1, Math.round(100 / h)); for (let k = 0, e = 0; k < m; k++) { const s = (k + .5) * h; while (e < len.length - 1 && len[e][0] + len[e][1] < s) e++; const t = (s - len[e][0]) / (len[e][1] || 1), j = (e * 2 + 2) % n; pts.push({ e, at: [p[e * 2] + (p[j] - p[e * 2]) * t, p[e * 2 + 1] + (p[j + 1] - p[e * 2 + 1]) * t] }); }
  const out = []; pts.forEach((x, k) => {
    const s = x.at; if (!between(s, o) && !between(s, f)) return;   // 在兩手外側的地方，裂了也分不開兩手
    const A = pts[(k - w + m) % m].at, B = pts[(k + w) % m].at, t = unit(...minus(B, A)), y = left(t), bend = Math.hypot(...minus(B, A)) / (2 * w * h), corner = bend > .97 ? 1 : Math.max(0, (bend - .7) / .27);   // 尖角外面沒有紙可以拉，繃不緊
    let c = left(o); if (dot(c, y) < 0) c = [-c[0], -c[1]]; const L = ray(p, s, c, 2)[0], see = q => [dot(q, t), dot(q, y)]; if (!(L < 1e6)) return;
    const { N, M } = load(s, c, L, a, b, T, dot(minus(b, a), left(c)) >= 0 ? 1 : -1), far = q => 1 - Math.exp(-4 * Math.abs(dot(minus(q, s), o)) / L), direct = reach(see(minus(b, s)), see(T)) - reach(see(minus(a, s)), see(T)), pull = corner * dot(t, o) ** 2 * (Math.max(0, direct) + (between(s, o) ? Math.max(0, N / L + 6 * M / (L * L)) * far(a) * far(b) : 0)); if (pull > 0) out.push({ ...x, dir: y, pull });   // 薄紙受壓只會皺，不會抵銷拉力；離手越遠，力才分攤到整個斷面
  }); const top = Math.max(...out.map(x => x.pull)); return out.sort((x, y) => Math.round((y.pull - x.pull) / top * 1e4) || x.e - y.e);
}
// 從 tip 往 dir 開始，照現在的力一小段一小段走到紙邊。每一段都重算。扳不開就回傳 null。torn：這道裂口已經裂到 tip 了（不是正要起頭），值是最多偏開指頭多少（正弦），越小越貼著指頭走
export function route(p, tip, dir, a, b, T, side = Math.sign(dot(minus(b, a), left(dir))) || 1, torn = 0) {
  T = unit(...T); const pts = [tip], dirs = [dir], turn = 1 - Math.exp(-STEP / FIBRE); let at = tip, d = dir;
  for (let i = 0; i < 400; i++) { let [L, e] = ray(p, at, d); if (e < 0) return null; const K = tension(at, d, L, a, b, T, side); if (!i && K[0] <= 0) return null; if (K[0] > 0) { const t = kink(K) * turn, c = Math.cos(t), s = Math.sin(t); d = [d[0] * c - d[1] * s, d[0] * s + d[1] * c]; }
    const round = [[a, -side], [b, side]].flatMap(([q, s]) => { const v = minus(q, at), D = Math.hypot(...v), t = Math.asin(Math.min(torn || 1, PAD * 1.3 / D)) * -s, g = unit(...v), h = [g[0] * Math.cos(t) - g[1] * Math.sin(t), g[0] * Math.sin(t) + g[1] * Math.cos(t)]; return D < PAD * 4 && dot(d, g) > 0 && dot(g, left(h)) * s > dot(g, left(d)) * s ? [h] : []; });   // 指頭捏緊的那一塊拉不開，裂口從旁邊繞過去；兩邊都擋著就走正中間
    if (round.length) { const h = unit(round[0][0] + (round[1]?.[0] || 0), round[0][1] + (round[1]?.[1] || 0)); const c = dot(d, h); if (c >= .6) d = h; else if (!torn) return null; else { const n = left(d), s = Math.sign(dot(h, n)) || 1; d = [d[0] * .6 + n[0] * s * .8, d[1] * .6 + n[1] * s * .8]; } }   // 起頭就正對著指頭的，裂不起來；已經裂到指頭邊的，一次轉不了那麼多，就分幾小段繞開
    [L, e] = ray(p, at, d); if (e < 0) return null; const end = L < STEP * 1.5, go = end ? L : STEP; at = [at[0] + d[0] * go, at[1] + d[1] * go]; pts.push(at); dirs.push(d); if (end) return { pts, dirs, e }; } return null;
}
const crosses = ([ax, ay], [bx, by], [cx, cy], [dx, dy]) => { const s = (x, y, X, Y, u, v) => Math.sign((X - x) * (v - y) - (Y - y) * (u - x)); return s(ax, ay, bx, by, cx, cy) !== s(ax, ay, bx, by, dx, dy) && s(cx, cy, dx, dy, ax, ay) !== s(cx, cy, dx, dy, bx, by); };
// 走法加上毛邊的起伏，變成整數點。前 k 點是已經裂開的，一點都不動；起伏只看是第幾點，重算時不會跟著跳
const lineOf = (way, old, k, base, rough, seed) => { const r = rnd(seed % 2147483646 + 1), n = way.pts.length, l = []; let drift = 0; for (let i = 0; i < n; i++) { drift = drift * .93 + (r() - .5) * 5; const o = rough * Math.max(0, Math.min(1, i / 6, (n - 1 - i) / 6, (i - base) / 6)) * (drift + (r() - .5) * 11), [x, y] = way.pts[i], [dx, dy] = way.dirs[i]; l.push(i <= k ? old[i] : [Math.round(x - dy * o), Math.round(y + dx * o)]); } return l; };
const sound = (p, l, k) => { const n = p.length; for (let i = k + 1; i < l.length; i++) { if (i < l.length - 1 && !inside(p, ...l[i])) return false; if (i > 1 && i < l.length - 1) for (let e = 0; e < n; e += 2) if (crosses(l[i - 1], l[i], [p[e], p[e + 1]], [p[(e + 2) % n], p[(e + 3) % n]])) return false; for (let j = 1; j < i - 1; j++) if (crosses(l[i - 1], l[i], l[j - 1], l[j])) return false; } return true; };
const piece = (two, q) => (inside(two[0].p, ...q) ? 0 : inside(two[1].p, ...q) ? 1 : +(nearest(two[0].p, q)[1] > nearest(two[1].p, q)[1])), apart = (two, a, b) => piece(two, a) !== piece(two, b);
const build = (r, way, old, k, base, ea, rough, seed, a, b) => { for (const q of [1, .4, 0]) { const line = lineOf(way, old, k, base, rough * q, seed); if (!sound(r.p, line, k)) continue; const two = part(r, line, ea, way.e); if (two) return apart(two, a, b) ? { two, way, base } : null; } return null; };
// 剛開始裂：從最緊的地方起頭；那裡裂不成（例如只會撕下一點紙屑）才試次緊的。fits：兩片都夠大
export function open(r, { a, b, T }, rough, seed, fits) { const tried = []; for (const s of starts(r.p, a, b, T)) { if (tried.length > 15) break; if (tried.some(t => Math.hypot(...minus(t, s.at)) < 90)) continue; tried.push(s.at); const w = route(r.p, s.at, s.dir, a, b, T), x = w && build(r, w, [s.at.map(Math.round)], 0, 0, s.e, rough, seed, a, b); if (x && fits(x.two)) return x; } return null; }
// 接著裂：前 k 點已經裂開，從第 k 點照現在的力重新走。走法沒什麼變就回傳原來的，裂不下去回傳 null
export function steer(r, rip, k, { a, b, T }, rough, seed, fits) {
  const { way, two } = rip, base = rip.base ?? k, tip = way.pts[k], dir = way.dirs[k], on = q => (piece(two, q) ? -1 : 1), past = q => dot(minus(q, tip), dir) < 0, same = on(a) === on(b); if (same && past(a) && past(b)) return null;   // 兩手都在已經裂開的同一邊，怎麼拉都扯不到裂口
  if (k >= way.pts.length - 1) return apart(two, a, b) ? rip : null;   // 已經裂到最後一小段，前面就是紙邊，沒有路要重算
  const side = !same || past(b) ? on(b) : past(a) ? -on(a) : undefined;
  for (const torn of [.7, .35]) {   // 裂口已經到指頭旁邊了，先繞開一點；這樣會分錯邊，就貼著指頭走
    const w = route(r.p, tip, dir, a, b, T, side, torn); if (!w) return null; const next = { pts: [...way.pts.slice(0, k), ...w.pts], dirs: [...way.dirs.slice(0, k + 1), ...w.dirs.slice(1)], e: w.e }, off = i => (next.pts[i] && way.pts[i] ? Math.hypot(...minus(next.pts[i], way.pts[i])) : 1e9), last = Math.min(next.pts.length, way.pts.length) - 1;
    if (off(Math.min(k + 8, last)) < 5 && Math.hypot(...minus(next.pts.at(-1), way.pts.at(-1))) < 30 && apart(two, a, b)) return rip; const x = build(r, next, two.line, k, base, two.ends[0], rough, seed, a, b); if (x && fits(x.two)) return x;
  } return null;
}
// 從存檔讀回來的裂口只有線，沒有走法：把毛邊抹平當作走法，之後的起伏從裂到的地方重新開始
export function recall(two) { const l = two.line, n = l.length, pts = l.map((c, i) => { const w = Math.min(4, i, n - 1 - i); let x = 0, y = 0; for (let j = i - w; j <= i + w; j++) { x += l[j][0]; y += l[j][1]; } return [x / (2 * w + 1), y / (2 * w + 1)]; }), dirs = pts.map((c, i) => unit(...minus(pts[Math.min(n - 1, i + 3)], pts[Math.max(0, i - 3)]))); return { way: { pts, dirs, e: two.ends[1] }, base: null }; }
