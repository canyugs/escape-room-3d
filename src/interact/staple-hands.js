// Fingers on the bench: taking hold of a row, pushing and pulling parts, holding down, turning with two fingers, moving the view.
import * as T from 'three';
import * as G from './staple-geometry.js';
import { MAT as SHEET } from './craft-mat.js';
const SIZE = SHEET.size, RAD = Math.PI / 180;
// Tuned by trial: PULL mm of finger travel before a joint lets go at full depth, SHOVE mm of pushing before a loose part slides away
// MOST is the longest pull a well-held row can ask for, PRESS mm of pushing before a short piece may bend a leg aside
const PULL = 7, MOST = 18, SHOVE = 2.5, PRESS = 5, ALONG = Math.cos(25 * Math.PI / 180);
export function createHands(ctx, now, bench) {
  const { mat, hits } = now, { others, moved, free, set, onBoard, pan, look, zoom, pick, plane, point, steep, mark, weld, spin, take, cut, discard, never, begin, note, tools } = bench, draw = bench.draw;
  const fingers = new Map(); const angle = () => { const [a, b] = [...fingers.values()]; return [Math.atan2(b.y - a.y, b.x - a.x), Math.hypot(b.x - a.x, b.y - a.y), (a.x + b.x) / 2, (a.y + b.y) / 2]; };
  const grab = (f, h, on) => { if (!on) begin(); if (now.B.sel !== h.row) mark(h.row); now.B.tap = { row: h.row, z: G.dot(G.add(h.at.toArray(), h.row.p, -1), G.rot(h.row.q, [0, 0, 1])) }; now.B.hand = { id: f.id, row: h.row, g: h.g, plane: plane(h.at), off: G.add(h.row.p, h.at.toArray(), -1), want: [...h.row.p], start: [...h.row.p], hit: [] }; };
  const drop = () => { const H = now.B.hand; now.B.hand = null; if (!H) return; if (H.soft && !free(H.g.rows, others(H.g))) set(H.g, H.safe); /* a leg left half bent springs back */ if (weld(H.g)) { ctx.sound('pin', mat, .7); ctx.rebar(); } else if (H.out) aside(H.g); now.B.dirty = true; };
  // What has been pulled out must not fall straight back into its slot: it is put down on the nearest free piece of mat
  const aside = g => {
    const o = others(g), from = Math.min(...g.rows.flatMap(r => G.boxes(r).map(b => b.c[1] - b.h.reduce((s, h, i) => s + h * Math.abs(b.u[i][1]), 0)))), joins = rows => rows.some(r => G.isStick(r) ? G.caged(r, o) : o.some(b => G.isStick(b) ? G.caged(b, rows) : G.joint(r, b)));
    const down = d => { for (let y = 0; ; y = Math.min(y + 2, from - .01)) { const to = moved(g, [d[0], -y, d[2]]); if (!free(to, o) || joins(to)) return false; if (y >= from - .01) return true; } };
    if (from < .5 || down([0, 0, 0])) return;
    for (let r = 4; r < 140; r += 4) for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, d = [r * Math.cos(a), 0, r * Math.sin(a)], to = moved(g, d); if (onBoard(to) && !to.some(x => hits(now.B.guests, x.p[0], x.p[2], 14, 6)) && down(d)) return set(g, to); }
  };
  const held = g => !!now.B.hand?.way && now.B.hand.g !== g || [...fingers.values()].some(f => f.on === g && f.id !== now.B.hand?.id);
  // What comes along when row is pulled along u, and how strongly the rest holds on to it. Rows that cannot slide past each other move together
  // A hand never pulls dead straight: within ALONG of one of its own directions, a row slides along that direction
  const along = (row, u) => { for (const e of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) { const a = G.rot(row.q, e), k = G.dot(a, u); if (Math.abs(k) > ALONG) return a.map(v => v * Math.sign(k)); } return u; };
  const peel = (g, row, u) => {
    u = along(row, u);
    const M = [row], step = r => ({ ...r, p: G.add(r.p, u, .5) });
    for (const m of M) for (const x of g.rows) if (!M.includes(x) && !G.fits(step(m), [x]) && G.clash(G.boxes(step(m)), G.boxes(x)) > G.clash(G.boxes(m), G.boxes(x)) + .01) M.push(x); /* only what the pull runs into comes along, not a row it slides past: saving rounds positions, so two that touch may overlap by a hair more than SLOP */
    const rest = g.rows.filter(r => !M.includes(r)), sum = (A, B) => A.flatMap(a => B.map(b => G.joint(a, b))).filter(Boolean).reduce((s, j) => s + PULL * j.depth / G.DEEP, 0);
    let need = Math.min(MOST, sum(M, rest)), soft = false;
    if ([[M, rest], [rest, M]].some(([a, b]) => a.some(s => G.isStick(s) && G.caged(s, b)))) need = Math.max(need, PULL); // a stick slides out along itself, against friction only
    const all = g.rows.filter(r => r !== row); // a short row that can bend its way out comes alone, rather than taking nearly everything with it
    if (M.length > 1 && row.n <= G.SHORT && [1.5, 4].every(k => G.bends({ ...row, p: G.add(row.p, u, k) }, all))) { M.length = 1; need = MOST; soft = true; }
    else if (!rest.length) return null;
    else if (M.length === 1 && rest.some(x => G.joint(row, x)?.type === 'lock' && Math.abs(G.dot(u, G.rot(row.q, [0, 0, 1]))) > .9)) need = Math.max(need, G.length(row.n));
    return { M, need, soft }; };
  // ---- Along a straight arrow ----
  // Only the distance along the arrow counts, and everything else lies as if held down. `t` is how far the finger has gone; the line follows the row when a slot straightens it
  const FROM = 6, /* a tug shorter than this does not open a joint */ seize = (id, way) => { const row = now.B.sel; begin(); now.B.tap = null; now.B.hand = { id, row, g: now.B.g.find(g => g.rows.includes(row)), way, turn: G.rot(G.inv(row.q), way.d), t: 0, want: [...row.p], start: [...row.p], hit: [] }; };
  const slip = (H, mm) => { const t = H.t + mm, p = G.add(H.start, H.way.d, t); if (Math.abs(p[0]) <= SIZE[0] / 2 && Math.abs(p[2]) <= SIZE[1] / 2 && p[1] >= -5 && p[1] <= 70 || mm * (H.way.d[1] || 0) < 0 && p[1] > 70) H.t = t; };
  const line = H => { const d = G.rot(H.row.q, H.turn), gone = G.dot(G.add(H.row.p, H.start, -1), H.way.d); H.want = G.add(H.row.p, d, H.t - gone); if (Math.abs(gone) > .5) note(); };
  const part = H => { const { M, soft } = H.way, safe = M.map(r => ({ p: r.p, q: r.q })), g = H.g; g.rows = g.rows.filter(r => !M.includes(r)); H.g = { rows: [...M] }; H.out = true; H.soft = soft; H.safe = safe; now.B.g.push(H.g); split(g); note(); ctx.sound('hit_metal', mat, .45); ctx.rebar(); };
  // The same without a finger: pull all the way out, or push on until something stops it
  const drive = way => { if (now.B.hand || fingers.size || now.B.cut) return; seize('key', way); const H = now.B.hand, goal = way.M ? G.length(H.row.n) + 12 : way.d[1] > .5 ? 20 : 12; slip(H, goal); if (!H.t) slip(H, goal / 3); for (let i = 0; i < 40; i++) work(); drop(); };
  const inch = (way, mm) => { if (fingers.size || now.B.cut) return; if (now.B.hand?.way !== way) { if (now.B.hand) drop(); seize('key', way); if (way.M) slip(now.B.hand, FROM); } slip(now.B.hand, mm); };
  // Moves the part in hand towards the finger. Runs once a frame, and does nothing while it is stuck and the finger rests
  const work = () => { const H = now.B.hand; if (!H || H.wait) return; if (H.way) { if (H.way.M && !H.out) return H.t >= FROM ? part(H) : undefined; line(H); } const { row, g } = H, d = G.add(H.want, row.p, -1), l = Math.hypot(...d);
    if (!H.way && g.rows.length > 1 && held(g)) { // held down: a pull has to be free geometrically, then stronger than the grip
      if (l < 1 || H.tried && Math.hypot(...G.add(H.want, H.tried, -1)) < .5) return; H.tried = [...H.want]; const o = peel(g, row, d.map(x => x / l)); if (!o || l < o.need) return; const safe = o.M.map(r => ({ p: r.p, q: r.q }));
      g.rows = g.rows.filter(r => !o.M.includes(r)); H.g = { rows: o.M }; H.soft = o.soft; H.safe = safe; H.stuck = null; now.B.g.push(H.g); split(g); note(); ctx.sound('hit_metal', mat, .45); ctx.rebar(); return; }
    if (l < .02 || H.stuck && Math.hypot(...G.add(H.want, H.stuck, -1)) < (l > PRESS ? .8 : .3)) return;
    const o0 = others(g), flat = Math.abs(d[1]) < l * .5, roomy = !!H.bent && Math.hypot(...G.add(row.p, H.bent, -1)) < .5, /* the others have just made room for it right here */ way = H.way ? d.map(x => x / l) : H.soft || roomy ? along(row, d.map(x => x / l)) : null, v = way ? way.map(x => x * Math.min(5, G.dot(way, d))) : d.map(x => x * Math.min(1, 5 / l)), firm = !flat || H.hit.length && H.hit.every(held), ease = (rows, bend) => {
      H.home ||= new Map(o0.map(r => [r, r.p]));
      const lead = G.add(rows[0].p, G.add(H.want, rows[g.rows.indexOf(row)].p, -1));
      return G.squeeze(rows, d.map(x => x / l), o0, 0, r => H.home.get(r) || lead, bend);
    }, give = q => { set(g, q.rows); for (const x of q.shifted) { x.row.p = x.to.p; draw(x.row); } };
    let o = G.pushAll(g.rows, v, o0, 0, { hard: firm && l > PRESS && (!!H.stuck || roomy), soft: H.soft, straight: roomy });
    if (o.soft && !H.soft) H.safe = g.rows.map(r => ({ p: r.p, q: r.q })); if (o.guided?.off > G.PLAY && !o.soft) { const s = G.pushAll(g.rows, v, o0, 0, { straight: true }); if (!s.stuck || ease(s.rows)) o = s; } // a slot a whole step aside is not the one meant when a little play is enough
    if (o.soft && o.stuck) { const home = G.seat(o.rows[0], d.map(x => x / l), o0, 0); if (home) o.rows = [home]; } set(g, o.rows); H.soft = o.soft && !free(g.rows, o0); if (o.guided) { ctx.sound('hit_metal', mat, .2); now.B.guided = (now.B.guided || 0) + 1; } H.stuck = o.stuck ? [...H.want] : null; H.hit = [];
    if (o.stuck && l > .6 && !H.out && !H.soft && !(H.eased && G.dot(G.add(row.p, H.eased, -1), d) < G.STEP * .75 * l)) { /* giving way counts only while it gets the row further */ const q = ease(g.rows); if (q) { give(q); H.eased = row.p; H.stuck = null; return; } }
    if (o.stuck && firm && l > PRESS && !H.out && !H.soft && !H.bent && g.rows.length === 1 && row.n <= G.SHORT) { const q = ease(g.rows, true); if (q) { give(q); H.bent = row.p; H.stuck = null; return; } }
    if (o.stuck && l > SHOVE) {
      const ahead = moved(g, d.map(x => x * .4 / l));
      for (const x of now.B.g) {
        if (x === g || ahead.every(r => G.clear(r, x.rows))) continue;
        H.hit.push(x);
        if (held(x) || !flat || g.rows.some(a => x.rows.some(b => (G.joint(a, b)?.type || 'hook') !== 'hook'))) continue;
        const to = moved(x, [d[0] / l, 0, d[2] / l].map(v => v * Math.min(1, l - SHOVE))), rest = now.B.g.filter(y => y !== x && y !== g).flatMap(y => y.rows);
        if (onBoard(to) && free(to, rest)) { set(x, to); H.stuck = H.home = null; }
      }
    } };
  // Rows that no longer touch the rest of their assembly become assemblies of their own
  const split = g => { const parts = G.parts(g.rows); now.B.dirty = true; if (parts.length < 2) return; g.rows = parts[0]; for (const rows of parts.slice(1)) now.B.g.push({ rows }); };
  const follow = f => { const p = point(now.B.hand, f.x, f.y); if (!p) return; const w = G.add(p.toArray(), now.B.hand.off); w[0] = T.MathUtils.clamp(w[0], -SIZE[0] / 2, SIZE[0] / 2); w[1] = T.MathUtils.clamp(w[1], -5, 70); w[2] = T.MathUtils.clamp(w[2], -SIZE[1] / 2, SIZE[1] / 2); now.B.hand.want = w; };
  // The arrow keys push and pull like a slow finger: every press takes the hand a little further, and letting go of the key lets go of the row
  const nudge = ([x, y], mm) => { const r = now.B.sel; if (!r || fingers.size) return; const H = now.B.hand, v = new T.Vector3(...r.p); if (H?.id !== 'key') grab({ id: 'key' }, { row: r, g: now.B.g.find(g => g.rows.includes(r)), at: v }); const a = Math.round(now.B.az / (Math.PI / 2)) * Math.PI / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)); now.B.hand.want = G.add(now.B.hand.want, steep() ? [x * c + y * s, 0, y * c - x * s] : [x * c, -y, -x * s], mm); };
  // Let go of a row over its box and it is back inside. One pulled out by this very finger was never taken
  const put = (f, type) => { const H = now.B.hand; if (f.way || type === 'pointercancel' || !f.far || !tools.over(f.x, f.y)) return drop(); if (H.g.rows.length > 1) { drop(); return ctx.ui.think('還接在一起呢。'); } if (f.taken === now.B.past.length) never(); else discard(); now.B.hand = null; };
  // Carrying a loose part to the edge of the screen brings the rest of the mat into view
  const roam = dt => {
    const H = now.B.hand, f = H && fingers.get(H.id);
    if (!f || H.way || H.wait || fingers.size > 1 || !steep() || held(H.g) || tools.over(f.x, f.y) || Math.hypot(f.x - f.from[0], f.y - f.from[1]) < 24) return;
    const m = Math.min(innerWidth, innerHeight) * .06, out = (v, l) => Math.max(0, v - l + m) - Math.max(0, m - v), x = out(f.x, innerWidth), y = out(f.y, innerHeight);
    if (!x && !y) return;
    const k = 15 * dt;
    pan(innerWidth / 2, innerHeight / 2, -x * k, -y * k);
    follow(f);
  };
  const pointer = (type, e) => {
    if (type === 'wheel') { const a = T.MathUtils.clamp(e.deltaY, -120, 120); if (now.B.hand && now.B.hand.id !== 'key' && !held(now.B.hand.g)) return now.B.hand.way ? undefined : spin(a / 40 * RAD); return zoom(now.B.dist * Math.exp(a * .0016), e.clientX, e.clientY); }
    if (type === 'down') {
      if (e.pointerType === 'mouse' && e.button) { fingers.set(e.pointerId, { id: e.pointerId, x: e.clientX, y: e.clientY, slide: true }); return; }
      const { clientX: x, clientY: y } = e, f = { id: e.pointerId, x, y, from: [x, y] }, one = [...fingers.values()][0]; if (now.B.hand?.id === 'key') drop();
      // The box, the break and the arc come before the view, and the arc before a row that only lies near the finger. A second finger beside the one that turns the arc does nothing
      const H1 = now.B.hand, on = one && !now.B.cut && (one.arc ? Math.hypot(one.x - one.from[0], one.y - one.from[1]) < 6 : one.way && H1?.way && !H1.out && Math.abs(H1.t) < 2) && pick(one.x, one.y); if (on) { one.way = one.arc = null; grab(one, on, true); } /* two fingers turn or hold, also when the first came down on an arrow */ if (one?.arc || one?.way) f.idle = true; else if (one) one.box = one.snap = null; else { f.box = !now.B.cut && tools.box(x, y); f.snap = now.B.cut && tools.snap(x, y); f.way = !f.box && !now.B.cut && (tools.way(x, y, true) || !pick(x, y, true) && !tools.arc(x, y, true) && tools.way(x, y)); f.arc = !f.box && !f.way && (tools.arc(x, y, true) || tools.arc(x, y) && !pick(x, y, true)); if (f.way) seize(f.id, f.way); if (f.arc) { begin(); f.a = tools.angle(x, y); } }
      const h = now.B.cut || f.box || f.way || f.arc || f.idle ? null : pick(x, y); f.on = h?.g; f.h = h;
      fingers.set(e.pointerId, f);
      if (f.box || f.way || f.arc || f.snap || f.idle) return;
      const H = now.B.hand;
      if (fingers.size === 1) { if (h) grab(f, h); } else if (fingers.size === 2) { now.B.two = angle(); if (H && h && h.g !== H.g) { if (H.row.p.every((v, i) => Math.abs(v - H.start[i]) < .3)) grab(f, h); } else if (H && h && h.row !== H.row) { H.wait = now.B.duo = true; for (const x of fingers.values()) x.sx = x.x, x.sy = x.y; } }
      return;
    }
    const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; f.far ||= !!f.from && Math.hypot(f.x - f.from[0], f.y - f.from[1]) >= 6; if (f.slide && type === 'move') return pan(f.x, f.y, dx, dy);
    if (type === 'up') { fingers.delete(e.pointerId); if (now.B.duo) { now.B.duo = null; if (now.B.hand) now.B.hand.wait = false; } if (now.B.hand?.id === e.pointerId) put(f, e.type); return; }
    if (f.idle) return;
    if (f.way) { if (now.B.hand?.id === f.id) slip(now.B.hand, tools.reel(now.B.hand, dx, dy)); return; }
    if (f.arc) { const a = tools.angle(f.x, f.y), d = a - f.a; f.a = a; return spin(-Math.atan2(Math.sin(d), Math.cos(d))); }
    if (f.snap) { if (f.near ||= Math.hypot(f.x - f.from[0], f.y - f.from[1]) >= 3) { /* a few staples are only a few pixels from far away */ const n = tools.count(f); if (n !== now.B.cut.n) cut(n); } return; }
    if (f.box) { if (!f.far) return; const h = take(f.box.k || undefined, [f.x, f.y]); f.box = null; if (!h) { f.idle = true; return; } f.on = h.g; f.h = h; f.taken = now.B.past.length; grab(f, h, true); }
    // Two fingers on two rows of one part: if one rests while the other moves, the resting one holds and the other pulls. If both move, they turn the part
    if (now.B.duo === true) {
      const [a, b] = [...fingers.values()].map(x => [Math.hypot(x.x - x.sx, x.y - x.sy), x]).sort((a, b) => b[0] - a[0]);
      if (b[0] >= 6) { now.B.duo = 'turn'; now.B.hand.wait = false; for (const x of fingers.values()) if (x.id !== now.B.hand.id) x.on = null; now.B.two = angle(); } else if (a[0] >= 16) { now.B.duo = 'pull'; if (a[1].id !== now.B.hand.id) grab(a[1], a[1].h); now.B.hand.wait = false; } else return;
    }
    if (now.B.hand?.id === e.pointerId) follow(f);
    if (fingers.size === 2) {
      const n = angle(), was = now.B.two;
      now.B.two = n;
      if (!was) return;
      const a = Math.atan2(Math.sin(n[0] - was[0]), Math.cos(n[0] - was[0]));
      const on = [...fingers.values()].map(x => x.on);
      if (now.B.hand) { if (now.B.duo !== 'pull' && !(on[0] && on[1] && on[0] !== on[1])) spin(-a); } else { now.B.az += a; pan(n[2], n[3], n[2] - was[2], n[3] - was[3]); zoom(now.B.dist * was[1] / Math.max(1, n[1]), n[2], n[3]); }
      return;
    }
    if (!now.B.hand) { now.B.az -= dx * .006; now.B.el = T.MathUtils.clamp(now.B.el + dy * .006, 6 * RAD, 85 * RAD); now.B.goal = null; const top = steep(); if (top !== now.B.top) { now.B.top = top; ctx.rebar(); } look(); } };
  return { fingers, drive, inch, drop, held, pointer, nudge, roam, work };
}
