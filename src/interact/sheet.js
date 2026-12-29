// 紙片的形狀：撕開、攤平、捲起、揉皺。這裡只有幾何，不管物理和手（見 scraps.js）。
// 紙片是一個多邊形，座標是它在原本那張紙上的位置，單位 0.1 公釐、一律整數：撕開的兩邊共用同一條毛邊，面積加起來就是原來的，畫也留在原處。
import { ShapeUtils, Vector2 } from 'three';
export const U = 1e-4;   // 一格是幾公尺
export const area = p => { let a = 0; for (let i = 0, n = p.length; i < n; i += 2) { const j = (i + 2) % n; a += p[i] * p[j + 1] - p[j] * p[i + 1]; } return a / 2 * U * U; };   // 平方公尺；逆時針是正的
export const rnd = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
export const inside = (p, x, y) => { let on = false; for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) if (p[i + 1] > y !== p[j + 1] > y && x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) on = !on; return on; };
// 兩條線段的交點：回傳各自走到幾分之幾
const cross = (ax, ay, bx, by, cx, cy, dx, dy) => { const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx); if (Math.abs(d) < 1e-9) return null; const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d, s = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d; return t >= 0 && t <= 1 && s >= 0 && s <= 1 ? [t, s] : null; };
const length = l => { let d = 0; for (let i = 1; i < l.length; i++) d += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); return d; };
// 沿著一條線每隔 step 取一點（頭尾都留著）
const resample = (l, step) => { const all = length(l), n = Math.max(1, Math.round(all / step)), out = [l[0]]; let k = 1, done = 0; for (let i = 1; i < n; i++) { const want = all * i / n; for (;;) { const [a, b] = [l[k - 1], l[k]], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (done + d >= want || k === l.length - 1) { const t = d ? Math.min(1, (want - done) / d) : 0; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); break; } done += d; k++; } } out.push(l.at(-1)); return out; };

// 沿著 path 撕開。path 是裂口的線（原紙座標），兩頭沒碰到邊就順著方向延伸出去；rough 是毛邊多毛。
// 回傳兩片 [{p, torn}, {p, torn}]，第一片在線的左邊；線沒有真的穿過這片紙就回傳 null
export function split({ p, torn }, path, rough, seed) {
  const n = p.length / 2, r = rnd(seed % 2147483646 + 1), far = 6000, l = path.map(a => [...a]);
  const extend = (a, b) => { const d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + (a[0] - b[0]) / d * far, a[1] + (a[1] - b[1]) / d * far]; };
  if (length(l) < 1) return null; const near = l.find(a => Math.hypot(a[0] - l[0][0], a[1] - l[0][1]) > 60) || l.at(-1), back = l.findLast(a => Math.hypot(a[0] - l.at(-1)[0], a[1] - l.at(-1)[1]) > 60) || l[0]; l.unshift(extend(l[0], near)); l.push(extend(l.at(-1), back));
  const hits = []; for (let i = 1; i < l.length; i++) for (let e = 0; e < n; e++) { const j = (e + 1) % n, h = cross(...l[i - 1], ...l[i], p[e * 2], p[e * 2 + 1], p[j * 2], p[j * 2 + 1]); if (h) hits.push({ at: i - 1 + h[0], e, s: h[1], x: l[i - 1][0] + (l[i][0] - l[i - 1][0]) * h[0], y: l[i - 1][1] + (l[i][1] - l[i - 1][1]) * h[0] }); }
  hits.sort((a, b) => a.at - b.at); let best = null; for (let k = 1; k < hits.length; k++) { const a = hits[k - 1], b = hits[k], line = [[a.x, a.y], ...l.slice(Math.floor(a.at) + 1, Math.floor(b.at) + 1), [b.x, b.y]], d = length(line), m = resample(line, d / 2 + .1)[1]; if (d > 100 && inside(p, m[0], m[1]) && (!best || d > best.d)) best = { a, b, line, d }; }
  if (!best) return null; const { a, b, d } = best;
  // 毛邊：慢慢偏移的大彎加上細碎的抖動，靠近紙邊時收回來，兩邊才接得上
  const fits = q => { for (let i = 1; i < q.length; i++) { if (i < q.length - 1 && !inside(p, ...q[i])) return false; for (let e = 0; e < n; e++) { const j = (e + 1) % n, h = cross(...q[i - 1], ...q[i], p[e * 2], p[e * 2 + 1], p[j * 2], p[j * 2 + 1]); if (h && !(i === 1 && h[0] < .06) && !(i === q.length - 1 && h[0] > .94)) return false; } for (let k = 1; k < i - 1; k++) if (cross(...q[i - 1], ...q[i], ...q[k - 1], ...q[k])) return false; } return true; };
  let cut = null; for (const [line, k] of [[best.line, 1], [best.line, .4], [best.line, 0], [[best.line[0], best.line.at(-1)], .4], [[best.line[0], best.line.at(-1)], 0]]) { const q = resample(line, 24); let drift = 0; for (let i = 1; i < q.length - 1; i++) { const [x0, y0] = q[i - 1], [x1, y1] = q[i + 1], t = Math.hypot(x1 - x0, y1 - y0) || 1, edge = Math.min(1, i / 6, (q.length - 1 - i) / 6); drift = drift * .93 + (r() - .5) * 5; const o = k * rough * edge * (drift + (r() - .5) * 11); q[i] = [q[i][0] - (y1 - y0) / t * o, q[i][1] + (x1 - x0) / t * o]; } const z = q.map(c => c.map(Math.round)).filter((c, i, s) => !i || c[0] !== s[i - 1][0] || c[1] !== s[i - 1][1]); if (z.length > 1 && fits(z)) { cut = z; break; } }
  if (!cut) return null;
  return part({ p, torn }, cut, a.e, b.e);
}

// 照一條已經定好的線分成兩片：line 是整數點，頭尾落在第 ea、eb 條邊上。撕到一半的裂口存的就是這條線，撕到底才會跟看到的一模一樣
export function part({ p, torn }, line, ea, eb) {
  const n = p.length / 2, on = (e, [x, y]) => { const j = (e + 1) % n, dx = p[j * 2] - p[e * 2], dy = p[j * 2 + 1] - p[e * 2 + 1]; return ((x - p[e * 2]) * dx + (y - p[e * 2 + 1]) * dy) / (dx * dx + dy * dy || 1); }, a = { e: ea, s: on(ea, line[0]) }, b = { e: eb, s: on(eb, line.at(-1)) };
  // 把兩個端點插進輪廓，再各走半圈
  const v = [], f = []; for (let e = 0; e < n; e++) { v.push([p[e * 2], p[e * 2 + 1]]); f.push(+!!torn[e]); for (const h of [a, b].filter(h => h.e === e).sort((x, y) => x.s - y.s)) { v.push(h === a ? line[0] : line.at(-1)); f.push(+!!torn[e]); if (h === a) a.i = v.length - 1; else b.i = v.length - 1; } }
  const side = (from, to, line) => { const q = [], t = []; for (let i = from; i !== to; i = (i + 1) % v.length) { q.push(v[i]); t.push(f[i]); } for (let i = 0; i < line.length - 1; i++) { q.push(line[i]); t.push(1); } const P = [], F = []; q.forEach((c, i) => { const next = q[(i + 1) % q.length]; if (c[0] === next[0] && c[1] === next[1]) return; P.push(...c); F.push(t[i]); }); return { p: P, torn: F }; };
  const out = [side(b.i, a.i, line), side(a.i, b.i, [...line].reverse())]; return out.every(o => o.p.length >= 6 && area(o.p) > 0) ? Object.assign(out, { line, ends: [ea, eb] }) : null;
}

// 這片紙擺成最省空間的樣子：turn 是長邊在原紙上的方向，中心、半長 L、半寬 W（公尺）。捲的時候沿著長邊捲成一根
export function frame(p) { let best = null; for (let d = 0; d < 180; d += 3) { const a = d * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < p.length; i += 2) { const x = p[i] * c + p[i + 1] * s, y = p[i + 1] * c - p[i] * s; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const w = x1 - x0, h = y1 - y0; if (w >= h - 1 && (!best || w * h < best.k * .995)) best = { k: w * h, a, c, s, x: (x0 + x1) / 2, y: (y0 + y1) / 2, L: w / 2 * U, W: h / 2 * U }; } if (best.a > Math.PI / 2 + .01) { best.a -= Math.PI; for (const k of ['c', 's', 'x', 'y']) best[k] *= -1; } return best; }

// 切成一格一格的三角形，才彎得動。每一點記 u（捲的方向）、v（長邊方向）、和原紙上的位置；毛邊的纖維接在後面，屬於撕開的地方
export function build({ p, torn }, F, seed, fibre, fine = 1) {
  const local = (x, y) => [(x * F.c + y * F.s - F.x) * U, (y * F.c - x * F.s - F.y) * U], P = []; for (let i = 0; i < p.length; i += 2) P.push(local(p[i], p[i + 1])); // [v, u]
  const half = (q, k, at, sign) => { const out = []; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], da = (a[k] - at) * sign, db = (b[k] - at) * sign; if (da >= 0) out.push(a); if (da * db < 0) { const t = da / (da - db), c = [0, 0]; c[k] = at; c[1 - k] = a[1 - k] + (b[1 - k] - a[1 - k]) * t; out.push(c); } } return out; };
  const pts = [], src = [], idx = [], ids = new Map(), id = (v, u) => { const k = Math.round(v * 1e6) * 4e6 + Math.round(u * 1e6); let i = ids.get(k); if (i === undefined) { ids.set(k, i = pts.length); pts.push([u, v]); src.push([(v / U + F.x) * F.c - (u / U + F.y) * F.s, (v / U + F.x) * F.s + (u / U + F.y) * F.c]); } return i; };
  const nu = Math.max(2, Math.min(50, Math.ceil(F.W * 2 / .0044))), nv = Math.max(2, Math.min(16 * fine, Math.ceil(F.L * 2 * fine / .019)));
  for (let i = 0; i < nu; i++) { const a = -F.W + F.W * 2 * i / nu, b = -F.W + F.W * 2 * (i + 1) / nu; let s = P; if (i) s = half(s, 1, a, 1); if (i < nu - 1) s = half(s, 1, b, -1); if (s.length < 3) continue;
    for (let j = 0; j < nv; j++) { const c = -F.L + F.L * 2 * j / nv, d = -F.L + F.L * 2 * (j + 1) / nv; let q = s; if (j) q = half(q, 0, c, 1); if (j < nv - 1) q = half(q, 0, d, -1); q = q.filter((x, k) => { const y = q[(k + 1) % q.length]; return Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) > 1e-7; }); if (q.length < 3) continue; const at = q.map(x => id(...x)); for (const t of ShapeUtils.triangulateShape(q.map(x => new Vector2(...x)), [])) { const [e, f, g] = t.map(k => q[k]), w = (f[0] - e[0]) * (g[1] - e[1]) - (f[1] - e[1]) * (g[0] - e[0]); if (Math.abs(w) < 1e-12) continue; idx.push(at[t[0]], at[t[w > 0 ? 1 : 2]], at[t[w > 0 ? 2 : 1]]); } } }
  const solid = pts.length, tris = idx.length; for (let i = 0; i < P.length; i++) if (torn[i]) { const a = P[i], b = P[(i + 1) % P.length], r = rnd(Math.abs(p[i * 2] * 7919 + p[i * 2 + 1] * 104729 + seed * 31) % 2147483646 + 1) /* 每一段毛邊自己抽，別的地方變了，這裡的纖維也不會跟著換 */, d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < 1e-5) continue; const x = (b[0] - a[0]) / d, y = (b[1] - a[1]) / d, n = Math.max(1, Math.round(d / .0009)); for (let k = 0; k < n; k++) { const s = d * k / n, e = d * (k + 1.25) / n, h = fibre * (.3 + r() * r() * 1.5), m = (s + e) / 2 + (r() - .5) * fibre * 1.4, at = pts.length; for (const [v, u] of [[a[0] + x * s, a[1] + y * s], [a[0] + x * e, a[1] + y * e], [a[0] + x * m + y * h, a[1] + y * m - x * h]]) pts.push([u, v]); idx.push(at, at + 2, at + 1); } }
  return { pts, src, idx, solid, tris };
}

// 每一種樣子都是「紙上的一點在空間裡的哪裡」。長邊沿著 z，正面朝 +y（捲起來和揉成團時正面朝外）
const spiral = (s, r0, t) => { const r = Math.sqrt(r0 * r0 + Math.max(0, s) * t / Math.PI); return [r, (r - r0) * 2 * Math.PI / t]; };
export const radius = (W, r0, t) => spiral(W * 2, r0, t)[0];   // 捲完有多粗
export function lay(out, M, F, { bu = 0, bv = 0, twist = 0, worn = 0, seed = 0 }) {   // 攤開：兩個方向各彎一點、扭一點；揉過、捲過的留下皺痕
  const { pts } = M, a = seed % 7; for (let i = 0; i < pts.length; i++) { const [u, v] = pts[i]; let y = bu * u * u + bv * v * v + twist * u * v; if (worn) y += worn * .0016 * (Math.sin(u * 190 + a + Math.sin(v * 83 + a) * 2) + .8 * Math.sin(v * 147 - u * 60 + a * 2) + .5 * Math.sin(u * 310 + v * 260)); out[i * 3] = u; out[i * 3 + 1] = y; out[i * 3 + 2] = v; } }
export function roll(out, M, F, { r0, t, q = 1, bend = [0, 0], kink = 0, at = 0 }) {   // 捲到 q：前面 q 那一段已經捲起來，後面還是平的
  const { pts } = M, w = F.W * 2, done = w * q, [R, phi] = spiral(done, r0, t), x0 = -F.W + done, mid = x0 * q, c = Math.cos(kink), s = Math.sin(kink); for (let i = 0; i < pts.length; i++) { const [u, v] = pts[i], g = u + F.W; let x, y, z = v; if (g < done) { const [rr, ph] = spiral(g, r0, t), a = phi - ph; x = x0 - rr * Math.sin(a); y = rr * Math.cos(a) - R; z += (g - F.W) * .05 * q; } else { x = u; y = 0; } x -= mid; y += R * q; x += bend[0] * z * z / 2; y += bend[1] * z * z / 2; if (kink && z > at) { const d = z - at; z = at + d * c; y -= d * s; } out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z; } }
export function ball(out, M, F, R, seed) {   // 揉成團：把紙片包成一顆球再擠皺，每一條橫排都繞滿一圈，什麼形狀都包得起來
  const { pts } = M, rows = 24, lo = new Array(rows).fill(1e9), hi = new Array(rows).fill(-1e9), at = v => Math.max(0, Math.min(rows - 1, Math.floor((v / F.L + 1) / 2 * rows))), h = rnd(seed % 2147483646 + 7), k = Array.from({ length: 9 }, () => h() * 6.3); for (const [u, v] of pts) { const j = at(v); lo[j] = Math.min(lo[j], u); hi[j] = Math.max(hi[j], u); }
  for (let i = 0; i < pts.length; i++) { const [u, v] = pts[i], j = at(v), y = Math.max(-1, Math.min(1, v / F.L)), a = (hi[j] > lo[j] ? (u - lo[j]) / (hi[j] - lo[j]) : .5) * 6.7, w = Math.sqrt(1 - y * y), d = [Math.cos(a) * w, y, Math.sin(a) * w], f = (x, n) => Math.abs(Math.sin(d[0] * x + k[n] + 1.7 * Math.sin(d[1] * x * .8 + k[n + 1])) + Math.sin(d[2] * x + k[n + 2])) / 2, r = R * (1.02 - .2 * f(3.1, 0) - .13 * f(6.7, 3) - .05 * f(13, 6)); out[i * 3] = d[0] * r; out[i * 3 + 1] = d[1] * r; out[i * 3 + 2] = d[2] * r; } }
