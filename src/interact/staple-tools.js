// What the hands find around the work on the bench: the open boxes at the lower left, the arc that turns a row, the words beside the selected row, and the way back.
// The boxes stand on the mat but always at the same place of the screen. Everything else is drawn over the picture, and only the words, the way back and the way out are pressed: the rest is dragged, see staple-hands.js
import * as T from 'three';
import { $ } from '../common.js';
import * as G from './staple-geometry.js';
const V = T.Vector3, S = .01, RAD = Math.PI / 180, LID = 112 * RAD, EDGE = 12, GAP = 14, RING = 18.5;
const el = (tag, name, to, text) => { const e = document.createElement(tag); if (name) e.className = name; if (text) e.textContent = text; to?.append(e); return e; }, line = (name, to) => { const e = document.createElementNS('http://www.w3.org/2000/svg', name); to.append(e); return e; };
const area = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])), within = (a, x, y, m = 0) => x >= a[0] - m && x <= a[2] + m && y >= a[1] - m && y <= a[3] + m, bound = l => l.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [Infinity, Infinity, -Infinity, -Infinity]), grow = (a, m) => [a[0] - m, a[1] - m, a[2] + m, a[3] + m];
const steer = (e, now, say) => { e.ariaValueNow = String(now); if (say) e.ariaValueText = say; };
export function createTools(ctx, now, bench) {
  const { closeup } = ctx.world, cam = closeup.camera, touch = matchMedia('(pointer: coarse)').matches, reach = touch ? 22 : 12, { box, swabs, boxNear } = now;
  const root = el('div'); root.id = 'bench';
  const button = (name, text, fn, to = root) => { const b = el('button', name, to, text); b.type = 'button'; if (fn) b.onclick = () => now.B && fn(); return b; };
  // Pressed by eye and finger: the way out, the words, the way back. The others are for the keyboard and for screen readers: what a finger drags has its name there, and the rest shows once it has the focus
  // `side` does what the last of the words does, for when no row is selected or in sight
  const out = button('out', '離開', () => ctx.leave()), next = button('key', '下一排', () => bench.next()), words = el('div', 'words', root), arc = button('spot', '', null), snap = button('spot', '', () => bench.crack()), into = button('key', '收回盒子', () => bench.discard()), side = button('key', '', () => bench.view());
  const picks = [[box, 0, '拿一排'], [box, 1, '拿寬的'], [swabs, G.SWAB, '拿棉花棒']].map(([c, k, say]) => { const b = button('spot', '', () => bench.take(k || undefined)); b.ariaLabel = say; return { c, k, b, r: null }; });
  const back = button('back', '復原', () => bench.undo()), status = el('div', 'sr', root); status.setAttribute('role', 'status');
  words.setAttribute('role', 'group'); words.ariaLabel = '選到的那排';
  for (const [e, say] of [[arc, '水平轉'], [snap, '折斷的位置']]) { e.setAttribute('role', 'slider'); e.ariaLabel = say; } arc.ariaValueMin = '-180'; arc.ariaValueMax = '180'; snap.ariaValueMin = '1';
  const W = { flip: button('', '翻面', () => bench.flip(), words), stand: button('', '', () => bench.stand(), words), snap: button('', '折斷', () => bench.snap(), words), hold: button('', '', () => bench.hold(), words), crack: button('', '', () => bench.crack(), words), keep: button('', '不折', () => bench.cut(null), words), view: button('', '', () => bench.view(), words) };
  const svg = line('svg', root), [dark, light] = [line('path', svg), line('path', svg)]; svg.setAttribute('aria-hidden', 'true');
  // ---- The boxes ----
  // They show what the ones in the room hold: the rows are the same geometry, so one taken is gone from both. Drawn after everything else and over it, as a row lying where a box stands would otherwise come through its floor
  const copy = c => {
    const o = c.o.clone(true), top = o.children.find(x => x.isGroup), b = new T.Box3();
    o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); top.rotation.x = -LID; o.renderOrder = top.renderOrder = 5;
    o.traverse(m => { m.visible = true; if (m.isMesh && m.parent === top) m.castShadow = false; });
    const first = o.children.find(x => x.isMesh); first.renderOrder = -1; first.onBeforeRender = r => { if (o.first) r.clearDepth(); };
    b.setFromObject(o, true); closeup.scene.add(o); o.visible = false;
    return { c, o, w: b.max.x - b.min.x, on: false, corners: [0, 1, 2, 3, 4, 5, 6, 7].map(i => new V(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)), rim: new V(0, .014, .0036) };
  };
  let cartons = null, inset = [0, 0, 0, 0], sig = '', shown = null, ring = null, last = null, fixed = [], size = [0, 0];
  const v = new V(), px = p => { v.copy(p).project(cam); return [(v.x + 1) / 2 * size[0], (1 - v.y) / 2 * size[1]]; }, ray = new T.Raycaster(), fwd = new V();
  const lay = () => {
    const [w, h] = size, big = Math.min(w, h) > 560, half = Math.tan(cam.fov / 2 * RAD), low = h - EDGE - inset[2]; let x = EDGE + inset[3], first = true;
    cam.getWorldDirection(fwd);
    for (const b of cartons) {
      b.o.visible = b.on; if (!b.on) continue;
      const wide = b.c === box ? big ? 150 : 104 : Math.min(big ? 190 : 130, w - inset[1] - EDGE - 72 - x); let at = [x + wide / 2, low - wide * .3], r;
      b.o.first = first; first = false; b.o.rotation.y = now.B.az;
      // Found by trying: where it has to stand for its outline to end up in the corner
      for (let i = 0; i < 4; i++) {
        ray.setFromCamera(new T.Vector2(at[0] / w * 2 - 1, 1 - at[1] / h * 2), cam); const { origin: o, direction: d } = ray.ray, t = -o.y / d.y;
        b.o.position.copy(o).addScaledVector(d, t); b.o.scale.setScalar(wide / b.w * 2 * t * d.dot(fwd) * half / h * .92); b.o.updateMatrixWorld(true);
        r = bound(b.corners.map(c => px(v.copy(c).applyMatrix4(b.o.matrixWorld)))); at = [at[0] + x - r[0], at[1] + low - r[3]];
      }
      b.r = r; x = r[2] + 10;
      const split = b.c === box && Math.min(px(v.copy(b.rim).applyMatrix4(b.o.matrixWorld))[1], r[3] - 44);
      for (const p of picks) if (p.c === b.c) p.r = split ? p.k ? [r[0], split, r[2], r[3]] : [r[0], r[1], r[2], split] : r;
    }
    for (const p of picks) { const on = cartons.find(b => b.c === p.c).on; p.b.hidden = !on; if (on) spot(p.b, p.r); else p.r = null; }
  }, spot = (b, r) => Object.assign(b.style, { left: r[0] + 'px', top: r[1] + 'px', width: r[2] - r[0] + 'px', height: r[3] - r[1] + 'px' });
  // ---- Around the selected row ----
  const outline = r => { const { width, leg } = G.kind(r), h = [width / 2, leg / 2, G.length(r.n) / 2]; return bound([0, 1, 2, 3, 4, 5, 6, 7].map(i => px(v.set(...G.add(r.p, G.rot(r.q, h.map((s, k) => i >> k & 1 ? s : -s)))).multiplyScalar(S)))); };
  // A short piece of a circle about the row, flat on what the row lies on. At the end that points to the right when there is room, otherwise wherever nothing is in its way
  // Just after a change between above and the side it also keeps off the words, which stay
  const curve = (r, others, safe, said) => {
    const z = G.rot(r.q, [0, 0, 1]), flat = Math.hypot(z[0], z[2]), l = G.length(r.n) / 2 * flat, base = flat > .3 ? Math.atan2(z[2], z[0]) : -now.B.az, R = Math.max(RING, l + 5.5), low = Math.min(...G.boxes(r).map(b => b.c[1] - b.h.reduce((s, h, i) => s + h * Math.abs(b.u[i][1]), 0)));
    const at = a => px(v.set(r.p[0] + R * Math.cos(a), low + .2, r.p[2] + R * Math.sin(a)).multiplyScalar(S)), mm = Math.hypot(...px(v.set(...r.p).multiplyScalar(S)).map((c, i) => c - at(now.B.az * -1)[i])) / R, span = Math.min(Math.PI * .9, Math.max(RING * Math.PI / 3, 56 / Math.max(.2, mm)) / R);
    const own = outline(r); let best = null; // not across the row itself: there the finger wants the row
    for (let i = 0; i < 12; i++) {
      const a = base + i * Math.PI / 6, pts = Array.from({ length: 13 }, (_, k) => at(a + span * (k / 12 - .5))), c = px(v.set(...r.p).multiplyScalar(S)), b = bound(pts);
      const cost = (i % 6 ? 300 + (i % 3 ? 60 : 0) : 0) + (c[0] - pts[6][0]) * .5 + pts.filter(p => !within(safe, ...p)).length * 500 + pts.filter(p => fixed.some(f => within(f, ...p, 10))).length * 500 + pts.filter(p => others.some(o => within(o, ...p, 4))).length * 40 + pts.filter(p => within(own, ...p, 4)).length * 60 + (said && area(grow(b, 12), said) ? 400 : 0) + (Math.max(b[2] - b[0], b[3] - b[1]) < 40 ? 200 : 0);
      if (!best || cost < best.cost) best = { cost, pts, b, c };
    }
    return best;
  };
  // From the side a row and its arc look lower than from above. The words leave the room both take up from above, so that they need not move when the view goes back there
  const roomy = (r, me, others, safe) => { const l = ring ? [grow(ring.b, 12)] : []; if (bench.steep() || !ring) return [me, l]; const [o, b] = bench.above(r, () => [outline(r), curve(r, others, safe).b]); return [[0, 1, 2, 3].map(i => Math[i < 2 ? 'min' : 'max'](me[i], o[i])), [...l, grow(b, 12)]]; };
  // As long as the view rests, or only changes between above and the side, and nothing gets in the way the words stay where they are, so that the same one can be pressed again and again
  const beside = ([me, arcs], others, safe, w, h, was) => {
    const cx = (me[0] + me[2]) / 2, cy = (me[1] + me[3]) / 2, seen = new Set(); let best = null;
    for (const g of [GAP, 34, 60, 95, 140, 200]) for (const [x, y] of [...(was ? [was] : []), [cx - w / 2, me[1] - g - h], [cx - w / 2, me[3] + g], [me[0] - w * .4, me[1] - g - h], [me[2] - w * .6, me[1] - g - h], [me[0] - w * .4, me[3] + g], [me[2] - w * .6, me[3] + g], [me[0] - g - w, cy - h / 2], [me[2] + g, cy - h / 2]]) {
      const l = Math.round(Math.max(safe[0], Math.min(safe[2] - w, x))), t = Math.round(Math.max(safe[1], Math.min(safe[3] - h, y))), k = l + ',' + t; if (seen.has(k)) continue; seen.add(k);
      const r = [l, t, l + w, t + h], stay = was && l === was[0] && t === was[1] ? 600 : 0, m = grow(r, 6), cost = area(m, me) * 50 + fixed.reduce((s, f) => s + area(m, f), 0) * 50 + arcs.reduce((s, b) => s + area(m, b), 0) * 3 + others.reduce((s, o) => s + area(r, o), 0) + Math.hypot(l + w / 2 - cx, t + h / 2 - cy) * 6 - stay;
      if (!best || cost < best.cost) best = { cost, r };
    }
    return best.r;
  };
  const show = on => { root.classList.toggle('busy', !on); };
  const alone = on => { const had = document.activeElement === side; side.hidden = !on || !!now.B.cut; if (had && side.hidden && !now.B.cut) W.view.focus({ preventScroll: true }); };
  const place = () => {
    const { B } = now, r = B.sel, [w, h] = size, safe = [EDGE + inset[3], EDGE + inset[0], w - EDGE - inset[1], h - EDGE - inset[2]], me = r && outline(r), seen = me && me[2] > safe[0] && me[0] < safe[2] && me[3] > safe[1] && me[1] < safe[3];
    root.classList.toggle('none', !seen); ring = null; alone(!seen); if (!seen) return;
    const eye = [words.offsetWidth, ...size, ...cam.matrixWorld.elements.map(n => n.toFixed(3))].join(), mine = last?.r === r, going = B.goal !== null, turned = mine && (going || last.going || last.eye === eye && last.turned), was = turned || mine && last.eye === eye ? last.s : null;
    const others = B.g.flatMap(g => g.rows).filter(o => o !== r).map(outline).filter(o => area(o, [0, 0, w, h]));
    if (B.cut) { const p = px(v.set(...brink()).multiplyScalar(S)); spot(snap, grow([...p, ...p], 22)); } else {
      ring = curve(r, others, safe, turned ? was : null); spot(arc, grow(ring.b, touch ? reach : 6)); const d = 'M' + ring.pts.map(p => p.map(c => c.toFixed(1)).join(' ')).join('L'); for (const p of [dark, light]) p.setAttribute('d', d);
      const f = G.rot(r.q, [0, 0, 1]); steer(arc, Math.round(Math.atan2(f[0], f[2]) / RAD));
    }
    const s = beside(roomy(r, me, others, safe), others, safe, words.offsetWidth, words.offsetHeight, was); last = { r, s, eye, going, turned }; words.style.left = s[0] + 'px'; words.style.top = s[1] + 'px';
  };
  // Where the row in question comes apart, and how many staples lie beyond the point under the finger
  const end = () => G.rot(now.B.cut.row.q, [0, 0, now.B.cut.end]), brink = () => { const { row, n } = now.B.cut; return G.add(row.p, end(), G.length(row.n) / 2 - G.length(n)); };
  const along = (x, y) => { const { origin: o, direction: d } = bench.cast(x, y).ray, u = end(), w = G.add(now.B.cut.row.p, o.toArray().map(c => c / S), -1), D = d.toArray(), b = G.dot(u, D), k = 1 - b * b; return k < .01 ? null : (b * G.dot(D, w) - G.dot(u, w)) / k; }, share = s => (G.length(now.B.cut.row.n) / 2 - s) / G.PITCH;
  // ---- For the bench ----
  const names = r => r.k === G.SWAB ? '棉花棒' : r.k === G.STICK ? '紙軸' : (r.k ? '寬的釘書針 ' : '釘書針 ') + r.n + ' 根';
  const api = {
    open() { cartons ||= [box, swabs].map(copy); $('#stage').append(root); api.resize(); api.refresh(); }, close() { for (const b of cartons) b.o.visible = false; root.remove(); sig = ''; shown = last = null; },
    resize() { const s = getComputedStyle(root); inset = ['Top', 'Right', 'Bottom', 'Left'].map(k => parseFloat(s['padding' + k]) || 0); size = [innerWidth, innerHeight]; sig = ''; },
    look() { if (cartons) lay(); },
    // The words follow what the selected row can do now
    refresh() {
      const { B } = now, had = root.contains(document.activeElement) && document.activeElement; if (!B || !cartons) return; const r = B.sel, g = r && B.g.find(g => g.rows.includes(r)), c = B.cut, tied = g && (g.rows.length > 1 || g.pin);
      for (const b of cartons) b.on = boxNear(b.c); if (size[0]) lay();
      for (const k of ['flip', 'stand', 'view']) W[k].hidden = !!c; W.stand.textContent = r && bench.upright(r) ? '躺下' : '立起'; W.snap.hidden = !!c || !!tied; W.hold.hidden = !!c || !tied; W.hold.textContent = g?.pin ? '放開' : '壓住'; W.crack.hidden = W.keep.hidden = !c; if (c) W.crack.textContent = `折下 ${c.n} 根`;
      arc.hidden = !!c; svg.classList.toggle('off', !!c); snap.hidden = !c; if (c) { snap.ariaValueMax = String(c.row.n - 1); steer(snap, c.n, `折下 ${c.n} 根`); }
      into.hidden = !r || !!c; next.hidden = !B.g.length || !!c; side.textContent = W.view.textContent = bench.steep() ? '從側面看' : '從上面看'; if (!r || c) alone(!r); back.ariaDisabled = String(!c && !B.past.length);
      const all = B.g.flatMap(g => g.rows), say = r ? names(r) + (all.length > 1 ? `，第 ${all.indexOf(r) + 1} 排，共 ${all.length} 排` : '') + (g.rows.length > 1 ? `，接著 ${g.rows.length} 排` : '') : ''; if (status.textContent !== say) status.textContent = say; sig = '';
      if (had?.hidden) (c ? snap : tied ? W.hold : W.snap).focus({ preventScroll: true }); /* a word that made way for another hands the focus on */
    },
    // While something is dragged the words and the arc are away, except the count of staples while the break moves: there it is the only thing that tells
    update(fingers) {
      const { B } = now, l = [...fingers.values()], still = !l.some(f => !f.snap && (f.far || B.hand?.id === f.id && B.sel !== shown)) && B.hand?.id !== 'key'; show(still); if (l.length && !l.some(f => f.snap)) return;
      if (!still) return; shown = B.sel; const m = cam.matrixWorld.elements, s = [...m, ...size, cam.projectionMatrix.elements[0], B.g.length, B.cut?.n, ...(B.sel ? [...B.sel.p, ...B.sel.q] : [])].map(n => n?.toFixed?.(3)).join(); if (s === sig) return;
      const r = root.getBoundingClientRect(); fixed = [out, back, ...$('#top').children].map(b => b.getBoundingClientRect()).filter(b => b.width).map(b => [b.left - r.left, b.top - r.top, b.right - r.left, b.bottom - r.top]).concat(cartons.filter(b => b.on).map(b => b.r)); { const y = $('#think').getBoundingClientRect().top - r.top; fixed.push([size[0] / 2 - 110, y, size[0] / 2 + 110, y + 30]); } /* where a thought comes up */ if (l.length && B.cut) { sig = s; const p = px(v.set(...brink()).multiplyScalar(S)); spot(snap, grow([...p, ...p], 22)); return; } place(); sig = s;
    },
    // What a finger that comes down here takes hold of, before the rows and the view. `sure`: right on it, so that it comes before a row next to it
    box: (x, y) => picks.find(p => p.r && within(p.r, x, y)), over: (x, y) => !!cartons?.some(b => b.on && within(b.r, x, y)),
    arc(x, y, sure) { if (!ring || !now.B.sel || now.B.cut || root.matches('.busy,.none')) return false; const m = sure ? 8 : reach; return ring.pts.some((p, i) => { const q = ring.pts[i + 1]; if (!q) return false; const d = [q[0] - p[0], q[1] - p[1]], k = T.MathUtils.clamp(((x - p[0]) * d[0] + (y - p[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1), 0, 1); return Math.hypot(x - p[0] - d[0] * k, y - p[1] - d[1] * k) <= m; }); },
    // The angle of a finger about the selected row, as if the ring lay flat under it. Seen from low down the ring is almost a line, so there it counts as a little wider
    angle(x, y) { const [a, b] = px(v.set(...now.B.sel.p).multiplyScalar(S)); return Math.atan2((y - b) / Math.max(.3, Math.sin(now.B.el)), x - a); },
    // Takes hold of the break itself, or of any place along the row, where the break then comes to
    snap(x, y) { const { row } = now.B.cut, r = outline(row); if (!within(r, x, y, touch ? 18 : 6)) return null; const s = along(x, y); if (s === null) return null; const p = px(v.set(...brink()).multiplyScalar(S)), d = share(s) - now.B.cut.n; return { off: Math.hypot(x - p[0], y - p[1]) <= 24 ? d : 0 }; }, count(f) { const s = along(f.x, f.y); return s === null ? now.B.cut.n : Math.round(share(s) - f.snap.off); },
  };
  return api;
}
