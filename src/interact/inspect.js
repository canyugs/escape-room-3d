// 近看：拿起的東西移到眼前，拖曳轉動、滾輪或兩指縮放；這時房間裡的其他操作全部停用。每樣東西能做什麼寫在 items.js。
import * as T from 'three'; import { toView } from '../common.js';
import { createItems } from './items.js';
const Q = T.Quaternion, V = T.Vector3, X = new V(1, 0, 0), Y = new V(0, 1, 0), MIN = .7, MAX = 4, FOV = 32, ease = t => 1 - (1 - t) ** 3;
export function create(ctx) {
  const { world, pickup } = ctx, { closeup } = world, cam = closeup.camera, pivot = new T.Group(), items = createItems(ctx), books = () => ctx.interact.books; closeup.scene.add(pivot); let cur = null;
  // 可用的畫面：扣掉上面的按鈕與下面的操作列。t：半視角的正切，h：可用高度的比例，y：中心的位置（-1 到 1）
  const frame = () => { const bar = document.querySelector('#bar').getBoundingClientRect(), a = 62, b = Math.max(76, innerHeight - (bar.height ? bar.top : innerHeight) + 12), free = Math.max(120, innerHeight - a - b); return { t: Math.tan(FOV * Math.PI / 360), h: free / innerHeight, y: (b - a) / innerHeight }; };
  const aim = ([x, y = 0, z = 0]) => new Q().setFromEuler(new T.Euler(x, y, z, 'XYZ'));
  // 任何角度都不會高過可用的畫面；寬度照正面算，長的東西在手機上才不會太小
  const fit = () => { const c = cur, f = c.f = frame(), e = new V(), v = new V(); for (const p of c.pts) { v.copy(p).applyQuaternion(c.front); e.max(v.set(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z))); } c.d = Math.max(c.R / (f.t * f.h * .95) + c.R * .15, e.x / (f.t * cam.aspect * .92) + e.z); closeup.light(-c.d, c.R); };
  const clampPan = () => cur.pan.clampLength(0, cur.R * Math.max(0, 1 - 1 / cur.zoom) * 1.15);
  const zoom = (k, x = innerWidth / 2, y = innerHeight / 2) => { const c = cur, z = T.MathUtils.clamp(c.zoom * k, MIN, MAX), s = c.d * c.f.t, [px, py] = toView(x, y), nx = px * cam.aspect * s, ny = (py - c.f.y) * s; c.pan.x += nx / z - nx / c.zoom; c.pan.y += ny / z - ny / c.zoom; c.zoom = z; clampPan(); };
  const rise = (q, lying) => { const v = Y.clone(); if (lying) v.applyQuaternion(lying.clone().invert()); return v.applyQuaternion(q); };   // 擺成這個姿勢時哪邊是上：疊著東西的照它原本躺的樣子
  const turn = (dx, dy) => { cur.goal.premultiply(new Q().setFromAxisAngle(ctx.interact.water?.carries(cur.o) ? cur.up : Y, dx)).premultiply(new Q().setFromAxisAngle(X, dy)).normalize(); if (cur.inside) { cur.inside = false; ctx.rebar(); } };
  let pulling = null; const pts = new Map(), span = () => { const [a, b] = [...pts.values()]; return [Math.hypot(a[0] - b[0], a[1] - b[1]), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  const pointer = (type, e) => {
    if (ctx.interact.scraps.cutting) return ctx.interact.scraps.pointer(type, e);   // 正在撕：每一根手指都是捏著紙的手，不轉動也不縮放
    if (type === 'wheel') return zoom(Math.exp(-T.MathUtils.clamp(e.deltaY, -240, 240) * .0016), e.clientX, e.clientY);
    const paper = ctx.interact.tissues; if (type === 'down') { for (const by of pts.size || pulling || cur.t <= .7 ? [] : [paper]) if (by.grab(e)) { pulling = { id: e.pointerId, by }; return; } return void pts.set(e.pointerId, [e.clientX, e.clientY]); }
    if (pulling?.id === e.pointerId) { if (type === 'up') { const { by } = pulling; pulling = null; by.release(); if (cur) fit(); } else pulling.by.drag(e); return; } if (type === 'up') return void pts.delete(e.pointerId); // 捏著面紙：拖曳是抽，不是轉
    const p = pts.get(e.pointerId); if (!p) return; const was = pts.size > 1 && span(), dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
    if (!was) { const s = 5.2 / Math.min(innerWidth, innerHeight, 800) / Math.max(1, cur.zoom * .6); return turn(dx * s, dy * s); }
    const now = span(), u = 2 * cur.d * cur.f.t / innerHeight / cur.zoom; zoom(now[0] / Math.max(1, was[0]), now[1], now[2]); cur.pan.x += (now[1] - was[1]) * u; cur.pan.y -= (now[2] - was[2]) * u; clampPan(); };
  // 離開：放回原位、拿著走（書不在書架上時多一個放回書架）。Esc 退回上一步：剛拿起就放回原位，從手上拿來細看就回到手上
  const out = how => () => { cur.exit = how; ctx.leave(); ctx.relock(); }, carry = out('carry'), putBack = out('back'), shelve = out('shelf');
  const exits = () => { const book = books()?.slot(cur.o), home = book && books().atHome(pickup.origin()); return [['拿著走', carry], ...(book && !home ? [['放回書架', shelve]] : []), [home ? '放回書架' : '放回原位', putBack]]; };
  const done = () => { const { o, exit, yaw, reading } = cur; if (reading) books().close(); items.exit(o); ctx.interact.tissues.exit(o); ctx.interact.scraps.exit(); cur = null; pulling = null; pts.clear(); pivot.clear(); closeup.stop(); cam.zoom = 1;
    if (exit === 'carry') { const c = world.camera; world.scene.add(o); o.position.copy(c.position).addScaledVector(c.getWorldDirection(new V()), .42); pickup.take(o, yaw); }
    else if (exit === 'toss') { const c = world.camera; world.scene.add(o); o.position.copy(c.position).addScaledVector(c.getWorldDirection(new V()), .3).y -= .12; pickup.done(); pickup.settleAll(); pickup.into(o); }
    else if (exit === 'shelf') { pickup.shed(); books().shelve(o); pickup.done(); pickup.settleAll(); ctx.sound('putdown_wood', o); world.shadows(); } else pickup.back(); };
  const shut = () => { books().close(); cur.reading = false; ctx.swap(main); fit(); };
  const tools = { get inside() { return cur?.inside; }, get hand() { return cur?.hand; }, look(p, z) { cur.inside = !!p; cur.goal = p ? aim(p) : cur.front.clone(); cur.up = rise(cur.goal, cur.stand); cur.zoom = p ? z : 1; cur.pan.set(0, 0); }, refresh() { closeup.stale = true; }, leave: how => out(how)(),
    // 眼前的東西換成另一個（面紙撕開之後）
    swap(o) { pivot.remove(cur.o); pivot.add(o); o.position.set(0, 0, 0); o.quaternion.identity(); cur.o = o; cur.first = null; closeup.stale = true; },
    // 樣子變了（紙團攤開）：照新的大小與擺法重新取景；null 就是回到原本的
    frame(n) { const c = cur, F = c.first ||= { R: c.R, pts: c.pts, front: c.front }; if (n) { const [x, y, z] = n.size.map(q => q / 2); Object.assign(c, { R: Math.hypot(x, y, z), front: aim(n.pose), pts: [-1, 1].flatMap(i => [-1, 1].flatMap(j => [-1, 1].map(k => new V(x * i, y * j, z * k)))) }); } else Object.assign(c, F); c.goal = c.front.clone(); c.up = rise(c.front, cur.stand); c.zoom = 1; c.pan.set(0, 0); },
    read() { const m = books().read(cur.o, shut); cur.reading = true; ctx.swap({ ...m, done: null, bar: [...m.bar, ...exits().slice(1)], esc: shut, exit: done }); m.resize(); } };
  const act = a => () => { a.fn(); if (cur && !cur.reading) { ctx.rebar(); fit(); } };
  const main = { id: 'inspect', freeze: true, done: null, bar: () => [...items.actions(cur.o, tools).map(a => [a.label, act(a)]), ...exits()], esc: () => (ctx.interact.scraps.cutting ? (ctx.interact.scraps.cancel(), cur && act({ fn() {} })()) : (cur.hand ? carry : putBack)()), exit: done, resize: fit, pointer,
    key(e) { if (e.type !== 'keydown' || ctx.interact.scraps.cutting && !/^Key[EF]$/.test(e.code)) return; const s = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code]; if (s) return turn(s[0] * .16, s[1] * .16); if (/^(Equal|NumpadAdd)$/.test(e.code)) return zoom(1.12); if (/^(Minus|NumpadSubtract)$/.test(e.code)) return zoom(1 / 1.12);
      if (e.repeat) return; if (e.code === 'KeyE') carry(); else if (e.code === 'KeyF') { const a = items.actions(cur.o, tools)[0]; if (a) act(a)(); } } };
  const measure = o => { o.updateWorldMatrix(true, true); const inv = o.matrixWorld.clone().invert(), m = new T.Matrix4(), b = new T.Box3(), list = [], v = new V(); o.traverse(q => { if (!q.isMesh || !q.visible) return; const p = q.geometry.attributes.position, k = Math.max(1, Math.floor(p.count / 400)); m.multiplyMatrices(inv, q.matrixWorld); for (let i = 0; i < p.count; i += k) { v.fromBufferAttribute(p, i).applyMatrix4(m); list.push(v.clone()); b.expandByPoint(v); } }); const c = b.getCenter(new V()); let R = 0; for (const p of list) R = Math.max(R, p.sub(c).length()); return { c, R: R * 1.02, pts: list }; };
  return { frame, items, samples: () => items.samples(), tear() { ctx.interact.scraps.start(cur.o, tools, true); act({ fn() {} })(); },   // 手上的紙直接拿到眼前撕
     content: o => items.content(o), get item() { return cur?.o; }, get up() { return cur.up; }, get t() { return cur.t; },   // up：近看時水的上方，就是擺好的那個姿勢的上方；拖曳才是真的轉杯子
    get state() { return cur && { name: cur.o.userData.prop, zoom: cur.zoom, R: cur.R, inside: !!cur.inside, reading: !!cur.reading, moving: cur.t < 1, turn: cur.goal.toArray(), limits: [MIN, MAX] }; },
    open(o, hand) {
      world.scene.attach(o); const r = world.camera; r.updateMatrixWorld(); const m = measure(o), yaw = o.rotation.y, p0 = o.localToWorld(m.c.clone()).applyMatrix4(r.matrixWorld.clone().invert()), q0 = r.quaternion.clone().invert().multiply(o.quaternion), front = pickup.stand ? aim([.42]).multiply(pickup.stand) : aim(items.pose(o));
      cur = { o, hand, yaw, ...m, p0, q0, front, goal: front.clone(), stand: pickup.stand?.clone(), up: rise(front, pickup.stand), zoom: 1, seen: 1, pan: new T.Vector2(), t: 0, f: frame() }; pivot.position.copy(p0); pivot.quaternion.copy(q0); pivot.add(o); o.position.copy(m.c).negate(); o.quaternion.identity(); closeup.start(); items.enter(o); ctx.interact.tissues.enter(o, hand); ctx.mode(main); fit(); },
    update(dt) {
      items.update(dt, cur?.o); if (!cur || cur.reading) return; const c = cur, s = 1 - Math.exp(-dt * 26); c.t = Math.min(1, c.t + dt / .42); const k = ease(c.t); c.seen += (c.zoom - c.seen) * s; cam.fov = world.camera.fov + (FOV - world.camera.fov) * k; cam.zoom = 1 + (c.seen - 1) * k; cam.updateProjectionMatrix();
      const g = new V(c.pan.x, c.pan.y + c.f.y * c.f.t * c.d / c.seen, -c.d); if (c.t < 1) { pivot.position.lerpVectors(c.p0, g, k); pivot.quaternion.slerpQuaternions(c.q0, c.goal, k); } else { pivot.position.lerp(g, s); pivot.quaternion.slerp(c.goal, s); } },
    getState: () => items.getState(), setState(s) { items.setState(s); } };
}
