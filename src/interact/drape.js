// 布料只有 81 個點，擱在積木角、杯口、膠帶邊這種比格子細的地方，三角形會被戳穿。紙停下來時用 3 公釐一格的高度圖看它底下的東西，把紙面抬到外面。
import { Box3, Vector3 } from 'three';
import { M } from './cloth.js';
const R = .003, SKIN = .0009, HIGH = .05, W = 128, H = new Float32Array(W * W), L = new Float32Array(W * W), room = new Float32Array(M * M * 3), cap = new Float32Array(M * M), b = new Box3(), q = new Box3(), v = new Vector3();
// 三角形蓋到的每一格：f(格子, 三個角的權重)
const cells = (p, a, b, c, x0, z0, f) => {
  const ax = p[a], az = p[a + 2], bx = p[b], bz = p[b + 2], cx = p[c], cz = p[c + 2], D = (bz - az) * (cx - ax) - (bx - ax) * (cz - az); if (Math.abs(D) < 1e-10) return;
  const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - x0) / R - .5)), i1 = Math.min(W - 1, Math.floor((Math.max(ax, bx, cx) - x0) / R - .5)), k0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) - z0) / R - .5)), k1 = Math.min(W - 1, Math.floor((Math.max(az, bz, cz) - z0) / R - .5));
  for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) { const x = x0 + (i + .5) * R - ax, z = z0 + (k + .5) * R - az, u = (z * (cx - ax) - x * (cz - az)) / D, s = ((bz - az) * x - (bx - ax) * z) / D; if (u >= 0 && s >= 0 && u + s <= 1) f(k * W + i, 1 - u - s, u, s); }
};
const row = new Float32Array(W), wide = (g, f) => { for (const [d, e] of [[1, W], [W, 1]]) for (let n = 0; n < W; n++) { for (let i = 0; i < W; i++) row[i] = g[n * e + i * d]; for (let i = 0; i < W; i++) g[n * e + i * d] = f(row[i], row[Math.max(0, i - 1)], row[Math.min(W - 1, i + 1)]); } };
// mesh 是攤開的紙，items 是可能墊在底下的東西；有抬高任何一點就回傳 true。只抬到附近本來就有的高度，所以靠在書旁邊的紙不會爬上書背
export function drape(mesh, items) {
  const g = mesh.geometry, a = g.attributes.position.array, ix = g.index.array; mesh.updateWorldMatrix(true, false); b.makeEmpty(); for (let i = 0; i < a.length; i += 3) { b.expandByPoint(v.fromArray(a, i).applyMatrix4(mesh.matrixWorld)); v.toArray(room, i); }
  H.fill(-9); L.fill(9); let any = false, w = new Float32Array(0); const x0 = b.min.x, z0 = b.min.z, top = b.max.y + .004; for (const o of items) {
    q.setFromObject(o); if (!q.intersectsBox(b) || q.min.y > top) continue; o.traverseVisible(m => {
      if (!m.isMesh) return; const p = m.geometry.attributes.position, t = m.geometry.index, n = t ? t.count : p.count; if (w.length < p.count * 3) w = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).toArray(w, i * 3);
      for (let i = 0; i < n; i += 3) { const A = (t ? t.getX(i) : i) * 3, B = (t ? t.getX(i + 1) : i + 1) * 3, C = (t ? t.getX(i + 2) : i + 2) * 3; cells(w, A, B, C, x0, z0, (e, r, s, u) => { const y = r * w[A + 1] + s * w[B + 1] + u * w[C + 1]; if (y < L[e]) L[e] = y; if (y > H[e] && y < top) { H[e] = y; any = true; } }); }
    });
  } if (!any) return false;
  // 往外多算一格：東西的邊常落在兩格中間，只看格子中心，書邊會露出一條線
  wide(H, Math.max); wide(L, Math.min);
  for (let k = 0; k < M; k++) for (let i = 0; i < M; i++) { let y = -9; for (let r = Math.max(0, k - 2); r <= Math.min(M - 1, k + 2); r++) for (let c = Math.max(0, i - 2); c <= Math.min(M - 1, i + 2); c++) y = Math.max(y, room[(r * M + c) * 3 + 1]); cap[k * M + i] = y + .002; }
  let hit = false; const lift = (i, d) => { const y = Math.min(cap[i / 3], room[i + 1] + d); if (y > room[i + 1] + 5e-5) { a[i + 1] += y - room[i + 1]; room[i + 1] = y; hit = true; } };
  for (let n = 0; n < 6; n++) for (let t = 0; t < ix.length; t += 3) { const A = ix[t] * 3, B = ix[t + 1] * 3, C = ix[t + 2] * 3; cells(room, A, B, C, x0, z0, (e, r, s, u) => { if (H[e] < -8) return; const y = r * room[A + 1] + s * room[B + 1] + u * room[C + 1], d = H[e] + SKIN - y; if (d < 1e-4 || d > HIGH || y < L[e] + .003) return; /* 紙在它的底面：是它壓著紙 */ const f = d / (r * r + s * s + u * u); lift(A, f * r); lift(B, f * s); lift(C, f * u); }); }
  return hit;
}
