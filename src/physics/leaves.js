// The soft outside of a plant: which leaf tips touch something, how far they bend, how hard they push back.
import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
import { flat } from './shapes.js';
import { BODY, CHAIR, FLOOR, group, ITEM, SOLID } from '../common.js';
const V = T.Vector3, Q = T.Quaternion, UP = new T.Vector3(0, 1, 0), G = 9.81, SWAY = Math.PI * 10, SLOW = .3;
// 每問一次外形，引擎都會把同一個外形重做一份再丟掉。葉子的形狀不會變，做一份一直用
const kept = shape => { const raw = shape.intoRaw(); raw.free = () => {}; shape.intoRaw = () => raw; return shape; };
export function leaves(lab) {
  const { W, live, byCol, there, wall, turn, pushed } = lab;
  return {
    // 軟的外圈（葉子）：引擎只管中間的硬芯；外圈是一根根從根部伸到輪廓的觸鬚，碰到什麼就彎、就推什麼。軟硬照重量算：整株壓上去，外圈彎三分之一
    fringe(i, p, { core, skin }, kg) { const tips = [...new Set(p.t)], root = new V(p.c.x, p.b.min.y, p.c.z), thick = Math.max(p.s.x, p.s.z) / 2 * (1 - core), K = kg * G * 3 / thick, shape = kept(new R.ConvexPolyhedron(flat(tips), null)), no = { x: 0, y: 0, z: 0 }, one = { ...no, w: 1 }, b = i.body;
      i.lax = { root, tips, skin, thick, K, C: 2.2 * Math.sqrt(K * kg), shape, pad: { shape, translationWrtParent: () => no, rotationWrtParent: () => one, intersectsShape: (s, m, q) => shape.intersectsShape(b.translation(), b.rotation(), s, m, q) } }; return tips.map(v => new V(root.x + (v.x - root.x) * core, v.y, root.z + (v.z - root.z) * core)); },
    // 每樣東西的重心和大小。同一小步裡每一株都要問，位置還沒變，問一次就好
    crowd() { return [...live.values()].filter(j => j.body.isEnabled()).map(j => [j, new V().copy(j.body.worldCom()), j.chair ? .7 : j.size.length() / 2]); },
    // 每一根碰到了什麼、彎了多少。力道（give）和葉子的樣子（bend.js）都問這裡。只剩看得到動靜的才算：自己睡著時，旁邊也沒有醒著的，就不用算（all：照樣算）
    feel(i, all = true, crowd = this.crowd()) {
      const f = i.lax, b = i.body, nap = !all && b.isSleeping(), t = b.translation(), q = new Q().copy(b.rotation()), inv = q.clone().invert(), c = new V().copy(b.worldCom()), size = i.size.length() / 2, near = crowd.filter(([j, m, r]) => j !== i && c.distanceTo(m) < size + r && !(nap && j.body.isSleeping())), hits = [], m = this.me;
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
      for (const [j, m] of near) if (!seen.has(j.body.handle)) { const l = m.clone().sub(t).applyQuaternion(inv).sub(f.root); if (l.lengthSq() < 1e-6) continue; const x = f.shape.castRay({ origin: f.root, dir: l.normalize() }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0, w: 1 }, 1, false); if (x > 0) feel(l.multiplyScalar(x).add(f.root)); }   // 小東西會從兩根之間漏過去：朝它的方向多伸一根
      return hits; },
    // 葉子搆得到的牆和地板，離根部多遠。只給葉子的樣子用，不出力
    around(i) {
      const f = i.lax, b = i.body, from = f.root.clone().applyQuaternion(new Q().copy(b.rotation())).add(b.translation()), far = f.reach ||= Math.max(...f.tips.map(p => p.distanceTo(f.root))) + .02, out = [];
      for (const [x, y, z] of [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) { const n = new V(x, y, z), g = W.castRay(new R.Ray(from, n.clone().negate()), far, true, undefined, undefined, undefined, undefined, wall); if (g && g.timeOfImpact > 1e-6) out.push({ n, at: from.clone().addScaledVector(n, -g.timeOfImpact), far: 0, wall: true }); }
      return out;
    },
    // 每一根彎了多少就推多少，兩邊受一樣大、方向相反的力。彈回來只用五分之一的力：葉子會吸收力道，不是彈簧床。阻力一根一根算，算完就更新兩邊的速度再算下一根，並算進每一邊在那一點有多容易被推動、轉動：對方再輕也不會被彈飛，也不會推過頭而來回抖；彈力不算進去，不然後面幾根會以為葉子已經在彈回。力和重力一樣在引擎的每個小步裡慢慢加（addForce）：一次給完的話，明明平衡了，引擎卻每一步都量到一點速度，躺著不動的盆栽要好幾秒才睡得著
    give(i, h, crowd) {
      const f = i.lax, b = i.body, hits = this.feel(i, false, crowd);
      if (!hits.length) return;
      const nap = b.isSleeping(), N = f.tips.length, k = f.K / N, u = f.C / N, moves = new Map(), move = o => { let e = moves.get(o.handle); if (!e) moves.set(o.handle, e = body(o)); return e; }, body = o => ({ o, v: new V().copy(o.linvel()), w: new V().copy(o.angvel()), v0: new V().copy(o.linvel()), w0: new V().copy(o.angvel()) /* 這一小步剛開始時 */, c: new V().copy(o.worldCom()), j: new V(), l: new V(), pv: new V(), pw: new V() /* 彈力另外記 */, r: o.isDynamic() && !o.isSleeping() ? 1 / o.mass() : 0, I: turn(o) }), me = body(b), speed = (e, at) => at.clone().sub(e.c).cross(e.w).negate().add(e.v), light = (e, at, n) => { if (!e.r) return 0; const x = at.clone().sub(e.c).cross(n); return e.r + x.dot(x.clone().applyMatrix3(e.I)); }, lay = (e, at, j) => { const l = at.clone().sub(e.c).cross(j); e.j.add(j); e.l.add(l); return l; }, add = (e, at, j) => { const l = lay(e, at, j); if (e.r) { e.v.addScaledVector(j, e.r); e.w.add(l.applyMatrix3(e.I)); } };
      if (nap) { if (!hits.some(x => x.o.isDynamic() && !x.o.isSleeping() && x.far > .001 && speed(move(x.o), x.at).length() > .03)) return; b.wakeUp(); i.still = false; Object.assign(me, body(b)); }
      for (const { o, n, at, far, own } of hits) {
        if (own?.body && n.y > .3 && i.kg > own.kg * 8) own.leafy = { by: i, t: this.time };
        const e = move(o), v = speed(me, at).sub(speed(e, at)), vn = v.dot(n), r = light(me, at, n) + light(e, at, n), most = k * far * h / (1 + k * h * h * r), w = (u + (vn > 0 ? .8 * k * far / Math.max(vn, .02) : 0)) * h, full = Math.max(0, most - w * vn / (1 + w * r)), j = own?.body && k * h * h * r > .25 ? this.mild(own, e, me, at, n, full, h) : full, push = Math.max(0, most - full + j), J = n.clone().multiplyScalar(j - push);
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
    // 葉子只還五分之一的力氣，而且要連轉動一起算：橡皮筋撞歪了，會停在原地打轉，力氣都在轉動裡；只看碰到的那一點有多快，下一小步會再還一次。
    // 所以比的是整樣東西的動能（跟著盆栽一起動的不算）：推完以後，最多剩撞進來時的五分之一。葉子自己也有重量，大約每秒晃五下（SWAY），停住的東西是慢慢被它帶出去的，不會一小步就全還完。
    // 輕輕放上去的，跟著葉子彈回的速度出去（SLOW）。擋下來的力不限，只限制往外推的。重一點的東西一小步推不動多少，不會走到這裡
    mild(j, e, me, at, n, full, h) {
      const x = at.clone().sub(e.c), base = me.c.clone().sub(e.c).cross(me.w).sub(me.v), v = e.v.clone().add(e.pv).add(base), w = e.w.clone().add(e.pw).sub(me.w), a = x.clone().cross(n), r = e.r + a.dot(a.clone().applyMatrix3(e.I)), into = (v, w) => w.clone().cross(x).add(v).dot(n);
      const now = v.lengthSq() / e.r / 2 + w.dot(w.clone().applyMatrix3(e.I.clone().invert())) / 2, most = Math.max(j.dent && this.time - j.dent.t < .1 ? j.dent.e : 0, now), back = Math.max(SLOW * SLOW / e.r / 2, most / 5);
      j.dent = { e: most, t: this.time };
      const s = into(v, w), out = Math.max(0, -into(base.add(e.v0), e.w0.clone().sub(me.w))) + Math.max(SLOW, SWAY * h * Math.sqrt(2 * back * e.r));   // s：碰到的那一點往葉子裡走多快；out：這一小步結束時，最快能往外走多快
      return T.MathUtils.clamp((s + Math.min(out, Math.sqrt(Math.max(0, s * s + 2 * r * (back - now))))) / r, 0, full); }
  };
}
