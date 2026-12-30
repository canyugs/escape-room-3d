// 預先編譯：把每種材質的著色器在用到之前就交給顯示卡，畫面才不會停頓
import * as T from 'three';
export function createPrecompile({ scene, camera, r, contact, ceil, desk, pm }) {
  // Every material needs its own shader for each set of lamps that is on and for each kind of picture it is drawn into. Drawing compiles only what is in view at that moment, so the rest would stall the first look at it.
  // Go through all of them in idle time instead, seen or not, starting with the lighting of right now. Things that are only made later have no mesh in the room yet: their module puts one sample of each into spares
  const spares = new T.Group(), probe = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType }), looks = [[true, contact?.target || null], [false, probe], ...(contact ? [] : [[true, probe]])]; // the room itself, the room without reflections (to make the reflections) and, where the room goes straight to the screen, the room as the water in a glass sees it
  const kind = m => [...[m.material].flat().map(k => k.uuid), m.type, !!m.instanceColor, ...Object.entries(m.geometry.attributes).map(([k, a]) => k + a.itemSize), ...Object.keys(m.geometry.morphAttributes)].join(); // meshes of one kind share their shaders
  const warmLights = async nap => {
    let budget = 4; const idle = async () => { const t = performance.now(); await nap(); budget = Math.max(4, (performance.now() - t) / 8); }; // 每段最多佔一格的八分之一，快的機器 4 毫秒
    const now = [ceil.visible, desk.visible], far = c => (c[0] !== now[0]) + (c[1] !== now[1]), ready = new Set();
    // The lamps' shadows have shaders of their own, one for everything (whichever surface comes first decides which) and one for each kind of leaf that bends, and three makes them when the first lamp goes on. Shadows show the far side of a surface
    const shade = new T.Group().add(...[T.BackSide, T.DoubleSide].map(side => new T.Mesh(new T.BoxGeometry(), new T.MeshDistanceMaterial({ side }))));
    scene.traverse(m => { const s = m.customDistanceMaterial; if (s) { const { side, shadowSide, map, alphaMap, alphaTest } = m.material; Object.assign(s, { side: shadowSide ?? [T.BackSide, T.FrontSide, T.DoubleSide][side], map, alphaMap, alphaTest }); shade.add(new T.Mesh(m.geometry, s)); } });
    for (const [c, d] of [[true, false], [false, true], [true, true], [false, false]].sort((a, b) => (far(a) || 3) - (far(b) || 3))) { // one lamp away first; the present light last, as most of it is on screen already
      const kinds = new Map(); for (const o of [scene, spares]) o.traverse(m => { if ((m.isMesh || m.isSprite) && m.layers.test(camera.layers)) kinds.set(kind(m), m); }); const seen = [...kinds.values()];
      for (const [env, to] of looks) for (let i = 0, list = env ? seen : [...seen, ...shade.children]; i < list.length;) {
        await idle(); const was = [ceil.visible, desk.visible, scene.environment, r.getRenderTarget()], t = performance.now();
        ceil.visible = c; desk.visible = d; if (!env) scene.environment = null; r.setRenderTarget(to);
        while (i < list.length && performance.now() - t < budget) { const m = list[i++]; if (m.parent) r.compile(m, camera, scene); }
        [ceil.visible, desk.visible, scene.environment] = was; r.setRenderTarget(was[3]);
      }
      // 還在編的時候問它好了沒，接著就刪掉，瀏覽器會報錯（例如剛好收走的紙片、乾掉的水漬）；所以等的時候先留住，之後同樣的材質可以直接用
      let t = 0; const held = [...r.info.programs]; for (const p of held) p.usedTimes++;
      while (!held.every(p => p.isReady())) await new Promise(k => setTimeout(k, 50));
      for (const p of held) if (!ready.has(p)) { ready.add(p); if (performance.now() - t > budget) { await idle(); t = performance.now(); } p.getUniforms(); } // 第一次用到時的檢查也先做
      for (const p of held) p.usedTimes--;
    }
  };
  // 第一次畫房間要等顯示卡把每種材質的程式編好，手邊又沒有別的事可做，只能乾等。趁還在擺東西先交出去，瀏覽器會在背景編。畫面用的還是同一批程式
  const prime = s => {
    if (!r.extensions.has('KHR_parallel_shader_compile')) return; const was = [ceil.visible, desk.visible, scene.environment, r.getRenderTarget()], probe = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType }), blank = pm.fromScene(new T.Scene(), .02, .05, 200);
    ceil.visible = !!s?.ceiling; desk.visible = !!s?.lamp; for (const [env, to] of [[null, probe], [blank.texture, contact?.target || null]]) { scene.environment = env; r.setRenderTarget(to); r.compile(scene, camera); } // 沒有 env：算環境反射；有 env：畫房間
    [ceil.visible, desk.visible, scene.environment] = was; r.setRenderTarget(was[3]); blank.dispose(); probe.dispose();
  };
  return { spares, warmLights, prime };
}
