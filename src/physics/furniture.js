// What never tips over: walls, floor, furniture, its drawers and doors, filled beds and pillows, the chair.
import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
import { MAT } from './materials.js';
import { cuboid, flat, pieces, thin } from './shapes.js';
import { BODY, CHAIR, FLOOR, ITEM, SOLID } from '../common.js';
const V = T.Vector3, Q = T.Quaternion;
export function furniture(lab) {
  const { ctx, W, live, parts, fixed, meshes, put, pose, step, slabs, skim } = lab, { world: { scene, props }, player } = ctx;
  // 椅子只在地上滑，不會上下動。固定的東西跟它只是上下擦過時（床框的底面跟椅腳的頂面剛好一樣高），引擎會想把椅子往上或往下推，推不動就越推越大力，最後把椅子彈飛。這種上下移不到 1 公分就分開的，本來就是從旁邊滑過去，整個不算碰到（只關掉推力的話，引擎還是會偶爾量出一個假的深度）
  const tall = c => {
    const s = c.shape, r = c.rotation(), q = new Q(r.x, r.y, r.z, r.w), h = s.halfExtents, y = [];
    if (h) for (const a of [-1, 1]) for (const b of [-1, 1]) for (const d of [-1, 1]) y.push(new V(h.x * a, h.y * b, h.z * d)); else if (s.vertices) for (let k = 0; k < s.vertices.length; k += 3) y.push(new V().fromArray(s.vertices, k)); else if (s.halfHeight) y.push(new V(0, s.halfHeight, 0), new V(0, -s.halfHeight, 0)); else if (s.radius) return [c.translation().y - s.radius, c.translation().y + s.radius];
    if (!y.length) return null;
    const l = y.map(v => v.applyQuaternion(q).y), t = c.translation().y;
    return [t + l.reduce((a, b) => Math.min(a, b)), t + l.reduce((a, b) => Math.max(a, b))];
  };
  const skims = i => {
    const mine = [...i.cols, i.rider], all = mine.map(tall);
    W.forEachCollider(c => { if (!(c.collisionGroups() >>> 16 & SOLID)) return; const t = tall(c); if (t) mine.forEach((m, n) => { const lap = Math.min(all[n][1] - t[0], t[1] - all[n][0]); /* 上下要移多少才分得開；薄板整片在椅背的高度裡，就不是擦過 */ if (lap < .01) { if (!skim.has(m.handle)) skim.set(m.handle, new Set()); skim.get(m.handle).add(c.handle); } }); });
  };
  const kind = n => (/dartboard/.test(n) ? 'sisal' : /cloth|linen|cotton|weave|fabric|felt|rug|duvet|pillow|sheet/i.test(n) ? 'cloth' : /steel|brass|alu|chrome|black_powder/i.test(n) ? 'metal' : /plastic|nylon|rubber|glass|leaf/i.test(n) ? 'plastic' : /ceramic|terracotta/i.test(n) ? 'ceramic' : /paper|card/i.test(n) ? 'paper' : 'wood');
  // 不會倒的東西（家具、牆上與地上的雜物）和它們會動的零件
  const e1 = new V(), e2 = new V(), e3 = new V(), inside = p => { let vol = 0; for (let j = 0; j < p.t.length; j += 3) vol += e1.subVectors(p.t[j], p.c).dot(e2.subVectors(p.t[j + 1], p.c).cross(e3.subVectors(p.t[j + 2], p.c))); return vol < 0; };   // 有幾塊布（帆布袋、門後的外套等）的面是朝裡的，要先翻正，不然會留錯層、擋不住外面來的東西
  const sheets = [];   // 不會動的布留下來的那幾面，填實時用來找布的邊
  // 棉被有七千個三角形，東西壓在上面時最花時間。打包時先簡化好（settle.js、fewer.js），差不到 3 mm，看得見的棉被不變。頂點數對不上，或沒有這份資料（開發模式），就用原本的
  const plain = (vs, ix) => { if (vs.length < 3000) return ix; const d = lab.plain ||= (() => { try { return JSON.parse(document.getElementById('plain').textContent); } catch { return {}; } })(); if (window.fewer) d[vs.length] ||= window.fewer([...flat(vs)], ix, .002); return d[vs.length] || ix; };
  const solid = (mesh, inv, body, own) => { const tray = /__drawer/.test(own?.name || ''), mat = kind(mesh.material.name + mesh.name); for (const p of pieces(mesh, inv)) { const [a, b, c] = p.s.toArray().sort((x, y) => x - y); if (c < .014 || (b < .004 && a < .004)) continue; const vb = p.s.x * p.s.y * p.s.z, add = d => put(d, body, mat, SOLID, ITEM | CHAIR, own);
      if (tray && p.s.y < .02 && Math.min(p.s.x, p.s.z) > .1) p.b.min.y -= .03;   // 抽屜底板只有 6 mm，薄東西會被擠到另一面；往下加厚（看不到，也碰不到下一格）
      if (vb > 0 && p.vol / vb > .9) { add(cuboid(p.b)); continue; } if (tray && p.vol / vb < .5) { const { min, max } = p.b, w = .012; for (const [x0, z0, x1, z1] of [[min.x, min.z, min.x + w, max.z], [max.x - w, min.z, max.x, max.z], [min.x, min.z, max.x, min.z + w], [min.x, max.z - w, max.x, max.z]]) add(cuboid(new T.Box3(new V(x0, min.y, z0), new V(x1, max.y, z1)))); continue; }
      if (p.t.length < 2400) { const d = R.ColliderDesc.convexHull(flat(thin(p.t))); if (d) { const col = add(d); if (p.vol / col.volume() > .8 || c < .3) continue; W.removeCollider(col, false); } }
      if (mat === 'cloth') { if (inside(p)) p.t.reverse(); const top = p.t.filter((_, t) => { const j = t - t % 3; return e1.subVectors(p.t[j + 1], p.t[j]).cross(e2.subVectors(p.t[j + 2], p.t[j])).normalize().y > -.3; }); if (top.length) p.t = top; if (!own) sheets.push(p.t); }   // 棉被有上下兩層，只留看得到的那層；兩層都留，東西會卡在中間
      const at = new Map(), vs = [], ix = p.t.map(v => { let i = at.get(v); if (i === undefined) { at.set(v, i = vs.length); vs.push(v); } return i; }); add(R.ColliderDesc.trimesh(flat(vs), Uint32Array.from(mat === 'cloth' ? plain(vs, ix) : ix), mat === 'cloth' ? R.TriMeshFlags.FIX_INTERNAL_EDGES : R.TriMeshFlags.FIX_INTERNAL_EDGES_TWO_SIDED)); } };   // 布只有正面算數：背面也算的話，薄的東西（膠帶的圈）一跨過布面，引擎就會改從背面把它往床裡拉，來回抖個不停
  const slab = (x0, y0, z0, x1, y1, z1, mat = 'wood', is = SOLID) => slabs.add(put(cuboid(new T.Box3(new V(x0, y0, z0), new V(x1, y1, z1))), fixed, mat, is, is === FLOOR ? ITEM : ITEM | CHAIR).handle);
  const shell = () => {
    slab(-4, -1, -2.34, 4, 0, 4, 'wood', FLOOR);
    slab(-4, 2.5, -4, 4, 3.5, 4);
    slab(-3, 0, -4, -1.8, 2.5, 4);
    slab(1.8, 0, -4, 3, 2.5, 4);
    slab(-1.8, 0, 2.2, 1.8, 2.5, 3.2);
    slab(-1.8, 2.2, -3.2, 1.8, 2.5, -2.2);
    slab(-1.8, 0, -2.34, -1.05, 2.2, -2.2);
    slab(.45, 0, -2.34, 1.8, 2.2, -2.2);
    slab(-1.005, .02, -2.31, -.217, 2.155, -2.22, 'glass');   // 左半是關著的門；右半開著，外面是陽臺
    slab(-1.4, -1, -4, .8, -.03, -2.34, 'wood', FLOOR);   // 陽臺的地板、矮花架、三個盆
    slab(-.72, .15, -2.88, -.08, .228, -2.52);
    for (const [x, y, r, h] of [[.20, -.03, .19, .34], [-.59, .228, .075, .14], [-.34, .228, .065, .12]]) slab(x - r, y, -2.7 - r, x + r, y + h, -2.7 + r);
    slab(-1.4, -.1, -4, -1.29, 1.07, -2.34); slab(.69, -.1, -4, .8, 1.07, -2.34); slab(-1.4, -.1, -4, .8, 1.07, -2.96);   // 欄杆：東西滾不出去，丟得夠高才會飛過去。往下插進地板裡：陽臺的地面比房間低 3 公分，只到 0 的話，橡皮筋、筆會從底下滑出去
  };   // 牆與地板用很厚的實心塊，再快也穿不過去
  return {
    // 外形等每樣東西都換上最後的模型才算（紙團要先揉皺、書要先裝上封面）
    build(loose) {
      this.built = true;
      scene.updateMatrixWorld(true);
      for (const o of loose) if (live.has(o)) this.shape(o);
      shell();
      const skip = new Set(loose), one = new T.Matrix4(), out = o => { for (let x = o; x && x !== scene; x = x.parent) if (skip.has(x) || !x.visible || x === ctx.world.camera) return true; return false; }, partOf = o => { let f = null; for (let x = o; x; x = x.parent) if (/__(drawer|door)_/.test(x.name) || x === props.chair) f = x; return f; }, by = new Map();
      for (const m of meshes(scene, m => !/^(floor|ceiling$|wall_(left|right|door|window)$|curtain|outside|sky|window_glass|cables|tissue|poster|print|pin)/.test(m.name) && !out(m))) {
        let far = false;
        for (let x = m; x; x = x.parent) if (/outside|curtain|cables|paper_sheet|push_pin/.test(x.name + (x.userData.prop || ''))) far = true;
        if (far) continue;
        const b = new T.Box3().setFromObject(m);
        if (b.min.x > 1.8 || b.max.x < -1.8 || b.min.z > 2.2 || b.max.z < -2.3 || b.min.y > 2.5 || b.max.y < 0) continue;
        const p = partOf(m);
        if (p === props.chair) continue;
        if (!p) { if (/^rug/.test(m.name)) { b.min.y = -.1; put(cuboid(b), fixed, 'cloth', FLOOR, ITEM); /* 往下接到地板裡：薄薄一層的話，被砸到的紙會從底下穿出去 */ } else solid(m, one, fixed); } else {
          let k = by.get(p);
          if (!k) { k = { o: p, body: W.createRigidBody(R.RigidBodyDesc.fixed()), go: W.createRigidBody(R.RigidBodyDesc.kinematicPositionBased()), p: new V(), q: new Q() }; Object.assign(k, pose(p, k.body, false)); pose(p, k.go, false); /* 會動的那一份也先放到位，椅子才量得到它真正的高度 */ by.set(p, k); parts.push(k); }
          const inv = p.matrixWorld.clone().invert();
          solid(m, inv, k.body, p);
          solid(m, inv, k.go, p);
        }
      }
      for (const k of parts) k.go.setEnabled(false);
      if (props.bed) {
        const b = new T.Box3().setFromObject(props.bed);
        this.stuff(b); /* 床和床頭、右邊的牆之間有縫，飛鏢、鉛筆掉進去就再也看不到、拿不到。真的床墊會貼著牆，所以縫裡補一塊，比床面低一點：東西卡在床墊和牆的夾角，撿得回來 */
        const fill = (...a) => put(cuboid(new T.Box3(new V(...a.slice(0, 3)), new V(...a.slice(3)))), fixed, 'cloth', SOLID, ITEM | CHAIR);
        if (b.min.z + 2.2 < .06) fill(b.min.x, .3, -2.21, b.max.x, .42, b.min.z + .01);
        if (1.8 - b.max.x < .06) fill(b.max.x - .03, .28, b.min.z, 1.81, .43, b.max.z - .05);
      }
      if (props.chair) this.chair(props.chair);
      this.me = W.createRigidBody(R.RigidBodyDesc.dynamic().setGravityScale(0).lockRotations().setAdditionalMass(60));
      this.poses = Object.entries({ stand: [.6, -.83], low: [.17, -1.26], sit: [.2, -1.23], lie: [.65, -1.44, 1] }).map(([k, [h, y, flat]]) => {
        const d = R.ColliderDesc.capsule(h, .15).setTranslation(0, y, 0).setDensity(0), c = put(flat ? d.setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }) : d, this.me, 'cloth', BODY, ITEM | CHAIR);
        c.setFriction(.05);
        c.setEnabled(k === 'stand');
        return [k, c];
      });
      this.pose = 'stand';
      step(); },   // 玩家的外形跟著姿勢換：站、蹲、坐、躺
    // 布只是一層皮，沒有厚度，細的東西會穿過去不見。所以床墊、棉被、枕頭裡面要填實：每 5 公分一根柱子，柱頂照布面的斜度，整根都低於布面 3 mm，平常碰不到
    stuff({ min, max }) {
      step();
      const n = 4, w = .05, g = w / n, nx = Math.floor((max.x - min.x) / w), nz = Math.floor((max.z - min.z) / w), x0 = (min.x + max.x - nx * w) / 2, z0 = (min.z + max.z - nz * w) / 2, cloth = c => this.soft(c) && c.shapeType() === R.ShapeType.TriMesh, top = Array.from({ length: nx * n + 1 }, (_, i) => Array.from({ length: nz * n + 1 }, (_, j) => {
        const h = W.castRay(new R.Ray({ x: x0 + i * g, y: 1.2, z: z0 + j * g }, { x: 0, y: -1, z: 0 }), 1.2, true, undefined, undefined, undefined, undefined, cloth);
        return h ? 1.2 - h.timeOfImpact : 0;
      })), shapes = [], at = [], turn = [];
      for (const s of [0, n / 2]) /* 兩層錯開半格：只有一層的話，棉花棒這種細的會剛好從兩根柱子的接縫一路掉到地上 */ for (let a = s; a <= (nx - 1) * n; a += n) for (let b = s; b <= (nz - 1) * n; b += n) {
        const y = (i, j) => top[a + i][b + j], c = [y(0, 0), y(n, 0), y(0, n), y(n, n)];
        let low = .003;
        for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const u = i / n, v = j / n; low = Math.max(low, .003 + Math.max(c[0] + (c[1] - c[0]) * u + (c[2] - c[0]) * v, c[3] + (c[2] - c[3]) * (1 - u) + (c[1] - c[3]) * (1 - v), c[0] + (c[1] - c[0]) * u + (c[3] - c[1]) * v, c[0] + (c[2] - c[0]) * v + (c[3] - c[2]) * u) - y(i, j)); }
        if (Math.min(...c) - low < .3) continue;
        shapes.push(new R.ConvexPolyhedron(flat([0, 1].flatMap(i => [0, 1].flatMap(j => [new V(i * w, .2, j * w), new V(i * w, c[i + j * 2] - low, j * w)]))), null));
        at.push({ x: x0 + a * g, y: 0, z: z0 + b * g });
        turn.push({ x: 0, y: 0, z: 0, w: 1 });
      }
      // 反摺的被邊、棉被的尾端，離底下的布有一兩公分，柱子在那裡又得放低，細的東西會滾進去整支不見。所以沿著看得到的布邊往下填到底下那層：正面跟布邊切齊，往裡 2.5 公分，都低於布面
      const high = (x, z) => { const h = W.castRay(new R.Ray({ x, y: 1.2, z }, { x: 0, y: -1, z: 0 }), 1.2, true, undefined, undefined, undefined, undefined, cloth); return h ? 1.2 - h.timeOfImpact : 0; }, under = (v, n) => {
        const h = W.castRay(new R.Ray({ x: v.x - n.x * .001, y: v.y, z: v.z - n.z * .001 }, { x: 0, y: -1, z: 0 }), .04, true, undefined, undefined, undefined, undefined, c => this.soft(c) && c.parent()?.handle === fixed.handle /* 床單是整塊的 */);
        return h ? v.y - h.timeOfImpact : null;
      }, name = v => v.toArray().map(x => Math.round(x * 5e3)).join(), rim = new Map();
      for (const t of sheets) for (let j = 0; j < t.length; j += 3) for (let k = 0; k < 3; k++) { const a = t[j + k], b = t[j + (k + 1) % 3], id = [name(a), name(b)].sort().join('|'); const e = rim.get(id) || [a, b]; e.push(t[j + (k + 2) % 3]); rim.set(id, e); }
      for (const [a, b, ...rest] of rim.values()) {
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        if (len < .001 || Math.min(a.x, b.x) < min.x || Math.max(a.x, b.x) > max.x || Math.min(a.z, b.z) < min.z || Math.max(a.z, b.z) > max.z) continue;
        const n = new V(b.z - a.z, 0, a.x - b.x).divideScalar(len), side = rest.map(c => n.x * (c.x - a.x) + n.z * (c.z - a.z));
        const in0 = Math.min(...side), in1 = Math.max(...side);
        if (Math.min(-in0, in1) > .0015) continue; /* 旁邊的面都在同一側，才是突出來的布邊；圓的邊幾乎是直的，差一點點也算 */
        if (-in0 > in1) n.negate();
        const ya = under(a, n), yb = under(b, n);
        if (ya === null || yb === null || Math.max(a.y - ya, b.y - yb) < .003) continue;
        const rise = v => Math.min(1, ...[.005, .01, .015, .02, .025].map(d => (high(v.x + n.x * d, v.z + n.z * d) - .002 - v.y) / d)), ra = rise(a), rb = rise(b);
        if (Math.min(ra, rb) < -1.5) continue; /* 裡面沒有布，是朝外的那一面 */
        const p = [[a, ya, ra], [b, yb, rb]].flatMap(([v, y, r]) => { const x = v.x + n.x * .025, z = v.z + n.z * .025, h = v.y + r * .025; return [new V(v.x, v.y - .0005, v.z), new V(v.x, y - .01, v.z), new V(x, h, z), new V(x, Math.min(h, y) - .01, z)]; });
        shapes.push(new R.ConvexPolyhedron(flat(p), null));
        at.push({ x: 0, y: 0, z: 0 });
        turn.push({ x: 0, y: 0, z: 0, w: 1 }); }
      this.stuffed = shapes.length; if (shapes.length) put(R.ColliderDesc.compound(shapes, at, turn, R.CompoundFlags.FIX_INTERNAL_EDGES), fixed, 'cloth', SOLID, ITEM | CHAIR); },
    chair(o) {
      const body = W.createRigidBody(R.RigidBodyDesc.dynamic().enabledTranslations(true, false, true).enabledRotations(false, true, false).setLinearDamping(3.2).setAngularDamping(3.5)), i = { o, body, n: 'chair', kg: 13, m: MAT.plastic, wait: 0, last: new V(), lq: new Q(), chair: true, cols: [] };
      const B = (x, y, z, w, h, d) => cuboid(new T.Box3(new V(x - w / 2, y - h / 2, z - d / 2), new V(x + w / 2, y + h / 2, z + d / 2)));
      for (const [d, m] of [[R.ColliderDesc.cylinder(.053, .28).setTranslation(0, .067, 0), 'plastic'], [R.ColliderDesc.cylinder(.14, .035).setTranslation(0, .25, 0), 'metal'], [B(0, .437, .01, .47, .08, .45), 'cloth'], [B(0, .78, -.285, .42, .48, .08), 'cloth'], [B(.29, .67, -.01, .07, .026, .24), 'plastic'], [B(-.29, .67, -.01, .07, .026, .24), 'plastic'], [B(.26, .52, -.03, .05, .27, .026), 'plastic'], [B(-.26, .52, -.03, .05, .27, .026), 'plastic']]) i.cols.push(put(d, body, m, CHAIR, SOLID | ITEM | BODY, i));
      const vol = i.cols.reduce((a, c) => a + c.volume(), 0);
      i.cols.forEach(c => c.setDensity(13 / vol));
      i.cols[0].setFriction(0);
      i.cols[0].setFrictionCombineRule(R.CoefficientCombineRule.Min); /* 輪子會滾：底下壓到東西也不會把椅子卡死 */
      body.setAdditionalSolverIterations(8);
      i.rider = put(R.ColliderDesc.cylinder(.36, .15).setTranslation(0, .9, .02), body, 'cloth', CHAIR, SOLID | ITEM, i);
      i.rider.setMass(60);
      i.rider.setEnabled(false);
      skims(i);
      for (const c of [...i.cols, i.rider]) c.setActiveHooks(R.ActiveHooks.FILTER_CONTACT_PAIRS);
      live.set(o, i);
      pose(o, body, false);
      body.sleep();
      const b = i.box = player.boxes.find(b => b.of === o); if (b) { b.push = (x, z) => { const v = body.linvel(); body.setLinvel({ x: x || v.x, y: 0, z: z || v.z }, true); }; } }
  };
}
