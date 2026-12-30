// The bench: a close view of the cutting mat, how parts rest on it, how they are turned, taken, broken and put away.
import * as T from 'three';
import { toPixel, toView } from '../common.js';
import * as G from './staple-geometry.js';
import { MAT as SHEET } from './craft-mat.js';
import { createHands } from './staple-hands.js';
const V = T.Vector3, S = .01, MAX = 80, SIZE = SHEET.size, FOV = 30, RAD = Math.PI / 180, Y = [0, 1, 0];
export function createBench(ctx, now, looks) {
  const { world, pickup } = ctx, phys = ctx.physics, { closeup } = world, cam = closeup.camera, touch = matchMedia('(pointer: coarse)').matches, { L, mat, box, swabs, count, heft, hits, make, build, remove, toBench, onMat, boxNear, guests, swing } = now, { shape, skin, board, shiny, lit } = looks;
  const stage = new T.Group(); stage.scale.setScalar(S); closeup.scene.add(stage); stage.visible = false; const base = board(); base.scale.setScalar(1000); base.position.y = -.75; stage.add(base);
  const mesh = row => { const m = new T.Mesh(shape(row), skin(row)); m.castShadow = m.receiveShadow = true; m.userData.row = row; stage.add(m); row.mesh = m; draw(row); return row; }, draw = r => { r.mesh.position.set(...r.p); r.mesh.quaternion.set(...r.q); };
  const others = g => now.B.g.filter(x => x !== g).flatMap(x => x.rows), home = r => now.B.g.find(g => g.rows.includes(r)), under = b => b.c[1] - b.h[0] * Math.abs(b.u[0][1]) - b.h[1] * Math.abs(b.u[1][1]) - b.h[2] * Math.abs(b.u[2][1]), low = g => Math.min(...g.rows.flatMap(r => G.boxes(r).map(under)));
  const moved = (g, d) => g.rows.map(r => ({ ...r, p: G.add(r.p, d) })), free = (rows, o) => rows.every(r => G.fits(r, o, 0)), set = (g, rows) => { g.rows.forEach((r, i) => { r.p = rows[i].p; r.q = rows[i].q; draw(r); }); if (now.B) now.B.dirty = true; }, onBoard = rows => rows.every(r => Math.abs(r.p[0]) < SIZE[0] / 2 && Math.abs(r.p[2]) < SIZE[1] / 2);
  const deep = () => now.B.dist * Math.max(1, .62 / cam.aspect), HALF = Math.tan(FOV / 2 * RAD), keep = () => { now.B.at.x = T.MathUtils.clamp(now.B.at.x, -SIZE[0] / 2, SIZE[0] / 2); now.B.at.z = T.MathUtils.clamp(now.B.at.z, -SIZE[1] / 2, SIZE[1] / 2); };
  // Moves the view so that what was under one spot of the screen comes to be under another. Seen from low down that spot may lie far behind the mat, so there the drag is measured in the middle of the view instead
  const ground = (x, y) => { const { origin: o, direction: d } = cast(x, y).ray, k = -o.y / d.y; return d.y < -.3 ? [(o.x + d.x * k) / S, (o.z + d.z * k) / S] : null; }, shift = (a, b) => { if (a && b) { now.B.at.x += a[0] - b[0]; now.B.at.z += a[1] - b[1]; keep(); look(); } };
  const pan = (x, y, dx, dy) => {
    const a = ground(x - dx, y - dy), b = ground(x, y);
    if (a && b) return shift(a, b);
    const k = 2 * deep() * HALF / innerHeight, c = Math.cos(now.B.az), s = Math.sin(now.B.az), u = dx * k, v = dy * k / Math.max(.35, Math.sin(now.B.el));
    shift([0, 0], [u * c + v * s, v * c - u * s]);
  }, zoom = (to, x, y) => { const a = ground(x, y); now.B.dist = T.MathUtils.clamp(to, 60, 480); look(); shift(a, ground(x, y)); };
  const look = () => {
    const e = now.B.el, d = deep(), t = now.B.at;
    cam.fov = FOV;
    cam.up.set(0, 1, 0);
    cam.position.set(t.x + Math.sin(now.B.az) * Math.cos(e) * d, t.y + Math.sin(e) * d, t.z + Math.cos(now.B.az) * Math.cos(e) * d).multiplyScalar(S);
    cam.lookAt(t.x * S, (t.y - d * (touch ? .06 : .03)) * S, t.z * S);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    closeup.light(t.z * S, Math.max(.75, d * HALF * Math.max(1, cam.aspect) * .0112), t.x * S);
  };
  const ray = new T.Raycaster(), cast = (x, y) => { ray.setFromCamera(new T.Vector2(...toView(x, y)), cam); return ray; };
  // Which row is under the finger. Rows are thin, so a finger also looks a little around itself
  const pick = (x, y) => { const all = now.B.g.flatMap(g => g.rows.map(r => r.mesh)); for (const r of touch ? [0, 9, 18] : [0, 5]) for (let i = 0; i < (r ? 8 : 1); i++) { const h = cast(x + r * Math.cos(i * .785), y + r * Math.sin(i * .785)).intersectObjects(all, false)[0]; if (h) { const row = h.object.userData.row; return { row, g: home(row), at: h.point.divideScalar(S) }; } } return null; };
  // A drag moves things along the mat when looking down, and in the upright plane nearest to the view when looking from the side, so a view from a corner still pushes straight
  const steep = () => now.B.el > 40 * RAD, plane = at => { const s = Math.sin(now.B.az), c = Math.cos(now.B.az); return new T.Plane().setFromNormalAndCoplanarPoint(steep() ? new V(0, 1, 0) : Math.abs(s) > Math.abs(c) ? new V(Math.sign(s), 0, 0) : new V(0, 0, Math.sign(c)), at.clone().multiplyScalar(S)); }, point = (h, x, y) => cast(x, y).ray.intersectPlane(h.plane, new V())?.divideScalar(S);
  const mark = r => { if (now.B.sel) now.B.sel.mesh.material = skin(now.B.sel); now.B.sel = r; if (r) r.mesh.material = skin(r, true); ctx.rebar(); };
  // ---- Resting: nothing on the bench may float ----
  // Put a turned part back above whatever it would now overlap
  const clear = g => { const o = others(g); let rows = moved(g, [0, Math.max(0, -low(g)), 0]); for (let i = 0; i < 1000 && !free(rows, o); i++) rows = rows.map(r => ({ ...r, p: G.add(r.p, Y, .5) })); set(g, rows); };
  // Both searches downwards, here and in place(), stop at the mat whatever the rows say, so a height that is not a number cannot keep them going
  const fall = g => { const o = others(g), from = low(g); if (!(from >= .02 && from < Infinity)) return 0; let y = 0; for (const s of [2, .5, .1]) while (y <= from && free(moved(g, [0, -y - s, 0]), o)) y += s; const rest = from - y; if (rest > 0 && rest < .1 && free(moved(g, [0, -from, 0]), o)) y = from; if (y) set(g, moved(g, [0, -y, 0])); return y; };
  // A part whose middle is not above what carries it slides off to that side and drops. It does not tip: that is left to the room's physics
  const topple = g => { const o = others(g), A = [Infinity, -Infinity, Infinity, -Infinity], foot = b => [0, 2].flatMap(k => { const e = b.h.reduce((s, h, i) => s + h * Math.abs(b.u[i][k]), 0); return [b.c[k] - e, b.c[k] + e]; }), grow = f => { for (const i of [0, 2]) { A[i] = Math.min(A[i], f[i]); A[i + 1] = Math.max(A[i + 1], f[i + 1]); } };
    for (const r of g.rows) for (const a of G.boxes(r)) { const f = foot(a), a1 = { ...a, c: G.add(a.c, Y, -.15) }; if (under(a) < .15) grow(f); for (const n of G.near(r, o)) for (const b of G.boxes(n)) if (G.overlap(a1, b) > G.SLOP) { const k = foot(b); grow([Math.max(f[0], k[0]), Math.min(f[1], k[1]), Math.max(f[2], k[2]), Math.min(f[3], k[3])]); } }
    if (A[0] > A[1]) return false; const n = g.rows.reduce((s, r) => s + heft(r), 0), c = g.rows.reduce((s, r) => G.add(s, r.p, heft(r) / n), [0, 0, 0]); if (c[0] > A[0] - .3 && c[0] < A[1] + .3 && c[2] > A[2] - .3 && c[2] < A[3] + .3) return false;
    const d = [c[0] - T.MathUtils.clamp(c[0], A[0], A[1]), 0, c[2] - T.MathUtils.clamp(c[2], A[2], A[3])], l = Math.hypot(...d), was = g.rows.map(r => ({ p: r.p, q: r.q }));
    for (let s = .5; s < 40; s += .5) { const to = moved({ rows: was }, d.map(v => v / l * s)); if (!free(to, o) || !onBoard(to)) break; if (free(to.map(r => ({ ...r, p: G.add(r.p, Y, -.5) })), o)) { set(g, to); return true; } }
    return false; };
  const weld = g => { const near = now.B.g.filter(x => x !== g && x !== now.B.hand?.g), part = G.parts([...g.rows, ...near.flatMap(x => x.rows)])[0], met = near.filter(x => x.rows.some(r => part.includes(r))); for (const m of met) { g.rows.push(...m.rows); g.pin ||= m.pin; for (const f of fingers.values()) if (f.on === m) f.on = g; now.B.g.splice(now.B.g.indexOf(m), 1); } return met.length; };
  const settle = () => {
    now.B.dirty = false;
    const drops = new Set();
    let far = 0;
    for (let i = 0, go = true; go && i < 12; i++) { go = false; for (const g of now.B.g.filter(g => g !== now.B.hand?.g).map(g => [low(g), g]).sort((a, b) => a[0] - b[0])) { if (g[0] < .02) continue; const y = fall(g[1]); far = Math.max(far, y); if (y > .05 || topple(g[1])) { go = true; drops.add(g[1]); } } }
    for (const g of drops) if (now.B.g.includes(g) && weld(g)) ctx.rebar();
    if (far > .5) ctx.sound('hit_metal', mat, .3);
    now.B.dirty = false;
  };
  // ---- Turning ----
  // Turns a whole part about one of its rows
  const rotate = (g, r, dq) => { const c = r.p; set(g, g.rows.map(x => ({ ...x, q: G.mul(dq, x.q), p: x === r ? [...c] : G.add(c, G.rot(dq, G.add(x.p, c, -1))) }))); clear(g); if (now.B.hand?.g === g) { now.B.hand.want = [...now.B.hand.row.p]; now.B.hand.stuck = null; } };
  const spin = a => { const r = now.B.sel; if (r && !now.B.cut) rotate(home(r), r, G.turn(Y, a)); };
  const flip = axis => { const r = now.B.sel; if (!r) return ctx.ui.toast('先點一排釘書針。'); if (now.B.cut) return; rotate(home(r), r, G.mul(G.mul(r.q, G.turn(axis, Math.PI / 2)), G.inv(r.q))); ctx.sound('hit_metal', mat, .25); };
  // Parts come back from the room a little tilted; lay them flat again
  const level = g => { const r = g.rows[0], u = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(a => G.rot(r.q, a)).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0], k = Math.sign(u[1]), a = Math.acos(Math.min(1, Math.abs(u[1]))); if (a < 1e-4 || a > 10 * RAD) return; const x = [-u[2] * k, 0, u[0] * k], l = Math.hypot(...x); rotate(g, r, G.turn(x.map(v => v / l), a)); };
  const { fingers, drop, pointer, roam, work } = createHands(ctx, now, { others, moved, free, set, draw, onBoard, pan, look, zoom, pick, plane, point, steep, mark, weld, spin });
  // ---- Buttons ----
  const full = () => count() >= MAX && (ctx.ui.toast(`桌上已經有 ${MAX} 段釘書針了，先收掉一些。`), true);
  // Where a row from the box is put: the first free place on the mat, and on a full mat on top of whatever is lowest there, so the rows pile up evenly.
  // When things of the room cover all that is in view, anywhere else on the mat, the nearest first. Null when they cover the whole mat
  // A narrow screen may not reach as far as the free spot
  const show = p => { const v = new V(...p).multiplyScalar(S).project(cam), x = T.MathUtils.clamp(v.x, -.6, .6), y = T.MathUtils.clamp(v.y, -.4, .7); if (x !== v.x || y !== v.y) shift([p[0], p[2]], ground(...toPixel({ x, y }))); };
  const place = r => {
    const all = others(), leg = G.kind(r).leg / 2, { x: X, z: Z } = now.B.at, on = p => G.fits({ ...r, p }, all, 0);
    const open = l => l.filter(p => Math.abs(p[0]) <= SIZE[0] / 2 - 13 && Math.abs(p[2]) < SIZE[1] / 2 - 10 && !hits(now.B.guests, p[0], p[2], 14, 6));
    const spots = l => open(l.flatMap(x => [0, 1, 2, 3, 4, 5].map(i => [X + x, leg, Z + 24 - i * 12]))), mat = spots([0, -26, 26, -46, 46]).find(on);
    if (mat) return mat;
    let room = spots([0, -26, 26]);
    if (!room.length) {
      const grid = [], far = p => Math.hypot(p[0] - X, p[2] - Z);
      for (let x = SIZE[0] / 2 - 13; x >= 13 - SIZE[0] / 2; x -= 10) for (let z = SIZE[1] / 2 - 11; z > 10 - SIZE[1] / 2; z -= 6) grid.push([x, leg, z]);
      room = open(grid).sort((a, b) => far(a) - far(b));
      const gap = room.find(on);
      if (gap) return gap;
      room.length = Math.min(room.length, 18);
    }
    const top = Math.max(0, ...all.flatMap(o => G.boxes(o).map(b => 2 * b.c[1] - under(b))));
    let best = null;
    for (const p of room) { p[1] += Math.ceil(top) + 1; for (const s of [2, .5, .1]) while (p[1] > s && on(G.add(p, Y, -s))) p[1] -= s; if (!best || p[1] < best[1] - .2) best = p; }
    return best;
  };
  const take = k => {
    const cotton = k === G.SWAB, from = cotton ? swabs : box;
    if (!boxNear(from)) return ctx.ui.toast(cotton ? '棉花棒盒不在旁邊。' : '釘書針盒不在旁邊。');
    if (full()) return;
    const r = { n: cotton ? G.SWAB_LENGTH : G.FULL, k, q: G.turn(Y, Math.PI / 2) };
    r.p = place(r);
    if (!r.p) return ctx.ui.toast('墊子被東西蓋滿了，先離開，拿開一些再來。');
    if (!swing(from, true)) return;
    from.take(k || 0);
    world.shadows();
    show(r.p);
    const g = { rows: [mesh(r)] };
    now.B.g.push(g);
    clear(g);
    mark(r);
    ctx.sound('hit_metal', mat, .4);
  };
  const discard = () => { const r = now.B.sel, g = r && home(r); if (!r) return ctx.ui.toast('先點一排釘書針。'); if (g.rows.length > 1) return ctx.ui.toast('先拔開，才能收回盒子。'); stage.remove(r.mesh); now.B.g.splice(now.B.g.indexOf(g), 1); now.B.dirty = true; mark(null); const c = r.k === G.SWAB ? swabs : box; if (r.n === (c === box ? G.FULL : G.SWAB_LENGTH) && boxNear(c)) c.back(r.k || 0); };
  const hold = () => { const r = now.B.sel, g = r && home(r); if (!r) return ctx.ui.toast('先點一排釘書針。'); g.pin = !g.pin; ctx.rebar(); };
  // Breaking: pick how many staples come off, counted from the end that was touched, then snap
  const halves = (r, n, end, gap = 0) => { const z = G.rot(r.q, [0, 0, end]), l = G.length(r.n) / 2; return [[n, l - G.length(n) / 2 + gap], [r.n - n, -(l - G.length(r.n - n) / 2) - gap]].map(([n, s]) => ({ n, k: r.k, q: [...r.q], p: G.add(r.p, z, s) })); };
  const cut = n => {
    const c = now.B.cut;
    for (const m of c.ghost || []) stage.remove(m);
    c.ghost = null;
    if (n === null) { c.row.mesh.visible = true; now.B.cut = null; return ctx.rebar(); }
    c.n = T.MathUtils.clamp(n, 1, c.row.n - 1);
    c.row.mesh.visible = false;
    c.ghost = halves(c.row, c.n, c.end, .5).map((h, i) => { const m = new T.Mesh(shape(h), i ? shiny : lit); m.castShadow = true; m.position.set(...h.p); m.quaternion.set(...h.q); stage.add(m); return m; });
    ctx.rebar();
  };
  // A swab loses both cotton ends at once; what is left is the axle
  const trim = r => { const g = home(r); stage.remove(r.mesh); Object.assign(r, { n: G.STICK_LENGTH, k: G.STICK, p: [...r.p] }); mesh(r); clear(g); now.B.dirty = true; mark(r); ctx.sound('pin', mat, .5); };
  const snap = () => {
    const r = now.B.sel, g = r && home(r);
    if (!r) return ctx.ui.toast('先點一排釘書針。');
    if (g.rows.length > 1) return ctx.ui.toast('接在一起了，先拔開才能折。');
    if (r.k === G.SWAB) return trim(r);
    if (G.isStick(r)) return ctx.ui.toast('棉花頭已經折掉了。');
    if (r.n < 2) return ctx.ui.toast('只剩一根，不能再折。');
    if (full()) return;
    const z = now.B.tap?.row === r ? now.B.tap.z : 0;
    now.B.cut = { row: r, end: z < 0 ? -1 : 1 };
    cut(now.B.last < r.n ? now.B.last : Math.round(r.n / 2 - Math.abs(z) / G.PITCH));
  }; // offers the last count again, so equal pieces are quick to make
  const crack = () => { const { row, n, end } = now.B.cut, g = home(row); if (full()) return; now.B.last = n; cut(null); stage.remove(row.mesh); now.B.g.splice(now.B.g.indexOf(g), 1); now.B.sel = null; const [a, b] = halves(row, n, end, .5).map(h => ({ rows: [mesh(h)] })); now.B.g.push(b); clear(b); now.B.g.push(a); clear(a); mark(a.rows[0]); ctx.sound('pin', mat, .8); };
  const view = () => { now.B.goal = steep() ? 18 * RAD : 58 * RAD; };
  const bar = () => now.B.cut ? [['−5', () => cut(now.B.cut.n - 5)], ['−1', () => cut(now.B.cut.n - 1)], [`折下 ${now.B.cut.n} 根`, crack], ['+1', () => cut(now.B.cut.n + 1)], ['+5', () => cut(now.B.cut.n + 5)], ['不折', () => cut(null)]]
    : [['拿一排', () => take()], ['拿寬的', () => take(1)], ['翻一面', () => flip([0, 0, -1])], ['立起來', () => flip([1, 0, 0])], ...(boxNear(swabs) ? [['拿棉花棒', () => take(G.SWAB)]] : []), [steep() ? '從側面看' : '從上面看', view], ...(now.B.sel ? [[now.B.sel.k === G.SWAB ? '折掉兩頭' : '折斷', snap], [home(now.B.sel)?.pin ? '放開' : '壓住', hold], ['收回盒子', discard]] : [])];
  const key = e => { if (e.type !== 'keydown' || e.ctrlKey || e.metaKey || now.B.cut) return; const k = { KeyQ: () => spin(3 * RAD), KeyE: () => spin(-3 * RAD), KeyR: () => flip([0, 0, -1]), KeyT: () => flip([1, 0, 0]), KeyV: view, KeyN: take, KeyB: snap, KeyH: hold }[e.code]; k?.(); };
  // A part that was put where something of the room stands goes to the nearest free place beside it. One that already lay there stays: it may be inside the bow of the headphones
  const lies = r => [r.p[0], r.p[2]].map(v => v.toFixed(1)).join(), aside = g => { if (g.rows.every(r => now.B.had.has(lies(r)))) return; const o = [1e3, -1e3, 1e3, -1e3]; for (const b of g.rows.flatMap(r => G.boxes(r))) [0, 2].forEach(k => { const h = b.h.reduce((s, v, i) => s + v * Math.abs(b.u[i][k]), 0); o[k] = Math.min(o[k], b.c[k] - h); o[k + 1] = Math.max(o[k + 1], b.c[k] + h); });
    const x = (o[0] + o[1]) / 2, z = (o[2] + o[3]) / 2, w = (o[1] - o[0]) / 2, d = (o[3] - o[2]) / 2, rest = others(g), ok = (u, v) => Math.abs(x + u) + w < SIZE[0] / 2 && Math.abs(z + v) + d < SIZE[1] / 2 && !hits(now.B.guests, x + u, z + v, w + 1, d + 1) && free(moved(g, [u, 0, v]), rest); if (!hits(now.B.guests, x, z, w, d)) return;
    for (let r = 4; r < 300; r += 4) for (let a = 0; a < 24; a++) { const u = r * Math.cos(a * 15 * RAD), v = r * Math.sin(a * 15 * RAD); if (ok(u, v)) return set(g, moved(g, [u, 0, v])); } };
  const close = () => {
    if (now.B.cut) cut(null);
    fingers.clear();
    drop();
    settle();
    if (now.B.guests.length) { now.B.g.forEach(aside); settle(); }
    for (const g of now.B.g) { for (const r of g.rows) stage.remove(r.mesh); const n = make(g.rows.map(r => ({ n: r.n, k: r.k, p: [...r.p], q: [...r.q] }))); build(n, true); pickup.add(n.o); phys.adopt(n.o, true); const p = n.o.position; if (now.B.guests.length && !phys.clear(n.o, p, n.o.quaternion)) { p.copy(phys.spot(n.o, p.clone(), n.o.quaternion)); phys.adopt(n.o, false); } }
    now.B = null;
    stage.visible = false;
    cam.position.set(0, 0, 0);
    cam.rotation.set(0, 0, 0); /* the close-up view shares this camera and expects it there */
    closeup.stop();
    world.shadows();
  };
  const open = () => { const mine = [...L.values()].filter(g => g.o !== pickup.hand && onMat(g.o)); if (!mine.length && !boxNear() && !boxNear(swabs)) return ctx.ui.toast('先把釘書針盒拿出來。');
    now.B = { g: [], sel: null, hand: null, cut: null, az: 24 * RAD, el: 50 * RAD, goal: null, top: true, dist: 190, at: new V(0, 4, 4), guests: guests() }; const parts = mine.map(g => { const rows = toBench(g); remove(g); return { rows }; }).sort((a, b) => low(a) - low(b)); for (const g of parts) { g.rows.forEach(mesh); level(g); now.B.g.push(g); clear(g); }
    // Start where the work is, or on a free part of the mat when there is none
    now.B.had = new Set(now.B.g.flatMap(g => g.rows.map(lies)));
    const mid = g => g.rows.reduce((s, r) => G.add(s, r.p, 1 / g.rows.length), [0, 0, 0]), l = now.B.g.map(mid), by = l.map(c => l.filter(o => Math.hypot(o[0] - c[0], o[2] - c[2]) < 60)).sort((a, b) => b.length - a.length)[0];
    const [x, z] = by ? [0, 2].map(i => by.reduce((s, c) => s + c[i] / by.length, 0)) : [[0, 4], ...[-90, 90, -45, 45, 0].flatMap(x => [4, 50, -45].map(z => [x, z]))].find(([x, z]) => !hits(now.B.guests, x, z, 45, 36)) || [0, 4];
    now.B.at.x = x; now.B.at.z = z; keep(); now.B.dirty = true; stage.visible = true; closeup.start(); for (const m of [shiny, lit]) { m.envMap = closeup.scene.environment; m.needsUpdate = true; } look();
    ctx.mode({ id: 'staples', freeze: true, bar, pointer, key, exit: close, resize: look }); };
  const update = dt => { if (!now.B) return; if (now.B.goal !== null) { const d = now.B.goal - now.B.el; now.B.el += d * Math.min(1, dt * 9); if (Math.abs(d) < .004) { now.B.el = now.B.goal; now.B.goal = null; } const top = steep(); if (top !== now.B.top) { now.B.top = top; ctx.rebar(); } look(); } roam(dt); work(); if (now.B.dirty) settle(); };
  return { open, update };
}
