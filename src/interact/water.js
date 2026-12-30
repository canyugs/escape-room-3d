// 水：每個有底有開口的容器（cargo 的 cavity）都能裝。只記水量，其餘看形狀和角度算：
// 水面永遠垂直於重力，被晃動時像彈簧一樣來回、慢慢停；高過杯口最低的地方就流出去，流多快看高出多少。
// 流出去的水切成一小團一小團往下掉，掉進別的容器就加進去，掉在東西上就留下一灘，硬的面是薄薄的水，布和紙是變深，之後慢慢乾。
import * as T from 'three';
import { SPOT, createLook } from './water-look.js';
import { createCups } from './water-cup.js';
import { createDrops } from './water-drops.js';
import { createSpots } from './water-spots.js';
const V = T.Vector3, Q = T.Quaternion, UP = new V(0, 1, 0), ML = 1e-6, TICK = 1 / 60, clamp = T.MathUtils.clamp;
export function create(ctx) {
  const { world, pickup } = ctx, { scene, closeup } = world, small = matchMedia('(pointer: coarse)').matches, MOST = small ? 8 : 14, list = [], by = new Map(), drops = [], spots = [];
  // Shared by all parts. near is what is being looked at up close, target the cup being poured into. The vectors are scratch.
  const up = new V(0, 1, 0), aim = new V(), q = new Q(), m4 = new T.Matrix4(); let tick = 0, dirty = 0;
  const save = () => { dirty = 1; }, sound = (name, at, k) => { const w = at.clone(); ctx.sound(name, { getWorldPosition: () => w }, k); };
  const within = (x, o) => { for (; x; x = x.parent) if (x === o) return true; return false; }, close = c => !!now.near && !!c && within(c.o, now.near), tray = () => (pickup.held && !by.has(pickup.held) ? pickup.held : null);   // close：正在近看它，或它疊在近看的東西上；tray：手上端著的不是容器，例如書，灑出來的水會落在上面
  const now = { small, MOST, list, by, drops, spots, up, save, sound, within, close, tray, near: null, target: null, still: 0, noise: 0, p: new V(), q, v: new V(), n: new V(), m4, acc: new V(), was: new V() }, { v } = now;
  const look = createLook(ctx, now), { all, shader, over } = look, { upto, flow } = createCups(ctx, now, look), view = look.through(list.find(c => c.clear));
  const cup = by.get(world.props.water_cup), FULL = cup ? upto(cup, .063) : 150 * ML, SIP = FULL / 4;
  const puddles = createSpots(ctx, now, look), { papers, dried, remove, lay, size, land, dry } = puddles, { holds, fly, paint, jets, jet } = createDrops(ctx, now, look, puddles);
  // ---- 記住 ----
  const nameOf = mesh => {
    let o = mesh;
    while (o && !o.userData.prop) o = o.parent;
    if (o) { const l = []; o.traverse(x => x.isMesh && !x.userData.ghost && l.push(x)); return [o.userData.prop, l.indexOf(mesh)]; }
    return mesh.name ? [mesh.name, -1] : null;
  }, find = ([name, i]) => { if (i < 0) return scene.getObjectByName(name); let o = null; scene.traverse(x => { if (!o && x.userData.prop === name) o = x; }); const l = []; o?.traverse(x => x.isMesh && !x.userData.ghost && l.push(x)); return l[i]; };
  const fine = x => +x.toPrecision(5), set = (c, vol) => { c.V = c.shown = clamp(Number.isFinite(vol) ? vol : 0, 0, c.full); c.stream = 0; c.sx = c.sz = c.vx = c.vz = c.rip = 0; c.hold = .15; c.home = null; }; let pinged = 0, time = 0;
  if (cup) set(cup, FULL);
  const api = { FULL, SIP, spots, drops, list, of: o => by.get(o), ml: o => (by.get(o)?.V || 0) / ML, get up() { return up; }, wet: o => (by.get(o)?.V || 0) > 0, carries: o => list.some(c => c.V > 0 && within(c.o, o)), level: () => (cup ? Math.min(4, Math.ceil(cup.V / FULL * 4 - .1)) : 0), fill(k) { if (cup) set(cup, FULL * k / 4); }, put(o, ml) { const c = by.get(o); if (c) set(c, ml * ML); },
    sip(o) { const c = by.get(o); if (!c) return 0; c.V = c.V < SIP * 1.1 ? 0 : c.V - SIP; c.rip = .06; save(); return c.V; }, land(at, ml) { land(at, UP, ml * ML, null); },
    // 端著水傾倒、看著另一個容器：手該停在哪裡，水才會落進它的開口（pickup.js 用）
    mouth(h, o, lean, ahead) {
      const me = by.get(o);
      if (!me || !lean) { now.target = null; return null; }
      if (!h || (!me.V && !now.target)) return null;
      let c = null;
      for (let x = h.object; x && !c; x = x.parent) c = by.get(x);
      if (!c) c = list.find(c => holds(c, v.copy(h.point).applyMatrix4(m4.copy(c.mesh.matrixWorld).invert())));
      if (!c && now.target && h.point.distanceTo(now.target.at) < .35) c = now.target;
      if (!c || c === me || v.set(0, 1, 0).applyQuaternion(c.o.getWorldQuaternion(q)).y < .9) return now.target = null;
      now.target = c;
      return new V(0, c.rim, 0).applyMatrix4(c.o.matrixWorld).addScaledVector(ahead, -me.rim * .2 * Math.sin(lean) - (me.r1 + .02) * Math.cos(lean) - .014); },
    update(dt) {
      if (dt <= 0) return;
      time += dt;
      const st = ctx.interact.inspect, o = closeup.on ? st.item : null;
      if (now.near !== o) { now.near = o; now.still = .3; for (const d of drops) if (d.close && !o) d.age = 1; }
      all.uTime.value = time % 1e3;
      const e = scene.environment;
      if (e) all.uRoom.value = e;
      all.uStudio.value = closeup.scene.environment || all.uRoom.value;
      all.uClose.value = now.near ? 1 : 0;
      if (now.near) { all.uTo.value.copy(world.camera.matrixWorld); all.uGain.value = .34 * world.renderer.toneMappingExposure;  } else { all.uTo.value.identity(); all.uGain.value = 1; }
      if (now.near) {
        const s = st.state;
        if (s) { if (s.moving) { now.still = .3; up.set(0, 1, 0).applyQuaternion(q.copy(world.camera.quaternion).invert()).lerp(st.up, 1 - (1 - st.t) ** 3).normalize(); } else { if (aim.distanceToSquared(st.up) > 1e-6) { aim.copy(st.up); now.still = .35; } up.lerp(aim, 1 - Math.exp(-dt * 26)).normalize(); } }
        now.still = Math.max(0, now.still - dt);
      } else aim.set(0, 0, 0);
      for (const c of list) { flow(c, dt); if (c.clear && ++c.wait % 30 === 0 && c.V) { const cargo = pickup.cargo, full = cargo.of === c.o ? cargo.size : c.o === now.near ? 0 : cargo.inside(c.o).length; c.mesh.material = full ? c.film : c.solid; } }   // 裡面放了東西就改成看得穿的畫法
      view(); if (drops.length) { tick = Math.min(tick + dt, .1); while (tick >= TICK) { tick -= TICK; fly(); } } paint(); if (spots.length || papers().some(s => s.wet)) dry(dt);
      if (now.noise && time - pinged > .13) { pinged = time; const c = drops[0]; sound(now.noise > .3 ? 'water_pour' : 'water_drop', c && !c.close ? c.p : world.camera.position, clamp(now.noise, .15, .9) * .7); now.noise = 0; } if (dirty) { if (dirty < 0 || drops.length === 0) { dirty = 0; ctx.save(); } } },
    // Spots, thrown water and the other way to draw the water in a cup have nothing to show yet when their shaders are prepared
    samples: () => { const one = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(9), 3)); one.setAttribute('kind', new T.BufferAttribute(new Float32Array(3), 1)); return { room: [new T.Mesh(one, shader(SPOT, { uKind: { value: 0 } }, over)), new T.Mesh(one, list[0].film), new T.Mesh(one, list[0].solid), new T.Mesh(jets, jet.material)] }; },
    getState: () => ({ cups: Object.fromEntries(list.filter(c => c.V > 0).map(c => [c.o.userData.prop, fine(c.V / ML)])), spots: spots.map(s => { const on = nameOf(s.on); return on && { on, at: s.mesh.matrix.elements.map(fine), kind: s.kind, seed: fine(s.seed), vol: fine(s.vol / ML), most: fine(s.most / ML) }; }).filter(Boolean) }),
    // 沒有這一段的舊存檔：杯子裡有多少照原本的格數（items.js 已經先設好），其他地方都是乾的
    setState(s) { drops.length = 0; for (const x of [...spots]) remove(x); for (const x of papers()) if (x.wet) dried(x); for (const c of list) if (c !== cup) set(c, 0); if (!s?.cups) return; for (const c of list) set(c, s.cups[c.o.userData.prop] * ML || 0); scene.updateMatrixWorld(true);
      for (const x of Array.isArray(s.spots) ? s.spots.slice(0, MOST) : []) {
        const on = Array.isArray(x?.on) && find(x.on);
        if (!on?.isMesh || x.at?.length !== 16 || !x.at.every(Number.isFinite) || !(x.vol > 0) || !(x.most >= x.vol)) continue;
        const k = lay(on, new T.Matrix4().multiplyMatrices(on.matrixWorld, m4.fromArray(x.at)), { kind: [0, 1, 2].includes(x.kind) ? x.kind : 0, seed: +x.seed || 0 });
        k.vol = x.vol * ML;
        k.most = x.most * ML;
        k.r = size(k);
        if (k.item) { k.edge = null; k.calm = 0; } /* 搬得動的東西，碰撞位置還沒跟上，現在量到的四周都是空的，水會一下流光：停好才量 */
      } } };
  return api;
}
