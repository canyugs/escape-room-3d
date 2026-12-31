// Staple rows as plain geometry, in millimetres. No scene, no physics: tests can import this file directly.
// A row of n staples is a U-shaped channel. Local axes: x across the crown, y from the leg tips (-) to the crown (+), z along the row. The origin is the centre of the bounding box.
// Wire, width and leg length follow a common No.10 staple. PITCH is tuned: with .5 the eighteen rows of the cube overlap, because every face must span row length + 4 wires; .48 leaves .1 mm of play.
const WIRE = .5, WIDTH = 9.4, LEG = 5;
export const PITCH = .48, FULL = 50, DEEP = LEG - WIRE;
// The box holds two kinds. Kind 1 has the proportions of a common 24/6 staple: wider, with legs that are short for its width. The six-pointed star needs those, the legs of a No.10 run into each other there. A row without a kind is a No.10
const KINDS = [{ width: WIDTH, leg: LEG }, { width: 12.9, leg: 6 }, { width: 2.4, leg: 2.4, stick: true }, { width: 5, leg: 5, stick: true }];
export const kind = r => KINDS[r.k || 0];
// Kinds 2 and 3 are not staples but the paper stick of a cotton swab, bare or still with its two cotton ends. Same local axes, z along the stick, and the same length unit as the rows, so everything below can treat them alike
export const STICK = 2, SWAB = 3, SWAB_LENGTH = 156, STICK_LENGTH = 90, COTTON = 16, isStick = r => !!kind(r).stick;
export const SLOP = .03; // overlap that still counts as touching
export const length = n => n * PITCH;
// Quaternions are [x, y, z, w], vectors [x, y, z]
export const rot = (q, v) => { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; };
export const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const inv = q => [-q[0], -q[1], -q[2], q[3]];
export const turn = (axis, a) => { const s = Math.sin(a / 2); return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(a / 2)]; };
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// The three plates of a row: centre and half size. [0] crown, [1] and [2] legs
// Three crossed boxes stand in for the round stick
const round = (r, l, z = 0) => [[1, .4], [.75, .75], [.4, 1]].map(([a, b]) => [[0, 0, z], [r * a, r * b, l]]);
export const plates = r => { if (isStick(r)) { const l = length(r.n) / 2, c = COTTON / 2; return [...round(1.2, l), ...(r.k === SWAB ? [...round(2.5, c, l - c), ...round(2.5, c, c - l)] : [])]; } const { width, leg } = kind(r), l = length(r.n) / 2, t = WIRE / 2; return [[[0, leg / 2 - t, 0], [width / 2, t, l]], [[-(width / 2 - t), -t, 0], [t, leg / 2 - t, l]], [[width / 2 - t, -t, 0], [t, leg / 2 - t, l]]]; };
// A row placed at p with rotation q, as three oriented boxes. Poses are never changed in place, so the boxes are remembered per position
const memo = new WeakMap();
export function boxes(r) { const { n, k, p, q } = r, m = memo.get(p); if (m && m.q === q && m.n === n && m.k === k) return m.b; const b = shift(form(r), p); memo.set(p, { n, k, q, b }); return b; }
// The same before it is moved to p: `o` is where each box is from there. A push only moves a row, so this is remembered per rotation
const turned = new WeakMap(), shift = (f, p) => f.map(x => ({ c: add(p, x.o), h: x.h, u: x.u, r: x.r }));
function form(r) { const { n, k, q } = r, m = turned.get(q); if (m && m.n === n && m.k === k) return m.f; const f = solid(r); turned.set(q, { n, k, f }); return f; }
function solid(r) { tally.shapes++; const { q } = r, u = [rot(q, [1, 0, 0]), rot(q, [0, 1, 0]), rot(q, [0, 0, 1])]; return plates(r).map(([c, h]) => ({ o: rot(q, c), h, u, r: Math.hypot(...h) })); }
// How far two oriented boxes overlap (negative: a gap at least this wide). Separating axis test; near-parallel edge pairs are skipped
const R = new Float64Array(9), TA = new Float64Array(3);
// How much work has been done, for the checks: a count does not depend on how fast the computer is
export const tally = { shapes: 0, overlaps: 0, points: 0 };
export function overlap(A, B) {
  tally.overlaps++;
  const x = B.c[0] - A.c[0], y = B.c[1] - A.c[1], z = B.c[2] - A.c[2], g = A.h, h = B.h; let least = Infinity, square = true;
  for (let i = 0; i < 3; i++) { const a = A.u[i]; TA[i] = x * a[0] + y * a[1] + z * a[2]; for (let j = 0; j < 3; j++) { const b = B.u[j], v = R[i * 3 + j] = a[0] * b[0] + a[1] * b[1] + a[2] * b[2], w = Math.abs(v); if (w > 1e-9 && w < 1 - 1e-9) square = false; } }
  for (let i = 0; i < 3; i++) {
    let o = g[i] + h[0] * Math.abs(R[i * 3]) + h[1] * Math.abs(R[i * 3 + 1]) + h[2] * Math.abs(R[i * 3 + 2]) - Math.abs(TA[i]); if (o < least) least = o; if (o < -SLOP) return least;
    const b = B.u[i]; o = h[i] + g[0] * Math.abs(R[i]) + g[1] * Math.abs(R[3 + i]) + g[2] * Math.abs(R[6 + i]) - Math.abs(x * b[0] + y * b[1] + z * b[2]); if (o < least) least = o; if (o < -SLOP) return least; }
  if (square) return least; // at right angles the edges add nothing to the faces
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const l = Math.sqrt(Math.max(0, 1 - R[i * 3 + j] ** 2)); if (l <= .02) continue; const m = (i + 1) % 3, n = (i + 2) % 3, p = (j + 1) % 3, q = (j + 2) % 3;
    const o = (g[m] * Math.abs(R[n * 3 + j]) + g[n] * Math.abs(R[m * 3 + j]) + h[p] * Math.abs(R[i * 3 + q]) + h[q] * Math.abs(R[i * 3 + p]) - Math.abs(TA[n] * R[m * 3 + j] - TA[m] * R[n * 3 + j])) / l; if (o < least) least = o; if (o < -SLOP) return least; }
  return least;
}
// Deepest overlap between two sets of boxes; stops early once past `enough`
export function clash(P, Q, enough = Infinity) { let m = -Infinity; for (const a of P) for (const b of Q) { const r = a.r + b.r, x = a.c[0] - b.c[0], y = a.c[1] - b.c[1], z = a.c[2] - b.c[2]; if (x * x + y * y + z * z > r * r) continue; const o = overlap(a, b); if (o > m) { m = o; if (m > enough) return m; } } return m; }

// ---- Joints ----
// Tuned by trial: GUIDE and SKEW are how far off a part may be when it touches a slot, HOLD is how deep it must go before it stays.
const GUIDE = 1, SKEW = 8 * Math.PI / 180, HOLD = 1.5, SLIDES = 8;
export const STEP = .2;
const far = (a, b) => { const A = kind(a), B = kind(b), r = (length(a.n) + length(b.n) + A.width + A.leg + B.width + B.leg) / 2, x = a.p[0] - b.p[0], y = a.p[1] - b.p[1], z = a.p[2] - b.p[2]; return x * x + y * y + z * z > r * r; };
// How deep row a reaches into the channel of row b, measured from b's leg tips. 0 when nothing is between the legs. Resting against the open end of a channel does not count, only being EDGE inside it
const EDGE = .3;
function reach(a, b) {
  if (far(a, b)) return 0; const back = inv(b.q), q = mul(back, a.q), p = rot(back, add(a.p, b.p, -1)), l = length(b.n) / 2, inside = l - Math.min(EDGE, l / 2); let deep = 0;
  const U = [rot(q, [1, 0, 0]), rot(q, [0, 1, 0]), rot(q, [0, 0, 1])], { width, leg } = kind(b), wide = width / 2 - WIRE + SLOP, top = leg / 2 - WIRE + SLOP;
  for (const [c, h] of plates(a)) {
    const m = add(p, rot(q, c)), size = i => Math.abs(U[0][i]) * h[0] + Math.abs(U[1][i]) * h[1] + Math.abs(U[2][i]) * h[2]; // most plates are nowhere near the channel, or cannot get deeper than what was found
    if (Math.abs(m[0]) - size(0) > wide + 1e-9 || Math.abs(m[2]) - size(2) > inside + 1e-9 || m[1] - size(1) > top + 1e-9 || m[1] + size(1) + leg / 2 < deep - 1e-9) continue;
    const N = h.map(v => Math.max(1, Math.ceil(v * 2 / .8))); for (let i = 0; i <= N[0]; i++) for (let j = 0; j <= N[1]; j++) for (let k = 0; k <= N[2]; k++) {
      const x = h[0] * (2 * i / N[0] - 1), y = h[1] * (2 * j / N[1] - 1), z = h[2] * (2 * k / N[2] - 1), v = m[1] + U[0][1] * x + U[1][1] * y + U[2][1] * z; if (v > top || v + leg / 2 <= deep) continue;
      if (Math.abs(m[0] + U[0][0] * x + U[1][0] * y + U[2][0] * z) <= wide && Math.abs(m[2] + U[0][2] * x + U[1][2] * y + U[2][2] * z) <= inside) deep = v + leg / 2; } }
  return deep;
}
// The joint two rows make where they are now, or null. plug: a row end between two legs; lock: crowns apart, legs in each other's channel; hook: same length direction, any other angle
export function joint(a, b) {
  if (isStick(a) || isStick(b)) return null; // a stick has no joints of its own, see caged()
  const ab = reach(a, b), ba = reach(b, a), depth = Math.max(ab, ba); if (depth < HOLD) return null;
  const Z = [0, 0, 1], Y = [0, 1, 0], along = Math.abs(dot(rot(a.q, Z), rot(b.q, Z)));
  if (along < .5 && !squared(a.q, b.q)) return null; // a crooked end only touches with a corner
  return { type: along < .5 ? 'plug' : dot(rot(a.q, Y), rot(b.q, Y)) < -.97 ? 'lock' : 'hook', depth: Math.min(depth, kind(ab >= ba ? b : a).leg - WIRE), into: ab >= ba ? 1 : 0 };
}

// ---- Pushing one part against others ----
export const near = (row, rows) => rows.filter(b => !far(row, b));
const sunk = (B, floor) => floor > -Infinity && B.some(b => b.c[1] - b.h[0] * Math.abs(b.u[0][1]) - b.h[1] * Math.abs(b.u[1][1]) - b.h[2] * Math.abs(b.u[2][1]) < floor - SLOP);
export const fits = (row, rows, floor = -Infinity) => { const B = boxes(row); return !sunk(B, floor) && clash(B, near(row, rows).flatMap(boxes), SLOP) <= SLOP; };
// Nothing outside can touch a line inside an assembly when every way out of it, looked at from both ends and the middle, runs into another row
const WAYS = [-1, 0, 1].flatMap(x => [-1, 0, 1].flatMap(y => [-1, 0, 1].map(z => [x, y, z]))).filter(d => d.some(Boolean)).map(d => d.map(v => v / Math.hypot(...d)));
const meets = (p, d, b) => { const v = add(p, b.c, -1); let from = .05, to = Infinity; for (let i = 0; i < 3; i++) { const o = dot(v, b.u[i]), w = dot(d, b.u[i]); if (Math.abs(w) < 1e-9) { if (Math.abs(o) > b.h[i]) return false; continue; } const a = (-b.h[i] - o) / w, z = (b.h[i] - o) / w; from = Math.max(from, Math.min(a, z)); to = Math.min(to, Math.max(a, z)); if (from > to) return false; } return true; };
export const buried = (p, q, rest) => [p, q, add(p, add(q, p, -1), .5)].every(m => WAYS.every(d => rest.some(b => meets(m, d, b))));
// A row end that is more than SKEW off jams in the mouth of a slot. The plates alone would not stop it, because a slot is open along its length
const askew = new WeakMap(), crooked = (a, b) => { let m = askew.get(a); if (!m) askew.set(a, m = new WeakMap()); let v = m.get(b); if (v === undefined) m.set(b, v = Math.abs(dot(rot(a, [0, 0, 1]), rot(b, [0, 0, 1]))) < .5 && !squared(a, b)); return v; };
const MOUTH = .8, jams = (row, rows) => !isStick(row) && near(row, rows).some(b => !isStick(b) && crooked(row.q, b.q) && Math.max(reach(row, b), reach(b, row)) > MOUTH);
// A stick is held where it cannot leave sideways: moved in any direction across its length, it runs into metal within CAGE mm. Returns the rows it runs into, or null when there is a way out. Along its own length only friction holds it
const CAGE = 8, AROUND16 = Array.from({ length: 16 }, (_, i) => i * 5 % 16 * Math.PI / 8);
export function caged(stick, rows) {
  const N = near(stick, rows).filter(r => !isStick(r)), X = rot(stick.q, [1, 0, 0]), Y = rot(stick.q, [0, 1, 0]), hit = new Set(); if (!N.length) return null;
  for (const w of AROUND16) { let at = null; for (let s = .4; s <= CAGE && !at; s += .4) { const B = boxes({ ...stick, p: add(add(stick.p, X, Math.cos(w) * s), Y, Math.sin(w) * s) }); at = N.find(r => clash(B, boxes(r), SLOP) > SLOP); } if (!at) return null; hit.add(at); }
  return [...hit];
}
// The nearest right-angled orientation relative to b, if it is within SKEW
const SQUARE = (() => { const out = [[0, 0, 0, 1]], gen = [turn([1, 0, 0], Math.PI / 2), turn([0, 1, 0], Math.PI / 2)]; for (const q of out) for (const g of gen) { const r = mul(q, g); if (!out.some(o => Math.abs(o[0] * r[0] + o[1] * r[1] + o[2] * r[2] + o[3] * r[3]) > .999)) out.push(r); } return out; })();
function squared(q, b) { const rel = mul(inv(b), q); let best = 0, at = null; for (const s of SQUARE) { const c = Math.abs(s[0] * rel[0] + s[1] * rel[1] + s[2] * rel[2] + s[3] * rel[3]); if (c > best) { best = c; at = s; } } const a = 2 * Math.acos(Math.min(1, best)); return a <= SKEW ? { q: mul(b, at), a } : null; }
// Everything that holds in a set of rows, as pairs of indexes. A hook has no grip of its own: rows only hold each other by hooks where the hooks close a loop, so a hook that could be cut without parting its loop counts and any other does not
export function links(rows) {
  const all = []; for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) { if (far(rows[i], rows[j])) continue; const k = joint(rows[i], rows[j]); if (k) all.push({ i, j, ...k }); }
  const hooks = all.filter(l => l.type === 'hook'), closed = l => { const seen = new Set([l.i]), next = [l.i]; for (const at of next) for (const h of hooks) { if (h === l) continue; const to = h.i === at ? h.j : h.j === at ? h.i : -1; if (to === l.j) return true; if (to >= 0 && !seen.has(to)) { seen.add(to); next.push(to); } } return false; };
  const held = all.filter(l => l.type !== 'hook' || closed(l)), sticks = rows.filter(isStick); if (!sticks.length) return held;
  for (const p of group(rows, held)) if (p.length > 1) for (const s of sticks) for (const r of caged(s, p) || []) held.push({ i: rows.indexOf(s), j: rows.indexOf(r), type: 'cage', depth: HOLD, into: 1 }); // rows that only lean on the stick hold nothing, the cage has to be one part by itself
  return held;
}
// The same set as separate parts
export const parts = rows => group(rows, links(rows));
function group(rows, l) { const left = new Set(rows.keys()), out = []; for (const s of left) { const p = [s]; left.delete(s); for (const a of p) for (const { i, j } of l) { const to = i === a ? j : j === a ? i : -1; if (left.delete(to)) p.push(to); } out.push(p.map(k => rows[k])); } return out; }
// Blocked while moving along unit vector d: is there a slot right here? Looks only GUIDE to the side and SKEW around, and only accepts a pose that really enters a channel. Returns the smallest correction
function guide(row, d, rows, floor) {
  const B = near(row, rows); if (!B.length) return null; const tip = boxes(row).reduce((m, b) => Math.max(m, dot(b.c, d) + b.h.reduce((s, h, i) => s + h * Math.abs(dot(b.u[i], d)), 0)), -Infinity) - dot(row.p, d);
  const side = Math.abs(d[1]) < .8 ? [d[2], 0, -d[0]] : [1, 0, 0], k = dot(side, d), s0 = add(side, d, -k), l = Math.hypot(...s0), s = s0.map(v => v / l), t = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]];
  const N = B.flatMap(boxes); let stop = null; // asked up to 250 times for every step along a surface: what was in the way of the last place is most likely in the way of this one too, so it is tried first
  const open = (p, f) => { const b = shift(f, p); if (sunk(b, floor)) return false; if (stop && clash(b, stop, SLOP) > SLOP) return false; for (const x of N) if (clash(b, [x], SLOP) > SLOP) { stop = [x]; return false; } return true; };
  const bar = isStick(row), turns = [{ q: row.q, a: 0 }]; for (const b of B) { const r = squared(row.q, b.q); if (r && r.a > 1e-3 && !turns.some(x => Math.abs(x.a - r.a) < 1e-4)) turns.push(r); }
  let best = null; for (const { q, a } of turns) { const lever = rot(mul(q, inv(row.q)), d.map(v => v * tip)), p0 = add(add(row.p, d, tip), lever, -1); const f = form({ ...row, q }); // turn about the leading end, which is what touches
    for (let r = 0; r <= GUIDE + 1e-6; r += .1) { const cost = r + a * 3; if (best && cost >= best.cost) break; for (let i = 0, k = r ? bar ? 24 : 12 : 1; i < k; i++) { const w = i * 2 * Math.PI / k, p = add(add(p0, s, r * Math.cos(w)), t, r * Math.sin(w)), at = { ...row, p, q }, on = { ...at, p: add(p, d, .6) }; if (!open(on.p, f) || !open(p, f) || !(bar ? caged(on, B) : B.some(b => reach(on, b) > .3 || reach(b, on) > .3))) continue; best = { p, q, cost, off: r, a }; break; } } }
  return best;
}
// The same the other way round: a part with a hole pushed onto a stick that stays where it is. r is the row that ran into it; the answer is the pose r gets when the whole part moves to put the hole over the stick
const thread = (r, d, rows, others) => { if (isStick(r)) return null; for (const s of near(r, others)) { if (!isStick(s) || clash(boxes({ ...r, p: add(r.p, d, STEP) }), boxes(s), SLOP) <= SLOP) continue; const g = guide(s, d.map(v => -v), rows, -Infinity); if (!g) continue; const q = mul(s.q, inv(g.q)); return { ...g, q: mul(q, r.q), p: add(s.p, rot(q, add(r.p, g.p, -1))) }; } return null; };
// A short piece may bend one leg plate out of its way, but only when a pocket that holds it on two sides lies right behind that leg. This is how the last row of the cube goes in; a full row never does
export const SHORT = 25, bends = (row, rows) => { const B = boxes(row); let legs = 0; for (const b of near(row, rows)) for (const [i, x] of boxes(b).entries()) if (B.some(a => overlap(a, x) > SLOP)) { if (!i || ++legs > 1) return false; } return true; };
const pocket = (row, d, rows, floor) => { for (let s = .5; s <= 7; s += s < 3 ? .5 : .1) { const n = { ...row, p: add(row.p, d, s) }; if (!bends(n, rows)) return false; if (s >= 3 && near(n, rows).filter(b => joint(n, b)).length > 1) for (const e of [0, .02, -.02, .04, -.04]) if (fits({ ...n, p: add(n.p, d, e) }, rows, floor)) return true; } return false; };
const press = (row, d, rows, floor) => { const a = Math.abs(d[1]) < .8 ? [d[2], 0, -d[0]] : [1, 0, 0], k = dot(a, d), s0 = add(a, d, -k), l = Math.hypot(...s0), s = s0.map(v => v / l), t = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]], turns = [row.q]; for (const b of near(row, rows)) { const r = squared(row.q, b.q); if (r) { turns.push(r.q); break; } }
  for (const q of turns.reverse()) for (let r = 0; r <= GUIDE + 1e-6; r += .1) for (let i = 0; i < (r ? 12 : 1); i++) { const w = i * Math.PI / 6, at = { ...row, q, p: add(add(row.p, s, r * Math.cos(w)), t, r * Math.sin(w)) }; if (fits(at, rows, floor) && pocket(at, d, rows, floor)) return at; } return null; };
// A bent leg springs straight once the piece is home. The push stops a few hundredths short of that, or a little to the side: the nearest place within NEST mm where nothing touches, or null
const NEST = .3, AROUND = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
export const seat = (row, d, rows, floor) => { const B = near(row, rows), a = Math.abs(d[1]) < .8 ? [0, 1, 0] : [1, 0, 0], k = dot(a, d), s0 = add(a, d, -k), l = Math.hypot(...s0), s = s0.map(v => v / l), t = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]];
  for (const r of [.1, .2]) for (const [x, y] of AROUND) for (let n = 0; n <= NEST / .02; n++) for (const f of n ? [1, -1] : [1]) { const at = { ...row, p: add(add(add(row.p, d, f * n * .02), s, x * r), t, y * r) }; if (fits(at, B, floor)) return at; } return null; };
// Move a whole assembly so that its row r lands on pose
const carry = (rows, r, pose) => { const dq = mul(pose.q, inv(r.q)); return rows.map(x => ({ ...x, q: pose.q === r.q ? x.q : mul(dq, x.q), p: add(pose.p, pose.q === r.q ? add(x.p, r.p, -1) : rot(dq, add(x.p, r.p, -1))) })); };
// Push an assembly by v (mm) against other rows. Returns where it got to, what stopped it and whether a slot straightened it. It never passes through a plate, except for the one leg a short piece may bend when pushed hard
export function pushAll(rows, v, others, floor = -Infinity, { hard = false, soft = false, straight = false } = {}) {
  let at = rows, left = Math.hypot(...v), guided = null, stuck = false, slides = 0; const d = left ? v.map(x => x / left) : v, free = r => clear(r, others, floor), ok = x => x.every(free), go = (x, w, s = 1) => x.map(r => ({ ...r, p: add(r.p, w, s) }));
  while (left > 1e-6) {
    const s = Math.min(STEP, left), next = go(at, d, s); if (ok(next) || soft && bends(next[0], others) && fits(next[0], [], floor)) { at = next; left -= s; continue; }
    if (!guided && !soft && !straight) { let best = null; for (const [i, r] of at.entries()) { if (free(next[i])) continue; const g = guide(r, d, others, floor) || thread(r, d, at, others); if (!g || best && g.cost >= best.cost) continue; const to = carry(at, r, g); if (ok(to) && ok(go(to, d, .6))) best = { ...g, to }; } if (best) { guided = best; at = best.to; continue; } }
    if (hard && !soft && at.length === 1 && at[0].n <= SHORT) { const to = press(at[0], d, others, floor); if (to) { at = [to]; soft = true; guided = to; continue; } }
    // slide: keep whatever part of the step is not blocked
    let slid = null; for (let i = 0; i < 3 && !slid && !soft; i++) { const w = d.map((x, j) => (j === i ? 0 : x * s)); if (Math.hypot(...w) > s * .3) { const n = go(at, w); if (ok(n)) slid = n; } }
    if (!slid) { // pushed home a little crooked: the bottom of the slot squares it up
      if (!guided && !soft) home: for (const r of at) for (const b of near(r, others)) { const t = squared(r.q, b.q); if (!t || t.a < 1e-3 || Math.max(reach(r, b), reach(b, r)) < HOLD) continue; for (let o = 0; o <= GUIDE; o += .1) { const to = carry(at, r, { q: t.q, p: add(r.p, d, -o) }); if (ok(to)) { guided = { ...t, off: o }; at = to; break home; } } }
      stuck = true; break; } at = slid; left -= s; if (++slides >= SLIDES) break; // every step along a surface looks for a slot again; the caller asks for the rest in the next frame
  }
  return { rows: at, left, stuck, guided, soft };
}
// The straight ways out of an assembly for one of its rows, looked at along the whole way, not only where it starts: `d` the direction, `M` the rows that come along because they are in the way, `soft` when a short piece has to bend a leg to get out. Nothing is pulled down into the mat
export function ways(rows, row) {
  const B = new Map(rows.map(r => [r, boxes(r)])), out = [];
  for (const e of [[0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0]]) {
    const d = rot(row.q, e); if (d[1] < -.3) continue;
    const M = [row], end = (r, k) => Math.max(...B.get(r).map(b => k * dot(b.c, d) + b.h.reduce((s, h, i) => s + h * Math.abs(dot(b.u[i], d)), 0))), at = (r, s) => B.get(r).map(b => ({ ...b, c: add(b.c, d, s) }));
    const meet = (m, b) => { const far = end(b, 1) + end(m, -1), base = Math.max(SLOP, clash(B.get(m), B.get(b))) + .03; for (let s = .5; s < far; s += .5) if (clash(at(m, s), B.get(b), base) > base) return true; return false; };
    for (const m of M) { for (const b of rows) if (!M.includes(b) && meet(m, b)) M.push(b); if (M.length === rows.length) break; }
    if (M.length < rows.length) out.push({ d, M });
    if (M.length > 1 && row.n <= SHORT) { const rest = rows.filter(r => r !== row), far = Math.max(...rest.map(r => end(r, 1))) + end(row, -1); let ok = true; for (let s = .5; ok && s < far; s += .5) ok = bends({ ...row, p: add(row.p, d, s) }, rest); if (ok) out.push({ d, M: [row], soft: true }); }
  }
  return out.sort((a, b) => a.M.length - b.M.length);
}
// The open slot a loose row is about to enter: pushed straight on along its own length by no more than SIGHT mm, or let down from any height, just as a hand would, it ends up joined. Seen from the side, that is what tells whether a lifted row is right above a slot or in front of it. Null when it is too crooked, meets the back of a row or has nothing ahead
const SIGHT = 14, span = r => boxes(r).reduce((m, b) => m.map(([lo, hi], k) => { const e = b.h.reduce((s, h, i) => s + h * Math.abs(b.u[i][k]), 0); return [Math.min(lo, b.c[k] - e), Math.max(hi, b.c[k] + e)]; }), [0, 1, 2].map(() => [Infinity, -Infinity]));
export function ahead(row, others) {
  const all = others.filter(b => !isStick(b)); if (isStick(row) || near(row, all).some(b => joint(row, b))) return null;
  const me = span(row), under = all.map(b => [b, span(b)]).filter(([b, o]) => b.p[1] < row.p[1] - 1 && [0, 2].every(k => o[k][0] < me[k][1] + GUIDE && me[k][0] < o[k][1] + GUIDE)), ways = [1, -1].map(k => rot(row.q, [0, 0, k])).filter(d => Math.abs(d[1]) < .9).map(d => ({ d, from: 0, N: all.filter(b => !far({ ...row, n: row.n + 2 * SIGHT / PITCH }, b)) }));
  if (under.length) ways.unshift({ d: [0, -1, 0], from: Math.max(0, me[1][0] - Math.max(...under.map(([, o]) => o[1][1])) - 1), N: under.map(([b]) => b) }); // nothing to meet before the highest of them
  for (const { d, from, N } of ways) { if (!N.length) continue; const down = d[1] < -.9; let at = [{ ...row, p: add(row.p, d, from) }]; for (let s = 0; s < SIGHT; s += 1) { const o = pushAll(at, d, others, 0), r = o.rows[0]; for (const b of near(r, N)) { const j = joint(r, b); if (j?.type === 'plug' && j.into === 1 || down && j?.type === 'lock') return { row: b, d }; if (down && j?.type === 'plug') return { row, d }; } if (o.stuck) break; at = o.rows; } }
  return null;
}
// Whether a push may bring a row here
export const clear = (row, others, floor) => fits(row, others, floor) && !jams(row, others);
// Rows sit in their slots with a little play, and small errors add up over an assembly. When a part being pushed along d is stopped by less than that play, the rows in its way, and the ones behind them, shift aside, as they would by hand, up to PLAY mm each from where home(row) says they belong, so repeated calls during one push do not add up. The part itself is not moved along d. Returns the part's new rows and the shifted others, or null when something really is in the way
export const PLAY = .5;
// With bend set, one leg in the way is going to bend, so the others make room for where the part passes and for where it comes to rest behind that leg, both at once
export function squeeze(rows, d, others, floor = -Infinity, home = r => r.p, bend = false) {
  if (!bend) return room(rows, d, others, floor, home, 0); for (let s = 3; s <= 7; s += .2) { const o = room(rows, d, others, floor, home, s); if (!o) continue; const now = others.map(r => o.shifted.find(x => x.row === r)?.to || r); if (press(o.rows[0], d, now, floor)) return o; } return null;
}
function room(rows, d, others, floor, home, bend) {
  const q = rows[0].q, E = [rot(q, [1, 0, 0]), rot(q, [0, 1, 0]), rot(q, [0, 0, 1])], along = E.findIndex(e => Math.abs(dot(e, d)) > .95); if (along < 0) return null;
  const sign = Math.sign(dot(E[along], d)), body = (list, me) => ({ me, list, at: [0, 0, 0], off: E.map(e => dot(e, add(list[0].p, home(list[0]), -1))), b: (me ? bend ? [1.5, bend] : [.6] : [0]).flatMap(s => list.flatMap(r => boxes(s ? { ...r, p: add(r.p, E[along], sign * s) } : r)).map(b => [b, s])).map(([b, s]) => ({ rest: s > 1.5, c: E.map(e => dot(e, b.c)), h: E.map(e => b.u.reduce((t, u, i) => t + b.h[i] * Math.abs(dot(e, u)), 0)) })) });
  const all = [body(rows, true), ...others.map(r => body([r], false))], pairs = []; let soft = null; for (const x of all) { x.lo = [0, 1, 2].map(i => Math.min(...x.b.map(b => b.c[i] - b.h[i])) - PLAY); x.hi = [0, 1, 2].map(i => Math.max(...x.b.map(b => b.c[i] + b.h[i])) + PLAY); }
  all.forEach((x, i) => { for (const y of all.slice(i + 1)) if ([0, 1, 2].every(k => x.lo[k] < y.hi[k] && y.lo[k] < x.hi[k])) for (const a of x.b) for (const b of y.b) if ([0, 1, 2].every(k => Math.abs(a.c[k] - b.c[k]) < a.h[k] + b.h[k] + 2 * PLAY)) pairs.push([x, y, a, b]); });
  if (bend) { // one leg in the way will bend, so only the rest has to make room
    const over = ([, , a, b]) => Math.min(...[0, 1, 2].map(i => a.h[i] + b.h[i] - Math.abs(a.c[i] - b.c[i]))); let most = PLAY; for (const p of pairs) if (p[0].me && !p[2].rest && over(p) > most) { most = over(p); soft = p[3]; } if (!soft || !all.some(x => x.b.indexOf(soft) > 0)) return null; }
  for (let n = 0; n < 80; n++) { let worst = 0; for (const [x, y, a, b] of pairs) { if (x.me && !a.rest && b === soft) continue; let k = -1, m = Infinity, way = 1; for (let i = 0; i < 3; i++) { const g = a.c[i] + x.at[i] - b.c[i] - y.at[i], o = a.h[i] + b.h[i] - Math.abs(g); if (o < m && (o <= SLOP || i !== along || !x.me || a.rest)) { m = o; k = i; way = g < 0 ? -1 : 1; } } if (m <= SLOP * .9 || (k === along && m <= SLOP)) continue; if (m > 2 * PLAY) return null; worst = Math.max(worst, m); const w = (m - SLOP * .3) / 2 * way; for (const [z, v] of [[x, w], [y, -w]]) z.at[k] = Math.max(Math.min(0, -PLAY - z.off[k]), Math.min(Math.max(0, PLAY - z.off[k]), z.at[k] + v)); }
    if (!worst) { const put = (x, r) => ({ ...r, p: E.reduce((p, e, i) => add(p, e, x.at[i]), r.p) }), now = rows.map(r => put(all[0], r)), shifted = all.slice(1).filter(x => x.at.some(v => Math.abs(v) > 1e-6)).map(x => ({ row: x.list[0], to: put(x, x.list[0]) })); return now.concat(shifted.map(x => x.to)).every(r => fits(r, [], floor)) ? { rows: now, shifted } : null; } }
  return null;
}
