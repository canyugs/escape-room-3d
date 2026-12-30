// Cups: the room inside each container, how high its water stands at any tilt, and how it sways, runs over the rim and is thrown out.
import * as T from 'three';
import { BODY } from './water-look.js';
const V = T.Vector3, Q = T.Quaternion, UP = new V(0, 1, 0), G = 9.81, SIDES = 28, ML = 1e-6, TICK = 1 / 60, clamp = T.MathUtils.clamp;
export function createCups(ctx, now, look) {
  const { pickup } = ctx, phys = ctx.physics, { list, by, p, q, v, n, up, acc, was, close, sound, save } = now, { own, shader, over, quiet } = look, level = new Q(); let serial = 1;
  // 裡面的形狀：從中間往外照，量到真正的內壁（取偏大的那些，才不會量到插在裡面的筆）
  const inner = (o, skip) => {
    const c = pickup.cargo.cavity(o);
    if (!c) return null;
    o.updateWorldMatrix(true, true);
    const inv = o.matrixWorld.clone().invert(), ms = [], ray = new T.Raycaster(), hit = (a, d) => { ray.set(a.applyMatrix4(o.matrixWorld), d.transformDirection(o.matrixWorld)); const h = ray.intersectObjects(ms, false)[0]; return h && h.point.applyMatrix4(inv); };
    o.traverse(x => x.isMesh && x !== skip && ms.push(x));
    const at = f => { const y = c.floor + (c.rim - c.floor) * f, l = []; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832 + .1, h = hit(new V(0, y, 0), new V(Math.cos(a), 0, Math.sin(a))); if (h) l.push(Math.hypot(h.x, h.z)); } l.sort((x, y) => x - y); return l.length > 12 ? l[l.length * .8 | 0] : c.hole(y) - .003; }, r1 = at(.3), r2 = at(.85), k = (r2 - r1) / (.55 * (c.rim - c.floor));
    let floor = 9;
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, h = hit(new V(Math.cos(a) * r1 * .6, c.rim, Math.sin(a) * r1 * .6), new V(0, -1, 0)); if (h) floor = Math.min(floor, h.y); }
    if (!(floor < c.rim * .5)) floor = c.floor;
    const r0 = r1 - k * (.3 * (c.rim - c.floor) + c.floor - floor) - .0005;
    return { floor: floor + .0004, rim: c.rim, r0, k, r1: r0 + k * (c.rim - floor) }; };
  const upto = (c, y) => { const h = clamp(y, c.floor, c.rim) - c.floor, r = c.r0 + c.k * h; return Math.abs(c.k) < 1e-4 ? Math.PI * c.r0 * c.r0 * h : Math.PI * (r ** 3 - c.r0 ** 3) / (3 * c.k); };
  const slab = (c, n, h) => { const N = 32, dy = (c.rim - c.floor) / N, s = Math.max(.08, Math.hypot(n.x, n.z)); let sum = 0; for (let i = 0; i < N; i++) { const y = c.floor + (i + .5) * dy, r = c.r0 + c.k * (y - c.floor), d = clamp((h - n.y * y) / s / r, -1, 1); sum += r * r * (Math.PI - Math.acos(d) + d * Math.sqrt(1 - d * d)) * dy; } return sum; };
  // 這麼多水、水面朝 n，水面在哪裡（平面 n·x = h）
  const height = (c, n, vol) => {
    const s = Math.hypot(n.x, n.z);
    if (n.y > .2) { let a = c.floor, b = c.rim; for (let i = 0; i < 18; i++) { const y = (a + b) / 2; if (upto(c, y) < vol) a = y; else b = y; } const w = c.r1 * s / n.y; if (a - w >= c.floor && a + w <= c.rim) return a * n.y; }
    const e = s * c.r1;
    let a = Math.min(c.floor * n.y, c.rim * n.y) - e, b = Math.max(c.floor * n.y, c.rim * n.y) + e;
    for (let i = 0; i < 22; i++) { const h = (a + b) / 2; if (slab(c, n, h) < vol) a = h; else b = h; }
    return (a + b) / 2;
  };
  const lip = (c, n) => n.y * c.rim - Math.hypot(n.x, n.z) * c.r1;
  // 水的形狀：杯子裡面的空間切掉水面以上
  const ring = Array.from({ length: SIDES + 1 }, (_, i) => [Math.cos(i / SIDES * 6.28319), Math.sin(i / SIDES * 6.28319)]), cut = [], poly = [];
  const draw = c => { const { n, h } = c, pos = c.geo.attributes.position, kind = c.geo.attributes.kind; let i = 0; cut.length = 0; const f = a => h - (n.x * a[0] + n.y * a[1] + n.z * a[2]), tri = (a, b, d, k) => { for (const x of [a, b, d]) { if (i >= pos.count) return; pos.setXYZ(i, x[0], x[1], x[2]); kind.setX(i++, k); } };
    const face = (pts, k) => {
      poly.length = 0;
      for (let j = 0; j < pts.length; j++) { const a = pts[j], b = pts[(j + 1) % pts.length], x = f(a), y = f(b); if (x >= 0) poly.push(a); if (x >= 0 !== y >= 0) { const t = x / (x - y), e = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; poly.push(e); cut.push(e); } }
      for (let j = 2; j < poly.length; j++) tri(poly[0], poly[j - 1], poly[j], k);
    };
    const lo = ring.map(([x, z]) => [x * c.r0, c.floor, z * c.r0]), hi = ring.map(([x, z]) => [x * c.r1, c.rim, z * c.r1]); for (let j = 0; j < SIDES; j++) face([lo[j], hi[j], hi[j + 1], lo[j + 1]], 0); face(lo.slice(0, SIDES), 1); face(hi.slice(0, SIDES).reverse(), 2);
    if (cut.length > 2) {
      const o = [0, 0, 0];
      for (const e of cut) for (let k = 0; k < 3; k++) o[k] += e[k] / cut.length;
      const x = v.set(1, 0, 0).addScaledVector(n, -n.x);
      if (x.lengthSq() < .1) x.set(0, 0, 1).addScaledVector(n, -n.z);
      x.normalize();
      const z = p.crossVectors(x, n), l = cut.map(e => { const a = e[0] - o[0], b = e[1] - o[1], d = e[2] - o[2]; return [Math.atan2(a * z.x + b * z.y + d * z.z, a * x.x + b * x.y + d * x.z), e]; }).sort((a, b) => b[0] - a[0]);
      for (let j = 0; j < l.length; j++) tri(o, l[j][1], l[(j + 1) % l.length][1], 2);
    }
    c.geo.setDrawRange(0, i); pos.needsUpdate = kind.needsUpdate = true; };
  for (const o of pickup.items) { let old = null; o.traverse(x => { if (o.userData.prop === 'water_cup' && x.isMesh && x.material.name === 'lived_plastic') old = x; }); const c = inner(o, old); if (!c) continue; let clear = false; o.traverse(x => { if (x.isMesh && x.material.transparent && x.material.opacity < .6) clear = true; });
    if (old) { old.material = old.material.clone(); old.material.visible = false; }   // 模型裡原本那塊實心的水不畫；玻璃是它的子物件，形狀也還要拿來點選，所以留著
    const geo = c.geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array(2400), 3)); geo.setAttribute('kind', new T.BufferAttribute(new Float32Array(800), 1)); geo.boundingBox = new T.Box3(new V(-c.r1, c.floor, -c.r1), new V(c.r1, c.rim, c.r1)); geo.boundingSphere = geo.boundingBox.getBoundingSphere(new T.Sphere());
    c.own = { uN: { value: c.n = new V(0, 1, 0) }, uH: { value: 0 }, uFloor: { value: c.floor }, uR0: { value: c.r0 }, uSlope: { value: c.k }, uRip: { value: 0 }, uBase: { value: 0 }, uThin: { value: 0 } };
    c.solid = shader(BODY, { ...c.own, ...own });
    c.film = shader(BODY, { ...c.own, uThin: { value: clear ? -1 : 1 } }, over);
    const mesh = c.mesh = quiet(new T.Mesh(geo, clear ? c.solid : c.film));
    mesh.name = 'water_in_' + o.userData.prop;
    mesh.renderOrder = -1;
    mesh.visible = false;
    o.add(mesh);
    Object.assign(c, { o, clear, full: upto(c, c.rim), V: 0, shown: 0, at: new V(), vel: new V(), sx: 0, sz: 0, vx: 0, vz: 0, fall: 0, grip: 0, rip: 0, h: 0, drawn: new V(9, 9, 9), dh: 9, home: null, hold: 0, base: 0, seen: new V(9, 9, 9), stream: 0, wait: Math.random() * 30 | 0 }); list.push(c); by.set(o, c); }
  const pourOut = (c, vol, H, wq) => {
    const s = Math.hypot(n.x, n.z) || 1, dir = v.set(-n.x / s, 0, -n.z / s), at = new V(dir.x * c.r1, c.rim, dir.z * c.r1).applyMatrix4(c.mesh.matrixWorld), go = dir.clone().applyQuaternion(wq).multiplyScalar(.12 + .7 * Math.sqrt(2 * G * Math.max(0, H)));
    if (!close(c)) go.add(c.vel);
    if (c.o === pickup.hand) at.addScaledVector(go, Math.random() * TICK);
    c.V -= vol;
    now.out(c, vol, at, go, c.stream ||= serial++);
  };
  const splash = (c, vol, speed) => {
    const k = Math.min(9, 2 + Math.ceil(vol / (3 * ML)));
    c.V -= vol;
    for (let i = 0; i < k; i++) { const a = Math.random() * 6.2832, at = new V(Math.cos(a) * c.r1 * .9, c.rim + .004, Math.sin(a) * c.r1 * .9).applyMatrix4(c.mesh.matrixWorld); now.out(c, vol / k, at, new V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(.15 + Math.random() * .35).setY(speed * (.5 + Math.random() * .5)).add(v.copy(c.vel).setY(0))); }
    save();
  };
  const flow = (c, dt) => { if (c.o.userData.sealed) { c.home = null; return false; } /* 收在蓋著的盒子裡 */
    const near_ = close(c), mesh = c.mesh; if (near_ && !now.near.visible) return false; /* 書翻開時，疊在上面的先收起來 */ if (c.o !== pickup.hand) c.grip = 0; mesh.getWorldQuaternion(q); mesh.getWorldPosition(p); const wq = q.clone(), far = p.distanceTo(c.at), jump = far > .5 || c.home !== c.o.parent;
    // 容器怎麼動，水就感受到反方向的力。瞬間換了地方不算
    if (jump || near_) { c.home = c.o.parent; c.at.copy(p); c.vel.set(0, 0, 0); if (jump) { c.sx = c.sz = c.vx = c.vz = 0; c.hold = .15; } acc.set(0, 0, 0); } else { was.copy(c.vel); v.subVectors(p, c.at).divideScalar(dt); c.vel.lerp(v, 1 - Math.exp(-dt * 30)); acc.subVectors(c.vel, was).divideScalar(dt).clampLength(0, 60); c.at.copy(p); }
    if (!c.V && c.shown < ML / 10) { mesh.visible = false; c.shown = 0; c.fall = 0; return false; }
    const moving = far > 2e-5 || acc.lengthSq() > .01, busy = moving || near_ || Math.abs(c.sx) + Math.abs(c.sz) + (Math.abs(c.vx) + Math.abs(c.vz)) * .04 > 1e-3 || Math.abs(c.shown - c.V) > ML / 20 || c.rip > .002 || c.hold > 0 || c.turn === undefined || Math.abs(c.turn.dot(q)) < 1 - 1e-9; (c.turn ||= new Q()).copy(q); c.hold = Math.max(0, c.hold - dt); if (!busy) return false;
    const depth = Math.max(.003, c.V / (Math.PI * c.r0 * c.r0)), w2 = G * 1.84 / c.r1 * Math.tanh(1.84 * depth / c.r1), w = Math.sqrt(w2), k = Math.ceil(dt * 240), h = dt / k, mine = c.o === pickup.hand, soft = mine ? (now.target ? .06 : .3) * (c.grip = Math.min(1, c.grip + dt * 1.2)) : 1, rub = mine ? .3 : .1, tx = clamp(acc.x / G * soft, -3, 3), tz = clamp(acc.z / G * soft, -3, 3);   // 拿在手上時，手會幫忙穩住
    for (let i = 0; i < k; i++) { c.vx += (w2 * (tx - c.sx) - rub * w * c.vx) * h; c.vz += (w2 * (tz - c.sz) - rub * w * c.vz) * h; c.sx += c.vx * h; c.sz += c.vz * h; const s = Math.hypot(c.sx, c.sz); if (s > 1.9) { c.sx *= 1.9 / s; c.sz *= 1.9 / s; c.vx *= .6; c.vz *= .6; } }
    c.rip = Math.min(.12, c.rip + acc.length() * dt * .02) * Math.exp(-dt * 1.7); c.shown += (c.V - c.shown) * (1 - Math.exp(-dt * 14)); if (Math.abs(c.shown - c.V) < ML / 20) c.shown = c.V;
    n.set(c.sx, 1, c.sz).normalize(); if (near_) n.applyQuaternion(level.setFromUnitVectors(UP, up)); n.applyQuaternion(q.invert()).normalize(); c.n.copy(n); let hh = height(c, n, c.V); const top = lip(c, n), weight = clamp((acc.y + G) / G, .1, 2.5);
    // 高過杯口最低的地方就流出去：高出愈多、開口愈寬，流得愈快
    const H = Math.max(0, hh - top), falling = c.o.userData.fall;
    if (H > 2e-4 && !(near_ && now.still > 0) && !c.hold) { const cap = n.y < 0 ? Math.min(c.r1, H) : H; let vol = Math.min(c.V, 5e-4 * dt, 1.7 * 2 * Math.sqrt(2 * c.r1 * cap) * cap ** 1.5 * Math.sqrt(weight) * dt); if (c.V - vol < .4 * ML && n.y < .3) vol = c.V; pourOut(c, vol, cap, wq); now.noise = Math.max(now.noise, clamp(vol / dt / 2e-4, .15, 1)); save(); } else c.stream = 0;
    // 摔到地上或被重重放下：水往上跳，跳得比杯口高的才出去
    if (falling) c.fall = Math.max(c.fall * Math.exp(-dt * 4), -c.vel.y); if (c.fall > .9 && c.vel.y > -.35 * c.fall) { const s = c.fall * .55, over = s * s / 2 / G - Math.max(0, top - hh); c.rip = .12; if (over > 0 && c.V > ML) { splash(c, c.V * clamp(over / .12, .04, .6), Math.sqrt(2 * G * over) * .8 + .3); sound('water_drop', p, .6); } c.fall = 0; } else if (!falling) c.fall = 0;
    if (c.V < ML / 20) c.V = 0; n.copy(c.n); hh = height(c, n, Math.max(c.shown, ML / 100)); c.h = c.own.uH.value = hh; c.own.uRip.value = c.rip; mesh.visible = c.shown > ML / 10; if (mesh.visible && (c.drawn.distanceToSquared(n) > 1e-8 || Math.abs(c.dh - hh) > 2e-6)) { c.drawn.copy(n); c.dh = hh; draw(c); }
    if (!near_ && c.seen.distanceToSquared(c.at) > 4e-4) { c.seen.copy(c.at); const t = phys.reach(c.o, { x: c.at.x, y: c.at.y + .01, z: c.at.z }, { x: 0, y: -1, z: 0 }, 2.4); c.own.uBase.value = Math.max(0, c.at.y + .01 - t); } return true; };
  return { upto, flow };
}
