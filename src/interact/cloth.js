// 一張面紙：9×9 個點的布。空氣阻力逐個三角形算，正面大、側面小，所以會飄、會斜、會翻。單位是公尺與秒。
import { cellOf } from './surfaces.js';
export const N = 9, SIZE = .2, STEP = 1 / 60; const C = N * N, L = SIZE / (N - 1), PASS = 6, THICK = .0016, AIR = 5.1, SKIM = 1.2;
const links = [], tris = []; for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { const a = k * N + i, add = (di, dk, w) => { if (i + di >= 0 && i + di < N && k + dk < N) links.push([a, a + dk * N + di, Math.hypot(di, dk) * L, w]); }; add(1, 0, 1); add(0, 1, 1); add(1, 1, .5); add(-1, 1, .5); if (i < N - 1 && k < N - 1) (i + k) % 2 ? tris.push(a, a + N, a + 1, a + 1, a + N, a + N + 1) : tris.push(a, a + N, a + N + 1, a, a + N + 1, a + 1); }
const NEAR = links.length; for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) for (const [x, y, w] of [[2, 0, .1], [0, 2, .1], [4, 0, .3], [0, 4, .3], [3, 3, .3], [-3, 3, .3]]) if (i + x >= 0 && i + x < N && k + y < N) links.push([k * N + i, (k + y) * N + i + x, Math.hypot(x, y) * L, w]); // 後半段是撐開紙面的力，只擋縮短，不用每輪都算
const LA = Uint16Array.from(links, l => l[0]), LB = Uint16Array.from(links, l => l[1]), LR = Float32Array.from(links, l => l[2]), LW = Float32Array.from(links, l => l[3]), TR = Uint16Array.from(tris), was = new Float32Array(C * 3), OUT = [0, 0, 0];
// 面紙軟，落地後不會貼平：每張各有自己的皺摺，某些點停得高一點
const puff = (i, k, s) => { const a = Math.sin(i * .95 + k * .35 + s) * Math.cos(k * .8 - i * .25 + s * 1.7); return THICK + .014 * Math.max(0, a) ** 1.5; };
export const cloth = () => { const seed = Math.random() * 99; return { p: new Float32Array(C * 3), v: new Float32Array(C * 3), pins: new Map(), touch: 0, quiet: 0, age: 0, seed, puff: Float32Array.from({ length: C }, (_, n) => puff(n % N, n / N | 0, seed)) }; };
// 走一步。pins：被捏住的點 → 位置；ghost：還在盒子裡，先不碰撞
export function step(c, field, ghost) {
  const { p, v } = c, h = STEP; c.age += h; let mx = 0, my = 0, mz = 0, sx = 0, sy = 0, sz = 0; for (let i = 0; i < C * 3; i += 3) { v[i + 1] -= 9.8 * h; mx += p[i]; my += p[i + 1]; mz += p[i + 2]; sx += v[i]; sy += v[i + 1]; sz += v[i + 2]; } mx /= C; my /= C; mz /= C; const sp = Math.hypot(sx, sy, sz) || 1; sx /= sp; sy /= sp; sz /= sp;
  const gx = Math.sin(c.age * .9 + c.seed) * .2, gz = Math.cos(c.age * .7 + c.seed * 2) * .2; // 房間裡一點點氣流，每張不一樣
  for (let t = 0; t < TR.length; t += 3) {
    const a = TR[t] * 3, b = TR[t + 1] * 3, d = TR[t + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], wx = p[d] - p[a], wy = p[d + 1] - p[a + 1], wz = p[d + 2] - p[a + 2]; let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz); if (l < 1e-9) continue; nx /= l; ny /= l; nz /= l;
    const vx = (v[a] + v[b] + v[d]) / 3 - gx, vy = (v[a + 1] + v[b + 1] + v[d + 1]) / 3, vz = (v[a + 2] + v[b + 2] + v[d + 2]) / 3 - gz, vn = vx * nx + vy * ny + vz * nz, area = l / (L * L);
    const V = Math.hypot(vx, vy, vz) || 1e-6, lead = 1 + 15 * (1 - Math.abs(vn) / V) * ((p[a] - mx) * sx + (p[a + 1] - my) * sy + (p[a + 2] - mz) * sz), k = Math.min(.12, AIR * area * Math.max(.3, lead) * V * h) * vn, s = Math.min(.1, SKIM * area * V * h); // 薄板：斜切時迎風那一側受力較大，所以會擺、會翻。平放約每秒 0.55 公尺，側著約 1.2
    for (const i of [a, b, d]) { v[i] -= k * nx + s * vx; v[i + 1] -= k * ny + s * vy; v[i + 2] -= k * nz + s * vz; }
  }
  was.set(p); for (let i = 0; i < C * 3; i++) p[i] += Math.max(-6, Math.min(6, v[i])) * h; const limp = c.touch ? .15 : 1;
  for (let n = 0; n < PASS; n++) { for (const [i, q] of c.pins) { p[i * 3] = q.x; p[i * 3 + 1] = q.y; p[i * 3 + 2] = q.z; } for (let j = 0, e = n % 2 ? NEAR : LA.length; j < e; j++) { const a = LA[j] * 3, b = LB[j] * 3, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6, w = LW[j], bend = j >= NEAR; if (bend && d > LR[j]) continue; const f = (d - LR[j]) / d * .5 * (bend ? w * limp * 2 : w), fx = x * f, fy = y * f, fz = z * f; p[a] += fx; p[a + 1] += fy; p[a + 2] += fz; p[b] -= fx; p[b + 1] -= fy; p[b + 2] -= fz; } }
  for (const [i, q] of c.pins) { p[i * 3] = q.x; p[i * 3 + 1] = q.y; p[i * 3 + 2] = q.z; }
  let hit = 0, stuck = 0, fast = 0; for (let i = 0; i < C * 3; i += 3) {
    let grip = 1; if (!ghost) { const lift = c.puff[i / 3]; p[i] = Math.max(-1.72, Math.min(1.72, p[i])); p[i + 2] = Math.max(-2.12, Math.min(2.12, p[i + 2])); let e = cellOf(p[i], p[i + 2]); if (field.peak(e) > p[i + 1] - lift) {
      if (field.inside(e, p[i + 1]) && field.top(e, was[i + 1], p[i + 1] - lift) < -8) { const o = cellOf(was[i], was[i + 2]); if (o !== e && !field.inside(o, was[i + 1])) { p[i] = was[i]; p[i + 2] = was[i + 2]; e = o; } }
      const t = field.top(e, was[i + 1], p[i + 1] - lift); if (t > -8) { p[i + 1] = Math.max(p[i + 1], Math.min(t + lift, was[i + 1] + .0016)); if (p[i + 1] < t + THICK) p[i + 1] = t + THICK; hit++; grip = .2; }
      if (field.inside(e, p[i + 1])) { if (!field.inside(cellOf(was[i], was[i + 2]), was[i + 1])) { for (let j = 0; j < 3; j++) p[i + j] = was[i + j]; hit++; grip = .2; } else { const d = field.exit(p[i], p[i + 1], p[i + 2], OUT); if (d) { const f = Math.min(1, .003 / d); for (let j = 0; j < 3; j++) { p[i + j] += OUT[j] * f; was[i + j] += OUT[j] * f; } stuck++; hit++; grip = .2; } } } } } // 上一格還在外面，就不准進去（從枕頭、被子突出的下緣往上鑽也一樣）；已經在裡面的，每格 3 公釐從最近的出口推出來

    for (let j = 0; j < 3; j++) v[i + j] = (p[i + j] - was[i + j]) / h * grip * .998; fast = Math.max(fast, Math.abs(v[i]) + Math.abs(v[i + 1]) + Math.abs(v[i + 2]));
  }
  if (hit) c.touch += h; c.quiet = hit > 4 && !stuck && fast < .12 ? c.quiet + h : 0; return hit && (c.quiet > .35 || c.touch > 5) || c.age > 20; // true：可以定住了
}
// 9×9 補成 17×17 再畫，近看邊緣才圓滑。out 是以 o 為原點的座標
export const M = N * 2 - 1; const mid = (a, b, c, d) => (9 * (b + c) - a - d) / 16;
export function skin(p, out, ox, oy, oz) {
  const o = [ox, oy, oz], g = (i, k, j) => out[((k * 2) * M + i * 2) * 3 + j]; for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) out[(k * 2 * M + i * 2) * 3 + j] = p[(k * N + i) * 3 + j] - o[j];
  for (let k = 0; k < N; k++) for (let i = 0; i < N - 1; i++) for (let j = 0; j < 3; j++) { const b = g(i, k, j), c = g(i + 1, k, j); out[(k * 2 * M + i * 2 + 1) * 3 + j] = mid(i ? g(i - 1, k, j) : 2 * b - c, b, c, i < N - 2 ? g(i + 2, k, j) : 2 * c - b); }
  for (let k = 0; k < N - 1; k++) for (let i = 0; i < M; i++) for (let j = 0; j < 3; j++) { const q = r => out[(r * 2 * M + i) * 3 + j], b = q(k), c = q(k + 1); out[((k * 2 + 1) * M + i) * 3 + j] = mid(k ? q(k - 1) : 2 * b - c, b, c, k < N - 2 ? q(k + 2) : 2 * c - b); }
}
