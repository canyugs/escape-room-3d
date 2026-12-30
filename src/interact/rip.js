// 撕到一半的紙：裂口從哪裡開始、往哪裡走、裂到這裡時兩邊各是什麼樣子。這裡只有幾何，手勢見 hands.js，紙片見 scraps.js。
// 裂口是一條從紙邊到紙邊的線：裂到的那一段已經定了，後面是「照現在這樣拉會往哪裡走」，由 stress.js 依兩手的力重算。還沒裂到的那一段看不見，畫面只看已經裂開的部分。
import * as S from './sheet.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const unit = (x, y) => { const d = Math.hypot(x, y) || 1; return [x / d, y / d]; };
// 多邊形邊上離這一點最近的地方：回傳 [那一點, 多遠]
export const nearest = (p, [x, y]) => { let best = null, far = 1e9; for (let i = 0, n = p.length; i < n; i += 2) { const j = (i + 2) % n, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], t = clamp(((x - p[i]) * dx + (y - p[i + 1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), q = [p[i] + dx * t, p[i + 1] + dy * t], d = Math.hypot(q[0] - x, q[1] - y); if (d < far) { far = d; best = q; } } return [best, far]; };
// 一點在裂口旁邊的哪裡：沿著線走了多遠、離線多遠（公尺，紙的平面座標）
const measure = l => { const n = l.length - 1, X = new Float64Array(n), Y = X.slice(), A = X.slice(), B = X.slice(), N = X.slice(), S = X.slice(); let sum = 0; for (let i = 0; i < n; i++) { X[i] = l[i][0]; Y[i] = l[i][1]; A[i] = l[i + 1][0] - X[i]; B[i] = l[i + 1][1] - Y[i]; N[i] = Math.sqrt(A[i] * A[i] + B[i] * B[i]); S[i] = sum; sum += N[i]; } return (u, v) => { let best = 1e9, a = 0; for (let i = 0; i < n; i++) { const x = u - X[i], y = v - Y[i], q = N[i] * N[i] || 1; let t = (x * A[i] + y * B[i]) / q; t = t < 0 ? 0 : t > 1 ? 1 : t; const p = x - A[i] * t, r = y - B[i] * t, d = p * p + r * r; if (d < best) { best = d; a = S[i] + N[i] * t; } } return [a, best < 1e-14 ? 0 : Math.sqrt(best)]; }; }, along = (l, u, v) => measure(l)(u, v);   // 重切網格時幾千個點都要量，各段先算好才快
// two：照同一條線分好的兩片（sheet.js 的 part）。way、base：線怎麼走出來的（stress.js）。open：裂了多長（公尺）；move：被拉的是哪一片；gape：張開多少（弧度）；tight：繃多緊；hold：兩手現在捏在哪裡
export function begin({ two, way, base }, F, was) { const l = two.line.map(([x, y]) => [(y * F.c - x * F.s - F.y) * S.U, (x * F.c + y * F.s - F.x) * S.U]), run = [0]; for (let i = 1; i < l.length; i++) run.push(run[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]));
  return { move: 1, gape: REST, tight: 0, hold: null, open: 0, ...was, two, way, base, l, run, len: run.at(-1), dirs: way.dirs.map(([x, y]) => [y * F.c - x * F.s, x * F.c + y * F.s]) }; }
// 裂到第幾點了：這一點以前（含）都不能再變
export const reached = ({ run, open }) => { let i = run.findIndex(d => d >= open); return i < 0 ? run.length - 1 : i; };
export const REST = .07;   // 放手之後裂口還張開這麼一點
// 兩片各自切格子，合成一個網格：裂開的地方才分得開。實心的排前面，毛邊的纖維排後面
export function join(rip, F, seed, fibre) {
  const M = rip.two.map((s, i) => S.build(s, F, seed + i * 7, fibre, 2)), solid = M[0].solid + M[1].solid, pts = [], src = [], side = [], idx = [], base = []; M.forEach((m, i) => { base.push([pts.length, 0]); for (let k = 0; k < m.solid; k++) { pts.push(m.pts[k]); src.push(m.src[k]); side.push(i); } }); M.forEach((m, i) => { base[i][1] = pts.length - m.solid; for (let k = m.solid; k < m.pts.length; k++) { pts.push(m.pts[k]); side.push(i); } });
  for (const part of [0, 1]) M.forEach((m, i) => { for (let k = part ? m.tris : 0; k < (part ? m.idx.length : m.tris); k++) { const v = m.idx[k]; idx.push(v + base[i][v < m.solid ? 0 : 1]); } });
  const far = measure(rip.l), at = pts.map(([u, v]) => far(u, v)), seen = new Map(), pairs = []; for (let i = 0; i < solid; i++) if (at[i][1] < 1e-6) { at[i][1] = 0; const k = pts[i].map(x => Math.round(x * 1e6)).join(), j = seen.get(k); if (j === undefined) seen.set(k, i); else if (side[j] !== side[i]) pairs.push([j, i]); }
  const hair = []; for (let i = solid; i < pts.length; i += 3) if (at[i][1] < 1e-6 && at[i + 1][1] < 1e-6) hair.push(i);   // 長在這條裂口上的纖維；還沒裂到的先收著
  return { pts, src, idx, solid, tris: M[0].tris + M[1].tris, side, at, pairs, hair };
}
// 裂口尖端在哪裡、朝哪個方向 e、往被拉的那一片是哪一邊 n
const tipOf = rip => { const { l, run, open, dirs, move } = rip, i = Math.max(1, reached(rip)), t = clamp((open - run[i - 1]) / (run[i] - run[i - 1] || 1), 0, 1), mix = m => [0, 1].map(k => m[i - 1][k] + (m[i][k] - m[i - 1][k]) * t), e = unit(...mix(dirs)), s = move ? -1 : 1; return { at: mix(l), e, n: [e[1] * s, -e[0] * s] }; };
// 被拉的那一片繞著裂口的尖端轉開：離裂開的邊越近轉越多，還連著的地方一點都不動，中間擠出來的紙往上拱。尖端前面只看它現在朝哪裡，不看之後會往哪裡裂
const weight = (rip, { at, e, n }, a, h, u, v, mine) => { const c = rip.open; let near, off; if (a < c) { if (!mine) return 0; near = Math.hypot(h, c - a); off = h; } else { const x = (u - at[0]) * e[0] + (v - at[1]) * e[1], y = (u - at[0]) * n[0] + (v - at[1]) * n[1], r = Math.hypot(x, y); if (y <= 0) return 0; [near, off] = x < 0 ? [r, y] : [y, r]; } const w = near + off > 1e-9 ? near / (near + off) : 0; return w * w * (3 - 2 * w); };
const sway = (tip, turn, k, u, v) => { const t = turn * k, x = u - tip.at[0], z = v - tip.at[1], r = Math.hypot(x, z), g = Math.abs(turn); return [tip.at[0] + x * Math.cos(t) - z * Math.sin(t), g * r * (.3 * k + .13 * Math.sin(k * Math.PI * 2)), tip.at[1] + x * Math.sin(t) + z * Math.cos(t)]; };
// 被拉的那一片現在繞著哪一點、轉了多少。尖端後面的紙要往它自己那一邊張開
const turned = rip => { const tip = tipOf(rip), { e, n } = tip; return [tip, (e[1] * n[0] - e[0] * n[1] >= 0 ? 1 : -1) * rip.gape * Math.min(1, rip.open / rip.len * 5)]; };
export const swing = rip => { const [tip, turn] = turned(rip); return [tip.at, turn]; };
// 把攤平的紙（out 已經是攤平的樣子）改成裂到一半的樣子
export function spread(out, M, rip) {
  if (rip.open <= 0) return; const [tip, turn] = turned(rip), { at, side } = M; for (let i = 0; i < M.pts.length; i++) { const [a, h] = at[i], j = i * 3, edge = a < rip.open ? Math.exp(-h / .007) * Math.min(1, (rip.open - a) / .02) : 0; const k = weight(rip, tip, a, h, M.pts[i][0], M.pts[i][1], side[i] === rip.move); if (k) { const q = sway(tip, turn, k, out[j], out[j + 2]); out[j] = q[0]; out[j + 1] += q[1]; out[j + 2] = q[2]; } out[j + 1] += edge * (side[i] ? .0012 : .0022) * Math.min(1, rip.gape * 6); }
}
export function tuck(out, M, rip) { for (const i of M.hair) if (Math.max(M.at[i][0], M.at[i + 1][0]) > rip.open) for (let k = 0; k < 3; k++) out[i * 3 + 6 + k] = out[i * 3 + 3 + k] = out[i * 3 + k]; }
// 接縫還沒裂開的地方，兩邊的法線要一樣，不然會先看到一條線
export function weld(normal, M, rip) { const n = normal.array; for (const [i, j] of M.pairs) if (M.at[i][0] >= rip.open) { let l = 0; const s = [0, 1, 2].map(k => n[i * 3 + k] + n[j * 3 + k]); l = Math.hypot(...s) || 1; for (let k = 0; k < 3; k++) n[i * 3 + k] = n[j * 3 + k] = s[k] / l; } }
// 兩手之間繃緊的皺紋，沿著拉的方向。hold：兩手捏住的點（紙的平面座標）
export function strain(out, M, [a, b], k) { const [x, y] = unit(b[0] - a[0], b[1] - a[1]), d = Math.hypot(b[0] - a[0], b[1] - a[1]), wide = clamp(d * .22, .004, .03), wave = clamp(d * .13, .004, .017); for (let i = 0; i < M.pts.length; i++) { const [u, v] = M.pts[i], s = (u - a[0]) * x + (v - a[1]) * y, q = (v - a[1]) * x - (u - a[0]) * y, t = clamp(s / d, 0, 1), over = Math.max(0, -s, s - d) / wide; out[i * 3 + 1] += k * wave * .12 * Math.cos(q / wave * Math.PI * 2) * Math.exp(-((q / wide) ** 2) - over * over) * (.35 + .65 * Math.sin(t * Math.PI)); } }
// 手捏住的地方：指頭底下凹一點，周圍擠出幾道往外散的皺紋
export function pinch(out, M, { at, k }) { for (let i = 0; i < M.pts.length; i++) for (const [u, v] of at) { const x = M.pts[i][0] - u, y = M.pts[i][1] - v, d = Math.hypot(x, y); if (d < .06) out[i * 3 + 1] += k * (-.004 * Math.exp(-((d / .009) ** 2)) + .0034 * Math.cos(Math.atan2(y, x) * 5 + u * 90) * Math.min(1, d / .012) * Math.exp(-((d / .026) ** 2))); } }
// 紙上的一點現在在哪裡（固定點的標記要跟著走）；piece 是它在哪一片
export const place = (rip, u, v, piece) => { if (!rip || rip.open <= 0) return [u, .002, v]; const [tip, turn] = turned(rip), q = sway(tip, turn, weight(rip, tip, ...along(rip.l, u, v), u, v, piece === rip.move), u, v); return [q[0], q[1] + .002, q[2]]; };
// 拉了 far 這麼遠，被拉的那一片該轉開多少，捏住的點才大約跟著手
export const gapeFor = (rip, u, v, far) => { const tip = tipOf(rip), k = weight(rip, tip, ...along(rip.l, u, v), u, v, true); return clamp(far / (Math.hypot(u - tip.at[0], v - tip.at[1]) * Math.max(.35, k) + .01), REST, .6); };
