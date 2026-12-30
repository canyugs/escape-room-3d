// 房間的實心範圍：每 1.25 公分見方一欄，記下每一段實心的底與頂。布料每一格要查上千個點，逐一射線太慢，查表就夠快。
import { Vector3 } from 'three';
const S = .0125, NX = 304, NZ = 368, X0 = -1.9, Z0 = -2.3, CELLS = NX * NZ, THIN = .05, SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const cellOf = (x, z) => { const i = (x - X0) / S | 0, k = (z - Z0) / S | 0; return i < 0 || k < 0 || i >= NX || k >= NZ ? -1 : k * NX + i; };
// 離中間多遠；方的盒子（k.box 是內側的半長、半寬）照比例換算，往中間縮一樣有效
export const wide = (k, x, z) => (k.box ? Math.max(Math.abs(x) / k.box[0], Math.abs(z) / k.box[1]) * k.r : Math.hypot(x, z));
export function createSurfaces(scene) {
  const known = new Map(), head = new Int32Array(CELLS).fill(-1), did = { pieces: 0, things: 0 }; let start = new Int32Array(CELLS + 1), peak = new Float32Array(CELLS + 1).fill(-9), lo = new Float32Array(0), hi = lo, thin = new Uint8Array(0), keep = null, spare = { start: start.slice(), peak: peak.slice() }; // spare: the table before this one, written over by the next
  // The whole room takes almost half a second. The work below therefore stops now and then (yield, about half a millisecond apart), so that it can be spread over many frames; whoever needs all of it at once runs it to its end
  let job = null, sum = null, due = false; const finish = g => { while (!g.next().done); }, alter = () => { due = true; sum = null; }; // job: the thing being measured, only one at a time because they share head. sum: the table being put together, worthless as soon as anything changes
  // 一個網格：每欄由上往下數，進去、出來配成一段；沒有底面的（地板、薄片）給一點厚度
  function* raster(q, m) {
    const G = q.geometry, p = G.attributes.position, ix = G.index, n = ix ? ix.count : p.count, w = new Float32Array(p.count * 3), v = new Vector3(), cell = [], y = [], up = [], next = [], used = [], out = [], sheet = q.userData.tissue; let work = 0;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(w, i * 3); if (++work > 4000) { work = 0; yield; } }
    for (let t = 0; t < n; t += 3) {
      const a = (ix ? ix.getX(t) : t) * 3, b = (ix ? ix.getX(t + 1) : t + 1) * 3, c = (ix ? ix.getX(t + 2) : t + 2) * 3, ax = w[a], az = w[a + 2], bx = w[b], bz = w[b + 2], cx = w[c], cz = w[c + 2], D = (bz - az) * (cx - ax) - (bx - ax) * (cz - az); if (Math.abs(D) < 1e-9) continue;
      const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - X0) / S - .5)), i1 = Math.min(NX - 1, Math.floor((Math.max(ax, bx, cx) - X0) / S - .5)), k0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) - Z0) / S - .5)), k1 = Math.min(NZ - 1, Math.floor((Math.max(az, bz, cz) - Z0) / S - .5));
      if ((work += 4) > 4000) { work = 0; yield; }
      for (let k = k0; k <= k1; k++) { if ((work += i1 - i0 + 2) > 4000) { work = 0; yield; } for (let i = i0; i <= i1; i++) {
        const x = X0 + (i + .5) * S - ax, z = Z0 + (k + .5) * S - az, u = (z * (cx - ax) - x * (cz - az)) / D, s = ((bz - az) * x - (bx - ax) * z) / D; if (u < 0 || s < 0 || u + s > 1) continue;
        const h = w[a + 1] + u * (w[b + 1] - w[a + 1]) + s * (w[c + 1] - w[a + 1]), f = sheet || D > 0, e = k * NX + i; let at = head[e], prev = -1; if (at < 0) used.push(e);
        while (at >= 0 && y[at] > h) { prev = at; at = next[at]; } if ((at >= 0 && up[at] === f && y[at] > h - 4e-4) || (prev >= 0 && up[prev] === f && y[prev] < h + 4e-4)) continue;
        cell.push(e); y.push(h); up.push(f); next.push(at); if (prev < 0) head[e] = y.length - 1; else next[prev] = y.length - 1;
      } }
    }
    for (const e of used) { if (++work > 4000) { work = 0; yield; } let d = 0, T = 0; for (let at = head[e]; at >= 0; at = next[at]) if (sheet) out.push(e, y[at] - .004, y[at]); else if (up[at]) { if (!d++) T = y[at]; } else if (d && !--d) out.push(e, y[at], T); if (d) out.push(e, T - THIN, T); head[e] = -1; }
    // 杯口、膠帶邊、剪刀這種比一欄還細的，欄位中心量不到：用頂點補上；鉛筆的筆桿中間沒有頂點，沿著長邊補
    if (!sheet && G.boundingSphere.radius < .12) { const tops = new Map(), rim = new Map(), has = (e, h) => (tops.get(e) ?? -9) > h - .004; for (let i = 0; i < out.length; i += 3) tops.set(out[i], Math.max(out[i + 2], tops.get(out[i]) ?? -9)); let foot = 9; const spot = (x, h, z) => { const e = cellOf(x, z); if (e >= 0 && h > (rim.get(e) ?? -9) && !has(e, h) && !has(e - 1, h) && !has(e + 1, h) && !has(e - NX, h) && !has(e + NX, h)) rim.set(e, h); }; for (let i = 0; i < w.length; i += 3) { if ((work += 2) > 4000) { work = 0; yield; } spot(w[i], w[i + 1], w[i + 2]); foot = Math.min(foot, w[i + 1]); }
      for (let t = 0; t < n; t++) { const a = (ix ? ix.getX(t) : t) * 3, j = t % 3 < 2 ? t + 1 : t - 2, b = (ix ? ix.getX(j) : j) * 3, dx = w[b] - w[a], dy = w[b + 1] - w[a + 1], dz = w[b + 2] - w[a + 2], m = Math.hypot(dx, dz) / S * 2 | 0; if ((work += 2 + m) > 4000) { work = 0; yield; } for (let q = 1; q < m; q++) spot(w[a] + dx * q / m, w[a + 1] + dy * q / m, w[a + 2] + dz * q / m); }
      for (const [e, h] of rim) { out.push(e, Math.max(h - .02, Math.min(foot, h - .002)), h); tops.set(e, h); }
      // 杯口、膠帶中間的洞比面紙小很多：紙會架在上面，稍微往下垂，不會整張掉進去
      let R = -9, i0 = NX, i1 = 0, k0 = NZ, k1 = 0; for (const [e, h] of tops) { if (h > R) R = h; const i = e % NX, k = e / NX | 0; i0 = Math.min(i0, i); i1 = Math.max(i1, i); k0 = Math.min(k0, k); k1 = Math.max(k1, k); } const edge = (i, k) => (tops.get(k * NX + i) ?? -9) > R - .005; for (let k = k0 + 1; k < k1; k++) for (let i = i0 + 1; i < i1; i++) { if (edge(i, k) || (tops.get(k * NX + i) ?? -9) > R - .01) continue; const ring = SIDES.every(([a, b]) => { for (let x = i + a, z = k + b; x >= i0 && x <= i1 && z >= k0 && z <= k1; x += a, z += b) if (edge(x, z)) return true; return false; }); if (ring) out.push(k * NX + i, R - .02, R - .004); } }
    return new Float64Array(out);
  }
  // 垃圾桶這種寬口容器的壁：布料另外照形狀算（cloth.js 的 wall），查表時可以跳過（bare），才不會兩邊互推
  const walls = (o, s, cups) => { const w = new Uint8Array(s.length / 3); let k = null; for (let q = o; q && !k; q = q.parent) k = cups.find(c => c.o === q); if (!k) return w; const e = k.to; for (let i = 0; i < w.length; i++) { const c = s[i * 3], x = X0 + (c % NX + .5) * S, y = s[i * 3 + 2], z = Z0 + ((c / NX | 0) + .5) * S, h = e[1] * x + e[5] * y + e[9] * z + e[13]; const r = wide(k, e[0] * x + e[4] * y + e[8] * z + e[12], e[2] * x + e[6] * y + e[10] * z + e[14]) - k.hole(h); w[i] = h > k.floor + .006 && r > -S && (!k.box || r < S * 2 /* 翻在外面的紙板不算壁 */); } return w; };
  const far = o => { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); return g.boundingSphere.radius > 20; }; // 天空不算
  const same = (a, b) => { for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > 1e-5) return false; return true; };
  const fresh = o => { const k = known.get(o); return k && k.g === o.geometry && k.v === o.userData.shape /* 打開的盒子：同一塊模型換了樣子 */ && same(k.m, o.matrixWorld.elements); };
  const solid = skip => { const l = [], walk = o => { if (!o.visible || o === skip || o.isLight || o.isCamera) return; if (o.isMesh && !o.userData.ghost && !far(o)) l.push(o); for (const c of o.children) walk(c); }; scene.updateMatrixWorld(); walk(scene); return l; };
  function* take(o, cups) { const g = o.geometry, m = o.matrixWorld.clone(), s = yield* raster(o, m); known.set(o, { g, v: o.userData.shape, m: m.elements, s, w: walls(o, s, cups) }); did.things++; alter(); }
  const drop = list => { const seen = new Set(list); for (const o of known.keys()) if (!seen.has(o) && !keep?.has(o)) { known.delete(o); alter(); } };
  // The inner loops are plain functions: inside a generator they take up to twice as long, and this table is made again every time something moves
  const PART = 24000, count = (s, i, z, to) => { for (; i < z; i += 3) to[(s[i] | 0) + 1]++; }, pile = a => { let n = 0; for (let i = 0; i <= CELLS; i++) a[i] = n += a[i]; }, place = (s, w, i, z, at, top, l, h, t) => { for (; i < z; i += 3) { const e = s[i] | 0, j = at[e]++, y = s[i + 2]; l[j] = s[i + 1]; h[j] = y; t[j] = w[i / 3]; if (y > top[e]) top[e] = y; } };
  // In pieces it is written beside the one in use; at once it goes over the one in use, which is quicker
  function* tables(first = spare.start, top = spare.peak) {
    let n = 0, work = 0; first.fill(0); top.fill(-9); const all = [...known.values()]; for (const { s } of all) { n += s.length / 3; for (let i = 0; i < s.length; i += PART) { const z = Math.min(s.length, i + PART); count(s, i, z, first); if ((work += z - i) >= PART) { work = 0; yield; } } } pile(first); yield;
    const at = first.slice(), l = new Float32Array(n), h = new Float32Array(n), t = new Uint8Array(n); for (const { s, w } of all) for (let i = 0; i < s.length; i += PART) { const z = Math.min(s.length, i + PART); place(s, w, i, z, at, top, l, h, t); if ((work += z - i) >= PART) { work = 0; yield; } }
    if (first !== start) { spare = { start, peak }; start = first; peak = top; } lo = l; hi = h; thin = t; due = false;
  }
  const api = { did,
    // 只重算有移動的東西；keep 是正在近看、暫時不在房間裡，但位置還留著的那一樣
    refresh(skip, cups = []) {
      if (job) { finish(job); job = null; } // half measured by pieces: carry on from there
      const list = solid(skip); for (const o of list) if (!fresh(o)) finish(take(o, cups)); drop(list); if (!due) return false; finish(sum || tables(start, peak)); sum = null; return true;
    },
    // The same in small pieces, for idle time. refresh may come in between and does whatever is still missing. Twice over the room, as something may have moved meanwhile
    *pieces(skip, cups) {
      for (let n = 0; n < 2; n++) { const list = solid(skip()); for (const o of list) if (!fresh(o)) { job = take(o, cups()); while (job && !job.next().done) { did.pieces++; yield; } job = null; did.pieces++; yield; } }
      drop(solid(skip())); if (due) sum = tables(); while (sum && !sum.next().done) { did.pieces++; yield; } sum = null;
    },
    keep(o) { keep = o && new Set(); o?.traverse(q => keep.add(q)); },
    // 這一欄最高的地方：比它還高就不用查了
    peak: c => peak[c],
    // 從 from 掉到 y，中間最高的檯面；沒有就是 -9
    top(c, from, y, bare) { let t = -9; for (let j = start[c], e = start[c + 1]; j < e; j++) if (hi[j] > y && hi[j] <= from + .004 && hi[j] > t && !(bare && thin[j])) t = hi[j]; return t; },
    inside(c, y, bare) { for (let j = start[c], e = start[c + 1]; j < e; j++) if (y < hi[j] - .001 && y > lo[j] + .001 && !(bare && thin[j])) return true; return false; },
    // 原本躺在 base 上、高度到 y 的紙，中間有沒有東西壓進來（馬克杯是空心的，杯底比紙的皺摺還低也算）
    covers(c, base, y) { for (let j = start[c], e = start[c + 1]; j < e; j++) if (lo[j] > base - .012 && lo[j] < y && hi[j] > base + .003) return true; return false; },
    // 這一欄從 y 往上，第一個不在實心裡的高度（枕頭疊在床上這種，會一路爬到最外面）
    above(c, y, bare) { for (let j = start[c], e = start[c + 1]; j < e; j++) if (y < hi[j] - .001 && y > lo[j] + .001 && !(bare && thin[j])) { y = hi[j]; j = start[c] - 1; } return y; },
    // 陷在實心裡時最近的出口：往上，或往旁邊幾欄。寫進 out（x、y、z 要移動多少），回傳距離；太遠就是 0
    exit(x, y, z, out, bare, max = .1) {
      const c = cellOf(x, z); if (c < 0) return 0; const up = api.above(c, y, bare) - y; let found = 0; if (up < max) { out[0] = out[2] = 0; out[1] = found = up; }
      for (let r = 1; r * S < (found || max); r++) for (const [i, k] of SIDES) { const o = cellOf(x + i * r * S, z + k * r * S); if (o >= 0 && !api.inside(o, y, bare)) { out[0] = i * r * S; out[1] = 0; out[2] = k * r * S; return r * S; } } return found;
    },
  }; return api;
}
