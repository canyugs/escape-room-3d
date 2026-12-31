// 會動的零件：抽屜（沿 +Z 拉出）與櫃門（繞鉸鏈轉）。名稱含 __drawer_ 或 __door_ 就會自動生效。
// 點一下：全關著就打開，只要有開（一半也算）就關上。按住拖曳：開到哪裡就停在哪裡（介面見 MODULES.md 的 Press and hold to drag）
import { Euler, Matrix4, Quaternion, Vector3 as V } from 'three';
const SWING = 1.75, STEP = 1 / 240;   // 門全開的角度；計算手的力道時一步多久
// 以下抽屜用公尺、門用弧度。pull：手最多給多少加速度；top：最快多快；drag：放手後摩擦讓它慢下來；ease：點一下時自己走的加速度（不超過摩擦抓得住東西的程度）；tiny：開不到這麼多就當成關好；hop：一格最多走多少，再多物理會當成瞬間移動；slack：夾到時退開多少（佔全開的比例），不一直壓著
const DRAWER = { pull: 9, top: 1.4, drag: 4, ease: 3, tiny: .004, hop: .1, slack: .012, slide: 'drawer_slide', loud: .9 }, DOOR = { pull: 26, top: 4.5, drag: 7, ease: 5.5 * SWING, tiny: .03, hop: .35, slack: .008, slide: 'door_swing', loud: 3 }, STIFF = 260, DAMP = 2 * Math.sqrt(STIFF), REACH = .9;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), tidy = t => Math.round(t * 1e4) / 1e4;
export function create(ctx) {
  // t：現在開多少（0..1）；goal：要去哪裡，跟 t 一樣就是停著；v：速度（公尺或弧度／秒）；hand：手抓著；free：剛放手，還在滑；from：這一趟從哪裡出發；wall：夾到東西的地方；bite：上次往哪個方向夾到的，放手後也記得，往回走就不會被當成又夾到
  const parts = [], { world } = ctx; world.scene.traverse(o => { const m = o.name.match(/__(drawer|door)_(\w+)$/); if (m && !parts.some(p => p.o === o.parent)) { const drawer = m[1] === 'drawer'; parts.push({ o, drawer, is: drawer ? DRAWER : DOOR, dir: m[2] === 'l' ? -1 : 1, z0: o.position.z, r0: o.rotation.y, t: 0, goal: 0, v: 0, rest: 0, from: 0, hand: null, free: false, wall: null, bite: null, last: 0, hum: 0 }); } });
  const find = o => parts.find(p => p.o === o), travel = p => p.travel ??= Math.min(.38, new world.T.Box3().setFromObject(p.o).getSize(new world.T.Vector3()).length() * .5), full = p => p.drawer ? travel(p) : SWING, set = p => { if (p.drawer) p.o.position.z = p.z0 + p.t * travel(p); else p.o.rotation.y = p.r0 + p.dir * p.t * SWING; world.shadows(); };
  const sound = (p, n, v) => ctx.sound(n, p.o, v), free = p => { if (p.body) p.body.jam = null; p.base = null; },   // 上一次夾到的紀錄，重新動起來就不算了
    // 夾到了嗎：壓進去超過 7 公釐，而且比開始動的時候更深（本來就壓著的不算，不然往哪邊都動不了）
    stuck = (p, k) => { const x = k?.jam ?? null; if (x === null) return false; p.base = Math.min(p.base ?? x, x); return x > .007 && x > p.base + .002; }, give = (p, k) => Math.max(p.is.slack, k.jam / (p.drawer ? travel(p) : .4 * SWING)),   // 要退開多少：壓多深就退多少
    halt = p => { p.v = 0; p.free = false; p.wall = null; p.goal = p.t = tidy(p.t); };
  // 拖動的聲音：越快越大聲，停住就沒聲音
  const hush = p => { p.noise?.stop(); p.noise = null; p.hum = 0; }, hum = (p, on) => { p.hum = on ? Math.min(1, Math.abs(p.v) / p.is.loud) ** 1.4 : 0; if (on) p.noise ??= ctx.audio?.loop(p.is.slide, { volume: 0, position: p.o.getWorldPosition(new V()), fade: .12 }); p.noise?.setVolume(p.hum); if (!on) hush(p); };
  // 撞到底：越快越大聲，輕輕靠上去幾乎沒聲音
  const bump = (p, v) => { const k = Math.abs(v) / p.is.top; if (k > .06) sound(p, 'hit_wood', Math.min(1, .08 + k * .8)); };
  // 手在哪裡，就要它開到哪裡：抓住的那一點沿著軌道（或繞著鉸鏈）走，找離視線最近的位置。只在上次附近找，才不會忽然跳到另一邊
  const follow = (p, point) => { const { o } = p, m = new Matrix4(), q = new Quaternion(), e = new Euler(), at = new V(), l = o.worldToLocal(point.clone()), a = new V(), b = new V(); const far = world.camera.position.distanceTo(point) + REACH; let want = p.t, way = 0;
    const seen = (t, ray, to) => { at.copy(o.position); e.copy(o.rotation); if (p.drawer) at.z = p.z0 + t * travel(p); else e.y = p.r0 + p.dir * t * SWING; to.copy(l).applyMatrix4(m.compose(at, q.setFromEuler(e), o.scale)).applyMatrix4(o.parent.matrixWorld).sub(ray.origin); return to; }, off = (t, ray) => seen(t, ray, a).normalize().distanceTo(ray.direction);
    return ray => { o.parent.updateWorldMatrix(true, false); if (seen(p.t, ray, a).length() > far) return null; let best = want, d = off(best, ray); for (let s = .24; s > .0004; s /= 2) for (const t of [best - s, best + s]) { const c = clamp(t, 0, 1), x = off(c, ray); if (x < d - 1e-7) { d = x; best = c; } }
      if (d < .012 && Math.abs(best - want) > .002) way = Math.sign(best - want); want = best; const out = best <= 0 ? -1 : best >= 1 ? 1 : d < .012 ? 0 : way; if (!out) return best;   // 門轉到正對著人時，再轉下去看起來不會更偏；手繼續往外帶，門就繼續轉。到底了也一樣：手過了頭就是還在用力，會撞上止擋
      const back = seen(best - out * .12, ray, b).normalize(), on = seen(best, ray, a).normalize(), over = ray.direction.clone().sub(on).dot(on.sub(back).normalize()); return clamp(best + out * Math.max(0, over) * 1.5, -.3, 1.3); }; };
  const api = { parts, prompt: o => { const p = find(o); return (p.goal ? '關上' : '打開') + (p.drawer ? '抽屜' : '櫃門'); }, hint: o => '按住拖曳 ' + (find(o).drawer ? '拉抽屜' : '拉櫃門'),
    use(o) { const p = find(o); if (p.hand) return; free(p); p.free = false; p.wall = null; p.from = p.t; p.goal = p.goal ? 0 : 1; sound(p, (p.drawer ? 'drawer' : 'door') + (p.goal ? '_open' : '_close')); ctx.save(); },
    grab(o, point) { const p = find(o); if (!p || p.hand) return null; const to = follow(p, point); free(p); p.free = false; p.rest = 0; p.goal = p.last = p.t; p.wall = null; p.hand = { want: p.t };
      return { move(ray) { const t = to(ray); if (t === null) return false; p.hand.want = t; }, end() { p.hand = null; p.free = true; } }; },
    update(dt) { for (const p of parts) { const k = p.body ??= ctx.physics.parts.find(k => k.o === p.o); p.rest = Math.max(0, p.rest - dt); if (p.hand || p.free) { drag(p, k, dt); continue; }
      if (p.t !== p.goal && stuck(p, k) && !p.rest) { const g = p.goal; p.goal = p.from === g ? +!g : p.from; p.from = g; p.v = 0; p.rest = 1.2; sound(p, 'hit_wood', .4); ctx.save(); } if (p.t === p.goal) continue;   // 夾到東西：退回剛才的位置
      const L = full(p), d = (p.goal - p.t) * L, a = p.is.ease, want = Math.sign(d) * Math.sqrt(2 * a * Math.abs(d)); p.v = Math.abs(want - p.v) < a * dt * 1.6 ? want : p.v + Math.sign(want - p.v) * a * dt; p.t += p.v * dt / L; if (Math.abs(p.goal - p.t) < .002 || (p.goal - p.t) * d < 0) { p.t = p.goal; p.v = 0; } set(p); } },
    getState: () => Object.fromEntries(parts.map(p => [p.o.name, tidy(p.hand || p.free ? p.t : p.goal)])), setState: s => parts.forEach(p => { const t = Number(s?.[p.o.name]); hush(p); free(p); p.hand = null; halt(p); p.goal = p.t = p.from = p.last = Number.isFinite(t) ? clamp(t, 0, 1) : 0; p.rest = 0; p.bite = null; set(p); }) };
  // 手拖著，或放手後自己滑一小段
  function drag(p, k, dt) { const L = full(p), { pull, top, drag: slow, hop, tiny } = p.is, was = p.t, w = p.wall;
    // 夾到東西：退到還沒夾到的地方停住。之後只能往回走；手一直推著，就隔一會兒再輕輕試一次，東西讓開了才過得去
    if (p.t !== p.last && stuck(p, k) && (!p.bite || Math.sign(p.t - p.last) === p.bite.way)) { const way = Math.sign(p.t - p.last), t = clamp(p.last - way * give(p, k), 0, 1); if (!w) sound(p, 'hit_wood', clamp(Math.abs(p.v) / top, .15, .7)); p.bite = { way, t }; p.wall = { way, t, wait: w ? Math.min(3, w.again * 2) : .3, again: w ? Math.min(3, w.again * 2) : .3, ease: 8 }; p.t = p.goal = t; p.v = 0; hum(p, false); set(p); return; }
    // 退開以後還壓著，就再退一點，直到鬆開
    if (w?.ease && p.t !== p.last) { if (k?.jam > .007 && w.ease--) { p.last = p.t; w.t = p.bite.t = p.t = p.goal = clamp(p.t - w.way * give(p, k), 0, 1); p.v = 0; set(p); return; } w.ease = 0; }
    let x = p.t * L; const x0 = x, to = p.hand ? p.hand.want * L : 0; for (let left = Math.min(dt, .1); left > 1e-6; left -= STEP) { const h = Math.min(STEP, left); if (p.hand) p.v = clamp(p.v + clamp(STIFF * (to - x) - DAMP * p.v, -pull, pull) * h, -top, top); else p.v -= Math.sign(p.v) * Math.min(Math.abs(p.v), slow * h); x += p.v * h; }
    if (p.wall) { const { way, t } = p.wall; p.wall.wait -= dt; if ((x - t * L) * way > 0) { if (p.wall.wait > 0) { x = t * L; p.v = 0; } else { p.v = way * Math.min(Math.abs(p.v), .08 * L); x = clamp(x, x0 - .08 * L * dt, x0 + .08 * L * dt); } } if (Math.abs(x / L - t) > .04) p.wall = null; }
    if (p.bite && Math.abs(x / L - p.bite.t) > .04) p.bite = null;
    x = clamp(x, x0 - hop, x0 + hop); if (x <= 0 || x >= L) { x = clamp(x, 0, L); if (x !== x0) bump(p, p.v); p.v = 0; } p.last = was; p.t = x / L; p.goal = p.t; hum(p, Math.abs(p.v) > .01);
    if (p.free && !p.v) { halt(p); if (p.t * L < tiny) { p.from = p.t; p.goal = 0; } ctx.save(); } if (p.t !== was) set(p); }
  parts.forEach(p => ctx.register(p.o, api)); return api;
}
