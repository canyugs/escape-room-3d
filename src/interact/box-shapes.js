// 盒子的模型本來是實心的一塊。這裡從原本的外皮切開、補上內側、盒底和切口：外面看到的每一面（貼圖、烘好的光）都沒動，關著時跟原來一樣。
// 切過的面都補滿，壁是真的有厚度；補出來的面跟原本的外皮在同一個網格裡，不多一次繪製。
import * as T from 'three';
const V = T.Vector3, KEYS = ['position', 'normal', 'uv', 'uv1'], SIZE = { position: 3, normal: 3, uv: 2, uv1: 2 };
// 一個頂點是一串數字：位置 3、法線 3、uv 2、uv1 2
export const read = g => { const n = g.index ? g.index.count : g.attributes.position.count, l = []; for (let i = 0; i < n; i++) { const k = g.index ? g.index.getX(i) : i, v = []; for (const a of KEYS) for (let j = 0; j < SIZE[a]; j++) v.push(g.attributes[a] ? g.attributes[a].array[k * SIZE[a] + j] : 0); l.push(v); } return Array.from({ length: n / 3 }, (_, i) => l.slice(i * 3, i * 3 + 3)); };
export const build = tris => { const g = new T.BufferGeometry(), l = tris.flat(); let at = 0; for (const a of KEYS) { const s = SIZE[a], o = at; g.setAttribute(a, new T.BufferAttribute(new Float32Array(l.flatMap(v => v.slice(o, o + s))), s)); at += s; } return g; };
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
// 留下 ax 軸上小於（side -1）或大於（side 1）at 的部分；edge：切口的線段
export const cut = (tris, ax, at, side) => { const kept = [], edge = [], in_ = v => (v[ax] - at) * side; for (const t of tris) { const d = t.map(in_).map(x => (Math.abs(x) < 1e-6 ? 0 : x)); if (d.every(x => x <= 0)) continue; const p = [], c = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if (d[i] >= 0) { p.push(t[i]); if (!d[i]) c.push(t[i]); } if (d[i] * d[j] < 0) { const e = mix(t[i], t[j], d[i] / (d[i] - d[j])); p.push(e); c.push(e); } } for (let i = 2; i < p.length; i++) kept.push([p[0], p[i - 1], p[i]]); if (c.length === 2 && Math.hypot(...[0, 1, 2].map(i => c[0][i] - c[1][i])) > 1e-6) edge.push(c); } return { tris: kept, edge }; };
// 補出來的面照位置貼圖，紋路大小跟原本的外皮一樣
const grain = tris => { let best = 0, s = 1; for (const [a, b, c] of tris) { const p = i => new V(...i.slice(0, 3)), u = p(b).sub(p(a)), w = p(c).sub(p(a)), area = u.cross(w).length(), tex = Math.abs((b[6] - a[6]) * (c[7] - a[7]) - (b[7] - a[7]) * (c[6] - a[6])); if (area > best) { best = area; s = Math.sqrt(tex / area); } } return s; };
export const painter = tris => { const s = grain(tris); return (n, ...ps) => { const N = new V(...n).normalize(), k = N.toArray().map(Math.abs), ax = k.indexOf(Math.max(...k)), [i, j] = [[2, 1], [0, 2], [0, 1]][ax], v = p => [p[0], p[1], p[2], N.x, N.y, N.z, p[i] * s, p[j] * s, 0, 0], a = new V().subVectors(new V(...ps[1].slice(0, 3)), new V(...ps[0].slice(0, 3))).cross(new V().subVectors(new V(...ps[2].slice(0, 3)), new V(...ps[0].slice(0, 3)))), l = a.dot(N) < 0 ? [...ps].reverse() : ps, out = []; for (let q = 2; q < l.length; q++) out.push([v(l[0]), v(l[q - 1]), v(l[q])]); return out; }; };
// 切口的一整面補起來（切口是凸的）
export const cap = (face, edge, n) => { if (!edge.length) return []; const c = [0, 1, 2].map(i => edge.reduce((s, [a, b]) => s + a[i] + b[i], 0) / edge.length / 2); return edge.flatMap(([a, b]) => face(n, c, a, b)); };
// 切口往內縮 wall 變成內壁：half 是外皮的半寬、round 是外皮轉角的半徑
const inset = (half, round, wall) => p => { const [cx, cz] = half.map(h => h - round), r = Math.max(round - wall, 1e-4), [x, z] = [Math.abs(p[0]), Math.abs(p[2])], [sx, sz] = [Math.sign(p[0]), Math.sign(p[2])]; if (x > cx + 1e-6 && z > cz + 1e-6) { const l = Math.hypot(x - cx, z - cz); return [sx * (cx + (x - cx) / l * r), p[1], sz * (cz + (z - cz) / l * r)]; } return x - cx > z - cz ? [sx * (cx + r), p[1], sz * Math.min(z, cz)] : [sx * Math.min(x, cx), p[1], sz * (cz + r)]; };
const to = (p, y) => [p[0], y, p[2]];
// 空心的盒身或蓋子。open：開口在哪一頭（1 上、-1 下）；at：從哪裡切；rim：開口補到多高；end：裡面的底在哪裡
export const hollow = (tris, { open, at, rim, end, half, round, wall, skip = () => false }) => { const face = painter(tris), { tris: out, edge } = cut(tris, 1, at, -open), inn = inset(half, round, wall), mid = [0, end, 0];
  for (const [a, b] of edge) { const m = [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2], n = Math.abs(m[0]) / half[0] > Math.abs(m[2]) / half[1] ? [Math.sign(m[0]), 0, 0] : [0, 0, Math.sign(m[2])], d = [b[2] - a[2], 0, a[0] - b[0]], s = Math.sign(d[0] * m[0] + d[2] * m[2]) || 1, N = Math.hypot(d[0], d[2]) > 1e-6 ? d.map(x => x * s) : n, i = inn(a), j = inn(b), back = N.map(x => -x);
    if (Math.abs(rim - at) > 1e-6) out.push(...face(N, a, b, to(b, rim), to(a, rim))); if (!skip(a, b)) out.push(...face([0, open, 0], to(a, rim), to(b, rim), to(j, rim), to(i, rim))); if (Math.hypot(i[0] - j[0], i[2] - j[2]) < 1e-6) continue; out.push(...face(back, to(i, rim), to(j, rim), to(j, end), to(i, end)), ...face([0, open, 0], mid, to(i, end), to(j, end))); }
  return out; };
