// 物理：讓東西照現實反應（重量、形狀、摩擦、彈性、碰撞）。只有通用規則，沒有替任何一樣東西安排事件。
// 外形直接由模型的三角網算出來：每一塊相連的面是一個凸塊；中空的東西（杯子、桶子）用一圈牆板加底；凹的家具直接用三角網。
import * as T from 'three'; import R from '@dimforge/rapier3d-compat';
import { MAT } from './physics/materials.js';
import { furniture } from './physics/furniture.js';
import { propShape } from './physics/prop-shape.js';
import { leaves } from './physics/leaves.js';
import { air } from './physics/air.js';
import { pressing } from './physics/pressing.js';
import { spots } from './physics/spots.js';
import { overlap } from './physics/overlap.js';
import { closer, group, ITEM, SHOT } from './common.js';
const V = T.Vector3, Q = T.Quaternion, G = 9.81;
const cap = v => Math.min(16, Math.max(9, v ? Math.hypot(v.x, v.y, v.z) : 0));   // 引擎算出離譜的速度時的上限；彈射出去的本來就比較快
let engine; export const loadEngine = () => (engine ||= R.init());   // 引擎檔跟模型同時下載，不用排隊
export async function createPhysics(ctx) {
  await loadEngine(); const { world: { scene, props }, player } = ctx, W = new R.World({ x: 0, y: -G, z: 0 }), live = new Map(), byCol = new Map(), parts = []; W.mapNewSoftBodies = () => {}; /* 引擎每走一步都把全部七百多個外形重新點名一次，只為了找它自己長出來的軟的東西；我們沒有用，每一步白花將近一成 */ W.lengthUnit = .1; W.integrationParameters.normalizedPredictionDistance = .25; W.numSolverIterations = 6;
  const meshes = (o, f = () => true) => { const l = []; o.traverse(m => { if (m.isMesh && !m.isSkinnedMesh && f(m)) l.push(m); }); return l; };
  const skim = new Map();   // 椅子跟哪些東西只是上下擦過：見 furniture.js
  const lab = { ctx, W, live, byCol, holds: (j, i) => api.holds(j, i) }, press = pressing(lab), { pinned } = press;
  const eased = { filterContactPair: (c, d) => {
    const a = byCol.get(c)?.own, b = byCol.get(d)?.own;
    if (skim.get(c)?.has(d) || skim.get(d)?.has(c)) return null;
    return pinned(a, b) || pinned(b, a) ? R.SolverFlags.EMPTY : R.SolverFlags.COMPUTE_IMPULSE;
  }, filterIntersectionPair: () => true }, queue = new R.EventQueue(true), pushed = [], turn = o => { const m = o.effectiveWorldInvInertia(); return new T.Matrix3().set(m.m11, m.m12, m.m13, m.m12, m.m22, m.m23, m.m13, m.m23, m.m33); }, step = () => W.step(queue, eased); /* 引擎要有事件佇列才會問 eased */
  const put = (desc, body, mat, is, hits, own) => { if (!desc) return null; const m = MAT[mat], c = W.createCollider(desc.setFriction(m[0]).setRestitution(m[1]).setCollisionGroups(group(is, hits & ITEM && is !== SHOT ? hits | SHOT : hits)) /* 會撞東西的也會被橡皮筋子彈打到；子彈彼此不撞，查空位時也不算（見 interact/gun.js） */, body); byCol.set(c.handle, { mat, own }); return c; };
  const fixed = W.createRigidBody(R.RigidBodyDesc.fixed()), slabs = new Set(), wall = c => slabs.has(c.handle);
  const pose = (o, b, wake) => { o.updateWorldMatrix(true, false); const p = o.getWorldPosition(new V()), q = o.getWorldQuaternion(new Q()); b.setTranslation(p, wake); b.setRotation(q, wake); return { p, q }; };
  const hush = b => { b.setLinvel({ x: 0, y: 0, z: 0 }, false); b.setAngvel({ x: 0, y: 0, z: 0 }, false); };
  const free = i => i.body.isEnabled() && !i.grip;
  const skin = i => (i.lax ? [...i.cols, i.lax.pad] : i.cols);   // 整個外形，連軟的外圈一起
  const there = c => c.parent()?.isEnabled() !== false;   // 剛拿走的東西要等引擎走一步才會從索引消失；房間靜止時不走，所以查空位時自己略過
  Object.assign(lab, { parts, fixed, meshes, put, pose, hush, free, skin, there, step, wall, slabs, skim, turn, pushed });
  const api = { R, W, live, parts, fixed, put, byCol, MAT, BALL: MAT.ball, rescued: 0, retry: 0, steps: 0, hits: 0, time: 0, fresh: true, get awake() { let n = 0; for (const i of live.values()) if (i.swing || free(i) && !i.body.isSleeping()) n++; return n + (this.shots?.awake || 0); } /* swing：手正揮出去，馬上要飛了 */,
    // 坐在椅子上用腳蹬地：給一點推力和轉力，帶著人的重量，撞到東西就停
    ride(turn, x, z, dt) { const i = live.get(props.chair), b = i.body, m = b.mass(); this.wake(i); b.applyImpulse({ x: x * m * 1.9 * dt, y: 0, z: z * m * 1.9 * dt }, true); const w = b.angvel().y; b.setAngvel({ x: 0, y: w + turn * 6.5 * dt, z: 0 }, true); },
    // 站著用手拉椅子的一點（l：椅子自己的座標）往 to 去：力氣有限，所以有重量、會轉、卡住就拉不動。回傳手離那一點多遠
    haul(l, to, dt) {
      const i = live.get(props.chair), b = i.body, at = l.clone().applyQuaternion(b.rotation()).add(b.translation()), d = to.clone().sub(at).setY(0), far = d.length();
      if (far > .015) { if (b.isSleeping()) this.wake(i); else i.still = false; }
      if (b.isSleeping()) return far;
      const v = b.velocityAtPoint(at), c = b.worldCom(), n = d.multiplyScalar(7).clampLength(0, 1.7).sub(v).setY(0), s = n.length();
      if (s < 1e-4) return far;
      n.divideScalar(s);
      const arm = (at.z - c.z) * n.x - (at.x - c.x) * n.z, j = Math.min(80 * dt, s * (1 - Math.exp(-12 * dt)) / (1 / b.mass() + arm * arm * b.effectiveWorldInvInertia().m22));
      b.applyImpulseAtPoint({ x: n.x * j, y: 0, z: n.z * j }, at, true);
      return far;
    },
    add(o) { const body = W.createRigidBody(R.RigidBodyDesc.dynamic().setCcdEnabled(true).setSleeping(true)); live.set(o, { o, body, n: o.userData.prop, cols: [], wait: 0, hit: -1, v: new V(), last: new V(), lq: new Q() }); if (this.built) this.shape(o); body.setEnabled(false); },
    // 把東西交給物理（從它現在畫面上的位置開始）；rest 表示原地靜止，等有人碰到才動
    adopt(o, rest, v, w) {
      if (this.pinned?.(o)) return this.remove(o, true); /* 掛在牆上的不歸物理 */
      const i = live.get(o), now = new T.Box3();
      o.updateWorldMatrix(true, true);
      if (o.userData.prop === 'paper_ball') { const inv = o.matrixWorld.clone().invert(); for (const m of meshes(o, m => m.visible)) now.union(new T.Box3().setFromBufferAttribute(m.geometry.attributes.position).applyMatrix4(inv.clone().multiply(m.matrixWorld))); if (now.getSize(new V()).distanceTo(i.size) > .01) this.shape(o); }
      i.grip = i.bang = null;
      i.max = cap(v);
      this.stir(i);
      i.body.setGravityScale(1, false);
      i.body.setEnabled(true);
      pose(o, i.body, !rest);
      i.body.setLinvel(v || { x: 0, y: 0, z: 0 }, !rest);
      i.body.setAngvel(w || { x: 0, y: 0, z: 0 }, !rest);
      i.wait = 0;
      i.still = !!rest;
      i.last.set(9, 9, 9);
      i.idle = 0;
      this.fresh = true;
      o.userData.fall = rest ? null : { v: 0 };
      i.body.wakeUp();
    },   // 靜止的也先醒著，settle() 建好接觸才讓它睡
    soft: c => byCol.get(c.handle)?.mat === 'cloth',
    // 這樣東西不再存在（紙被撕掉、換成別的）：連外形一起拿掉
    forget(o) { const i = live.get(o); if (!i) return; this.remove(o); for (const c of i.cols) byCol.delete(c.handle); W.removeRigidBody(i.body); live.delete(o); },
    remove(o, quiet) { const i = live.get(o); if (!i?.body.isEnabled()) return; if (!quiet) this.near(o); i.grip = null; i.body.setEnabled(false); o.userData.fall = null; },
    // 叫醒旁邊的東西：底下或旁邊被抽走時，它們要自己倒下來
    near(o, pad = .015) {
      const b = new T.Box3().setFromObject(o).expandByScalar(pad);
      this.shots?.rouse(b);
      const c = new T.Box3(), s = b.getSize(new V()).multiplyScalar(.5), m = b.getCenter(new V()), near = new R.Cuboid(s.x, s.y, s.z), no = { x: 0, y: 0, z: 0, w: 1 };
      for (const i of live.values()) if (i.o !== o && free(i) && i.body.isSleeping() && c.setFromObject(i.o).intersectsBox(b) && skin(i).some(k => k.intersectsShape(near, m, no))) this.wake(i); /* 看真的外形：螢幕底下空空的地方放著杯子，拿走杯子不關螢幕的事 */
    }, wake(i) { i.body.wakeUp(); i.wait = i.idle = 0; this.stir(i); i.still = false; if (!i.chair) i.o.userData.fall ||= { v: 0 }; },
    // 手抓著：用有限的力氣跟著手走，所以會撞倒輕的東西、推不動牆
    grip(o, to) { const i = live.get(o); if (!i.grip) { this.adopt(o, false); i.body.setGravityScale(0, true); o.userData.fall = null; i.grip = { p: new V(), q: o.getWorldQuaternion(new Q()) }; } i.grip.p.copy(to); }, release(o, v, w) {
      const i = live.get(o);
      i.grip = null;
      i.max = cap(v);
      this.stir(i);
      i.body.setGravityScale(1, true);
      i.body.setLinvel(v, true);
      i.body.setAngvel(w, true);
      i.v.copy(v); /* 是手丟的，不是被撞的 */
      i.wait = 0;
      o.userData.fall = { v: 0 };
    },
    push(o, at, dir, k) { const i = live.get(o); if (!i || !free(i) || i.chair && player.seat) return; this.wake(i); const j = i.kg * Math.min(i.chair ? 2.2 : 3, .5 + 1.1 / Math.sqrt(i.arm || i.kg)) * k * Math.sqrt(1 + (i.brace || 0) / i.kg) /* 被壓著時暫時變重（見 brace）：照能量補回來，被摩擦力拖停前滑的距離才跟原本的重量一樣 */; i.body.applyImpulseAtPoint({ x: dir.x * j, y: Math.max(0, dir.y) * j, z: dir.z * j }, at, true); },
    drive(i, h) {
      const { p, q } = i.grip, b = i.body, c = b.translation(), r = b.rotation(), v = new V(p.x - c.x, p.y - c.y, p.z - c.z).multiplyScalar(14).clampLength(0, i.grip.max || 3.5), d = q.clone().multiply(new Q(r.x, r.y, r.z, r.w).invert());
      if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
      const w = new V(d.x, d.y, d.z).multiplyScalar(24).clampLength(0, i.grip.care ? 3 : 9), a = b.linvel(), e = b.angvel(), f = 1 - Math.exp(-h * 45);
      if (i.grip.care) { /* 上面疊著東西：起步、停下都不超過摩擦撐得住的程度 */ const k = i.grip.care, g = new V(v.x, 0, v.z).clampLength(0, .9 * Math.sqrt(2 * k * Math.hypot(p.x - c.x, p.z - c.z))); g.x -= a.x; g.z -= a.z; g.multiplyScalar(f).clampLength(0, k * h); v.x = a.x + g.x / f; v.z = a.z + g.z / f; }
      b.setLinvel({ x: a.x + (v.x - a.x) * f, y: a.y + (v.y - a.y) * f, z: a.z + (v.z - a.z) * f }, true);
      b.setAngvel({ x: e.x + (w.x - e.x) * f, y: e.y + (w.y - e.y) * f, z: e.z + (w.z - e.z) * f }, true);
    },
    // 抽屜夾到東西時壓得多深（公尺）：它自己壓進東西裡，或是被它頂著的東西壓進了桌板、櫃體
    pinch(k) {
      let far = 0;
      const held = new Set(), press = (c, d, own) => W.contactPair(c, d, m => { for (let j = 0; j < m.numContacts(); j++) { const x = -m.contactDist(j); if (own && x > -.001) held.add(own); if (own?.pushed !== this.steps) far = Math.max(far, x); /* 這一步才推回來的，引擎記的還是推回來以前的深度 */ } });
      for (let n = 0; n < k.go.numColliders(); n++) { const c = k.go.collider(n); W.contactPairsWith(c, d => { const own = byCol.get(d.handle)?.own; if (own && own.body && !own.grip) press(c, d, own); }); }
      for (const i of held) for (const c of i.cols) W.contactPairsWith(c, d => { if (d.parent()?.isFixed() && !this.soft(d)) press(c, d); }); return far; },
    // 畫面一卡，抽屜一步就走一公分，裡面滾著的紙捲撞上前板會衝進去：會被當成夾到，再深一點就穿到外面。沒有人擋著的，當場退回板子表面；有東西頂著的是真的夾到，不動它
    keep(k, act) {
      if (!/__drawer_/.test(k.o.name)) return;
      let z;
      for (const i of act) {
        if (i.o.parent !== k.o || i.grip || i.body.isSleeping()) continue;
        const { far, out } = this.deep(i, c => c.parent()?.handle === k.go.handle);
        if (far < .004) continue;
        z ||= new V(0, 0, 1).applyQuaternion(k.q);
        if (Math.abs(out.dot(z)) < .7 || this.squeezed(k, i, out)) continue;
        i.pushed = this.steps;
        const b = i.body, t = b.translation(), v = new V().copy(b.linvel()), into = Math.min(0, v.clone().sub(k.go.linvel()).dot(out));
        b.setTranslation(out.clone().multiplyScalar(far).add(t), true);
        b.setLinvel(v.addScaledVector(out, -into), true);
      }
    },
    // 有沒有抽屜以外的東西，從另一邊把它往板子壓（out 是板子把它往外推的方向）。中間可以隔著抽屜裡別的東西；只是從上面、旁邊碰到的不算
    squeezed(k, i, out) {
      const all = new Set([i]);
      let yes = false;
      for (const j of all) for (const c of j.cols) W.contactPairsWith(c, d => {
        if (yes || d.parent()?.handle === k.go.handle) return;
        W.contactPair(c, d, (m, flip) => { const n = m.normal(); if ((n.x * out.x + n.y * out.y + n.z * out.z) * (flip ? 1 : -1) > -.5) return; if (!closer(m, .002)) return; const o = byCol.get(d.handle)?.own; if (o?.body && live.has(o.o) && o.o.parent === k.o && !o.grip) all.add(o); else yes = true; });
      });
      return yes;
    },
    // 椅子有輪子，永遠貼著地板站直；引擎的鎖軸在硬擠時會慢慢歪掉，每一步都扶正
    upright() { const b = live.get(props.chair)?.body; if (!b || b.isSleeping()) return; const t = b.translation(), r = b.rotation(), n = Math.hypot(r.y, r.w) || 1; if (Math.abs(t.y) + Math.abs(r.x) + Math.abs(r.z) < 1e-6) return; b.setTranslation({ x: t.x, y: 0, z: t.z }, false); b.setRotation({ x: 0, y: r.y / n, z: 0, w: r.w / n }, false); },
    update(dt) {
      if (dt < 1e-4) return false;
      const me = this.me, body = player.body(), p = body || player.pos, on = !!body, my = 1.6 + p.y, mp = me.translation(), seat = live.get(props.chair), rides = !!player.seat?.node;
      let moving = 0;
      if (seat && seat.rider.isEnabled() !== rides) { seat.rider.setEnabled(rides); seat.body.recomputeMassPropertiesFromColliders(); if (rides) this.wake(seat); }
      const far = Math.hypot(p.x - mp.x, p.z - mp.z);
      if (!on) { if (me.isEnabled()) me.setEnabled(false); } else {
        const up = !me.isEnabled(), swap = this.pose !== body.k, hop = far > .5 || swap || Math.abs(mp.y - my) > .01;
        if (swap) { this.pose = body.k; for (const [k, c] of this.poses) c.setEnabled(k === body.k); }
        if (hop) me.setRotation({ x: 0, y: Math.sin(body.yaw / 2), z: 0, w: Math.cos(body.yaw / 2) }, false);
        if (up) me.setEnabled(true);
        if (hop) { me.setTranslation({ x: p.x, y: my, z: p.z }, false); me.setLinvel({ x: 0, y: 0, z: 0 }, false); }
        if (up || hop) for (const i of live.values()) { const t = i.body.translation(); if (free(i) && Math.hypot(t.x - p.x, t.z - p.z) < .7) { i.body.wakeUp(); this.fresh = true; } }
        if (!hop) if (far > .002) moving = 1; else if (!me.isSleeping()) { hush(me); if (![...live.values()].some(i => i.body.isEnabled() && !i.body.isSleeping())) me.sleep(); }
      }
      const shift = [], swap = (k, on) => { const [a, b] = on ? [k.go, k.body] : [k.body, k.go]; k.on = on; a.setTranslation(k.p, true); a.setRotation(k.q, true); a.setEnabled(true); b.setEnabled(false); this.near(k.o, .03); };   // 抽屜與門停著時是固定的，動的時候才換成會動的那一個：引擎裡擱在會動物體上的東西，一起睡再被叫醒時會直接穿過去
      for (const k of parts) {
        k.o.updateWorldMatrix(true, false);
        const a = k.o.getWorldPosition(new V()), b = k.o.getWorldQuaternion(new Q());
        if (a.distanceToSquared(k.p) > 1e-10 || Math.abs(b.dot(k.q)) < 1 - 1e-9) {
          if (this.jump || a.distanceTo(k.p) > .15 || b.angleTo(k.q) > .5) { k.p.copy(a); k.q.copy(b); k.body.setTranslation(a, false); k.body.setRotation(b, false); if (k.on) swap(k, false); else if (!this.jump) this.near(k.o, .03); continue; }
          if (!k.on) swap(k, true);
          shift.push([k, k.p.clone(), k.q.clone(), a, b]);
          k.p.copy(a);
          k.q.copy(b);
          moving = 1;
        } else if (k.on) swap(k, false);
      }
      this.jump = false;
      if (this.fresh) this.settle(); if (this.shots?.awake) moving = 1; for (const i of live.values()) if (i.grip || (free(i) && !i.body.isSleeping())) moving = 1; if (!moving) { this.since = this.time; for (const i of live.values()) i.since = i.here = this.time; return false; }
      const n = Math.max(1, Math.ceil(dt * 110)), h = dt / n; W.timestep = h; const act = [...live.values()].filter(i => i.body.isEnabled() && !i.chair); this.rouse();
      for (let s = 1; s <= n; s++) {
        this.steps++;
        for (const [k, a, b, c, d] of shift) { k.go.setNextKinematicTranslation(new V().lerpVectors(a, c, s / n)); k.go.setNextKinematicRotation(b.clone().slerp(d, s / n)); }
        if (on && moving && far > .002 && far <= .5) { const c = me.translation(), v = new V(p.x - c.x, 0, p.z - c.z).multiplyScalar(1 / (h * (n - s + 1))).clampLength(0, 2.2); me.setLinvel({ x: v.x, y: 0, z: v.z }, true); }
        for (const i of act) { if (i.grip) this.drive(i, h); else if (i.air) this.wind(i, h); else if (i.round) this.roll(i, h); i.v.copy(i.body.linvel()); if (i.tipped) i.tipped(h); }
        this.shots?.before(h);
        if (act.some(i => i.laid)) for (const i of act) i.y = i.body.worldCom().y;
        let crowd;
        for (const i of act) if (i.lax) this.give(i, h, crowd ||= this.crowd());
        const dozed = s === 1 ? this.doze() : [];
        if (s === 1) this.mind(act, dt); this.sweep(act, h); step(); this.tuck(dozed);
        for (const b of pushed.splice(0)) b.resetForces(false), b.resetTorques(false);
        this.time += h;
        const most = this.most();
        for (const i of act) if (i.air?.leaf) this.press(i); else if (!i.chair) this.brace(i, most);
        this.upright();
        this.knock(act, h);
        this.shots?.after(h);
        for (const [k] of shift) this.keep(k, act); }
      if (shift.length || (on && far > .002)) this.since = this.time;
      this.hunts();
      let any = false;
      for (const i of live.values()) { if (!i.body.isEnabled()) continue; const b = i.body, sleeping = b.isSleeping(); i.nod = sleeping ? (i.nod || 0) + dt : 0; if (i.nod > .5) i.since = i.here = this.time; if (sleeping && i.still) continue; const t = b.translation(), r = b.rotation(), v = b.linvel(), w = b.angvel(), q = new Q(r.x, r.y, r.z, r.w), pos = new V(t.x, t.y, t.z);
        // 飛得很快又尖的東西，引擎偶爾會讓它衝進牆或地板幾公分：當場退回表面，不讓它再往裡面去
        if (!i.chair && !sleeping && (Math.abs(t.x) > 1.76 || t.z > 2.16 || t.z < -2.16 || t.y < .04)) {
          const { far, out } = this.deep(i, wall);
          if (far > .008) {
            const into = Math.min(0, out.x * v.x + out.y * v.y + out.z * v.z);
            if (out.y > .5) for (const j of this.over(i)) { const m = j.body.translation(), u = j.body.linvel(); j.body.setTranslation({ x: m.x, y: m.y + out.y * far, z: m.z }, true); j.body.setLinvel({ x: u.x, y: Math.max(0, u.y), z: u.z }, true); } /* 被重物砸進地板的，退回來時連壓在上面的一起抬，不然它會穿進上面那樣裡 */
            pos.addScaledVector(out, far);
            b.setTranslation(pos, true);
            b.setLinvel({ x: v.x - out.x * into, y: v.y - out.y * into, z: v.z - out.z * into }, true);
            Object.assign(t, { x: pos.x, y: pos.y, z: pos.z });
          }
        }
        if (!i.chair && (!Number.isFinite(t.x + t.y + t.z) || Math.abs(t.x) > 1.85 || t.z > 2.25 || t.z < -2.3 && (t.z < -2.98 || t.x < -1.32 || t.x > .72) || t.y < -.08 || t.y > 2.55)) { this.rescued++; pos.set(T.MathUtils.clamp(t.x || 0, -.9, .9), 1, T.MathUtils.clamp(t.z || 0, -.4, .9)); b.setTranslation(pos, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); }
        const speed = Math.hypot(v.x, v.y, v.z), max = i.max || 9;
        if (speed > max) b.setLinvel({ x: v.x / speed * max, y: v.y / speed * max, z: v.z / speed * max }, true);
        const par = i.o.parent;
        par.updateWorldMatrix(true, false);
        if (!i.last || pos.distanceToSquared(i.last) > 1e-9 || q.angleTo(i.lq) > 1e-4) { any = true; (i.last ||= new V()).copy(pos); (i.lq ||= new Q()).copy(q); }
        i.o.position.copy(par.worldToLocal(pos));
        i.o.quaternion.copy(par.getWorldQuaternion(new Q()).invert().multiply(q));
        if (i.chair) { this.track(i); i.still = sleeping; if (sleeping) ctx.save(); continue; }
        if (i.grip) { i.into = null; continue; }
        this.calm(i, pos, q, dt);
        if (!sleeping) { this.floor(i); this.jam(i, speed); }
        i.lull = speed < .02 && Math.hypot(w.x, w.y, w.z) < .3 ? (i.lull || 0) + dt : 0;
        i.idle = !i.lull ? 0 : sleeping ? Math.min(i.idle || 0, .4) /* 被碰醒之後，要再靜一下才又提早睡 */ : (i.idle || 0) + dt;   // 醒著而且停了多久。跟 lull 不同，重新擺過、被叫醒就從頭算，不然剛放下、還陷在地毯裡的也算停很久了
        const busy = speed > .025 || Math.hypot(w.x, w.y, w.z) > .25;
        i.wait = busy ? 0 : i.wait + dt;
        if (sleeping && !i.still && !i.hunt) ctx.save();
        i.still = sleeping && !i.hunt;
        if ((sleeping || i.wait > .2) && !i.hunt /* 還在找空位的不算停好，不存 */) { if (i.o.userData.fall) { i.o.userData.fall = null; this.house(i); ctx.save(); } } else i.o.userData.fall ||= { v: 0 }; }
      for (const [k] of shift) { k.jam = this.pinch(k); } if (!shift.length && (!on || far <= .002)) this.nap(); if (any) ctx.world.shadows(); return any; },
    // 醒著的東西，碰著它的也要一起醒。整個房間睡著後只推醒底下那一樣時，引擎要到算的那一步才叫醒躺在上面的，會算出極大的力，把兩樣都彈飛
    rouse() {
      const all = [...live.values()].filter(i => i.body.isEnabled()), up = all.filter(i => !i.body.isSleeping());
      if (up.length === all.length) return;
      for (const i of up) for (const c of i.cols) W.contactPairsWith(c, d => { const j = byCol.get(d.handle)?.own; if (j?.body?.isEnabled() && (j.shot || live.has(j.o)) && j.body.isSleeping()) W.contactPair(c, d, m => { if (m.numContacts() && j.body.isSleeping()) { j.body.wakeUp(); up.push(j); } }); });
    },
    // 停在同一點一陣子卻還在微微抖（卡在枕頭縫之類）：加大阻尼讓它靜下來；真的又動了 3 mm 或 3 度就恢復
    calm(i, p, q, dt) {
      const a = i.spot ||= { p: new V(9, 9, 9), q: new Q(), t: 0 };
      if ((i.around ||= new V(9, 9, 9)).distanceTo(p) > .05) { i.around.copy(p); i.here = this.time; }
      if (a.p.distanceTo(p) > .003 || a.q.angleTo(q) > .05) { a.p.copy(p); a.q.copy(q); a.t = 0; } else if (i.tips) a.t = 0; else a.t += dt;
      const on = a.t > 1.5;
      if (!on && i.calm) this.stir(i, true);
      i.calm = on;
      this.drag(i, on || i.under?.size /* 被壓著的紙動不了 */ ? 1 : Math.round(T.MathUtils.clamp((this.time - (i.since ?? this.time) - 5) / 3, 0, 1) * 8) / 8);
    },   // 沒人碰它、也沒被撞，卻動了五秒以上（圓的東西慢慢滾、卡著搖）：阻力漸漸加大
    stir(i, self) { if (!self) { i.since = i.here = this.since = this.time; i.tries = i.nudged = 0; i.hunt = null; } if (i.spot) i.spot.t = 0; i.calm = false; this.drag(i, 0); }, drag(i, k) { if (i.k === k || !i.damp) return; i.k = k; i.fly = false; i.body.setLinearDamping(i.damp[0] + (12 - i.damp[0]) * k); i.body.setAngularDamping(i.damp[1] + (30 - i.damp[1]) * k); },
    // 讀檔後姿勢也擺好了：身體直接放到定位、椅子直接算有人坐著，整個房間再一起睡著。讓 update() 自己補的話，身體會從存檔的位置一路滑過去，把椅子推醒，本來靜止的整桌東西就跟著滑
    land() {
      const seat = live.get(props.chair), rides = !!player.seat?.node;
      if (seat && seat.rider.isEnabled() !== rides) { seat.rider.setEnabled(rides); seat.body.recomputeMassPropertiesFromColliders(); }
      this.pose = null;   // 當作剛換姿勢：直接放過去，不用滑的
      const all = [...live.values()].filter(i => i.body.isEnabled());
      if (all.every(i => i.still)) { for (const i of all) i.body.wakeUp(); this.fresh = true; }   // 舊存檔裡沒有的新東西還沒躺定時，睡不回去，就不要吵醒別人
      this.update(.001);
    },
    // 引擎的連續碰撞檢查（看整段路有沒有撞到）不管有沒有東西在飛，每一步都要把全部外形重新排一次，佔引擎兩成多。所以只在真的有東西一步走超過 3.3 公分（大約每秒 4 公尺）時才開；比這慢的，接觸本來就會提早算好（setSoftCcdPrediction：看得到的距離跟著速度變長），薄薄的書、桶壁也擋得住。飛鏢和鉛筆例外（tipped）：提早算好的接觸會在針尖碰到靶面之前就把它擋下來、插不住，所以不提早；又細又輕，慢慢動也會被別的東西擠進地板，所以有在動就開。橡皮筋子彈又薄又輕，也是每秒 1 公尺以上就開
    // 紙、紙捲、小盒子這些很輕的，和靠近它們的東西（near）也例外：setSoftCcdPrediction 會把下一步還碰不到的接觸整個丟掉，平常 2.5 公分內就先算好的緩衝就沒了，落下來的杯子會直接穿過紙捲。所以這時不用它，並且早一點就開連續檢查
    sweep(act, h) { const quick = (b, far) => { const v = b.linvel(); return v.x * v.x + v.y * v.y + v.z * v.z > far * far / h / h; }; W.maxCcdSubsteps = act.some(i => !i.body.isSleeping() && quick(i.body, i.tipped ? .001 : i.near || .033)) || this.shots?.list.some(i => i.live && !i.body.isSleeping() && quick(i.body, .008)) ? 1 : 0; },
    // 每一格看一次誰要提早看：只有每秒 0.25 公尺以上、又不靠近很輕的東西的。慢慢放下、快停住的靠平常 2.5 公分的緩衝撐著，沒有它會陷進桌墊，停在三、四公釐上面的也不算疊著（見 cargo.js）。睡著的也不提早看：只要兩個裡有一個開著，引擎就會丟掉它們之間的緩衝
    mind(act, dt) {
      const light = []; for (const i of act) if (i.kg < .02 && !i.tipped) { i.com = new V().copy(i.body.worldCom()); light.push(i); }
      const near = i => { const b = i.body, c = b.worldCom(), r = i.size.length() / 2 + .04, far = .03 + i.v.length() * dt * 1.5; let t; return light.some(j => { const m = j.size.length() / 2 + far; if (j.com.distanceTo(c) > r + m) return false; t ||= [new V().copy(b.translation()), new Q().copy(b.rotation()).invert()]; return i.local.distanceToPoint(j.com.clone().sub(t[0]).applyQuaternion(t[1])) < m; }); };
      const slim = s => Math.max(Math.min(s.x, s.y), Math.min(Math.max(s.x, s.y), s.z)) < .02;   // 原子筆這種細長的只有一公分粗，一步走 4 公釐就要開，不然筆身會壓進地板
      for (const i of act) {
        if (i.tipped) continue; const awake = !i.body.isSleeping(); i.near = !awake ? 0 : i.kg < .02 ? (slim(i.size) ? .004 : .025) : near(i) ? .015 : 0;
        const far = awake && !i.near && i.v.lengthSq() > .0625; if (far !== !!i.far) i.body.setSoftCcdPrediction((i.far = far) ? .15 : 0);
      }
    },
    // 剛讓它們睡的，走完這一步馬上核對。那一堆裡要是剛有東西離開，引擎得先把堆拆開，這一步還不收：標成睡著的照樣受重力、卻不算接觸，會直接穿過地板掉出去。沒收的放回原位、叫醒，下次再試，那時通常已經拆好了
    tuck(list) {
      for (const [i, p, q] of list) {
        const b = i.body, v = b.linvel();
        if (!b.isSleeping() || !(v.x || v.y || v.z)) continue;
        b.setTranslation(p, false); b.setRotation(q, false); hush(b); b.wakeUp();
      }
    },
    // 一堆東西彼此碰著、每一樣都停了半秒，就讓這一堆先睡：引擎自己要等兩秒，亂丟時三十樣醒著的，真的在動的只有五樣，其餘都白算。之後有東西碰到，引擎照舊整堆叫醒
    // 要整堆一起睡（引擎以「連在一起的一堆」為單位）；堆裡有一樣還在動、被拿著、在找空位，或碰到人、開著的抽屜，就都不睡
    early: true,   // 一開始擺放東西時關掉：那時不趕時間，而且房間一開始的樣子不能因此改變
    doze() {
      const list = [];
      if (!this.early || this.time - (this.dozed ?? -1) < .1) return list;
      this.dozed = this.time;
      const sound = i => this.deep(i).far < .001;   // 還陷在別的東西或地毯裡的，引擎正在一點一點推出來：照引擎原本的兩秒，不提早睡。睡早了，紙會留在盒底裡，盒子會矮在地毯裡打不開
      const seen = new Set(), still = i => !i.grip && !i.hunt && (i.chair ? Math.hypot(i.body.linvel().x, i.body.linvel().z, i.body.angvel().y) < .01 : i.last.distanceToSquared(i.body.translation()) < 1e-8 /* 上一格之後被人移到別處的，還沒開始掉，不算停了 */ && (i.idle > 2 || (i.idle > .5 && sound(i))));
      for (const i of live.values()) {
        if (seen.has(i) || i.chair || !i.body.isEnabled() || i.body.isSleeping() || !still(i)) continue;
        const pile = new Set([i]); let ok = true;
        for (const j of pile) {
          ok &&= still(j);
          for (const c of ok ? j.cols : []) W.contactPairsWith(c, d => {
            const k = byCol.get(d.handle)?.own;
            if (!ok || pile.has(k) || !d.parent() || d.parent().isFixed()) return;
            W.contactPair(c, d, m => { if (!m.numContacts()) return; if (k?.body && live.get(k.o) === k && !seen.has(k)) pile.add(k); else ok = false; });
          });
          if (!ok) break;
        }
        for (const j of pile) { seen.add(j); if (ok) { list.push([j, j.body.translation(), j.body.rotation()]); hush(j.body); j.body.sleep(); } }
      }
      return list;
    },
    // 每一樣都在原地待滿 2.5 秒了，引擎卻還不讓誰睡：全部一起睡。卡在縫裡彈個不停的，十二秒沒有人碰也算
    nap() {
      if (this.time < this.retry || this.shots?.busy || [...live.values()].some(i => i.hunt)) return;
      const slow = i => {
        const v = i.body.linvel(), w = i.body.angvel();
        return Math.hypot(v.x, v.y, v.z) < .02 && Math.hypot(w.x, w.y, w.z) < .3;
      }, rested = i => i.eased >= i.since ? this.time - i.eased > (slow(i) ? .4 : this.time - this.since > 8 ? 1.5 : 4) : (i.calm && i.spot.t > 2.5) || (i.k === 1 && i.lull > 2.5) /* 阻力加到底了還在用看不出來的速度慢慢爬 */ || (i.air && i.k === 1 && this.time - i.here > 6) /* 很輕的紙插在衣服堆裡會一直微微顫，阻力到底了還在原地就算停了 */ || ((i.nudged || 0) > 7 && this.time - i.eased > 1.5 && slow(i)) /* 退了八次都解不開，只剩看不出來的抖 */ || this.time - i.since > 12 || this.time - this.since > 12 || this.time - Math.max(i.here + 12, (i.eased ?? 0) + 1.5) > 0 /* 夾在縫裡一直敲：每敲一下 since 都重來，改看它十二秒沒離開原地 */, all = [...live.values()].filter(i => i.body.isEnabled()), off = i => i.body.isSleeping(), down = all.every(off) && !this.shots?.awake;
      if (down && this.tidy) return;
      if (!down && !all.every(i => !i.grip && (off(i) || (i.chair ? Math.hypot(i.body.linvel().x, i.body.linvel().z, i.body.angvel().y) < .01 : rested(i))))) { this.tidy = false; return; }
      if (all.filter(i => !i.chair).sort((a, b) => (a.tries || 0) - (b.tries || 0) /* 兩樣互卡時輪流退，不要總是同一樣 */ || b.body.translation().y - a.body.translation().y).map(i => this.ease(i)).some(Boolean)) { this.tidy = false; return; }
      this.tidy = true;
      if (down) return;
      const shot = (this.shots?.list || []).filter(i => i.live), held = [...all, ...shot].map(i => [i, i.body.translation(), i.body.rotation()]);   // 射出去的橡皮筋也要核對：漏了它，躺在枕頭上的會一直往下掉又被放回來，整間再也睡不著
      for (const i of all) { hush(i.body); i.body.sleep(); }
      this.shots?.sleep();
      hush(this.me);
      this.me.sleep();
      step(); /* 跟 settle() 一樣，睡著後再走一步：不然下次只推醒底下那樣，躺在它上面的還睡著，引擎那一步會算出極大的力，把兩樣都彈飛 */
      this.tuck(held);
      if (![...all, ...shot].every(off)) { for (const i of shot) if (!i.body.isSleeping()) { i.body.setEnabled(false); i.body.setEnabled(true); this.retry = this.time + .3; } this.me.wakeUp(); this.tidy = false; return; }   // 橡皮筋很輕，引擎有時就一直不算它的接觸，拿掉再放回去才會重新算。有橡皮筋時每一格都試，引擎永遠沒空拆，所以隔 .3 秒。引擎這一步沒收下（標成睡著卻在往下掉）：已經放回原位叫醒，正常走一步再睡。當場重試沒有用，試十二次照樣不收
      for (const i of all) { if (!i.still && !i.chair) { i.o.userData.fall = null; this.house(i); } i.still = true; }
      ctx.save();
    },
    // 擺設時不小心疊進彼此或陷進家具的東西，先讓它們自己讓開，房間才從合理的樣子開始
    relax() {
      this.settle();
      const own = new Set();
      for (const i of live.values()) if (!i.chair) for (const c of i.cols) W.contactPairsWith(c, d => { const j = byCol.get(d.handle)?.own, item = j?.body && live.has(j.o); if (!j?.chair) W.contactPair(c, d, m => { if (closer(m, item ? -.002 : -.001)) { own.add(i.o); if (item) own.add(j.o); } }); });
      for (const o of own) this.adopt(o, false);
      this.early = false;
      for (let n = 0; own.size && n < 150 && this.awake; n++) this.update(.02);
      this.early = true;
      for (const o of own) this.adopt(o, true);
      this.settle();
      return own.size;
    },
    // 剛擺好的東西先醒著走極短的兩步，讓引擎認得誰壓著誰，再睡著。順序不能反：睡著的東西引擎不建接觸，之後被叫醒時會先往下掉兩公分
    // 強制睡著只能全部一起：引擎以「連在一起的一堆」為單位算醒睡，堆還會隔一陣子才拆開；只讓其中幾個先睡，它們會繼續受重力卻不算接觸，直接穿過層板。有東西還在動時就讓引擎自己判斷
    settle() {
      this.fresh = false;
      W.timestep = 2e-4;
      for (let n = 0; n < 2; n++) { step(); const most = this.most(); for (const i of live.values()) if (!i.body.isEnabled()) continue; else if (i.air?.leaf) this.press(i); else if (!i.chair) this.brace(i, most); }
      const all = [...live.values()].filter(i => i.body.isEnabled());
      for (const i of all) if (i.still) hush(i.body);
      if (all.every(i => i.still && !i.grip)) { for (const i of all) i.body.sleep(); hush(this.me); this.me.sleep(); step(); /* 睡著後再走一步，引擎才會把哪些東西堆在一起定案；少了它，之後被叫醒的書會陷進層板 */ }
    },
    // 停下來之後看它在不在抽屜裡：在的話就歸那個抽屜管，跟著存檔
    house(i) { const o = i.o, home = this.drawer(new T.Box3().setFromObject(o).getCenter(new V()))?.o || scene; if (o.parent !== home) home.attach(o); },
    track(i) {
      if (!i.box) return;
      const o = i.o, a = i.half ||= (() => {
        const s = i.box.getSize(new V()), y = o.rotation.y, c = Math.abs(Math.cos(y)), n = Math.abs(Math.sin(y));
        const d = c * c - n * n || 1;
        return new V((s.x * c - s.z * n) / d / 2, 0, (s.z * c - s.x * n) / d / 2);
      })(), e = new T.Euler().setFromQuaternion(o.getWorldQuaternion(new Q()), 'YXZ').y, c = Math.abs(Math.cos(e)), n = Math.abs(Math.sin(e)), p = o.getWorldPosition(new V()), x = a.x * c + a.z * n, z = a.x * n + a.z * c;
      i.box.turn = { x: p.x, z: p.z, yaw: e, w: Math.abs(a.x), d: Math.abs(a.z) };
      i.box.min.x = p.x - x;
      i.box.max.x = p.x + x;
      i.box.min.z = p.z - z;
      i.box.max.z = p.z + z;
    },
    // 撞擊聲：看這一步速度被改變了多少，聲音跟著雙方材質與力道走。不用引擎的「開始接觸」事件：它會比真的碰到早一點
    // 一次撞擊的減速會分在兩三步裡（引擎先煞住、下一步才貼上），所以從第一步起算 20 毫秒，把整段速度變化當作一次
    knock(act, h) {
      for (const i of act) {
        const v = i.body.linvel(), b = i.bang;
        if (b) { if (this.time < b.due) continue; i.bang = null; const t = this.time - b.from, d = Math.hypot(v.x - b.x, v.y - b.y + (i.grip ? 0 : G * t), v.z - b.z); this.bang(i, b.hit, Math.max(d, b.d)); continue; }
        if (this.time - i.hit < .07) continue;
        const d = Math.hypot(v.x - i.v.x, v.y - i.v.y + (i.grip ? 0 : G * h), v.z - i.v.z);
        if (d < .16) continue;
        let hit = null;
        const near = .003 + i.v.length() * h;
        for (const c of i.cols) W.contactPairsWith(c, o => { const y = byCol.get(o.handle); if (hit && y?.own?.kg !== undefined) return; W.contactPair(c, o, m => { if (closer(m, near)) hit = y; }); });
        if (hit && d > .6) this.since = this.time;
        if (hit) i.bang = { hit, d, x: i.v.x, y: i.v.y, z: i.v.z, from: this.time - h, due: this.time + .02 };
      }
    },
    bang(i, hit, d) {
      if (d > .5) i.since = this.time;
      hit.own?.struck?.(i, d);
      const soft = MAT[hit.mat][3], j = hit.own;
      if (j?.kg > i.kg && !j.chair && this.time - j.hit < .05) return;
      i.hit = this.time;
      const vol = Math.min(1, ((d - .1) / 4) ** .75 * (.45 + Math.min(.75, Math.sqrt(i.kg) * .75)) * (.25 + .75 * soft));
      if (vol > .015) { ctx.sound(soft < .3 ? 'hit_soft' : i.m[2], i.o, vol); this.hits++; }
    },   // 兩樣東西互撞時各響各的；重的那個剛響過就不重複
    getState() { const c = props.chair; return c && live.has(c) ? { chair: [...c.position.toArray(), ...c.quaternion.toArray()].map(x => +x.toFixed(4)) } : null; }, setState(s) {
      this.jump = true;
      const c = props.chair, i = live.get(c);
      if (!i) return;
      const h = i.home ||= [...c.position.toArray(), ...c.quaternion.toArray()], a = Array.isArray(s?.chair) && s.chair.length === 7 && s.chair.every(Number.isFinite) && Math.abs(s.chair[0]) < 1.8 && Math.abs(s.chair[2]) < 2.2 ? s.chair : h;
      c.position.fromArray(a);
      c.quaternion.fromArray(a, 3).normalize();
      pose(c, i.body, false);
      i.body.setLinvel({ x: 0, y: 0, z: 0 }, false);
      i.body.setAngvel({ x: 0, y: 0, z: 0 }, false);
      i.body.sleep();
      i.still = true;
      this.track(i);
    },
    // 其餘的方法分在 physics/ 底下，全部接在同一個 api 上，彼此用 this 呼叫
    ...furniture(lab), ...propShape(lab), ...leaves(lab), ...air(lab), ...press.methods, ...spots(lab), ...overlap(lab)
  };
  return api;
}
