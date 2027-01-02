// 預先編譯：把每種材質的著色器在用到之前就交給顯示卡，畫面才不會停頓
import * as T from 'three';
// A shader that goes while the browser is still waiting to hear that it is ready is an error (glGetProgramiv: Program object expected), even if nobody here ever asks after it.
// The browser hears about them in turn, so one that has been drawn with for a while may still be waiting behind others: a drop of water that dries up while the lamps' shaders are on the way. So whatever three throws away is only deleted once it is ready
export function keepUntilReady(r) {
  if (!r.extensions.has('KHR_parallel_shader_compile')) return; const gl = r.getContext(), own = WebGL2RenderingContext.prototype, DONE = 0x91B1, left = new Set(); let timer = 0;
  const gone = p => gl.getProgramParameter(p, DONE) !== false && (own.deleteProgram.call(gl, p), true), sweep = () => { for (const p of left) if (gone(p)) left.delete(p); timer = left.size ? setTimeout(sweep, 50) : 0; };
  gl.deleteProgram = p => { if (!p || left.has(p) || gone(p)) return; left.add(p); timer ||= setTimeout(sweep, 50); };
}
export function createPrecompile({ scene, camera, r, contact, ceil, desk, pm }) {
  // Every material needs its own shader for each set of lamps that is on and for each kind of picture it is drawn into. Drawing compiles only what is in view at that moment, so the rest would stall the first look at it.
  // Go through all of them in idle time instead, seen or not, starting with the lighting of right now. Things that are only made later have no mesh in the room yet: their module puts one sample of each into spares
  const spares = new T.Group(), probe = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType }), looks = [[true, contact?.target || null], [false, probe], ...(contact ? [] : [[true, probe]])]; // the room itself, the room without reflections (to make the reflections) and, where the room goes straight to the screen, the room as the water in a glass sees it
  const kind = m => [...[m.material].flat().map(k => k.uuid), m.type, !!m.instanceColor, ...Object.entries(m.geometry.attributes).map(([k, a]) => k + a.itemSize), ...Object.keys(m.geometry.morphAttributes)].join(); // meshes of one kind share their shaders
  // 還在編的時候問它好了沒，接著就刪掉，瀏覽器會報錯（例如剛好收走的紙片、乾掉的水漬）；所以等的時候先留住，之後同樣的材質可以直接用
  const ready = new WeakSet(), check = async (nap, budget = () => 4, some) => {
    let t = 0; const held = [...some || r.info.programs]; for (const p of held) p.usedTimes++;
    while (!held.every(p => p.isReady())) await new Promise(k => setTimeout(k, 50));
    for (const p of held) if (!ready.has(p)) { ready.add(p); if (performance.now() - t > budget()) { await nap(); t = performance.now(); } p.getUniforms(); } // 第一次用到時的檢查也先做
    for (const p of held) p.usedTimes--;
  };
  // One set of lamps (c: ceiling, d: desk) handed over a little at a time, for every kind of mesh in the room and in both looks; ends when all of it can be drawn without waiting
  const sets = new Map(), done = new Set(), asked = new Map(), name = (c, d) => `${+c}${+d}`, casts = () => {
    // The lamps' shadows have shaders of their own, one for everything (whichever surface comes first decides which) and one for each kind of leaf that bends, and three makes them when the first lamp goes on. Shadows show the far side of a surface
    const shade = [T.BackSide, T.DoubleSide].map(side => new T.Mesh(new T.BoxGeometry(), new T.MeshDistanceMaterial({ side })));
    scene.traverse(m => { const s = m.customDistanceMaterial; if (s) { const { side, shadowSide, map, alphaMap, alphaTest } = m.material; Object.assign(s, { side: shadowSide ?? [T.BackSide, T.FrontSide, T.DoubleSide][side], map, alphaMap, alphaTest }); shade.push(new T.Mesh(m.geometry, s)); } }); return shade;
  }; let shade = null;
  // Compiling a material makes three draw with that program from then on. One that ignores the lamps is not looked up again when they change, so the next frame would draw with a program that is not ready, and wait for it: give it back the one it had
  const QUEUE = 6, put = (m, used) => {
    const all = [m.material].flat().map(k => r.properties.get(k)), had = all.map(k => k.currentProgram); r.compile(m, camera, scene);
    all.forEach((k, i) => { for (const p of k.programs?.values() || []) used.add(p); /* all of them: a see-through surface has one for its back as well, and only the last is current */ if (had[i] && !k.needsLights) { k.currentProgram = had[i]; k.uniformsList = null; } });
  };
  const cover = async (c, d, nap, budget) => {
    shade ||= casts(); const id = name(c, d), used = sets.get(id) || sets.set(id, new Set()).get(id), kinds = new Map(); for (const o of [scene, spares]) o.traverse(m => { if ((m.isMesh || m.isSprite) && m.layers.test(camera.layers)) kinds.set(kind(m), m); }); const seen = [...kinds.values()];
    // Whatever wears a shader may be gone before it is ready (a drop of water that dries up), and its program with it. Asking after a program that is gone is an error and never gets a yes, so each is kept until the end, as in check
    const held = new Set(), prune = () => { for (const p of used) if (!p.usedTimes) used.delete(p); }, hold = () => { for (const p of used) if (!held.has(p)) { held.add(p); p.usedTimes++; } }; prune(); hold(); try {
    // three draws the shadows before it counts the lamps, so the first ones of a lamp that comes on still use the shaders for the lamps of the frame before: those too
    for (const [env, to, list, c1 = c, d1 = d] of [...looks.map(([env, to]) => [env, to, env ? seen : [...shade, ...seen]]), [false, probe, shade, ceil.visible, desk.visible]]) for (let i = 0; i < list.length;) {
      await nap(); const was = [ceil.visible, desk.visible, scene.environment, r.getRenderTarget()], t = performance.now(), had = r.info.programs.length;
      ceil.visible = c1; desk.visible = d1; if (!env) scene.environment = null; r.setRenderTarget(to);
      while (i < list.length && performance.now() - t < budget()) { const m = list[i++]; if (m.parent || shade.includes(m)) put(m, used); }
      for (const p of r.info.programs.slice(had)) used.add(p);
      [ceil.visible, desk.visible, scene.environment] = was; r.setRenderTarget(was[3]);
      hold(); while ([...used].filter(p => !p.isReady()).length > QUEUE) await nap(); // asking the graphics card anything waits for all it has been given so far, so never give it much at once
    }
    await check(nap, budget, used); } finally { for (const p of held) p.usedTimes--; prune(); }
    done.add(id);
  };
  // Someone wants a set of lamps that is not ready yet: do it now, ahead of the rest
  const frame = () => new Promise(k => requestAnimationFrame(k)), ahead = { ready: (c, d) => done.has(name(c, d)), shown: (c, d) => done.add(name(c, d)), hurry: (c, d) => { const id = name(c, d); if (!asked.has(id)) asked.set(id, cover(c, d, frame, () => 6).catch(() => {}).finally(() => { done.add(id); })); return asked.get(id); } };
  const warmLights = async nap => {
    let budget = 4; const idle = async () => { const t = performance.now(); await nap(); budget = Math.max(4, (performance.now() - t) / 8); }; // 每段最多佔一格的八分之一，快的機器 4 毫秒
    const now = [ceil.visible, desk.visible], far = c => (c[0] !== now[0]) + (c[1] !== now[1]);
    for (const [c, d] of [[true, false], [false, true], [true, true], [false, false]].sort((a, b) => (far(a) || 3) - (far(b) || 3))) { // one lamp away first; the present light last, as most of it is on screen already
      await cover(c, d, idle, () => budget);
    }
  };
  // 第一次畫房間要等顯示卡把每種材質的程式編好，手邊又沒有別的事可做，只能乾等。趁還在擺東西先交出去，瀏覽器會在背景編。畫面用的還是同一批程式
  const prime = s => {
    if (!r.extensions.has('KHR_parallel_shader_compile')) return; const was = [ceil.visible, desk.visible, scene.environment, r.getRenderTarget()], probe = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType }), blank = pm.fromScene(new T.Scene(), .02, .05, 200);
    ceil.visible = !!s?.ceiling; desk.visible = !!s?.lamp; for (const [env, to] of [[null, probe], [blank.texture, contact?.target || null]]) { scene.environment = env; r.setRenderTarget(to); r.compile(scene, camera); } // 沒有 env：算環境反射；有 env：畫房間
    [ceil.visible, desk.visible, scene.environment] = was; r.setRenderTarget(was[3]); blank.dispose(); probe.dispose();
  };
  return { spares, warmLights, check, prime, ahead };
}
