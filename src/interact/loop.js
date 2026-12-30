// 一圈橡皮：手上那條橡皮筋（band.js）和筷子槍的子彈（gun.js）用同一種圈、同一套彈力。
import * as T from 'three';
const V = T.Vector3, Q = T.Quaternion, X = new V(1, 0, 0), Y = new V(0, 1, 0);
export const R = .0013, L0 = .165, OWN = 6e-4;   // R、L0：沒拉的時候半徑、一圈多長；OWN：橡皮筋多重；跟著彈出去的橡皮也要分能量
const FAST = 16, STIFF = 1.65;   // STIFF：每公尺幾牛頓（扣掉橡皮自己發熱的部分）
export const speed = (len, kg) => { const x = Math.max(0, len - L0); return Math.min(FAST, x * Math.sqrt(STIFF / (kg + OWN * 3))); };   // ½kx² = ½mv²
export const long = l => { let n = 0; for (let i = 1; i < l.length; i++) n += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1], l[i][2] - l[i - 1][2]); return n * 2; };
export const rubber = () => { const m = new T.MeshStandardMaterial({ color: '#b5483a', roughness: .62 }); m.name = 'band_rubber'; return m; };
// N：一圈分幾段；SIDES：圓管幾個邊。ring 是攤平躺著的樣子，spread 沿著半圈的路徑撐開（另一半左右對稱），paint 把圓管包上去
export function loop(N = 72, SIDES = 8) {
  const g = new T.BufferGeometry(), at = Array.from({ length: N }, () => new V()), goal = at.map(() => new V()), ring = at.map((_, i) => { const a = Math.PI - i / N * Math.PI * 2, k = 1 + .035 * Math.sin(a * 2 + .7) + .03 * Math.sin(a * 3 + 2); return new V(Math.cos(a) * .03 * k, R, Math.sin(a) * .0225 * k); });
  { const n = N * SIDES, idx = []; for (let i = 0; i < N; i++) for (let j = 0; j < SIDES; j++) { const a = i * SIDES + j, b = i * SIDES + (j + 1) % SIDES, c = (i + 1) % N * SIDES + j, d = (i + 1) % N * SIDES + (j + 1) % SIDES; idx.push(a, c, b, b, c, d); } g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setIndex(idx); }
  const spread = (l, sum) => { const n = N / 2; let k = 1, run = 0; for (let i = 0; i <= n; i++) { const want = sum / 2 * i / n; for (;;) { const a = l[k - 1], b = l[k], s = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (run + s >= want - 1e-9 || k === l.length - 1) { const t = Math.min(1, (want - run) / (s || 1)), p = a.map((x, j) => x + (b[j] - x) * t); if (i < n) goal[i].set(...p); if (i) goal[(N - i) % N].set(p[0], i === n ? p[1] : -p[1], p[2]); break; } run += s; k++; } } };
  // 沿著中心線包一圈圓管。拉長了就變細，體積不變。open：從躺著的一圈（0）到撐開（1）
  const t0 = new V(), t1 = new V(), n0 = new V(), b0 = new V(), q0 = new Q(), paint = (len, open = 1) => { const e = open * open * (3 - 2 * open), thick = R * Math.max(.45, Math.sqrt(L0 / Math.max(L0, len))), p = g.attributes.position, m = g.attributes.normal; for (let i = 0; i < N; i++) at[i].lerpVectors(ring[i], goal[i], e);
    const tan = (i, v) => v.subVectors(at[(i + 1) % N], at[(i + N - 1) % N]).normalize(), norms = []; tan(0, t0); n0.copy(Math.abs(t0.y) < .7 ? Y : X); n0.addScaledVector(t0, -n0.dot(t0)).normalize(); for (let i = 0; i <= N; i++) { tan(i % N, t1); n0.applyQuaternion(q0.setFromUnitVectors(t0, t1)); t0.copy(t1); norms.push(n0.clone()); } const a = norms[0], twist = Math.atan2(b0.crossVectors(a, norms[N]).dot(t0), a.dot(norms[N]));
    for (let i = 0; i < N; i++) { tan(i, t1); const n = norms[i].applyQuaternion(q0.setFromAxisAngle(t1, -twist * i / N)); b0.crossVectors(t1, n); for (let j = 0; j < SIDES; j++) { const c = Math.cos(j / SIDES * 6.28319), s = -Math.sin(j / SIDES * 6.28319), k = i * SIDES + j, x = n.x * c + b0.x * s, y = n.y * c + b0.y * s, z = n.z * c + b0.z * s; m.setXYZ(k, x, y, z); p.setXYZ(k, at[i].x + x * thick, at[i].y + y * thick, at[i].z + z * thick); } } p.needsUpdate = m.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); };
  return { g, ring, spread, paint };
}
