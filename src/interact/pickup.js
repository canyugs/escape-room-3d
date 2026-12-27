// 拿起、旋轉、輕放、丟出、推小東西。東西一離開手就全部交給物理（src/physics.js），這裡不決定它會怎麼倒。
import { Box3, Vector3 as V, Raycaster } from 'three';
const WAIT = .28, FULL = 1.1;   // 按住多久算蓄力、蓄滿要多久（房間時間，秒）
export function create(ctx) {
  const { world } = ctx, phys = ctx.physics, items = [], ray = new Raycaster(), box = o => new Box3().setFromObject(o), home = new Map(), dir = new V(0, 0, -1), carry = new V(), was = new V(); let held = null, out = null, aim = null, before = new Map(), press = null, laying = null; // out：正在近看的東西；before：拿起那一刻每樣東西的位置；laying：正從手上放到桌面的東西
  const solid = o => { for (let x = o; x; x = x.parent) { if (x === held || x === world.camera || x.visible === false) return false; } return !/glass/.test(o.name); };
  const cast = (o, d, far, skip) => { ray.set(o, d); ray.far = far; return ray.intersectObjects(world.scene.children, true).find(h => { if (!h.object.isMesh || !solid(h.object)) return false; for (let x = h.object; x; x = x.parent) if (x === skip) return false; return true; }); };
  const partOf = o => { let f = world.scene; for (let x = o; x; x = x.parent) if (/__(drawer|door)_/.test(x.name)) f = x; return f; };
  const support = it => { world.scene.updateMatrixWorld(true); const b = box(it), c = b.getCenter(new V()), sx = (b.max.x - b.min.x) * .38, sz = (b.max.z - b.min.z) * .38; let best = null; for (const [x, z] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) { const h = cast(new V(c.x + x * sx, b.min.y + .03, c.z + z * sz), new V(0, -1, 0), 4, it); if (h && (!best || h.point.y > best.point.y + .0005)) { best = h; best.centre = !x; } } return { b, best, mid: cast(new V(c.x, b.min.y + .03, c.z), new V(0, -1, 0), 4, it) }; };
  // 只用在一開始擺設房間：把東西貼到下方的表面。進房間之後就由物理決定
  const settle = it => { const { b, best, mid } = support(it); if (!best) return; const drop = b.min.y - best.point.y; partOf(best.object).attach(it);
    if (mid && best.point.y - mid.point.y > .02) { const c = b.getCenter(new V()), away = c.clone().sub(best.point).setY(0).normalize(), w = it.getWorldPosition(new V()).addScaledVector(away, .06); if (Math.abs(w.x) < 1.7 && Math.abs(w.z) < 2.1 && (it.userData.tries = (it.userData.tries || 0) + 1) < 6) { it.parent.worldToLocal(w); it.position.copy(w); return settle(it); } } it.userData.tries = 0;
    if (Math.abs(drop) < .0008) return; const w = it.getWorldPosition(new V()); w.y -= drop; it.parent.worldToLocal(w); it.position.copy(w); };
  const sim = o => o.userData.sim, paper = () => ctx.interact.tissues; let stir = 0;   // 有 sim 的是面紙：攤開的自己算怎麼飄，揉成團才歸物理管
  const idle = i => i !== held && i !== out && i !== laying?.o && !sim(i);
  const all = () => { items.filter(i => idle(i) && i.visible).sort((a, b) => box(a).min.y - box(b).min.y).forEach(settle); for (const i of items) if (idle(i)) phys.adopt(i, true); paper()?.wake(); };
  const pose = i => ({ p: i.parent, pos: i.position.clone(), quat: i.quaternion.clone(), scale: i.scale.clone(), fall: !!i.userData.fall, w: i.getWorldPosition(new V()) }), put = (i, s) => { s.p.add(i); i.position.copy(s.pos); i.quaternion.copy(s.quat); i.scale.copy(s.scale); };
  // 放回原位時，本來就在它旁邊（靠著它、疊在它上面）的東西也一起回去；離得遠的照現在的樣子
  const origin = i => { const s = before.get(i), o = before.get(held || out); return s && o && (s === o || s.w.distanceTo(o.w) < .3) ? s : null; };
  const soft = o => /cushion|slipper|tissue|magazine/.test(o.userData.prop), putdown = o => ctx.sound(/block/.test(o.name) ? 'block' : soft(o) ? 'putdown_soft' : 'putdown_wood', o);
  const land = () => { if (!laying) return; const { o, to } = laying; laying = null; o.position.copy(to); phys.adopt(o, false); phys.live.get(o).hit = phys.time; putdown(o); world.shadows(); ctx.save(); };
  const take = (o, yaw) => { land(); paper().wake(); /* 抽屜還在滑也一樣：先記下紙現在靠著什麼，再拿走 */ phys.remove(o); held = o; out = null; world.scene.attach(o); o.rotation.set(0, yaw, 0); sim(o)?.grip(); paper().wake(); world.shadows(); }, clear = () => { held = out = press = null; before = new Map(); }, yawOf = o => { world.scene.attach(o); return o.rotation.y; };
  const power = () => (press ? Math.max(0, Math.min(1, (press.t - WAIT) / FULL)) : 0);
  const api = { items, get held() { return held; }, get out() { return out; }, origin: () => before.get(held || out), prompt: o => '拿起' + (ctx.names[o.userData.prop.replace(/_\d+$/, '')] || '物品'), add(o) { items.push(o); ctx.register(o, api); home.set(o, o.matrixWorld.clone()); if (!sim(o)) phys.add(o); }, remove(o) { const i = items.indexOf(o); if (i >= 0) items.splice(i, 1); home.delete(o); before.delete(o); ctx.unregister(o); if (held === o) held = press = null; if (out === o) out = null; },
    // 紙落在抽屜裡就跟著抽屜走
    adopt(o) { world.scene.attach(o); const h = cast(o.position.clone().add(new V(0, .03, 0)), new V(0, -1, 0), .3, o); if (h) { const f = partOf(h.object); if (f !== world.scene) f.attach(o); } },
    settleAll(now) { if (now) all(); else for (const i of items) if (idle(i) && !phys.live.get(i).body.isEnabled()) phys.adopt(i, false); paper().wake(); },
    use(o) { land(); phys.remove(o); sim(o)?.hold(); before = new Map(items.filter(i => i === o || !sim(i)).map(i => [i, pose(i)])); ctx.sound('pickup', o); if (/^wood_block/.test(o.userData.prop)) take(o, yawOf(o)); else { out = o; ctx.interact.inspect.open(o, false); } },   // 積木直接拿在手上，疊起來才快
    look() { if (!held) return; api.cancel(); const o = held; held = null; out = o; sim(o)?.hold(); ctx.interact.inspect.open(o, true); }, take,
    back() { const o = held || out; if (!o) return; for (const i of items) { const s = origin(i); if (s) { put(i, s); if (!sim(i)) phys.adopt(i, !s.fall); } } clear(); if (sim(o)) sim(o).unhold(); else paper().wake(); ctx.sound(soft(o) ? 'putdown_soft' : 'putdown_wood', o); world.shadows(); ctx.save(); }, done: clear,
    rotate(a) { if (press?.on) return api.cancel(); if (held) { held.rotation.y += a; world.shadows(); } },
    toBin() { const o = held; press = null; clear(); paper().toss(o); },
    drop() { if (!held) return; const o = held; if (sim(o)) { api.cancel(); clear(); sim(o).release(); return ctx.sound('paper', o, .3); } if (!aim) return ctx.ui.toast('這裡放不下，換個平面試試。'); api.cancel(); const from = o.position.clone(), p = aim.point.clone(); p.y += o.position.y - box(o).min.y + .03; laying = { o, from, to: phys.spot(o, p, o.quaternion.clone()), t: 0 }; clear(); ctx.save(); },
    // 按著不放：手上有東西就蓄力（這時它是實的，轉動視線可以撥倒別的東西），空手就是推
    press(o, at, now) { press = { o, at, t: now ? WAIT : 0, on: false }; }, get pressing() { return !!press; }, get pressed() { return press?.o; }, get power() { return press?.on ? power() : null; },
    cancel() { if (press?.on && held && !sim(held)) { phys.remove(held); held.rotation.set(0, press.yaw, 0); } press = null; },
    release() { const p = press, k = power(); if (!p?.on) { press = null; return false; } if (held) api.toss(k); else { const at = p.at || p.o.getWorldPosition(new V()), d = at.clone().sub(world.camera.position).setY(0).normalize(); phys.push(p.o, at, d, .25 + .75 * k); ctx.save(); } press = null; return true; },
    toss(k) { if (!held) return; const o = held, i = phys.live.get(o), cam = world.camera.position, v = dir.clone().multiplyScalar((.9 + 7.4 * k ** 1.4) / (1 + (i?.kg || 0) * .9)).add(carry), w = new V().crossVectors(dir, new V(0, 1, 0)).normalize().multiplyScalar(-(.6 + 5 * k)); v.y += .35 + .5 * k; ctx.sound('toss', o, .25 + .5 * k); if (sim(o)) { clear(); return sim(o).release(v, w); }
      if (!i.grip) { const from = o.position.clone(), near = cam.clone().addScaledVector(dir, .3); near.y -= .1; for (let s = 0; s <= 1 && !phys.clear(o, o.position, o.quaternion); s += .1) o.position.lerpVectors(from, near, s); phys.adopt(o, false); }
      clear(); phys.release(o, v, w); world.shadows(); ctx.save(); },
    update(dt, look) { let moved = false; dir.copy(look); const cam = world.camera.position; if (dt > 0) { carry.lerp(cam.clone().sub(was).divideScalar(dt).setY(0).clampLength(0, 1.7), .3); was.copy(cam); }
      if (press) { press.t += dt; if (!press.on && press.t > WAIT) { press.on = true; if (held) press.yaw = held.rotation.y; } }
      if (laying) { const l = laying; l.t = Math.min(1, l.t + dt / .16); const e = l.t * l.t * (3 - 2 * l.t); l.o.position.lerpVectors(l.from, l.to, e); l.o.position.y = l.from.y + (l.to.y - l.from.y) * l.t ** 3; if (l.t === 1) land(); moved = true; }
      // 東西動了，擱在上面或靠著它的紙要跟著落下
      if (phys.awake) { stir += dt; if (stir > .25) { stir = 1e-6; paper().wake(); } } else if (stir) { stir = 0; paper().wake(); }
      if (held && sim(held)) { const h = cast(cam, look, .7); aim = null; sim(held).carry(cam.clone().addScaledVector(look, h ? Math.max(.25, h.distance - .12) : .6)); }
      else if (held) { const h = cast(cam, look, 2.3), hold = press?.on; aim = h && h.face && h.normal !== 0 && h.face.normal.clone().transformDirection(h.object.matrixWorld).y > .7 ? h : null; const off = held.position.y - box(held).min.y, t = aim && !hold ? aim.point.clone().add(new V(0, off + .03, 0)) : cam.clone().addScaledVector(look, hold ? .62 - .16 * power() : h ? Math.max(.35, Math.min(.6, h.distance - .2)) : .6); if (hold) t.y -= .08 - .06 * power();
        t.x = Math.max(-1.7, Math.min(1.7, t.x)); t.z = Math.max(-2.1, Math.min(2.1, t.z)); if (hold && (phys.live.get(held).grip || phys.clear(held, held.position, held.quaternion))) phys.grip(held, t); else if (held.position.distanceTo(t) > .001) { held.position.lerp(t, 1 - Math.exp(-dt * 14)); moved = true; } } if (moved) world.shadows(); },
    // 每樣東西：[名稱, 在哪個抽屜裡, 位置, 角度]；最後多一個 1 表示存檔時還在動，下次進來接著動
    getState: () => items.filter(i => !sim(i)).map(i => { const s = origin(i) || (laying?.o === i ? { ...pose(i), pos: laying.to, fall: true } : pose(i)); return [i.userData.prop, s.p.name, ...[...s.pos.toArray(), ...s.quat.toArray()].map(x => +x.toFixed(4)), ...(s.fall ? [1] : [])]; }),
    setState(s) { clear(); laying = null; for (const o of items) { if (sim(o)) continue; world.scene.attach(o); home.get(o).decompose(o.position, o.quaternion, o.scale); } if (!s) return all();
      const moving = new Set(); for (const e of s) { if (!Array.isArray(e) || e.length < 9 || !e.slice(2, 9).every(Number.isFinite)) continue; const [n, par, x, y, z, a, b, c, d, fall] = e, o = items.find(i => i.userData.prop === n), p = par && world.get(par); if (!o) continue; (p || world.scene).add(o); o.position.set(x, y, z); o.quaternion.set(a, b, c, d).normalize(); if (fall) moving.add(o); } world.scene.updateMatrixWorld(true); for (const i of items) if (!sim(i)) phys.adopt(i, !moving.has(i)); } }; return api;
}
