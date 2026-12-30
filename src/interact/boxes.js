// 打得開的盒子：收納盒的蓋子整個拿起來、翻過去墊在盒底；紙箱上面兩片往外翻。
// 關著：跟以前一樣是一塊實心的盒子，裡面的東西收在盒子底下（userData.sealed），看不到、碰不到，重量算在盒子上，所以怎麼搬、怎麼摔都不會漏。
// 開著：真的空心（userData.crate 說每一片壁在哪裡，見 physics.shape），東西放進去、丟進去、倒出來都是物理，跟杯子、筆筒走同一套（cargo.js）。
import * as T from 'three';
import { read, build, cut, cap, painter, hollow } from './box-shapes.js';
const V = T.Vector3, Q = T.Quaternion, B = (x0, y0, z0, x1, y1, z1) => new T.Box3(new V(x0, y0, z0), new V(x1, y1, z1)), WALL = .0035, BOARD = .0085, CARD = .004, LEAN = 10 * Math.PI / 180, ease = t => t * t * (3 - 2 * t), clamp = T.MathUtils.clamp;
// 蓋子走的路：[什麼時候, 往旁邊, 往上, 翻了多少]，從蓋著的地方算起
const WAY = [[0, 0, 0, 0], [.3, 0, .13, 0], [.55, .3, .02, .5], [.75, .22, -.32, 1], [.88, 0, -.3, 1], [1, 0, 0, 1]];
export function create(ctx) {
  const { world, pickup, physics: phys } = ctx, { scene, closeup } = world, list = [], of = o => list.find(b => b.o === o);
  const part = (o, re) => { let m = null; o.traverse(x => { if (x.isMesh && re.test(x.name)) m = x; }); return m; }, size = m => { m.geometry.computeBoundingBox(); return m.geometry.boundingBox.max; };
  const give = (m, tris) => { const g = build(tris); g.computeBoundingBox(); g.computeBoundingSphere(); m.geometry = g; return g; };
  // 四面壁：in 內側的半寬、w 壁厚
  const walls = (x, z, w, y0, y1, y2 = y1) => [B(-x - w, y0, -z, -x, y1, z), B(x, y0, -z, x + w, y1, z), B(-x - w, y0, -z - w, x + w, y2, -z), B(-x - w, y0, z, x + w, y2, z + w)];
  const crate = (solid, box, x, z, w, floor, rim) => { const r = Math.min(x, z); return { solid, box, cup: { r, box: [x, z], base: floor - box.min.y, h: rim - box.min.y, rings: [[r + w, box.min.y], [r + w, rim]] } }; };
  // ---- 收納盒 ----
  const bin = o => { const body = part(o, /^storage_box_\d$/), lid = part(o, /_lid$/); if (!body || !lid) return null; const { x, y, z } = size(body), L = size(lid).clone(), Y = body.position.y, top = lid.position.y + L.y, roof = top - BOARD, rim = roof - .002, home = lid.position.clone(), under = new V(0, L.y - BOARD, 0);
    give(body, hollow(read(body.geometry), { open: 1, at: y - .012, rim: rim - Y, end: WALL - Y, half: [x, z], round: .012, wall: WALL })); give(lid, hollow(read(lid.geometry), { open: -1, at: -.02207, rim: -.02207, end: roof - home.y, half: [L.x, L.z], round: .01, wall: .0034 }));
    const ix = x - WALL, iz = z - WALL, brim = 2 * L.y - .003 - BOARD, solid = [B(-x, -BOARD, -z, x, WALL, z) /* 盒底和墊在下面的蓋子是同一塊：分成兩塊，用力丟進來的紙壓過薄薄的盒底，會被上面那塊往下推、下面那塊往上推，卡在中間 */, ...walls(ix, iz, WALL, 0, rim), ...walls(x, z, L.x - x, -BOARD, brim)], path = new T.CatmullRomCurve3(WAY.map(([, a, b], i) => (i === WAY.length - 1 ? under : new V(a, home.y + b * (top / .249), 0))), false, 'centripetal');
    return { roof, crate: crate(solid, B(-L.x, -BOARD, -L.z, L.x, rim, L.z), ix, iz, WALL, WALL, rim), time: .95, view: [L.x * 2, top + BOARD, L.z * 2], sound: 'putdown_soft',
      pose(t) { let i = 1; while (i < WAY.length - 1 && t > WAY[i][0]) i++; const [a, , , r] = WAY[i - 1], [b, , , s] = WAY[i], k = clamp((t - a) / (b - a), 0, 1); if (t <= 0) lid.position.copy(home); else path.getPoint((i - 1 + k) / (WAY.length - 1), lid.position); lid.rotation.set(0, 0, -Math.PI * (r + (s - r) * k)); if (t <= 0) lid.rotation.set(0, 0, 0); } }; };
  // ---- 紙箱：膠帶從中間割開，兩片往外翻，垂在兩頭的外面 ----
  const carton = o => { const body = part(o, /^cardboard_box$/), seam = part(o, /^cardboard_seam$/), tape = part(o, /^cardboard_tape$/); if (!body || !tape) return null; const { x, y, z } = size(body), Y = body.position.y, at = y - CARD, end = z - CARD, tris = read(body.geometry), face = painter(tris), upper = cut(tris, 1, at, 1).tris;
    const still = hollow(tris, { open: 1, at, rim: at, end: CARD - y, half: [x, z], round: CARD, wall: CARD, skip: (a, b) => Math.min(Math.abs(a[2]), Math.abs(b[2])) > end - 1e-5 }), flaps = [[], []];
    for (const s of [1, -1]) { const strip = cut(upper, 2, s * end, s); still.push(...strip.tris, ...cap(face, strip.edge, [0, 0, -s])); const half = cut(upper, 2, 0, s), flap = cut(half.tris, 2, s * end, -s), f = flaps[(1 - s) / 2]; f.push(...flap.tris, ...cap(face, half.edge, [0, 0, -s]), ...cap(face, flap.edge, [0, 0, s]), ...face([0, -1, 0], [-x, at, 0], [x, at, 0], [x, at, s * end], [-x, at, s * end])); }
    // 膠帶貼在外面，只留外側那一圈；上面那段跟著兩片紙板走
    const strip = read(tape.geometry).filter(t => t.some(v => Math.abs(v[5]) < .5)), tapeY = Y - tape.position.y, high = cut(strip, 1, at + tapeY, 1).tris, low = cut(strip, 1, at + tapeY, -1).tris;
    // 會翻的部分：從第幾個頂點開始、朝哪一頭
    const hinged = (m, fixed, parts, dy) => { const g = give(m, [...fixed, ...parts.flat()]); let n = fixed.length * 3; return { m, g, dy, p: g.attributes.position.array.slice(), n: g.attributes.normal.array.slice(), runs: parts.map((l, i) => { const r = [n, n += l.length * 3, i ? -1 : 1]; return r; }) }; }, moving = [hinged(body, still, flaps, 0), hinged(tape, low, [1, -1].map(s => cut(high, 2, 0, s).tris), tapeY)];
    const FULL = 1.5 * Math.PI - LEAN, place = (t, s, py, pz) => { const a = FULL * t, out = (z + .0005 - end) * Math.min(1, t * 2.2), d = end - s * pz, h = py - y, c = Math.cos(a), k = Math.sin(a); return [y + h * c + d * k, s * (end + out - d * c + h * k)]; };
    const tip = [1, -1].map(s => [-x, x].flatMap(X => [at, y].flatMap(h => [0, end].map(q => { const [a, b] = place(1, s, h, s * q); return new V(X, a + Y, b); })))), low0 = Y - y - .00025, wide = Math.max(...tip.flat().map(v => Math.abs(v.z))), ix = x - CARD;
    return { roof: Y + at, crate: crate([B(-x, low0, -z, x, Y - y + CARD, z), ...walls(ix, end, CARD, low0, Y + at, Y + y), ...tip], B(-x, low0, -wide, x, Y + y, wide), ix, end, CARD, Y - y + CARD, Y + at), time: .7, view: [x * 2, 2 * y, wide * 2], sound: 'paper',
      pose(t) { if (seam) seam.visible = t <= 0; for (const { g, dy, p, n, runs } of moving) { const P = g.attributes.position, N = g.attributes.normal, a = FULL * t, c = Math.cos(a), k = Math.sin(a); for (const [from, to, s] of runs) for (let i = from; i < to; i++) { const [h, w] = place(t, s, p[i * 3 + 1] - dy, p[i * 3 + 2]); P.setY(i, h + dy); P.setZ(i, w); const ny = n[i * 3 + 1], nz = n[i * 3 + 2] * s; N.setY(i, ny * c - nz * k); N.setZ(i, s * (nz * c + ny * k)); } P.needsUpdate = N.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); } } }; };
  for (const o of pickup.items) { const n = o.userData.prop, b = /^storage_box_\d$/.test(n) ? bin(o) : n === 'shoe_box' ? carton(o) : null; if (!b) continue; o.children.forEach(m => { m.userData.moves = true; }); list.push(Object.assign(b, { o, open: false, t: 0 })); }
  const within = b => b.o.children.filter(i => i.userData.sealed === b.o), kilo = i => phys.live.get(i)?.kg || 0;
  // 外形跟著開關換；關著時裡面的東西有多重，盒子就多重
  const outline = b => { b.o.userData.crate = b.open ? b.crate : null; b.o.userData.load = b.open ? 0 : within(b).reduce((s, i) => s + kilo(i), 0); if (phys.built && phys.live.has(b.o)) phys.shape(b.o); phys.fresh = true; };
  const show = (b, t) => { b.t = t; b.pose(ease(t)); for (const m of b.o.children) if (m.isMesh) m.userData.shape = t; };
  const hide = (b, i) => { i.userData.sealed = b.o; delete i.userData.rest; i.visible = false; phys.remove(i, true); }, free = i => { i.userData.sealed = null; i.visible = true; };
  // 盒子放回原位時站在哪裡：蓋子墊在盒底，會高一點點
  const lift = (b, s, f) => { if (!s) return f(); const q = s.p.getWorldQuaternion(new Q()).multiply(s.quat), was = pickup.cargo.low(b.o, q); f(); const up = was - pickup.cargo.low(b.o, q); s.pos.copy(s.p.worldToLocal(s.p.localToWorld(s.pos.clone()).add(new V(0, up, 0)))); s.w.y += up; };
  const spare = (b, s, up) => { const p = s.p.localToWorld(s.pos.clone()); p.y += up; return phys.clear(b.o, p, s.p.getWorldQuaternion(new Q()).multiply(s.quat), true); };
  const say = m => { ctx.ui.toast(m); return false; };
  const turn = (b, hand) => { const { o } = b, { cargo } = pickup, s = pickup.from(o), on = cargo.of === o ? cargo.items : [];
    if (b.open) { if (on.some(i => cargo.top(i) > b.roof - .0005)) return say('裡面的東西太高，蓋不上。'); if (cargo.of === o) cargo.clear(); for (const i of on) { o.attach(i); hide(b, i); } lift(b, s, () => { b.open = false; outline(b); }); return true; }
    if (on.length || !hand && s && !spare(b, s, .002)) return say('盒蓋被擋住了。'); lift(b, s, () => { b.open = true; outline(b); }); const up = hand || !s ? 0 : [.001, .007, .014, .02].find(y => spare(b, s, y)); if (up === undefined) { lift(b, s, () => { b.open = false; outline(b); }); return say('盒蓋被擋住了。'); } if (up > .001) { s.pos.copy(s.p.worldToLocal(s.p.localToWorld(s.pos.clone()).add(new V(0, up, 0)))); s.w.y += up; s.fall = true; } /* 斜斜靠在地毯邊上：蓋子多佔一點地方，抬一點點再放下 */
    const l = within(b); for (const i of l) { free(i); pickup.bring(i, o); } if (cargo.of === o) cargo.clear(); cargo.load(o, l); return true; };
  const OPEN = [.95, -.45, 0], SHUT = [.42, -.45, 0]; let late = null;
  // 存檔裡裝在盒子裡的面紙有自己的記錄，等它們都擺好再收進去
  const stow = () => { const l = late; late = null; for (const [n, ids] of Object.entries(l)) { const b = list.find(b => b.o.userData.prop === n); if (!b || b.open || !Array.isArray(ids)) continue; for (const id of ids) { const i = pickup.items.find(i => i.userData.sim && i.name === id); if (!i || i.userData.sealed) continue; i.userData.sim.load(); phys.remove(i, true); b.o.attach(i); hide(b, i); } } };
  return { list, isOpen: o => !!of(o)?.open, has: o => !!of(o), pose: o => of(o)?.open && OPEN,
    lid: (o, t, hand) => { const b = of(o); return b ? [{ label: b.open ? '蓋上' : '打開', fn: () => { if (!turn(b, hand())) return; ctx.sound(b.sound, o); t.frame(b.open ? { size: b.view, pose: OPEN } : { size: phys.live.get(o).size.toArray(), pose: SHUT }); world.shadows(); ctx.save(); } }] : []; },
    // 讀檔：i 是存在盒子 n 裡的。盒子不在、開著、或繞成一圈就不算
    keep(i, n) { const b = list.find(b => 'in:' + b.o.userData.prop === n); if (!b || b.open) return null; for (let x = b.o; x; x = x.parent) if (x === i) return null; hide(b, i); return b.o; },
    weigh() { const deep = b => { let n = 0; for (let x = b.o; x.userData.sealed; x = x.userData.sealed) n++; return n; }; for (const b of [...list].sort((a, c) => deep(c) - deep(a))) if (within(b).length || b.o.userData.load) outline(b); },
    update(dt) { if (late) stow(); for (const b of list) { if (b.t === +b.open) continue; const near = ctx.interact.inspect.item === b.o; show(b, near ? clamp(b.t + (b.open ? dt : -dt) / b.time, 0, 1) : +b.open); if (near) closeup.stale = true; else world.shadows(); } },
    getState: () => ({ open: list.filter(b => b.open).map(b => b.o.userData.prop), sheets: late || Object.fromEntries(list.map(b => [b.o.userData.prop, within(b).filter(i => i.userData.sim).map(i => i.name)]).filter(e => e[1].length)) }),
    // 比 pickup 先讀：先知道哪個開著，東西才擺得回去
    setState(s) { late = null; for (const i of pickup.items) if (i.userData.sealed) { free(i); scene.attach(i); } const open = Array.isArray(s?.open) ? s.open : []; for (const b of list) { const was = b.open, load = b.o.userData.load; b.open = open.includes(b.o.userData.prop); if (was !== b.open || load) outline(b); show(b, +b.open); } late = s?.sheets && typeof s.sheets === 'object' ? s.sheets : null; } };
}
