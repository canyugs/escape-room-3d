// 橡皮筋：套在兩根手指上，另一隻手捏著往後拉，放手就彈回去。搭著東西就把它推出去，沒搭東西就是橡皮筋自己飛走。
// 拉多長存多少能量，離手的速度只由能量和重量算；之後全部交給物理，不修正軌道。
import * as T from 'three';
import { sim } from '../common.js';
import { R, L0, OWN, speed, long, loop, rubber } from './loop.js';
const V = T.Vector3, Q = T.Quaternion, Z = new V(0, 0, 1), HOME = [-1.52, .7405, -.6];
const FORK = .04, GAP = .0032, DRAG = .26;   // FORK：兩根手指離中間多遠
const REACH = .5, REST = .13, SIGHT = .058;   // REACH：手指伸多遠；REST：平常拿在準心下面多少；SIGHT：拉開時，上緣留在準心下面多少，才看得到目標，也不被「放開 射出」那行字蓋住
const HEAVY = .03, WIDE = .08;   // 能搭的東西：三十公克以下，而且細得能被兩邊的橡皮夾住
export function create(ctx) {
  const { world, pickup } = ctx, phys = ctx.physics, cam = world.camera;
  const { g, ring, spread, paint: tube } = loop(), n0 = new V(), b0 = new V();
  const o = new T.Mesh(g, rubber()); o.name = o.userData.prop = 'rubber_band'; o.userData.band = true; o.castShadow = o.receiveShadow = true; o.position.set(...HOME); o.rotation.y = .5;
  o.userData.paper = { mat: 'rubber', kg: OWN, ang: 3, lin: 1.2, deck: true, pts: ring.filter((_, i) => i % 6 === 0).flatMap(p => [new V(p.x, 0, p.z), new V(p.x, R * 2, p.z)]) /* 十二個角就好：薄薄一片又有七十二條邊，引擎會把接觸點算到另一面去，在桌上抖個不停 */, air: DRAG };
  let ammo = null, was = null, rel = new Q(), from = null, age = 0, size = null, open = 0, depth = 0, thin = 0, back = null, seek = false, drawn = '', flat = true;   // ammo：搭著的東西；was：它原本在哪裡（存檔用）；open：從躺著的一圈變成撐開，0 到 1；depth：往後拉了多少；thin：沒搭東西就拉，改成套在一根手指上；back：放手之後來回彈；flat：正要放到平面上
  // 撐開的樣子：左手指、後面捏著的地方（或東西的背面）、右手指，上下各一股。d：往後多深；r：包著的東西多粗；w：兩根手指多開
  const path = (d, r, w) => { const s = d < 0 ? -1 : 1, z = Math.max(.002, Math.abs(d)), l = Math.hypot(w, z); r = Math.min(r, l * .92); const a = Math.atan2(-z, -w) + Math.PI * 2 - Math.acos(r / l), half = [[-w - GAP * .8, 0, 0], [-w, GAP * .9, 0]]; for (let i = 0; i <= 12; i++) { const t = a + (Math.PI - 2 * a) * i / 12; half.push([Math.cos(t) * r, GAP * .45, s * (z + Math.sin(t) * r)]); } half.push([w, GAP * .9, 0], [w + GAP * .8, 0, 0]); return half; };
  const paint = len => tube(len, open);
  const length = () => long(path(depth, ammo ? size.r + R : .004, FORK + (.005 - FORK) * thin)), draw = () => { const l = path(back ? back.d * Math.exp(-18 * back.t) * Math.cos(80 * back.t) + .02 : depth, ammo ? size.r + R : .004, FORK + (.005 - FORK) * thin), n = long(l), key = [open, n, l[8][2], thin].map(x => x.toFixed(4)).join(); if (key === drawn) return false; drawn = key; if (open) spread(l, n); paint(n); return true; };
  // 搭著的東西：多粗、多長、哪一頭朝前。長的（紙捲、鉛筆）順著射出去的方向放，尾端抵著橡皮筋
  const measure = x => { const b = (phys.live.get(x)?.local && !b0.subVectors(phys.live.get(x).local.max, phys.live.get(x).local.min).equals(n0.set(0, 0, 0)) ? phys.live.get(x).local : new T.Box3().setFromObject(x).applyMatrix4(x.matrixWorld.clone().invert())), s = b.getSize(new V()).toArray(), i = s.indexOf(Math.max(...s)), rest = s.filter((_, j) => j !== i), wide = Math.max(...rest), rod = s[i] > wide * 1.6; return { mid: b.getCenter(new V()), r: rod ? wide / 2 : (s[0] + s[1] + s[2]) / 6, h: rod ? s[i] / 2 : (s[0] + s[1] + s[2]) / 6, axis: rod ? new V().setComponent(i, 1) : null }; };
  const fits = x => { if (!x || x === o || !pickup.items.includes(x) || !x.visible) return false; if (sim(x)) return sim(x).ball() && !sim(x).forming(); const r = ctx.interact.scraps.get(x); if (r) return r.form !== 'flat' && !r.anim; const i = phys.live.get(x); if (!i?.kg || i.kg > HEAVY) return false; const s = i.size.toArray().sort((a, b) => a - b); return s[1] < WIDE; };
  const hold = (x, s) => { ammo = x; was = s; age = 0; back = null; x.updateWorldMatrix(true, false); size = measure(x); from = { p: x.position.clone(), q: x.quaternion.clone() }; const turn = o.quaternion.clone().invert().multiply(x.quaternion); rel = size.axis ? new Q().setFromUnitVectors(size.axis, n0.copy(size.axis).applyQuaternion(turn).z > .3 ? Z : Z.clone().negate()) : turn; if (ctx.interact.scraps.get(x)) rel.setFromUnitVectors(size.axis || Z, Z.clone().negate()); const tip = ctx.interact.darts?.tip(x); if (tip) rel.setFromUnitVectors(tip.f, Z.clone().negate()); /* 尖的那頭朝前 */ ctx.sound('paper', x, .3); world.shadows(); ctx.save(); };
  // 搭著的東西擺在往後 d 的地方
  const seat = d => { const q = o.quaternion.clone().multiply(rel); return { q, p: new V(0, 0, d + size.r - size.h).applyQuaternion(o.quaternion).add(o.position).sub(size.mid.clone().applyQuaternion(q)) }; };
  const leave = (x, v, w) => { ammo = was = null; if (sim(x)) sim(x).release(v, w); else { phys.adopt(x, false, v, w); if (v) phys.release(x, v, w || new V()); } };
  // 站在 p 的手指朝準心指到的那一點；ahead：手指沿著 d 伸到正中央多遠，前面有牆就縮回來
  const face = (p, d) => new Q().setFromUnitVectors(cam.getWorldDirection(new V()), pickup.toward(p, d)).multiply(cam.quaternion), ahead = d => { const h = pickup.cast(cam.position, d, REACH + .06, ctx.player.seat?.node && world.props.chair); return h ? Math.max(.12, h.distance - .06) : REACH; }, behind = () => (ammo ? depth + size.r - size.h : 0), swinging = () => !!pickup.swinging && pickup.swinging === (ammo || o);
  const free = (x, p, q) => !phys.live.get(x)?.cols.length || phys.clear(x, p, q);
  const api = { o, fits, speed, get ammo() { return ammo; }, get was() { return was; }, get on() { return pickup.held === o; }, get depth() { return depth; }, get stretch() { return length() / L0; },
    // 一手橡皮筋、一手能搭的東西
    pairs: (h, x) => (h === o ? !ammo && fits(x) : x === o && fits(h)), seek(x) { seek = !!x && api.pairs(o, x); },
    load(x) { if (!api.on || ammo || !fits(x)) return; const top = !sim(x) && ctx.interact.movable?.under(x); if (top) return ctx.ui.toast(top + '壓在上面，先把它搬開。'); hold(x, pickup.fetch(x)); }, join() { const x = pickup.held; if (!fits(x)) return; const s = pickup.trade(o); hold(x, s); },
    letGo() { const x = ammo; if (!x) return; leave(x); ctx.sound('paper', x, .3); world.shadows(); ctx.save(); }, lose() { ammo = was = null; back = null; },
    // 手的位置與方向：兩根手指在身前，橡皮筋往自己這邊拉，指向準心看著的地方
    stance() { const p = ctx.interact.toss.spot(0, pickup.power === null ? -REST : -(ammo ? size.r : FORK / 2) - SIGHT, REACH), look = cam.getWorldDirection(new V()), fore = ammo ? Math.max(0, size.h * 2 - size.r - depth) : 0; let q = face(p, look);
      /* 長的東西前端伸在手指前面：看前端碰到哪，靠近牆就連手一起縮回來 */ for (let i = 0; fore && i < 3; i++) { const tip = new V(0, 0, -fore).applyQuaternion(q).add(p).sub(cam.position), far = tip.length(), h = pickup.cast(cam.position, tip.divideScalar(far), far + .03, ctx.player.seat?.node && world.props.chair), n = p.clone().sub(cam.position), l = n.length(); if (!h) break; p.copy(cam.position).addScaledVector(n, Math.max(.12, l - (far + .03 - h.distance)) / l); q = face(p, look); } return { p, q }; },
    // 放手前那一下，橡皮筋拉著不放，連搭著的東西一起抬到正中央。給 swing.js：移動哪一樣、轉成怎樣、停在多遠、怎麼搬
    raise(d) { const x = ammo || o, q = face(cam.position.clone().addScaledVector(d, ahead(d)), d), back = behind(), un = rel.clone().invert(); return { x, q: ammo ? q.clone().multiply(rel) : q, far: ahead(d) - back, move(p, r) { x.position.copy(p); x.quaternion.copy(r); if (!ammo) return; o.quaternion.copy(r).multiply(un); o.position.set(0, 0, -back).applyQuaternion(o.quaternion).add(p).add(size.mid.clone().applyQuaternion(r)); sim(x)?.carry(p); } }; }, get lays() { return !ammo && !seek && !pickup.pressing; }, set flat(x) { flat = x; }, snap() { open = depth = thin = 0; back = null; draw(); },
    // 放手。搭著東西：從兩根手指中間飛出去；沒搭：回傳橡皮筋自己的速度，由 pickup 丟
    shoot(k, d, raised) { if (!raised) o.position.copy(cam.position).addScaledVector(d, ahead(d)); o.quaternion.copy(face(o.position, d)); depth = pull(k); thin = ammo ? 0 : 1; open = 1; const len = length(), look = Z.clone().negate().applyQuaternion(o.quaternion); ctx.sound('band_snap', o, .3 + .6 * k); if (!ammo) return { v: look.multiplyScalar(speed(len, .003)).add(pickup.carry), w: new V(0, 0, 0) };
      const x = ammo, v = look.multiplyScalar(speed(len, phys.live.get(x)?.kg || .003)).add(pickup.carry), a = seat(0), b = seat(depth), near = cam.position.clone().addScaledVector(cam.getWorldDirection(new V()), .3); near.y -= .1; const p = a.p.clone(); for (let i = 0; i <= 1 && !free(x, p, a.q); i += .1) p.lerpVectors(a.p, b.p, i); for (let i = .1; i <= 1 && !free(x, p, a.q); i += .1) p.lerpVectors(b.p, near, i); x.position.copy(p); x.quaternion.copy(a.q); x.updateMatrixWorld(true);
      const kind = sim(x) || phys.live.get(x)?.m === phys.BALL || ctx.interact.scraps.get(x); leave(x, v, new V()); if (kind) ctx.interact.toss.thrown(x, p.clone()); back = { t: 0, d: depth }; depth = .02; world.shadows(); ctx.save(); return null; },
    update(dt) { if (ammo && !api.on) api.letGo(); const raised = swinging(), mine = pickup.hand === o, k = raised ? pickup.pull : mine ? pickup.power : null, up = mine && !flat; open = Math.max(0, Math.min(1, open + (up ? dt : -dt) / .15)); if (!mine && phys.live.get(o)?.body.isEnabled() && open === 0) { thin = depth = 0; back = null; }
      if (mine) { if (back) { back.t += dt; if (back.t > .32) back = null; } const f = 1 - Math.exp(-dt * 30); depth += ((k === null ? rest() : pull(k)) - depth) * f; thin += ((k !== null && !ammo ? 1 : 0) - thin) * (1 - Math.exp(-dt * 14)); if (k === null && Math.abs(depth - rest()) < 2e-4) depth = rest(); if (thin < .002) thin = 0; }
      let moved = draw(); if (ammo && !raised) { age = Math.min(1, age + dt / .22); const e = age * age * (3 - 2 * age), { p, q } = seat(depth); sim(ammo)?.carry(p); ammo.position.lerpVectors(from.p, p, e); ammo.quaternion.slerpQuaternions(from.q, q, e); moved = true; } if (moved) world.shadows(); },
    // 位置跟別的小東西一起存在 pickup。以前的存檔沒有橡皮筋：放在桌上，原位被佔走就放旁邊
    getState: () => ({ v: 1 }), setState(s) { api.lose(); api.snap(); if (s || !phys.built) return; phys.settle(); o.updateWorldMatrix(true, false); const p = o.position.clone(); p.y += .03; o.position.copy(phys.spot(o, p, o.quaternion)); phys.adopt(o, false); } };
  const pull = k => (ammo ? .005 + .165 * k : .05 + .15 * k), rest = () => (ammo ? .002 : .02);   // 搭著東西沒拉：東西就卡在兩根手指中間
  world.props.rubber_band = o; world.scene.add(o); o.updateMatrixWorld(true); depth = .02; paint(L0); pickup.add(o); return api;
}
