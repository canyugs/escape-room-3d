// Wheels made of staples: finds parts that can roll and lets them. A part rolls when at least three hooked rings sit on two parallel sticks and reach lower than everything else on that side.
// The whole part stays one rigid body. Its wheels do not touch the ground one staple at a time: friction is taken away, sideways motion is held back, and the rings are turned by the distance covered.
import * as T from 'three'; import R from '@dimforge/rapier3d-compat';
import * as G from './staple-geometry.js';
const V = T.Vector3, Q = T.Quaternion, A = new V(), F = new V(), D = new V(), L = new V(), W = new V(), K = new Q();
// Tuned by trial, not measured: how fast sideways motion and turning die out (1/s), and what rolling costs: a steady part (m/s2) and one that grows with the square of the speed (1/m), as the wheels are many-sided and knock on every side.
// FIRM (kg m2): a push lands on top of the car, as one looks down on it, and would send something this small head over heels. Extra resistance to turning over, about 50 times its own, only while the wheels are down: it still tips off an edge
const SIDE = 30, YAW = 5, DRAG = .25, KNOCK = 2, FIRM = 5e-4;

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
const corners = rows => rows.flatMap(r => G.boxes(r).flatMap(b => [0, 1, 2, 3, 4, 5, 6, 7].map(i => b.u.reduce((p, u, k) => G.add(p, u, i >> k & 1 ? b.h[k] : -b.h[k]), b.c))));
// { axle, downs: unit vectors that may point down, r, wheels: [{ c, off, rows: indices }] } in the coordinates of the rows (mm), or null. c is on the axle; off is how far the ring has to move to sit true on it: the hole is wider than the axle, and on the bench a ring hangs to one side
export function wheels(rows) {
  const sticks = rows.filter(G.isStick); if (sticks.length < 2 || rows.length < 12) return null;
  const all = G.links(rows).filter(l => l.type !== 'cage'), left = new Set(all.filter(l => l.type === 'hook').flatMap(l => [l.i, l.j])), found = [];
  while (left.size) {
    const ring = [left.values().next().value]; left.delete(ring[0]); for (const i of ring) for (const l of all) for (const [a, b] of [[l.i, l.j], [l.j, l.i]]) if (a === i && left.delete(b)) ring.push(b);
    if (all.some(l => ring.includes(l.i) !== ring.includes(l.j))) continue; // fixed to something else, it cannot turn
    const own = ring.map(i => rows[i]), s = sticks.find(s => G.caged(s, own)); if (!s) continue;
    const axle = G.rot(s.q, [0, 0, 1]), m = own.reduce((c, r) => G.add(c, r.p, 1 / own.length), [0, 0, 0]), c = G.add(s.p, axle, G.dot(G.add(m, s.p, -1), axle)), off = G.add(c, m, -1);
    found.push({ s, axle, c, off, rows: ring, r: Math.max(...corners(own).map(p => { const d = G.add(p, m, -1); return Math.hypot(...G.add(d, axle, -G.dot(d, axle))); })) });
  }
  const on = [...new Set(found.map(w => w.s))]; if (found.length < 3 || on.length !== 2 || Math.abs(G.dot(found[0].axle, G.rot(on[1].q, [0, 0, 1]))) < .97) return null;
  const axle = found[0].axle, gap = G.add(on[1].p, on[0].p, -1), flat = G.add(gap, axle, -G.dot(gap, axle)); if (Math.hypot(...flat) < 5) return null;
  const n = unit(cross(axle, unit(flat))), turning = new Set(found.flatMap(w => w.rows)), rest = corners(rows.filter((r, i) => !turning.has(i))), low = d => Math.min(...found.map(w => G.dot(w.c, d) + w.r)) > Math.max(...rest.map(p => G.dot(p, d))) + .3;
  const downs = [n, n.map(x => -x)].filter(low); return downs.length ? { axle, downs, r: found.reduce((s, w) => s + w.r, 0) / found.length, wheels: found.map(({ c, off, rows }) => ({ c, off, rows })) } : null;
}

// The rows as the room shows them: every wheel true on its axle. Left where it hung on the bench, it would turn about a point beside its middle, and sink and float by that much
export const trued = (rows, car) => { const by = new Map(car?.wheels.flatMap(w => w.rows.map(i => [i, w.off]))); return rows.map((r, i) => (by.has(i) ? { ...r, p: G.add(r.p, by.get(i)) } : r)); };

// Few convex shapes for a part that rolls, each a list of points (mm): with a rod for every edge of every row the engine cannot keep up on a slow phone.
// A wheel is a round disc, half way between the corners and the flats of its ring, so that neither is seen to float or sink by more than about a quarter of a millimetre as it turns.
// The other rows: starting from all of them, take away the one that costs least and see which set filled its surrounding box best, for its size. That set becomes one block, a cube for instance, and the rest is tried again; a row on its own stays one.
export function solids(rows, car) {
  const [x, y, z] = [car.axle, car.downs[0], cross(car.axle, car.downs[0])], out = car.wheels.map(w => {
    const p = corners(w.rows.map(i => rows[i])).map(p => G.add(p, w.c, -1)), at = a => G.add(y.map(v => v * Math.cos(a)), z, Math.sin(a)), turn = n => Array.from({ length: n }, (_, k) => at(k / n * 2 * Math.PI)), reach = d => Math.max(...p.map(q => G.dot(q, d)));
    const r = (car.r + Math.min(...turn(120).map(reach))) / 2, side = [reach(x), -reach(x.map(v => -v))]; return turn(24).flatMap(d => side.map(s => G.add(G.add(w.c, x, s), d, r)));
  });
  const turning = new Set(car.wheels.flatMap(w => w.rows)), left = new Set(rows.map((r, i) => i).filter(i => !turning.has(i) && !G.isStick(rows[i]))), pts = rows.map(r => corners([r])), own = r => [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(v => G.rot(r.q, v));
  const box = (a, set) => a.map(u => { let lo = Infinity, hi = -Infinity; for (const i of set) for (const p of pts[i]) { const d = G.dot(p, u); lo = Math.min(lo, d); hi = Math.max(hi, d); } return hi - lo; }).reduce((v, l) => v * l, 1), full = rows.map((r, i) => box(own(r), [i]));
  while (left.size) {
    let best, most = -Infinity;
    for (const q of new Map([...left].map(i => [rows[i].q.map(v => v.toFixed(2)).join(), rows[i]])).values()) for (let set = [...left]; set.length;) {
      const a = own(q), v = set.reduce((s, i) => s + full[i], 0) * 1.07 - box(a, set); if (v > most) { most = v; best = set; }
      const cost = set.map(i => box(a, set.filter(j => j !== i)) + full[i] * 1.07); set = set.filter((_, k) => k !== cost.indexOf(Math.min(...cost)));
    }
    for (const i of best) left.delete(i); out.push(best.flatMap(i => pts[i]));
  }
  return out;
}

// Once per frame. o: the object, whose children are the rows in order; car: what wheels() found; i: its entry in the physics, which alone writes added mass and inertia
export function roll(o, car, phys, dt) {
  const i = phys.live.get(o);
  const down = car.downs.some(d => D.set(...d).applyQuaternion(o.quaternion).y < -.8);
  if (car.cols !== i.cols || car.down !== down) { car.cols = i.cols; car.down = down; car.mu ??= i.cols[0]?.friction() ?? .4; for (const c of i.cols) { c.setFriction(down ? 0 : car.mu); c.setFrictionCombineRule(down ? R.CoefficientCombineRule.Min : R.CoefficientCombineRule.Average); } }
  const stiff = down && !i.grip ? FIRM : 0; if (car.body !== i.body || i.stiff !== stiff) { car.body = i.body; i.stiff = stiff; phys.bulk(i); }
  const was = car.at; car.at = null; if (!down || i.grip || !i.body.isDynamic()) return; if (i.body.isSleeping()) return void (car.at = o.position.clone()); const v = i.body.linvel(); L.set(v.x, v.y, v.z); if (Math.abs(L.y) > .15) return; // in the air nothing holds it back
  A.set(...car.axle).applyQuaternion(o.quaternion); A.y = 0; A.normalize(); F.set(A.z, 0, -A.x); const side = L.dot(A), go = L.dot(F), keep = Math.max(0, Math.abs(go) - (DRAG + KNOCK * go * go) * dt) * Math.sign(go);
  L.addScaledVector(A, -side * (1 - Math.exp(-SIDE * dt))).addScaledVector(F, keep - go); i.body.setLinvel(L, false); const w = i.body.angvel(); W.set(w.x, w.y * Math.exp(-YAW * dt), w.z); i.body.setAngvel(W, false);
  if (was) { const way = W.copy(o.position).sub(was).dot(F); if (Math.abs(way) > 1e-5) spin(o, car, way); } car.at = o.position.clone();
}
// Turn the rings by the way they covered, in metres
function spin(o, car, way) {
  car.way = (car.way || 0) + way; K.setFromAxisAngle(D.set(...car.axle), -way * 1000 / car.r);
  for (const w of car.wheels) for (const k of w.rows) { const m = o.children[k]; m.position.multiplyScalar(1000).sub(W.set(...w.c)).applyQuaternion(K).add(W).multiplyScalar(.001); m.quaternion.premultiply(K); m.updateMatrix(); }
}
