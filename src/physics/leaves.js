// The soft outside of a plant: which leaf tips touch something, how far they bend, how hard they push back.
import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
import { flat } from './shapes.js';
import { BODY, CHAIR, FLOOR, group, ITEM, SOLID } from '../common.js';
const V = T.Vector3, Q = T.Quaternion, UP = new T.Vector3(0, 1, 0), G = 9.81;
export function leaves(lab) {
  const { W, live, byCol, there, wall, turn, pushed } = lab;
  return {
    // 軟的外圈（葉子）：引擎只管中間的硬芯；外圈是一根根從根部伸到輪廓的觸鬚，碰到什麼就彎、就推什麼。軟硬照重量算：整株壓上去，外圈彎三分之一
    fringe(i, p, { core, skin }, kg) { const tips = [...new Set(p.t)], root = new V(p.c.x, p.b.min.y, p.c.z), thick = Math.max(p.s.x, p.s.z) / 2 * (1 - core), K = kg * G * 3 / thick, shape = new R.ConvexPolyhedron(flat(tips), null), no = { x: 0, y: 0, z: 0 }, one = { ...no, w: 1 }, b = i.body;
      i.lax = { root, tips, skin, thick, K, C: 2.2 * Math.sqrt(K * kg), shape, pad: { shape, translationWrtParent: () => no, rotationWrtParent: () => one, intersectsShape: (s, m, q) => shape.intersectsShape(b.translation(), b.rotation(), s, m, q) } }; return tips.map(v => new V(root.x + (v.x - root.x) * core, v.y, root.z + (v.z - root.z) * core)); },
    // 每一根碰到了什麼、彎了多少。力道（give）和葉子的樣子（bend.js）都問這裡。只剩看得到動靜的才算：自己睡著時，旁邊也沒有醒著的，就不用算（all：照樣算）
    feel(i, all = true) {
      const f = i.lax, b = i.body, nap = !all && b.isSleeping(), t = b.translation(), q = new Q().copy(b.rotation()), inv = q.clone().invert(), c = new V().copy(b.worldCom()), size = i.size.length() / 2, near = [...live.values()].filter(j => j !== i && j.body.isEnabled() && !(nap && j.body.isSleeping()) && c.distanceTo(j.body.worldCom()) < size + (j.chair ? .7 : j.size.length() / 2)), hits = [], m = this.me;
      if (nap && !near.length && !(m.isEnabled() && !m.isSleeping() && Math.hypot(c.x - m.translation().x, c.z - m.translation().z) < size + .3)) return hits;
      const from = f.root.clone().applyQuaternion(q).add(t), seen = new Set(), feel = tip => {
        const d = tip.clone().sub(f.root).applyQuaternion(q), g = W.castRayAndGetNormal(new R.Ray(from, d), 1, true, undefined, group(ITEM, FLOOR | SOLID | ITEM | BODY | CHAIR), undefined, b);
        if (!g || g.timeOfImpact < 1e-6 || !there(g.collider)) return;
        const n = new V().copy(g.normal), ground = g.collider.collisionGroups() >>> 16 === FLOOR;
        if (ground && n.y < .7) n.copy(UP); /* 地毯的包邊高兩公釐，打到它的側面也還是躺在地上，不是碰到一面牆 */
        const into = -n.dot(d), o = g.collider.parent(), deep = (1 - g.timeOfImpact) * into;
        if (deep <= 0) return;
        const at = d.multiplyScalar(o.isDynamic() ? g.timeOfImpact : 1).add(from);
        if (!o.isDynamic()) at.addScaledVector(n, deep);
        hits.push({ o, n, at, far: Math.min(deep, f.thick), wall: ground || wall(g.collider) /* 地毯和地板一樣是整面的：葉子被別的東西推開時，也不能穿下去 */, own: byCol.get(g.collider.handle)?.own });
        seen.add(o.handle);
      };
      for (const tip of f.tips) feel(tip);
      for (const j of near) if (!seen.has(j.body.handle)) { const l = new V().copy(j.body.worldCom()).sub(t).applyQuaternion(inv).sub(f.root); if (l.lengthSq() < 1e-6) continue; const x = f.shape.castRay({ origin: f.root, dir: l.normalize() }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0, w: 1 }, 1, false); if (x > 0) feel(l.multiplyScalar(x).add(f.root)); }   // 小東西會從兩根之間漏過去：朝它的方向多伸一根
      return hits; },
    // 葉子搆得到的牆和地板，離根部多遠。只給葉子的樣子用，不出力
    around(i) {
      const f = i.lax, b = i.body, from = f.root.clone().applyQuaternion(new Q().copy(b.rotation())).add(b.translation()), far = f.reach ||= Math.max(...f.tips.map(p => p.distanceTo(f.root))) + .02, out = [];
      for (const [x, y, z] of [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) { const n = new V(x, y, z), g = W.castRay(new R.Ray(from, n.clone().negate()), far, true, undefined, undefined, undefined, undefined, wall); if (g && g.timeOfImpact > 1e-6) out.push({ n, at: from.clone().addScaledVector(n, -g.timeOfImpact), far: 0, wall: true }); }
      return out;
    },
    // 每一根彎了多少就推多少，兩邊受一樣大、方向相反的力。彈回來只用五分之一的力：葉子會吸收力道，不是彈簧床。阻力一根一根算，算完就更新兩邊的速度再算下一根，並算進每一邊在那一點有多容易被推動、轉動：對方再輕也不會被彈飛，也不會推過頭而來回抖；彈力不算進去，不然後面幾根會以為葉子已經在彈回。力和重力一樣在引擎的每個小步裡慢慢加（addForce）：一次給完的話，明明平衡了，引擎卻每一步都量到一點速度，躺著不動的盆栽要好幾秒才睡得著
    give(i, h) {
      const f = i.lax, b = i.body, hits = this.feel(i, false);
      if (!hits.length) return;
      const nap = b.isSleeping(), N = f.tips.length, k = f.K / N, u = f.C / N, moves = new Map(), move = o => { let e = moves.get(o.handle); if (!e) moves.set(o.handle, e = body(o)); return e; }, body = o => ({ o, v: new V().copy(o.linvel()), w: new V().copy(o.angvel()), c: new V().copy(o.worldCom()), j: new V(), l: new V(), pv: new V(), pw: new V() /* 彈力另外記 */, r: o.isDynamic() && !o.isSleeping() ? 1 / o.mass() : 0, I: turn(o) }), me = body(b), speed = (e, at) => at.clone().sub(e.c).cross(e.w).negate().add(e.v), light = (e, at, n) => { if (!e.r) return 0; const x = at.clone().sub(e.c).cross(n); return e.r + x.dot(x.clone().applyMatrix3(e.I)); }, lay = (e, at, j) => { const l = at.clone().sub(e.c).cross(j); e.j.add(j); e.l.add(l); return l; }, add = (e, at, j) => { const l = lay(e, at, j); if (e.r) { e.v.addScaledVector(j, e.r); e.w.add(l.applyMatrix3(e.I)); } };
      if (nap) { if (!hits.some(x => x.o.isDynamic() && !x.o.isSleeping() && x.far > .001 && speed(move(x.o), x.at).length() > .03)) return; b.wakeUp(); i.still = false; Object.assign(me, body(b)); }
      for (const { o, n, at, far, own } of hits) {
        if (own?.body && n.y > .3 && i.kg > own.kg * 8) own.leafy = { by: i, t: this.time };
        const e = move(o), v = speed(me, at).sub(speed(e, at)), vn = v.dot(n), r = light(me, at, n) + light(e, at, n), most = k * far * h / (1 + k * h * h * r), w = (u + (vn > 0 ? .8 * k * far / Math.max(vn, .02) : 0)) * h, full = Math.max(0, most - w * vn / (1 + w * r)), j = own?.body && k * h * h * r > .25 ? this.mild(own, e, at, n, vn, full, r) : full, push = Math.max(0, most - full + j), J = n.clone().multiplyScalar(j - push);
        if (j) { v.addScaledVector(n, -vn); const s = v.length(); if (s > 1e-5) { v.divideScalar(s); J.addScaledVector(v, -Math.min(.6 * j, s / (light(me, at, v) + light(e, at, v) || 1))); } }
        add(me, at, J);
        add(e, at, J.negate());
        J.copy(n).multiplyScalar(push);
        lay(me, at, J);
        const l = lay(e, at, J.negate());
        e.pv.addScaledVector(J, e.r);
        if (e.r) e.pw.add(l.applyMatrix3(e.I));
      }
      const kick = e => { e.o.addForce(e.j.divideScalar(h), false); e.o.addTorque(e.l.divideScalar(h), false); pushed.push(e.o); };
      kick(me);
      for (const e of moves.values()) if (e.o.isDynamic()) { if (e.o.isSleeping()) { if (me.v.length() < .03 || e.j.length() < e.o.mass() * G * h * .1) continue; e.o.wakeUp(); const j = byCol.get(e.o.collider(0).handle)?.own; if (j?.body) j.still = false; } kick(e); } },
    // 碎紙片、橡皮筋輕到葉子的彈力在一小步裡就能把它整個推出去，陷了多深，那一步就飛多快：明明已經停在葉子上，下一刻彈到半空中。
    // 葉子只還五分之一的力氣，所以離開時最多是撞進來的 √.2 倍快；輕輕放上去的，跟著葉子彈回的速度出去。重一點的東西一小步推不動多少，不會走到這裡
    mild(j, e, at, n, vn, full, r) { const was = j.dent && this.time - j.dent.t < .1 ? j.dent.v : 0; j.dent = { v: Math.max(was, -vn), t: this.time }; const out = vn - at.clone().sub(e.c).cross(e.pw).negate().add(e.pv).dot(n); return T.MathUtils.clamp((Math.max(.3, j.dent.v * Math.sqrt(.2)) - out) / r, 0, full); }
  };
}
