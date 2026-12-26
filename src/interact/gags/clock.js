// 鬧鐘：連按試鈴會生氣，跳到地上到處跑。抓到它之後「放回原位」就回到原本的地方；跑的途中存檔記的一直是原位。
import * as T from 'three';
import { often } from './often.js';
const V = T.Vector3, R = .085, HOP = .11, FALL = 9.8;
export function create(ctx, G) {
  const { world, pickup, player } = ctx, { floor } = G, o = world.props.alarm_clock, rings = often(6, 6), red = new T.Color('#a50d04'), tint = []; let mad = 0, run = null, heat = 0, brows = null;
  o.traverse(q => { if (q.isMesh && /^(clock_mint|dial)$/.test(q.material.name)) tint.push([q.material, q.material.color.clone(), q.material.name === 'dial' ? .5 : .92]); });
  const mood = k => { heat = k; for (const [m, c, a] of tint) m.color.copy(c).lerp(red, k * a); if (k && !brows) { brows = [-1, 1].map(s => { const m = new T.Mesh(new T.BoxGeometry(.026, .0055, .002), new T.MeshStandardMaterial({ color: '#17110e', roughness: .8 })); m.position.set(s * .019, .079, .0205); m.userData.s = s; m.castShadow = true; o.children[0].add(m); return m; }); } brows?.forEach(m => { m.visible = k > 0; m.rotation.z = m.userData.s * (run?.tired ? -.3 : .5); m.position.y = .079 - .004 * k; }); };
  const calm = () => { mad = 0; run = null; o.userData.gag = null; rings.reset(); mood(0); }, yawTo = (x, z) => Math.atan2(x - o.position.x, z - o.position.z), rnd = (a, b) => a + Math.random() * (b - a);
  // 找一條下桌的路：平平滑到傢俱外緣，再往外跳到空地
  const way = () => { const list = floor.blocks(o), b = new T.Box3().setFromObject(o), c = b.getCenter(new V()), y = b.min.y + .055, tries = []; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, d = new V(Math.sin(a), 0, Math.cos(a)); for (let s = 0; s <= 1.3; s += .05) if (floor.free(c.x + d.x * s, c.z + d.z * s, R, list)) { tries.push([s, d]); break; } }
    for (const [s, d] of tries.sort((p, q) => p[0] - q[0])) { const edge = c.clone().addScaledVector(d, s); if (!floor.clear(c.clone().setY(y), edge.clone().setY(y).addScaledVector(d, .05), o, .045)) continue; let land = edge; for (let k = .3; k > 0; k -= .05) { const p = edge.clone().addScaledVector(d, k); if (floor.line(edge, p, R, list) && floor.clear(edge.clone().setY(y), p.clone().setY(y), o, .045)) { land = p; break; } } return { edge, land }; } return null; };
  const flee = () => { mad = 0; if (pickup.held === o) pickup.back(); world.scene.updateMatrixWorld(true); const w = o.userData.fall || pickup.out ? null : way(); if (!w) { calm(); return ctx.ui.toast('鬧鐘氣得發抖，可是四周都擋住，跑不掉。'); }
    o.userData.gag = pickup.pose(o); world.scene.attach(o); pickup.settleAll(); const e = new V(0, 0, 1).applyQuaternion(o.quaternion); o.rotation.set(0, Math.atan2(e.x, e.z), 0); const base = o.position.y; run = { age: 0, ring: 0, rest: 0, hops: 0, tired: false, steps: [] };
    const from = o.position.clone(), n = Math.max(1, Math.round(Math.hypot(w.edge.x - from.x, w.edge.z - from.z) / .08)); for (let i = 1; i <= n; i++) run.steps.push({ to: from.clone().lerp(w.edge, i / n).setY(base), dur: .13, up: .012 });
    const y = floor.ground(w.land.x, w.land.z, .05); run.steps.push({ to: w.land.clone().setY(y), dur: Math.max(.2, Math.sqrt(2 * Math.max(0, base - y) / FALL) + .1), drop: base - y > .05, up: .03 }); mood(1); ctx.ui.toast('鬧鐘生氣跑掉了，去把它抓回來！'); };
  const plan = () => { const list = floor.blocks(o), here = o.position, me = player.pos; let best = null, top = -9; for (let i = 0; i < 26; i++) { const p = floor.random(), far = Math.hypot(p.x - here.x, p.z - here.z); if (far < .35 || !floor.line(here, p, R, list)) continue; const s = Math.hypot(p.x - me.x, p.z - me.z) + Math.random() * .8 - far * .15; if (s > top) { top = s; best = p; } }
    if (!best) { const p = floor.free(here.x, here.z, R - .02, list) ? here : floor.nearest(here.x, here.z, R, list) || here; run.steps.push({ to: p.clone().setY(floor.ground(p.x, p.z, .05)), dur: .3, up: .05 }); return; }
    const d = Math.hypot(best.x - here.x, best.z - here.z), n = Math.min(Math.ceil(d / HOP), 3 + Math.floor(Math.random() * 4)); for (let i = 1; i <= n; i++) { const p = here.clone().lerp(best, Math.min(1, i * HOP / d)); p.y = floor.ground(p.x, p.z, .05); run.steps.push({ to: p, dur: .16 + run.age * .0015, up: .035 }); } };
  const move = dt => {
    run.age += dt; run.ring -= dt; if (run.ring <= 0) { run.ring = 1.5; ctx.sound('alarm', o, .4); }
    const s = run.steps[0]; if (!s) { const me = Math.hypot(player.pos.x - o.position.x, player.pos.z - o.position.z); run.rest += dt; if (run.age > 50) { run.tired = true; o.rotation.set(0, yawTo(player.pos.x, player.pos.z), 0); mood(.35); world.shadows(); return ctx.ui.toast('鬧鐘跑累了，蹲在地上喘氣。'); }
      // 停下來回頭瞪你；你靠近就提早逃
      const y = yawTo(player.pos.x, player.pos.z), d = Math.atan2(Math.sin(y - o.rotation.y), Math.cos(y - o.rotation.y)); o.rotation.y += d * Math.min(1, dt * 12); o.rotation.z = Math.sin(run.age * 70) * .05; if (run.rest > (me < .7 ? .35 : 1.1 + run.age * .02)) { run.rest = 0; plan(); } return world.shadows(); }
    if (!s.from) { s.from = o.position.clone(); s.t = 0; s.yaw = Math.hypot(s.to.x - s.from.x, s.to.z - s.from.z) > .01 ? yawTo(s.to.x, s.to.z) : o.rotation.y; s.lean = (run.hops++ % 2 ? 1 : -1) * .16; }
    s.t = Math.min(1, s.t + dt / s.dur); const k = s.t, y0 = s.from.y, y1 = s.to.y; o.position.lerpVectors(s.from, s.to, k); o.position.y = (s.drop ? y0 + (y1 - y0) * k * k : y0 + (y1 - y0) * k) + Math.sin(k * Math.PI) * s.up; o.rotation.set(0, s.yaw, Math.sin(k * Math.PI) * s.lean); if (k === 1) { run.steps.shift(); ctx.sound(s.drop ? 'putdown_wood' : 'block', o, s.drop ? .7 : .2); } world.shadows(); };
  const api = { reach: 3, prompt: x => (run ? '抓住鬧鐘' : pickup.prompt(x)), use(x) {
    if (!run) return pickup.use(x); const home = o.userData.gag; calm(); o.position.y = floor.ground(o.position.x, o.position.z, .05); o.rotation.set(0, o.rotation.y, 0); o.updateMatrixWorld(true); const ok = floor.vacant(o, home); pickup.use(x);
    if (ok) Object.assign(pickup.origin(), home); ctx.ui.toast(ok ? '抓到了！放回原位，它就消氣了。' : '抓到了！不過它原本的位置已經放了別的東西。'); } };
  return { api, reset: calm, flee, get state() { return run ? (run.tired ? 'tired' : 'run') : mad ? 'mad' : ''; },
    ring() { if (mad) return true; if (!rings.hit(G.now)) return false; mad = 1.6; ctx.ui.toast('鬧鐘被你吵到生氣了。'); return true; },
    update(dt) { if (run) return void (run.tired || move(dt)); if (!mad) return; mad -= dt; mood(Math.min(1, heat + dt * 1.2)); if (pickup.out !== o || mad <= 0) { if (pickup.out === o) { ctx.leave(); ctx.relock(); } flee(); } } };
}
