// Water in the air: small lumps that fall, land in a cup or on something, and are drawn joined up as one jet.
import * as T from 'three';
import { JET } from './water-look.js';
import { ANY } from '../common.js';
const V = T.Vector3, UP = new V(0, 1, 0), G = 9.81, ML = 1e-6, TICK = 1 / 60, DROPS = 96, clamp = T.MathUtils.clamp;
export function createDrops(ctx, now, look, puddles) {
  const { world } = ctx, { scene, closeup } = world, phys = ctx.physics, { R: RAP, W, live } = phys, { list, by, drops, p, v, n, m4, up, acc, was, close, tray, save } = now, { own, shader, quiet } = look, { under, land } = puddles;
  const out = (c, vol, at, vel, id = 0) => { if (vol <= 0) return; let last = drops[drops.length - 1]; if (drops.length >= DROPS) { last.vol += vol; return; } drops.push({ vol, p: at.clone(), v: vel.clone(), from: c, id, age: 0, prev: id ? [...drops].reverse().find(d => d.id === id && d.age < .1) || null : null, close: close(c), slid: 0 }); };
  const jets = new T.InstancedBufferGeometry(), pill = new T.SphereGeometry(1, 16, 10);
  jets.index = pill.index;
  jets.setAttribute('position', pill.attributes.position);
  jets.setAttribute('normal', pill.attributes.normal);
  const A = new T.InstancedBufferAttribute(new Float32Array(DROPS * 4), 4), B = new T.InstancedBufferAttribute(new Float32Array(DROPS * 4), 4);
  jets.setAttribute('a', A);
  jets.setAttribute('b', B);
  jets.instanceCount = 0;
  const jet = quiet(new T.Mesh(jets, shader(JET, own)));
  jet.name = 'water_drops';
  jet.frustumCulled = false;
  jet.visible = false;
  scene.add(jet);
  let step = 0;   // the cups stay where they are during one step: turn each one's place around once, not for every drop
  const inside = c => { if (c.step !== step) { c.step = step; (c.inv ||= new T.Matrix4()).copy(c.mesh.matrixWorld).invert(); } return c.inv; };
  const holds = (c, x) => x.y > c.floor - .004 && x.y < c.rim && Math.hypot(x.x, x.z) < c.r0 + c.k * (x.y - c.floor);   // 這個點（容器自己的座標）在它裡面
  const into = (d, a, b) => {
    for (const c of list) {
      if (close(c) || (d.from === c && d.age < .25)) continue;
      if (Math.abs(b.x - c.at.x) > .3 || Math.abs(b.z - c.at.z) > .3 || b.y - c.at.y > .5 || b.y - c.at.y < -.3) continue;
      const inv = inside(c), x = v.copy(a).applyMatrix4(inv), y = n.copy(b).applyMatrix4(inv);
      if (y.y >= c.rim - .001 || (x.y < c.rim - .001 && !holds(c, x))) continue;
      const t = x.y < c.rim ? 0 : (x.y - c.rim) / (x.y - y.y), X = x.x + (y.x - x.x) * t, Z = x.z + (y.z - x.z) * t;
      if (Math.hypot(X, Z) > c.r1 + .002) continue;
    const room = Math.max(0, c.full - c.V), take = Math.min(room, d.vol);
    c.V += take;
    c.rip = Math.min(.12, c.rip + .015 + take * 4e3);
    c.vx += (Math.random() - .5) * .6;
    c.vz += (Math.random() - .5) * .6;
    now.noise = Math.max(now.noise, .25);
    save();
    d.vol -= take;
    if (d.vol < ML / 50) return true;
    d.v.set((Math.random() - .5) * .3, .1, (Math.random() - .5) * .3);
    const s = (c.r1 + .006) / Math.max(.001, Math.hypot(X, Z));
    d.p.set(X * s, c.rim, Z * s).applyMatrix4(c.mesh.matrixWorld);
    d.from = c;
    d.age = 0;
    return null; }
    return false; };
  const fly = () => {
    step++;
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      d.age += TICK;
      if (d.close) {
        d.v.addScaledVector(up, -G * TICK);
        d.p.addScaledVector(d.v, TICK);
        if (d.age > .4) { const c = world.camera; d.close = false; d.prev = null; d.id = 0; d.p.set((Math.random() - .5) * .05, 0, -.38).applyQuaternion(c.quaternion.clone().set(0, c.quaternion.y, 0, c.quaternion.w).normalize()).add(c.position); d.p.y -= .3; d.v.set(0, -1, 0); d.from = by.get(now.near) || d.from; d.age = 0; }
        continue;
      }   // 近看時倒出來的，落在人面前
      d.v.y -= G * TICK;
      const a = p.copy(d.p), b = acc.copy(d.p).addScaledVector(d.v, TICK), got = into(d, a, b);
      if (got === null) continue;
      if (got) { drops.splice(i--, 1); continue; }
      const go = v.subVectors(b, a), far = go.length();
      if (far < 1e-6) continue;
      go.divideScalar(far);
      const hit = W.castRayAndGetNormal(new RAP.Ray(a, go), far, true, undefined, ANY, undefined, live.get(d.from?.o)?.body), on = tray(), low = on && on.position.distanceToSquared(a) < .25 && under(on, a, go, hit ? hit.timeOfImpact : far, d.from?.o);
      if (low) { const N = low.face.normal.clone().transformDirection(low.object.matrixWorld); if (N.y > .3) { now.noise = Math.max(now.noise, .15); land(low.point.clone(), N, d.vol, d, live.get(on)?.body.handle); drops.splice(i--, 1); continue; } }   // 手上的東西不在房間的物理裡，另外看
      if (!hit) { d.p.copy(b); if (d.age > 4 || b.y < -.3) { if (b.y < .02) land(d.p.setY(0), UP, d.vol, null, null); drops.splice(i--, 1); } continue; } const N = was.copy(hit.normal), at = a.addScaledVector(go, hit.timeOfImpact); if (N.lengthSq() < .5) N.copy(UP);
      const has = hit.collider.parent()?.handle, cup = list.find(c => !close(c) && live.get(c.o)?.body.handle === has);
      if (cup) {
        const x = n.copy(at).applyMatrix4(m4.copy(cup.mesh.matrixWorld).invert()), l = Math.hypot(x.x, x.z);
        if (x.y > cup.rim + .004 && l < cup.r1 + .02 && cup.mesh.matrixWorld.elements[5] > .5) { const k = Math.min(1, cup.r1 * .9 / Math.max(l, 1e-4)); d.p.set(x.x * k, cup.rim + .002, x.z * k).applyMatrix4(cup.mesh.matrixWorld); d.v.set(0, -.3, 0); d.prev = null; continue; }
      }   // 淋在筆筒裡的筆上：順著筆流進去
      if (N.y < .5 && d.slid < 40) { d.id = 0; d.prev = null; if (!d.slid++) { const part = Math.min(d.vol * .12, .5 * ML); d.vol -= part; land(at.clone(), N.clone(), part, d, has); } d.p.copy(at).addScaledVector(N, .002); d.v.addScaledVector(N, -d.v.dot(N)).multiplyScalar(.75); d.v.y = Math.min(d.v.y, -.1); continue; }   // 碰到立面就沿著往下滑
      const hard = -d.v.dot(N);
      if (hard > 1.6 && d.vol > 1.2 * ML && drops.length < DROPS - 3 && Math.random() < .3) { const part = d.vol * .15; d.vol -= part; out(d.from, part, at.clone().addScaledVector(N, .003), new V(Math.random() - .5, .4 + Math.random() * .5, Math.random() - .5).multiplyScalar(1.1)); }
      now.noise = Math.max(now.noise, clamp(d.vol / (4 * ML), .12, .8));
      land(at.clone(), N.clone(), d.vol, d, has);
      drops.splice(i--, 1); } };
  const paint = () => {
    let i = 0;
    for (const d of drops) {
      if (d.close !== !!now.near) continue;
      const b = d.prev && drops.includes(d.prev) && d.prev.p.distanceToSquared(d.p) < .012 ? d.prev : null, l = b ? d.p.distanceTo(b.p) : 0, r = b ? Math.sqrt(d.vol / Math.PI / Math.max(l, .004)) : Math.cbrt(d.vol * .239);
      d.r = clamp(r, .0007, .011);
      const e = b || d, long = clamp(d.v.length() * .004, 0, .008), s = d.v.length() || 1;
      A.setXYZW(i, d.p.x, d.p.y, d.p.z, d.r);
      if (b) B.setXYZW(i, e.p.x, e.p.y, e.p.z, b.r || d.r); else B.setXYZW(i, d.p.x - d.v.x / s * long, d.p.y - d.v.y / s * long, d.p.z - d.v.z / s * long, d.r * .7);
      i++;
    }
    jets.instanceCount = i; jet.visible = i > 0; if (i) { A.needsUpdate = B.needsUpdate = true; const to = now.near ? closeup.scene : scene; if (jet.parent !== to) to.add(jet); } };
  now.out = out;   // cups and puddles let go of water too
  return { holds, fly, paint, jets, jet };
}
