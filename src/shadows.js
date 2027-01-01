// Cheaper lamp shadows. A shadow map used to be drawn again from the whole room whenever anything in it moved.
// Now each lamp keeps a copy of its map with only the things at rest in it. While something moves, the sides of the map it was seen on are put back from that copy and only the moving things are drawn on top.
// Depth is copied bit for bit and the nearest surface wins in any order, so the map comes out the same as when everything is drawn.
import * as T from 'three';
const REST = 30, MANY = 20;   // after this many redraws without a change a thing counts as resting; this many resting things among the moving ones are worth drawing the copy again
export function createShadows(r, scene) {
  const gl = r.getContext(), map = r.shadowMap, whole = map.render, shape = new Map(), loose = new Set(), stores = new Map(), nudged = new Set(), V = new T.Vector3();
  let turn = 0, version = 0, seen = [], calm = [], stirred = false;
  // Everything about a mesh that its shadow depends on, as numbers
  const look = (m, l) => {
    const g = m.geometry, p = g.attributes.position, r = g.drawRange, bend = m.morphTargetInfluences, x = m.material; let n = 0;
    l[n++] = g.id; l[n++] = p.id ?? 0; l[n++] = p.version ?? p.data.version; l[n++] = g.index?.version ?? -1; l[n++] = r.start; l[n++] = r.count;
    if (m.isInstancedMesh) { l[n++] = m.count; l[n++] = m.instanceMatrix.version; } if (bend) for (let i = 0; i < bend.length; i++) l[n++] = bend[i];
    for (let i = 0, many = Array.isArray(x); i < (many ? x.length : 1); i++) { const y = many ? x[i] : x; l[n++] = y.id; l[n++] = y.version; l[n++] = y.visible ? 1 : 0; l[n++] = y.side; l[n++] = y.alphaTest; l[n++] = y.alphaTest && y.map ? y.map.version : 0; }
    if (l.length !== n) l.length = n; return l;
  };
  const same = (a, b) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
  const casters = (root, layers) => { const l = [], walk = o => { if (!o.visible) return; if (o.isMesh && o.castShadow && o.layers.test(layers)) l.push(o); for (const c of o.children) walk(c); }; walk(root); return l; };
  // Which meshes cast a shadow now, and which of them changed since the last time. A mesh that is gone or hidden counts too: the copy may still show it
  const survey = layers => {
    const now = casters(scene, layers), first = !shape.size, l = []; let fresh = false, any = false;
    const change = m => { any = true; if (!loose.has(m)) { loose.add(m); fresh = true; } };
    for (const m of now) { const s = shape.get(m); look(m, l); if (!s) { shape.set(m, { at: m.matrixWorld.clone(), l: l.slice(), turn, on: turn }); change(m); continue; } if (s.on !== turn - 1 || nudged.has(m) || !s.at.equals(m.matrixWorld) || !same(s.l, l)) { s.at.copy(m.matrixWorld); s.l = l.slice(); s.turn = turn; change(m); } s.on = turn; }
    for (const m of seen) { const s = shape.get(m); if (s.on !== turn) { shape.delete(m); change(m); } }
    nudged.clear(); seen = now; if (first) loose.clear();
    if (!fresh) { let n = 0; for (const m of loose) if (!(shape.get(m)?.turn > turn - REST)) n++; fresh = n > MANY; }
    if (fresh) { version++; for (const m of loose) if (!(shape.get(m)?.turn > turn - REST)) loose.delete(m); }
    return any;
  };
  // Where the lamp is and how it looks at the room. When that changes, its whole map does
  const view = l => { const c = l.shadow.camera; return [...V.setFromMatrixPosition(l.matrixWorld), ...(l.target ? V.setFromMatrixPosition(l.target.matrixWorld) : []), l.distance ?? 0, c.near, c.far, c.left ?? 0, c.right ?? 0, c.top ?? 0, c.bottom ?? 0, ...l.shadow.mapSize]; };
  // Anything else that is drawn, such as the close-up view, asks for its shadows every frame. They only need drawing when something in it is not as it was
  const rests = (root, lights, camera) => {
    let n = 0, still = !stirred && calm.length > 0; const l = [], put = x => { if (calm[n] !== x) { calm[n] = x; still = false; } n++; };
    put(root.id); put(camera.layers.mask); for (const x of lights) { put(x.id); put(x.shadow.map?.texture.id ?? -1); for (const y of view(x)) put(y); }
    for (const m of casters(root, camera.layers)) { put(m.id); look(m, l); const e = m.matrixWorld.elements; for (let i = 0; i < l.length; i++) put(l[i]); for (let i = 0; i < 16; i++) put(e[i]); }
    if (calm.length !== n) { calm.length = n; still = false; } stirred = false; return still;
  };
  const side = (l, f) => { const b = r.properties.get(l.shadow.map).__webglFramebuffer; return Array.isArray(b) ? b[f] : b; };
  const copy = (from, to, n, [a, b, c, d] = [0, 0, n, n]) => { r.state.setScissorTest(false); r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, from); r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to); gl.blitFramebuffer(a, b, c, d, a, b, c, d, gl.DEPTH_BUFFER_BIT, gl.NEAREST); };
  // The part of a lamp's map that moving things can change, in pixels: userData.part, or all of it
  const reach = (l, n) => l.userData.part ? l.userData.part.map((v, i) => Math.min(n, Math.max(0, i < 2 ? Math.floor(v * n) : Math.ceil(v * n)))) : [0, 0, n, n];
  const make = n => { const b = gl.createRenderbuffer(), f = gl.createFramebuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, n, n); gl.bindRenderbuffer(gl.RENDERBUFFER, null); r.state.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, b); return f; };
  r.domElement.addEventListener('webglcontextrestored', () => { stores.clear(); calm = []; map.needsUpdate = true; });
  // Draw into one lamp's map with three's own code. instead(side): what to do rather than emptying each side first
  const pass = (l, root, camera, instead) => { const clear = r.clear; if (instead) r.clear = () => instead(l.isPointLight ? r.getActiveCubeFace() : 0); map.needsUpdate = true; try { whole.call(map, [l], root, camera); } finally { r.clear = clear; } };
  const flat = { visible: true, layers: { test: () => false }, children: [] };
  map.render = (lights, root, camera) => {
    if (!map.needsUpdate) return; if (root !== scene || !lights.length) { if (lights.length && rests(root, lights, camera)) { map.needsUpdate = false; return; } return whole.call(map, lights, root, camera); }
    turn++; const any = survey(camera.layers);
    for (const l of lights) {
      let s = stores.get(l); const v = view(l), n = l.shadow.mapSize.x;
      if (!s || !l.shadow.map || !same(s.view, v)) { stores.set(l, { ...s, view: v, version: -1, turn, dirty: [] }); pass(l, scene, camera); continue; }   // the lamp itself moved, or this is its first time
      if (!any && s.turn === turn - 1) { s.turn = turn; continue; }
      const sides = l.isPointLight ? 6 : 1, info = r.info.render;
      if (s.version !== version) {
        for (const m of loose) m.castShadow = false; try { pass(l, scene, camera); } finally { for (const m of loose) m.castShadow = true; }
        if (s.size !== n) { s.size = n; s.keep = Array.from({ length: sides }, () => make(n)); } for (let f = 0; f < sides; f++) copy(side(l, f), s.keep[f], n);
        s.version = version; s.dirty.length = 0;
      }
      const part = reach(l, n), to = l.shadow.map; if (l.userData.part) { to.scissor.set(part[0], part[1], part[2] - part[0], part[3] - part[1]); to.scissorTest = true; }
      flat.children = seen.filter(m => loose.has(m)); let last = -1, calls = 0; const done = () => { if (last >= 0) s.dirty[last] = info.calls !== calls; };
      pass(l, flat, camera, f => { done(); if (s.dirty[f]) { const b = side(l, f); copy(s.keep[f], b, n, part); r.state.bindFramebuffer(gl.FRAMEBUFFER, b); r.state.setScissorTest(to.scissorTest); } last = f; calls = info.calls; }); done(); to.scissorTest = false; s.turn = turn;
    }
    flat.children = []; map.needsUpdate = false;
  };
  let asked = 0;
  return {
    get asked() { return asked; },   // goes up whenever something in the room changed
    // meshes: those whose shape changed only inside their shader, which cannot be seen from here
    changed(meshes) { for (const m of meshes || []) { nudged.add(m); stirred = true; } asked++; map.needsUpdate = true; },
    // Draw every map from the whole room next time
    redo() { for (const s of stores.values()) s.view = []; calm = []; asked++; map.needsUpdate = true; },
  };
}
