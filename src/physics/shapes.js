// Turning a mesh into shapes the engine can use: connected pieces, boxes, cylinders, thin plates, fewer points.
import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
const V = T.Vector3;
export const squared = (p, b) => { const s = b.getSize(new V()), near = Math.min(.004, Math.min(s.x, s.y, s.z) * .12), c = new V(); return S1.every(x => S1.every(y => S1.every(z => { c.set(x, y, z).multiply(s).multiplyScalar(.5).add(b.getCenter(e0)); return p.some(v => v.distanceTo(c) < near); }))); };
export const pillar = (p, b) => { const s = b.getSize(new V()), m = b.getCenter(new V()), R0 = s.x / 2, r = Math.min(.0016, Math.min(s.x, s.y) * .22), side = p.filter(v => Math.abs(v.y - m.y) < s.y / 2 - .0025 || Math.hypot(v.x - m.x, v.z - m.z) > R0 * .97), turn = new Set(side.map(v => Math.round((Math.atan2(v.z - m.z, v.x - m.x) + Math.PI) / Math.PI * 8) % 16));
  return Math.abs(s.x - s.z) < R0 * .03 && turn.size === 16 && side.every(v => Math.abs(Math.hypot(v.x - m.x, v.z - m.z) / R0 - 1) < .03) ? R.ColliderDesc.roundCylinder(s.y / 2 - r, R0 - r, r).setTranslation(m.x, m.y, m.z) : null; };
const around = n => Array.from({ length: n }, (_, i) => { const y = 1 - (i + .5) / n * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; return new V(Math.cos(a) * r, y, Math.sin(a) * r); });
export const S1 = [-1, 1];
const CORNER = S1.flatMap(x => S1.flatMap(y => S1.flatMap(z => [[x, y * .05, z * .05], [x * .05, y, z * .05], [x * .05, y * .05, z]].map(a => new V(...a))))), DIRS = [...around(110), ...CORNER], FINE = [...around(260), ...CORNER];   // 外加每一面的四個角：那是躺著時真正著地的點
const e0 = new V();
export const flat = p => { const f = new Float32Array(p.length * 3); p.forEach((v, i) => v.toArray(f, i * 3)); return f; };
const unique = p => [...new Map(p.map(v => [Math.round(v.x * 5e3) * 4e8 + Math.round(v.y * 5e3) * 2e4 + Math.round(v.z * 5e3), v])).values()];
const DENSE = around(1200), LOOK = around(300);
export const top = (p, d) => p.reduce((a, b) => (b.dot(d) > a.dot(d) ? b : a));
// 點太多的只留每個方向最外面的；枕頭、抱枕大而圓，留下的點之間會被削平，差兩公釐以上的地方再補
export const thin = (p, plump) => { p = unique(p); if (p.length <= 120) return p; const big = new T.Box3().setFromPoints(p).getSize(e0).length() > .2, l = [...new Set((big ? FINE : DIRS).map(d => top(p, d)))]; if (plump) for (const d of DENSE) { const v = top(p, d); if (v.dot(d) - top(l, d).dot(d) > .002) l.push(v); } return l; };
// 引擎每算一次凸塊碰三角形，都要把凸塊的點全部看過好幾輪，點的數目就是最大的開銷。只留少了它外形會差超過 far 的點：從八個角開始，每次補上差最多的那一點
export const lean = (p, far) => {
  if (p.length <= 16) return p;
  const s = new T.Box3().setFromPoints(p).getSize(new V()), dirs = LOOK.flatMap(d => [d, new V(d.x / (s.x + .001), d.y / (s.y + .001), d.z / (s.z + .001)).normalize()]), N = dirs.length, best = new Float64Array(N).fill(-9), now = new Float64Array(N).fill(-9), who = new Uint16Array(N), kept = new Set();
  p.forEach((v, k) => { for (let n = 0; n < N; n++) { const x = v.dot(dirs[n]); if (x > best[n]) { best[n] = x; who[n] = k; } } });
  const add = k => { kept.add(k); for (let n = 0; n < N; n++) now[n] = Math.max(now[n], p[k].dot(dirs[n])); };
  for (const x of S1) for (const y of S1) for (const z of S1) { const d = e0.set(x / (s.x + .001), y / (s.y + .001), z / (s.z + .001)); let k = 0; for (let j = 1; j < p.length; j++) if (p[j].dot(d) > p[k].dot(d)) k = j; if (!kept.has(k)) add(k); }
  for (;;) { let w = 0; for (let n = 1; n < N; n++) if (best[n] - now[n] > best[w] - now[w]) w = n; if (best[w] - now[w] <= far || kept.has(who[w])) break; add(who[w]); }
  return [...kept].map(k => p[k]);
};
// 又薄又寬的（鑰匙圈、剪刀）：俯看的輪廓留十二個角（差太多的地方再補），上下兩面拉平。角太多的薄片，引擎會把接觸點算到另一面去，躺在地上抖個不停、愈陷愈深
export const plate = (p, b) => {
  const s = b.getSize(new V()), [a, u, w] = ['x', 'y', 'z'].sort((i, j) => s[i] - s[j]);
  if (s[a] > .012 || s[u] < s[a] * 4) return p;
  const dir = (n, f) => Array.from({ length: n }, (_, k) => { const d = new V(), t = (k + .5) * Math.PI * 2 / n; d[u] = Math.cos(t) * f(u); d[w] = Math.sin(t) * f(w); return d; }), rim = new Set(dir(12, x => 1 / s[x]).map(d => top(p, d)));
  for (const d of dir(48, () => 1)) { const v = top(p, d); if (v.dot(d) - top([...rim], d).dot(d) > .0025) rim.add(v); }
  return [...rim].flatMap(v => [b.min[a], b.max[a]].map(h => { const c = v.clone(); c[a] = h; return c; }));
};
// 把一個網格拆成相連的塊，座標換到 frame 裡
export function pieces(mesh, inv) {
  const g = mesh.geometry, a = g.attributes.position, m = inv.clone().multiply(mesh.matrixWorld), v = [], id = new Uint32Array(a.count), seen = new Map(), up = [];
  for (let i = 0; i < a.count; i++) { const p = new V().fromBufferAttribute(a, i).applyMatrix4(m), k = Math.round(p.x * 2e4) * 1e11 + Math.round(p.y * 2e4) * 3e5 + Math.round(p.z * 2e4); if (!seen.has(k)) { seen.set(k, v.length); up.push(v.length); v.push(p); } id[i] = seen.get(k); }
  const find = x => { while (up[x] !== x) x = up[x] = up[up[x]]; return x; }, I = g.index ? g.index.array : id.map((_, i) => i), n = I.length; for (let t = 0; t < n; t += 3) { const r = find(id[I[t]]); up[find(id[I[t + 1]])] = r; up[find(id[I[t + 2]])] = r; }
  const out = new Map();
  for (let t = 0; t < n; t += 3) { const r = find(id[I[t]]); let o = out.get(r); if (!o) out.set(r, o = { t: [], b: new T.Box3(), vol: 0 }); const [x, y, z] = [v[id[I[t]]], v[id[I[t + 1]]], v[id[I[t + 2]]]]; o.t.push(x, y, z); o.b.expandByPoint(x).expandByPoint(y).expandByPoint(z); o.vol += (x.x * (y.y * z.z - y.z * z.y) - x.y * (y.x * z.z - y.z * z.x) + x.z * (y.x * z.y - y.y * z.x)) / 6; }
  return [...out.values()].map(o => ({ ...o, s: o.b.getSize(new V()), c: o.b.getCenter(new V()) }));
}
export const cuboid = (b, pad = 0) => { const s = b.getSize(new V()), c = b.getCenter(new V()); return R.ColliderDesc.cuboid(Math.max(.0006, s.x / 2 - pad), Math.max(.0006, s.y / 2 - pad), Math.max(.0006, s.z / 2 - pad)).setTranslation(c.x, c.y, c.z); };
