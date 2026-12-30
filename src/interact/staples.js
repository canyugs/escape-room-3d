// Staple craft: a box of staple rows, a cutting mat on the desk, and a bench view of that mat where rows are pushed into each other.
// Whether something fits, straightens or stays is decided in staple-geometry.js. Bench units are millimetres: x right, y up, z towards the player, origin on top of the mat.
import * as T from 'three';
import * as G from './staple-geometry.js';
import { roll, solids, trued, wheels } from './staple-car.js';
import { createLook } from './staple-look.js';
import { createBench } from './staple-bench.js';
import { MAT as SHEET } from './craft-mat.js';
import { upgrade } from './old-mat.js'; import { carton } from './craft-box.js';
const V = T.Vector3, Q = T.Quaternion, MAX = 80, SIZE = SHEET.size, MAT = [-1.385, -1.495], NEAR = .28;
export function create(ctx) {
  const { world, pickup, names } = ctx, phys = ctx.physics, { closeup } = world,  L = new Map(), looks = createLook(), { shape, board, steel, shiny, lit, paper, glow } = looks; names.staple_box = '釘書針盒'; names.staple = '釘書針'; names.swab_box = '棉花棒盒';
  const mat = board(), desk = new T.Box3().setFromObject(world.get('desk')); { const r = new T.Raycaster(new V(MAT[0], 1.2, MAT[1]), new V(0, -1, 0)), h = r.intersectObject(world.get('desk'), true)[0]; mat.position.set(MAT[0], (h ? h.point.y : desk.max.y) + .00075, MAT[1]); } mat.rotation.y = Math.PI / 2; world.scene.add(mat); mat.updateMatrixWorld(true);
  const frame = new T.Matrix4().compose(mat.position.clone().setY(mat.position.y + .00075), mat.quaternion, new V(.001, .001, .001)), unframe = frame.clone().invert();
  // ---- The two boxes in the drawer ----
  const grid = (xs, ys, zs) => ys.flatMap(y => zs.flatMap(z => xs.map(x => [x, y, z])));
  const [box, swabs] = [
    { id: 'staple_box', size: [.05, .016, .034], card: '#d8a13a', lid: '#b9502f', ink: '#fff3dc', inside: '#b9ab92', title: '釘書針', sub: '10 號・24 號', at: [.135, -.0285, -.11], turn: 0,
      lots: { 0: { shape: shape({ n: G.FULL }), material: steel, at: grid([-12.15, 12.15], [2.5, 7.5, 12.5], [-11.5, -1.9]) }, 1: { shape: shape({ n: G.FULL, k: 1 }), material: steel, at: grid([-12.15, 12.15], [3, 9], [9.6]) } } },
    { id: 'swab_box', size: [.082, .014, .03], card: '#eef3f6', lid: '#5b8fb0', ink: '#ffffff', inside: '#cfd6da', title: '棉花棒', sub: '紙軸', at: [-.135, -.0285, -.11], turn: Math.PI / 2,
      lots: { [G.SWAB]: { shape: shape({ n: G.SWAB_LENGTH, k: G.SWAB }), material: paper, at: [...grid([0], [2.5], [-11.4, -5.7, 0, 5.7, 11.4]), ...grid([0], [6.6], [-8.55, -2.85, 2.85, 8.55]), ...grid([0], [10.7], [-11.4, -5.7, 0, 5.7, 11.4])] } } },
  ].map(a => {
    const c = carton(a), { o } = c;
    world.props[a.id] = o;
    world.get('desk__drawer_1').add(o);
    o.position.set(...a.at);
    o.rotation.y = a.turn;
    o.updateMatrixWorld(true);
    pickup.add(o);
    return c;
  }), cartons = [box, swabs], of = o => cartons.find(c => c.o === o), up = o => pickup.hand === o || ctx.interact.inspect?.item === o, drawer = o => { for (let x = o.parent; x; x = x.parent) if (/__(drawer|door)_/.test(x.name)) return x; return null; };
  // The room's collider follows the lid, and the engine only needs the outline once the lid is on its way
  const outline = c => { if (phys.built && phys.live.has(c.o)) c.settled(() => phys.shape(c.o)); phys.fresh = true; world.shadows(); }, spare = (c, y) => phys.clear(c.o, c.o.getWorldPosition(new V()).add(new V(0, y, 0)), c.o.getWorldQuaternion(new Q()));
  const turn = (c, to, now) => { if (c.open === to) return; c.set(to, now); outline(c); };
  // A lid standing in the room only moves where it has the space: nothing lying on it, nothing in its way
  const swing = (c, to) => { if (c.open === to) return true; const over = to && !spare(c, .002); if (!over) { turn(c, to); if (spare(c, .002)) return true; turn(c, !to, true); } ctx.ui.toast('盒蓋被擋住了。'); return false; };
  // Up close the lid opens and closes by itself. The view follows, as an open box is twice as tall
  const OPEN = [.8, -.4, 0], SHUT = [.42, -.45, 0], lid = (o, t) => { const c = of(o); return [{ label: c.open ? '蓋上' : '打開', fn: () => { turn(c, !c.open); ctx.sound('putdown_soft', o); t.frame({ size: c.view().size, pose: c.open ? OPEN : SHUT }); } }]; };
  // ---- Assemblies in the room: one mesh and one item each ----
  const heft = r => r.n * [1, 1.28, .08, .1][r.k || 0]; // weight, in staples
  const make = (rows, id) => { const used = new Set([...L.values()].map(g => g.id)); if (id === undefined) { id = 0; while (used.has(id)) id++; } const o = new T.Group(), g = { id, rows, o }; o.name = 'staple_rows'; o.userData.prop = 'staple_' + String(id).padStart(2, '0'); L.set(o, g); world.scene.add(o); return g; };
  // The item's origin is the middle of its rows, so it turns naturally in the hand
  // Its colliders are thin rods along the crown edges and leg tips of every row, so the hollows of an assembly stay hollow. Rods that nothing can reach are left out: every rod costs time in every step. A part that rolls gets a few solid shapes instead, and rods for its axles only
  const rods = r => {
    if (G.isStick(r)) { const z = G.length(r.n) / 2 - 1.2, e = z => G.add(r.p, G.rot(r.q, [0, 0, z])); return [[e(-z), e(z), 1.2]]; }
    const { width, leg } = G.kind(r), l = G.length(r.n) / 2, k = Math.min(.8, l * .9), x = width / 2 - k, y = leg / 2 - k, z = Math.max(.02, l - k), at = (a, b, c) => G.add(r.p, G.rot(r.q, [a, b, c]));
    return [[x, y], [-x, y], [x, -y], [-x, -y]].map(([a, b]) => [at(a, b, -z), at(a, b, z), k]);
  };
  const shell = (rows, car) => { const B = rows.map(G.boxes); return rows.flatMap((r, k) => { const l = rods(r); if (car) return G.isStick(r) ? l : []; const rest = B.flatMap((b, i) => (i === k ? [] : b)); return l.filter(([p, q]) => !G.buried(p, q, rest)); }).map(([p, q, r]) => [new V(...p).multiplyScalar(.001), new V(...q).multiplyScalar(.001), r * .001]); };
  const build = (g, at) => {
    const c = g.rows.reduce((s, r) => G.add(s, r.p, 1 / g.rows.length), [0, 0, 0]);
    for (const r of g.rows) r.p = G.add(r.p, c, -1);
    g.car = wheels(g.rows);
    const rows = trued(g.rows, g.car);
    g.o.clear();
    const pts = [];
    for (const r of rows) {
      const m = new T.Mesh(shape(r), G.isStick(r) ? paper : steel);
      m.position.set(...r.p).multiplyScalar(.001);
      m.quaternion.set(...r.q);
      m.scale.setScalar(.001);
      m.castShadow = m.receiveShadow = true;
      g.o.add(m);
      m.updateMatrix();
      const h = [G.kind(r).width / 2, G.kind(r).leg / 2, G.length(r.n) / 2];
      for (let i = 0; i < 8; i++) pts.push(new V(i & 1 ? h[0] : -h[0], i & 2 ? h[1] : -h[1], i & 4 ? h[2] : -h[2]).applyMatrix4(m.matrix));
    }
    g.o.userData.paper = { mat: 'metal', kg: Math.max(.001, g.rows.reduce((s, r) => s + heft(r), 0) * .000022), ang: 1, lin: .1, pts, ...(g.rows.length > 1 && { rods: shell(rows, g.car) }), ...(g.car && { hulls: solids(rows, g.car).map(s => s.map(p => new V(...p).multiplyScalar(.001))) }) };
    if (at) { new T.Matrix4().multiplyMatrices(frame, new T.Matrix4().makeTranslation(...c)).decompose(g.o.position, g.o.quaternion, new V()); }
    g.o.scale.setScalar(1);
    g.o.updateMatrixWorld(true); };
  const remove = g => { phys.forget(g.o); pickup.remove(g.o); g.o.removeFromParent(); L.delete(g.o); };
  const toBench = g => { const m = unframe.clone().multiply(g.o.matrixWorld), q = new Q().setFromRotationMatrix(new T.Matrix4().extractRotation(m)), k = new V(); return g.rows.map(r => ({ n: r.n, k: r.k, p: k.set(...r.p).multiplyScalar(.001).applyMatrix4(m).toArray(), q: q.clone().multiply(new Q(...r.q)).toArray() })); };
  const onMat = o => { const p = o.getWorldPosition(new V()).applyMatrix4(unframe); return Math.abs(p.x) < SIZE[0] / 2 && Math.abs(p.z) < SIZE[1] / 2 && p.y > -5 && p.y < 60; };
  // How far a spot is from the edge of the mat, in metres. A box counts when it is out on the desk beside the mat: not in a drawer, which is right under the mat, and not in the hand
  const beyond = (x, z) => Math.hypot(Math.max(0, Math.abs(x - MAT[0]) - SIZE[1] / 2000), Math.max(0, Math.abs(z - MAT[1]) - SIZE[0] / 2000));
  const boxNear = (c = box) => {
    if (up(c.o) || drawer(c.o)) return false;
    const p = c.o.getWorldPosition(new V()), y = p.y - mat.position.y;
    return y > -.004 && y < .2 && p.x > desk.min.x && p.x < desk.max.x && p.z > desk.min.z && p.z < desk.max.z && beyond(p.x, p.z) < NEAR;
  }, count = () => [...L.values()].reduce((s, g) => s + g.rows.length, 0) + (now.B ? now.B.g.reduce((s, g) => s + g.rows.length, 0) : 0);
  // What else of the room stands on the mat, as [left, right, far, near] in bench units. The bench does not show it, so new rows keep clear of it. Only what is close to the mat counts: a lamp may well lean over it
  const guests = () => {
    const l = [], b = new T.Box3(), v = new V();
    for (const i of phys.live.values()) {
      const o = i.o;
      if (i.chair || L.has(o) || o === pickup.hand || !o.visible || (b.setFromObject(o), b.max.y < mat.position.y || b.min.y > mat.position.y + .03 || beyond(T.MathUtils.clamp(MAT[0], b.min.x, b.max.x), T.MathUtils.clamp(MAT[1], b.min.z, b.max.z)))) continue;
      const r = [1e3, -1e3, 1e3, -1e3];
      o.traverse(m => { const a = m.isMesh && m.geometry.attributes.position; for (let k = 0; k < (a?.count || 0); k++) { v.fromBufferAttribute(a, k).applyMatrix4(m.matrixWorld).applyMatrix4(unframe); if (v.y < 30) { r[0] = Math.min(r[0], v.x); r[1] = Math.max(r[1], v.x); r[2] = Math.min(r[2], v.z); r[3] = Math.max(r[3], v.z); } } });
      if (r[0] < SIZE[0] / 2 && r[1] > -SIZE[0] / 2 && r[2] < SIZE[1] / 2 && r[3] > -SIZE[1] / 2) l.push(r);
    }
    return l;
  }, hits = (l, x, z, w, d) => l.some(r => x + w > r[0] && x - w < r[1] && z + d > r[2] && z - d < r[3]);
  // Holding the box and using the mat puts the box down beside it
  const bring = () => { const c = of(pickup.held) || box, b = c.o; pickup.remove(b); phys.forget(b); world.scene.add(b); b.position.set(MAT[0] - .055, mat.position.y, MAT[1] + SIZE[0] / 2000 + (c === box ? .05 : .125)); b.quaternion.identity(); b.rotation.y = Math.PI / 2; b.updateMatrixWorld(true); pickup.add(b); outline(c); phys.adopt(b, true); open(); };
  const now = { B: null, L, mat, box, swabs, count, heft, hits, make, build, remove, toBench, onMat, boxNear, guests, swing }, bench = createBench(ctx, now, looks), { open } = bench;
  addEventListener('contextmenu', e => now.B && e.preventDefault());
  ctx.register(mat, { prompt: () => '用墊子做勞作', use: open });
  return { mat, box: box.o, swabs: swabs.o, open, takes: (H, o) => !!of(H) && o === mat, bring, lid, pose: o => of(o)?.open && OPEN, stock: o => { const c = of(o); return { open: c.open, moving: c.moving, left: c.state.slice(1) }; }, get bench() { return now.B; }, list: L, geometry: G,
    update(dt) {
      for (const c of cartons) { const near = ctx.interact.inspect.item === c.o; if (c.moving) { c.swing(dt); if (near) { c.o.position.copy(c.mid()).negate(); closeup.stale = true; } else world.shadows(); } if (up(c.o)) c.out = true; else if (c.open && (c.out || drawer(c.o))) { c.out = false; if (drawer(c.o)) turn(c, false, true); } else c.out = false; }
      for (const g of L.values()) if (g.car && phys.live.get(g.o)?.cols.length) roll(g.o, g.car, phys, dt); bench.update(dt); },
    samples: () => { const a = shape({ n: 10 }), b = shape({ n: G.SWAB_LENGTH / G.PITCH, k: G.SWAB }), of = l => l.map(([g, m]) => new T.Mesh(g, m)); return { room: of([[a, steel], [b, paper]]), close: [board(), ...of([[a, steel], [a, shiny], [a, lit], [b, paper], [b, glow]])] }; },
    upgrade: (s, start) => upgrade(s, start, { T, pickup, mat }), getState: () => ({ v: 1, m: 2, l: [...[...L.values()].map(g => [g.id, ...g.rows.map(pack)])], ...(now.B && { b: now.B.g.map(g => g.rows.map(pack)) }), c: cartons.map(c => c.state) }),
    setState(s) {
      if (now.B) ctx.leave();
      for (const g of [...L.values()]) remove(g);
      cartons.forEach((c, i) => { const was = c.open; c.state = s?.v === 1 ? s.c?.[i] : null; if (c.open !== was) outline(c); });
      if (s?.v !== 1) return;
      const rows = l => { const out = l.map(unpack); return out.length && out.every(Boolean) ? out : null; }, left = () => MAX - count();
      for (const [id, ...l] of s.l || []) { const r = rows(l); if (!r || r.length > left() || !Number.isInteger(id)) continue; const g = make(r, id); build(g); pickup.add(g.o); }
      for (const l of s.b || []) { const r = rows(l); if (!r || r.length > left()) continue; const g = make(r); build(g, true); pickup.add(g.o); }
    } };
}
// A row in the save: count, position in 1/100 mm, rotation in 1/10000
const pack = r => [r.n, ...r.p.map(v => Math.round(v * 100)), ...r.q.map(v => Math.round(v * 1e4)), ...(r.k ? [r.k] : [])];
const unpack = a => { if (!Array.isArray(a) || a.length !== 8 && !(a.length === 9 && [1, 2, 3].includes(a[8])) || !a.every(Number.isFinite) || a[0] < 1 || a[0] > (a[8] > 1 ? G.SWAB_LENGTH : G.FULL)) return null; const q = a.slice(4, 8).map(v => v / 1e4), l = Math.hypot(...q); return l > .5 ? { n: Math.round(a[0]), k: a[8], p: a.slice(1, 4).map(v => v / 100), q: q.map(v => v / l) } : null; };
