// 打包時用：把一塊固定的布簡化成比較少的三角形，給物理引擎碰撞用（看得見的模型不變）。算一次要一兩秒，所以不在玩家的瀏覽器裡算。
// 一次拿掉一個頂點，併到相鄰的頂點上；原本每個三角形上的取樣點，離新的面都不超過 tol。布邊的頂點全部留著，邊緣的形狀不變。
// 三角形的邊最長 long 公尺。放得愈長三角形愈少，但積木堆在上面會在大三角形之間搖來搖去，比較久才停穩：20 公分平均多一兩秒，8 公分多半秒，6 公分跟原本一樣。
// 這個函式會整個送進頁面執行（settle.js），不能用到外面的東西。v 是 [x, y, z, …]，ix 是三角形的頂點編號；傳回新的三角形，用的還是原本的頂點編號。
export function fewer(v, ix, tol, long = .06) {
  const P = i => [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(a[0], a[1], a[2]);
  const vs = Array.from({ length: v.length / 3 }, (_, i) => P(i)), of = vs.map(() => new Set()), clamp = x => Math.min(1, Math.max(0, x));
  const edge = (p, a, ab) => { const ap = sub(p, a), t = clamp(dot(ap, ab) / dot(ab, ab)); return Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t); };
  const plane = w => { const [a, b, c] = w.map(i => vs[i]), ab = sub(b, a), bc = sub(c, b), ca = sub(a, c), n = cross(ab, sub(c, a)), l = len(n); return { a, b, c, ab, bc, ca, n: n.map(x => x / l), area: l / 2, side: Math.max(len(ab), len(bc), len(ca)) }; };
  const far = (t, p) => { const { a, b, c, ab, bc, ca, n } = t, ap = sub(p, a); return dot(cross(ab, ap), n) >= 0 && dot(cross(bc, sub(p, b)), n) >= 0 && dot(cross(ca, sub(p, c)), n) >= 0 ? Math.abs(dot(ap, n)) : Math.min(edge(p, a, ab), edge(p, b, bc), edge(p, c, ca)); };
  for (let k = 0; k < ix.length; k += 3) {
    const w = [ix[k], ix[k + 1], ix[k + 2]]; if (new Set(w).size < 3) continue;
    const [a, b, c] = w.map(i => vs[i]), t = { v: w, s: plane(w), p: [] }; w.forEach(i => of[i].add(t));
    for (let i = 0; i < 4; i++) for (let j = i ? 0 : 1; i + j <= 4 && j < 4; j++) t.p.push([0, 1, 2].map(x => (a[x] * i + b[x] * j + c[x] * (4 - i - j)) / 4));
  }
  const near = i => { const s = new Set(); for (const t of of[i]) for (const u of t.v) if (u !== i) s.add(u); return s; }, shared = (i, u) => { let n = 0; for (const t of of[i]) if (t.v.includes(u)) n++; return n; };
  const drop = (i, lim) => {
    const N = near(i); if (!N.size) return false; for (const u of N) if (shared(i, u) !== 2) return false;   // 布邊
    const pts = [vs[i]]; for (const t of of[i]) pts.push(...t.p);
    let best = null;
    for (const u of N) {
      const M = near(u); let both = 0; for (const w of N) if (M.has(w)) both++; if (both !== 2) continue;   // 併了會讓布疊在一起
      const made = []; let ok = true;
      for (const t of of[i]) { if (t.v.includes(u)) continue; const w = t.v.map(x => (x === i ? u : x)), s = plane(w); if (!(s.area > 1e-7) || dot(s.n, t.s.n) < .7 || s.side > long || 2 * s.area / s.side < s.side * .12) { ok = false; break; } made.push({ v: w, s, p: [] }); }
      if (!ok || !made.length) continue;
      let worst = 0; const own = []; for (const p of pts) { let d = 9, k = 0; for (let j = 0; j < made.length; j++) { const e = far(made[j].s, p); if (e < d) { d = e; k = j; } } own.push(k); if (d > worst) worst = d; if (worst >= lim) break; }
      if (worst < lim) { lim = worst; best = { made, own }; }
    }
    if (!best) return false;
    for (const t of of[i]) for (const x of t.v) if (x !== i) of[x].delete(t); of[i].clear();
    for (const t of best.made) for (const x of t.v) of[x].add(t); pts.forEach((p, k) => best.made[best.own[k]].p.push(p)); return true;
  };
  for (const f of [.2, .4, .6, .8, 1, 1, 1]) for (let i = 0; i < vs.length; i++) if (of[i].size) drop(i, tol * f);   // 先拿掉影響最小的
  const all = new Set(); for (const s of of) for (const t of s) all.add(t); return [...all].flatMap(t => t.v);
}
