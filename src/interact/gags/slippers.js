// 拖鞋：放在地上很久沒人理，會趁你沒看到時慢慢走開，多半跟到你背後；一被看到就停在半步的姿勢裝沒事。每一步都在空地上，所以走到哪裡就存到哪裡。
import * as T from 'three';
const V = T.Vector3, IDLE = 60, AGAIN = 45, HIDDEN = 2, R = .17, SPEED = .12;
export function create(ctx, G) {
  const { world, pickup, player } = ctx, { floor } = G, o = world.props.slippers, view = new T.Frustum(), m = new T.Matrix4(), ball = new T.Sphere(new V(), .34), at = new V(); let idle = 0, need = IDLE, unseen = 0, walk = null, half = 0, moved = false, tick = 0;
  // 兩隻鞋做在同一個模型裡：照左右邊各推一點，就是一前一後的半步
  const stride = k => { if (k === half) return; o.updateWorldMatrix(true, true); const inv = o.matrixWorld.clone().invert(), a = new V(); o.traverse(q => { if (!q.isMesh) return; const src = q.geometry.attributes.position; if (!q.userData.feet) { const p = new T.Float32BufferAttribute(src.count * 3, 3); for (let i = 0; i < src.count; i++) p.setXYZ(i, src.getX(i), src.getY(i), src.getZ(i)); q.geometry = q.geometry.clone(); q.geometry.setAttribute('position', p); q.userData.feet = p.array.slice(); }
    const p = q.geometry.attributes.position, f = q.userData.feet, to = m.multiplyMatrices(inv, q.matrixWorld).clone(), back = to.clone().invert(); for (let i = 0; i < p.count; i++) { a.fromArray(f, i * 3).applyMatrix4(to); a.z += (a.x > 0 ? 1 : -1) * k; a.applyMatrix4(back).toArray(p.array, i * 3); } p.needsUpdate = true; q.geometry.computeBoundingBox(); q.geometry.computeBoundingSphere(); }); half = k; world.shadows(); };
  const seen = () => { const c = world.camera; c.updateMatrixWorld(); view.setFromProjectionMatrix(m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); o.getWorldPosition(ball.center); return view.intersectsSphere(ball); };
  const ready = () => ctx.entered && !pickup.held && !pickup.out && o.visible && !o.userData.fall && o.parent === world.scene && o.position.y < .03 && Math.abs(o.rotation.x) + Math.abs(o.rotation.z) < .1;
  // 先找你背後的空地；直走不過去就在走得到的地方裡挑最靠近的
  const plan = () => { const list = floor.blocks(o), w = new V(0, 0, 1).applyEuler(new T.Euler(0, player.yaw, 0)), back = new V(player.pos.x + w.x * .62, 0, player.pos.z + w.z * .62); let best = null, top = 9; for (let i = 0; i < 40; i++) { const p = i ? floor.random() : back; if (Math.hypot(p.x - o.position.x, p.z - o.position.z) < .3 || !floor.line(o.position, p, R, list)) continue; const s = Math.hypot(p.x - back.x, p.z - back.z); if (s < top) { top = s; best = p; } } return best; };
  const stop = () => { walk = null; idle = 0; need = AGAIN; stride(.035); ctx.save(); }, calm = () => { walk = null; idle = unseen = 0; need = IDLE; moved = false; stride(0); };
  return { reset: calm, touch: calm, seen, get walking() { return !!walk; }, get half() { return half; }, get idle() { return idle; },
    update(dt) {
      if (pickup.out === o || pickup.held === o) return; if (!at.equals(o.position)) { if (!walk) { idle = 0; } at.copy(o.position); }
      if (!walk && !moved && (idle += dt) < need) return; if (!walk && moved) idle += dt;
      if (!walk && (tick += dt) < .1) return; const k = walk ? dt : tick; tick = 0; const look = seen(); unseen = look ? 0 : unseen + k;
      if (look) { if (walk) stop(); if (moved) { moved = false; ctx.ui.toast('拖鞋假裝沒動過。'); } return; }
      if (!walk) { if (idle < need || unseen < HIDDEN || !ready() || floor.loaded(o)) return; const to = plan(); if (!to) { idle = need - 5; return; } stride(0); walk = { to, step: 0 }; }
      if (!ready()) return stop(); const d = new V(walk.to.x - o.position.x, 0, walk.to.z - o.position.z), l = d.length(), s = Math.min(l, SPEED * dt), yaw = Math.atan2(d.x, d.z), e = Math.atan2(Math.sin(yaw - o.rotation.y), Math.cos(yaw - o.rotation.y));
      if (l < .01) return stop(); o.rotation.set(0, o.rotation.y + e * Math.min(1, dt * 5), 0); d.multiplyScalar(s / l); const x = o.position.x + d.x, z = o.position.z + d.z; if ((walk.check = (walk.check || 0) - dt) <= 0) { walk.check = .3; if (!floor.line(o.position, walk.to, R - .01, floor.blocks(o))) return stop(); }
      o.position.set(x, floor.ground(x, z, .13), z); at.copy(o.position); moved = true; if ((walk.step -= dt) <= 0) { walk.step = .55; ctx.sound('flipflop', o, .35); } } };
}
