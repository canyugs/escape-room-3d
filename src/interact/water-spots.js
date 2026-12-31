// Water left on things: puddles that spread, join, run off slopes and edges, and dry, and paper that soaks it up.
import * as T from 'three';
import { SPOT } from './water-look.js';
import { ANY } from '../common.js';
const V = T.Vector3, UP = new V(0, 1, 0), ML = 1e-6, clamp = T.MathUtils.clamp;
export function createSpots(ctx, now, look) {
  const { world, pickup } = ctx, { scene } = world, phys = ctx.physics, { R: RAP, W, live } = phys, { by, spots, MOST, p, v, n, m4, save, within, tray } = now, { shader, over, quiet } = look;
  const kindOf = s => (/cloth|linen|cotton|weave|fabric|felt|rug|wool|duvet|pillow|sheet|cushion|piping|lining|soil/i.test(s) ? 1 : /paper|card|page|cover|carton|print_|tissue|drawing/i.test(s) ? 2 : 0), THICK = [.0016, .0007, .0005], WIDE = [.26, .28, .16], DARK = [.12, .36, .26], ray = new T.Raycaster(), solidMesh = h => {
    if (!h.object.isMesh || h.object.isInstancedMesh || h.object.isSkinnedMesh || h.object.userData.ghost || !h.face) return false;
    for (let x = h.object; x; x = x.parent) if (!x.visible || (x === pickup.held && by.has(x))) return false;
    return ![].concat(h.object.material).every(x => x.visible === false || x.opacity < .5);
  };
  const surface = (at, N, skip, far = .08) => { ray.set(p.copy(at).addScaledVector(N, .03), v.copy(N).negate()); ray.near = 0; ray.far = far; return ray.intersectObjects(scene.children, true).find(h => { if (skip) for (let x = h.object; x; x = x.parent) if (x === skip) return false; return solidMesh(h); }); };
  const under = (o, at, go, far, skip) => { ray.set(at, go); ray.near = 0; ray.far = far; return ray.intersectObject(o, true).find(h => !(skip && within(h.object, skip)) && solidMesh(h)); };
  // 這灘水蓋得到的三角形。圈圈的大小由著色器決定，變大變小不必重算
  const shape = (mesh, to) => {
    const g = mesh.geometry, P = g.attributes.position, I = g.index, count = I ? I.count : P.count, inv = m4.copy(to).invert().multiply(mesh.matrixWorld), e = inv.elements, l = [], a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0], R = .36, get = (i, o) => {
      const k = I ? I.getX(i) : i, x = P.getX(k), y = P.getY(k), z = P.getZ(k);
      o[0] = e[0] * x + e[4] * y + e[8] * z + e[12];
      o[1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      o[2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    }, out = (k, r) => (a[k] > r && b[k] > r && c[k] > r) || (a[k] < -r && b[k] < -r && c[k] < -r);
    for (let i = 0; i + 2 < count && l.length < 90000; i += 3) {
      get(i, a);
      get(i + 1, b);
      get(i + 2, c);
      if (out(0, R) || out(1, R) || out(2, .05)) continue;
      const nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
      if (nz <= .3 * Math.hypot(nx, ny, nz)) continue;
      l.push(...a, ...b, ...c);
    }
    const s = new T.BufferGeometry();
    s.setAttribute('position', new T.BufferAttribute(new Float32Array(l), 3));
    s.computeBoundingSphere();
    s.computeBoundingBox();
    return s; };
  const frame = (at, N) => { const y = Math.abs(N.y) > .9 ? new V(0, 0, 1) : new V(0, 1, 0), x = new V().crossVectors(y, N).normalize(); y.crossVectors(N, x); return new T.Matrix4().makeBasis(x, y, N).setPosition(at); };
  const remove = s => { s.mesh.removeFromParent(); s.mesh.geometry.dispose(); s.mesh.material.dispose(); const i = spots.indexOf(s); if (i >= 0) spots.splice(i, 1); };
  // Water that ran off something must never be handed back to the puddle it came from, or it runs off again forever.
  // A puddle on something tilted only takes water that hit that very thing (on is the body that was hit), and no puddle takes water that landed more than CLIMB below it. rimOf only calls it an edge when the drop there is deeper than that
  const CLIMB = .012, leans = s => !!s.item && s.mesh.matrixWorld.elements[9] < .85;
  const below = (at, not) => {
    let best = null, near = 1.2;
    for (const s of spots) { if (s === not || s.wall || leans(s)) continue; p.setFromMatrixPosition(s.mesh.matrixWorld); const l = p.distanceTo(at); if (l < near && p.y - at.y < CLIMB) { near = l; best = s; } }
    return best;
  };   // Nothing to join on the same surface: the water ends up in the nearest puddle further down, where it would have run
  const beside = (at, wall, kind, not) => {
    let best = null, near = 1.2;
    for (const s of spots) { if (s === not || s.wall !== wall || s.kind !== kind || (!wall && leans(s))) continue; p.setFromMatrixPosition(s.mesh.matrixWorld); const l = p.distanceTo(at); if (l < near && (wall || (p.y - at.y < CLIMB && at.y - p.y < .03))) { near = l; best = s; } }
    return best;
  };   // 同一個面上最近的一灘：數量到上限時，水併過去，不會憑空不見
  const lay = (mesh, to, o) => {
    while (spots.length >= MOST) { const s = spots.reduce((a, b) => (a.vol < b.vol ? a : b)), c = p.setFromMatrixPosition(s.mesh.matrixWorld).clone(), b = beside(c, s.wall, s.kind, s) || below(c, s); if (b) { b.vol += s.vol + s.owe; b.most = Math.max(b.most, b.vol); } remove(s); }
    const N = new V().setFromMatrixColumn(to, 2), at = new V().setFromMatrixPosition(to), wall = N.y < .5, u = { uR: { value: .002 }, uWet: { value: 1 }, uSeed: { value: o.seed }, uDark: { value: DARK[o.kind] }, uLong: { value: wall ? 2.4 : 1 }, uKind: { value: o.kind } }, geo = shape(mesh, to), d = quiet(new T.Mesh(geo, shader(SPOT, u, { ...over, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })));
    if (o.kind === 0 && /oak|wood|birch|pine/i.test(mesh.material.name)) u.uDark.value = .36;
    d.name = 'water_spot';
    d.renderOrder = -2;
    d.matrixAutoUpdate = false;
    d.matrix.copy(mesh.matrixWorld).invert().multiply(to);
    mesh.add(d);
    d.updateMatrixWorld(true);
    let item = mesh;
    while (item && !live.has(item)) item = item.parent;
    const s = { mesh: d, on: mesh, item, u, wall, vol: 0, most: 0, r: .002, owe: 0, edge: null, drip: 0, was: d.matrixWorld.clone(), calm: 1, ...o };
    spots.push(s);
    if (!wall && !o.kind && !(item && within(item, tray()))) s.edge = rimOf(at);
    return s; };
  // 這個面往每個方向延伸多遠：桌邊的水會滴下去
  const STEP = [.015, .035, .06, .09, .13, .18, .25], OFF = .012, rimOf = at => Array.from({ length: 16 }, (_, i) => {
    const a = i / 16 * 6.2832;
    let last = 0;
    const open = d => !W.castRay(new RAP.Ray({ x: at.x + Math.cos(a) * d, y: at.y + .02, z: at.z + Math.sin(a) * d }, { x: 0, y: -1, z: 0 }), .02 + CLIMB + .002, true, undefined, ANY);
    for (const far of STEP) { let d = far; if (open(d)) { while (d - last > .008) { const m = (last + d) / 2; if (open(m)) d = m; else last = m; } const e = (last + d) / 2; if (open(e + OFF)) return e; } last = far; }
    return 9;
  });   // The steps are up to 7 cm apart: close in on the edge, or water let go just past the middle of a step lands back on top.
  // Water is let go OFF past the edge, so that place must be open too: the parts a thing is made of can leave a slit a millimetre wide between them, and water let go there would be inside the thing
  // Where water leaves the tilted thing it lies on: straight down the slope to the end of what can be seen, and never inside whatever is underneath
  const runoff = (s, at, N) => {
    const down = N.clone().multiplyScalar(N.y).sub(UP), back = N.clone().negate(), e = at.clone();
    if (down.length() > .05) { down.normalize(); for (let l = .015; l < .4; l += .015) { e.copy(at).addScaledVector(down, l); if (!under(s.item, e.clone().addScaledVector(N, .01), back, .025)) break; } }
    const h = W.castRay(new RAP.Ray({ x: e.x, y: e.y + .02, z: e.z }, { x: 0, y: -1, z: 0 }), .02, true, undefined, ANY, undefined, live.get(s.item)?.body);
    if (h) e.y += .022 - h.timeOfImpact;
    return e;
  };
  const papers = () => [...(ctx.interact.tissues?.sheets || []), ...(ctx.interact.scraps?.sheets || [])], paper = (at, vol) => {
    let took = 0;
    for (const s of papers()) {
      if (!s.mesh?.parent || s.st === 'box' || s.st === 'hand') continue;
      s.mesh.getWorldPosition(p);
      if (Math.abs(p.y - at.y) > .06 || Math.hypot(p.x - at.x, p.z - at.z) > (s.ball ? .03 : s.reach || .085)) continue;
      const can = Math.min(vol - took, Math.max(0, (s.most || 9 * ML) - (s.wet || 0)));
      if (can <= 0) continue;
      took += can;
      s.wet = (s.wet || 0) + can;
      soak(s);
      s.soaked?.();
    }
    return took;
  }, soak = s => {
    if (!s.dry) { s.dry = s.mesh.material; const m = s.mesh.material = s.dry.clone(); m.onBeforeCompile = s.dry.onBeforeCompile; m.customProgramCacheKey = s.dry.customProgramCacheKey; }
    const k = 1 - .32 * clamp(s.wet / (s.most ? s.most * .45 : 4 * ML), 0, 1);
    s.mesh.material.color.copy(s.dry.color).multiplyScalar(k);
  }, dried = s => { if (s.dry) { s.mesh.material.dispose(); s.mesh.material = s.dry; } s.dry = null; s.wet = 0; };   // 面紙整張吸水變深
  const land = (at, N, vol, d, on) => {
    vol -= paper(at, vol);
    if (vol < ML / 200) return;
    save();
    const wall = N.y < .5;
    let best = null, near = 9;
    for (const s of spots) { if (s.wall !== wall || (!wall && on !== undefined && leans(s) && live.get(s.item)?.body.handle !== on)) continue; p.setFromMatrixPosition(s.mesh.matrixWorld); const l = p.distanceTo(at); if (l < Math.max(.028, s.r * 1.05) && l < near) { const h = v.subVectors(at, p).dot(N); if (h > .02 || h < (wall ? -.02 : -CLIMB)) continue; near = l; best = s; } }
    if (!best) { const near_ = surface(at, N, d?.from?.o), h = near_ || surface(at, UP, d?.from?.o, 2.5); if (!h) return;   // 碰撞用的形狀比看得到的胖：往下找真正看得到的面
      const mat = [].concat(h.object.material)[0];
      let own = '';
      for (let x = h.object; x; x = x.parent) own ||= x.userData.prop || '';
      const face = h.face.normal.clone().transformDirection(h.object.matrixWorld);
      if (face.dot(near_ ? N : UP) < 0) face.negate();   // the side that was looked at, or water that hit from below is stuck on inside out
      if (!wall && face.y > .97) face.copy(UP);
      const kind = kindOf(mat.name + ' ' + h.object.name) || (/^(magazine|notebook|book)/.test(own) ? 2 : 0), at_ = h.point.clone();
      best = (spots.length >= MOST && beside(at_, wall, kind)) || lay(h.object, frame(at_, face), { kind, seed: Math.random() * 50 }); }
    best.vol += vol; best.most = Math.max(best.most, best.vol); };
  let stirred = false;
  const size = s => Math.min(s.wall ? .05 : WIDE[s.kind], Math.sqrt(s.most / Math.PI / (s.wall ? .0006 : THICK[s.kind]))), dry = dt => {
    // What lies next to a puddle may still be sliding when its own thing has already stopped (the mouse, pushed by the monitor): look for the edges once more when the whole room is at rest
    const moving = phys.awake > 0; if (stirred && !moving) for (const s of spots) if (s.item && s.edge) s.calm = 0; stirred = moving;
    for (const s of [...spots]) {
      if (!s.on.parent) { remove(s); continue; }
      s.vol -= s.most / (s.kind ? 260 : 170) / (.5 + s.most / (60 * ML)) * dt;
      const big = spots.find(b => b !== s && b.on === s.on && b.wall === s.wall && b.kind === s.kind && (b.most > s.most || (b.most === s.most && b.seed > s.seed)) && p.setFromMatrixPosition(s.mesh.matrix).distanceTo(v.setFromMatrixPosition(b.mesh.matrix)) < b.r * .8 + s.r * .5);
      if (big) { const k = s.vol < .3 * ML ? 1 : 1 - Math.exp(-dt * 3), m = s.vol * k; big.vol += m; big.most = Math.max(big.vol, big.most + m); s.vol -= m; s.most *= 1 - k; if (k === 1) { remove(s); continue; } }   // 碰在一起的兩灘會連成一灘
      const wet = s.vol / s.most; if (wet < .02) { remove(s); save(); continue; } const goal = size(s) * (s.kind ? 1 : Math.sqrt(.4 + .6 * wet)); s.r += (goal - s.r) * (1 - Math.exp(-dt * 5)); s.u.uR.value = s.r; s.u.uWet.value = wet;
      if (s.kind || s.wall) continue;
      if (s.item) { const w = s.mesh.matrixWorld; if (w.elements.some((x, i) => Math.abs(x - s.was.elements[i]) > .001)) { s.was.copy(w); s.edge = null; s.calm = 0; } else if (s.calm < .3 && (s.calm += dt) >= .3 && w.elements[9] > .85 && !within(s.item, tray())) s.edge = rimOf(p.setFromMatrixPosition(w).clone()); } /* 底下的東西搬過、轉過：停好了再重新看哪邊是邊緣。.85 跟下面「歪了站不住」同一條線：螢幕頂端本來就斜一點（.92），也要看 */
      let lose = 0, dir = null, reach = 0, tilted = false; if (s.item && !(now.near && within(s.item, now.near))) { n.setFromMatrixColumn(s.mesh.matrixWorld, 2); if (n.y < .85 && s.vol > .3 * ML) { lose = Math.min(s.vol - .3 * ML, s.vol * dt * 5); dir = Math.atan2(n.z, n.x); tilted = true; } }   // 端起來歪了：站不住的水流掉
      if (!tilted && s.edge && s.vol > ML) { let gone = 0, pick = []; s.edge.forEach((e, i) => { if (e < s.r) { gone += 1 - (e / s.r) ** 2; pick.push(i); } }); if (pick.length) { const i = pick[(s.seed * 7 + (s.drip >> 3)) % pick.length | 0]; lose = Math.max(0, s.vol * gone / 16 - .4 * ML) * Math.min(1, dt * 1.4); dir = i / 16 * 6.2832; reach = s.edge[i] + OFF; } }
      if (lose > 0) {
        s.vol -= lose;
        s.most = Math.max(s.vol, s.most - lose * .8);
        s.owe += lose;
        if (s.owe > .12 * ML) { s.drip++; const at = new V().setFromMatrixPosition(s.mesh.matrixWorld); now.out(tilted ? { o: s.item } : null, s.owe, tilted ? runoff(s, at, new V().setFromMatrixColumn(s.mesh.matrixWorld, 2)) : new V(at.x + Math.cos(dir) * reach, at.y - .004, at.z + Math.sin(dir) * reach), new V(Math.cos(dir) * .05, 0, Math.sin(dir) * .05)); s.owe = 0; }
      } }
    for (const s of papers()) if (s.wet) { s.wet -= dt * (s.most || 9 * ML) / 240; if (s.wet <= 0 || !s.mesh) dried(s); else soak(s); s.soaked?.(); } };
  return { under, papers, dried, remove, lay, size, land, dry };
}
