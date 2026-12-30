// 畫面：載入房間與傢俱、燈光、日夜、後製。互動寫在 src/interact/。
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createContact } from './contact.js';
import { createCloseup } from './closeup.js';
import { createShadows } from './shadows.js';
import { createOutside } from './outside.js';
import { bowlingBall } from './bowling.js';
import { needsShared, unpack } from './unpack.js';
const base = import.meta.env.BASE_URL + 'models/', C = (r, g, b) => new T.Vector3(r, g, b);
// 模型還沒到時的替身：名稱與零件都照 MODULES.md
export function standIn(name, [w, d, h]) {
  const g = new T.Group(), m = new T.MeshStandardMaterial({ color: '#a39a8c', roughness: .7 }), add = (n, s, p, par = g) => { const o = new T.Mesh(new T.BoxGeometry(...s), m); o.name = n; o.position.set(...p); par.add(o); return o; }, node = (n, p, ry = 0) => { const o = new T.Object3D(); o.name = n; o.position.set(...p); o.rotation.y = ry; g.add(o); return o; };
  const screen = (n, y, z) => { const o = new T.Mesh(new T.PlaneGeometry(w * .95, w * .95 * 9 / 16), new T.MeshStandardMaterial()); const uv = o.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); o.name = n; o.position.set(0, y, z); g.add(o); }; g.name = name; g.userData.standIn = true;
  if (name === 'desk') { add('', [w, .03, d], [0, h - .015, 0]); add('', [.03, h, d], [-w / 2 + .015, h / 2, 0]); add('', [.03, h, d], [w / 2 - .015, h / 2, 0]); [1, 2, 3].forEach(i => { const p = node('desk__drawer_' + i, [.45, h - .02 - i * .15, d / 2]); add('', [.4, .13, .02], [0, 0, 0], p); add('', [.38, .01, .5], [0, -.06, -.26], p); }); }
  else if (name === 'cabinet') { add('', [w, .03, d], [0, h - .015, 0]); add('', [w, .03, d], [0, .03, 0]); add('', [w, h, .02], [0, h / 2, -d / 2]); [-1, 1].forEach(s => add('', [w / 2, h - .06, .02], [-s * w / 4, 0, 0], node('cabinet__door_' + (s < 0 ? 'l' : 'r'), [s * w / 2, h / 2, d / 2]))); }
  else if (name === 'bookshelf') { [-1, 1].forEach(s => add('', [.02, h, d], [s * w / 2, h / 2, 0])); add('', [w, h, .01], [0, h / 2, -d / 2]); for (let i = 0; i < 6; i++) { add('', [w, .02, d], [0, .05 + i * .345, 0]); node('bookshelf__surface_' + (i + 1), [0, .06 + i * .345, 0]); } }
  else if (name === 'chair') { const s = node('chair__seat', [0, 0, 0]); add('', [w, .08, d], [0, .44, 0], s); add('', [w, .5, .06], [0, .75, -d / 2], s); node('chair__sit', [0, 1.15, 0], Math.PI); }
  else { add('', [w, h, d], [0, h / 2, 0]); if (name === 'bed') node('bed__sit', [-.45, 1.1, .3], Math.PI * .8); if (name === 'computer' || name === 'tv') screen(name + '__screen', h - w * .3, d / 2 + .002); if (/lamp|ceil/.test(name)) { const b = add(name + '__bulb', [.06, .06, .06], [0, name[0] === 'c' ? -.03 : h, 0]); b.material = new T.MeshStandardMaterial({ color: '#fff' }); } if (name === 'wall_switch') add('wall_switch__rocker', [.03, .05, .01], [0, h / 2, d / 2]); }
  return g;
}
export async function createWorld(host, config, quality) {
  const low = quality === 'low', r = new T.WebGLRenderer({ antialias: low, powerPreference: 'high-performance' }), scene = new T.Scene(), camera = new T.PerspectiveCamera(66, 1, .02, 200); scene.add(camera); host.prepend(r.domElement);
  r.toneMapping = T.AgXToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false; const shadows = createShadows(r, scene);
  let shared = null; const boot = window.roomLoad, loader = new GLTFLoader(), json = f => boot.get(base + f).then(b => JSON.parse(new TextDecoder().decode(b))), glb = async f => { const z = await boot.get(base + f), pool = needsShared(z) ? await (shared ||= boot.get(base + 'shared.bin')) : null; await boot.breathe(); const b = unpack(z, pool); const g = await loader.parseAsync(b, ''); boot.parsed(); return g; };   // 檔案由 boot.js 下載，下載不到會停在讀取條等重試
  const [room, lmi, man] = await Promise.all([glb('room.glb'), json('lightmap.json'), json('props/manifest.json')]);
  const have = new Set((man?.models || []).map(o => o.name)), missing = [];
  const flat = lmi?.intensity ? null : new T.HemisphereLight('#fff6ea', '#b89f86', 1); if (flat) scene.add(flat);   // 還沒烘光照圖（export:fast）時的替代環境光
  const lmTex = lmi?.intensity && await boot.get(base + 'lightmap.webp').then(async b => { const u = URL.createObjectURL(new Blob([b], { type: 'image/webp' })); try { return await new T.TextureLoader().loadAsync(u); } finally { URL.revokeObjectURL(u); } }); if (lmTex) { lmTex.flipY = false; lmTex.channel = 1; }
  const weights = { value: [C(0, 0, 0), C(0, 0, 0), C(0, 0, 0)] };
  const prep = root => root.traverse(o => { if (!o.isMesh) return; const glass = /glass/.test(o.name); o.castShadow = !glass && !/bulb|diffuser/.test(o.name); o.receiveShadow = true; o.material = o.material.clone(); if (o.material.map) o.material.map.anisotropy = low ? 2 : 8; });
  scene.add(room.scene); prep(room.scene); room.scene.traverse(o => { if (!o.isMesh || !lmTex || !o.geometry.attributes.uv1 || !(o.userData.baked || o.parent.userData.baked)) return; const m = o.material; o.userData.lit = true; m.lightMap = lmTex;
    m.onBeforeCompile = s => { s.uniforms.uW = weights; s.fragmentShader = 'uniform vec3 uW[3];\n' + s.fragmentShader.replace('#include <lights_fragment_maps>', T.ShaderChunk.lights_fragment_maps.replace(/lightMapTexel\.rgb \* lightMapIntensity/, '(lightMapTexel.r*lightMapTexel.r*uW[0]+lightMapTexel.g*lightMapTexel.g*uW[1]+lightMapTexel.b*lightMapTexel.b*uW[2])')); }; });
  const load = async (name, size) => { let o; if (have.has(name)) try { const g = (await glb(`props/${name}.glb`)).scene; o = g; g.name = name + '_root'; } catch { /* 用替身 */ } if (!o && name === 'bowling_ball') o = bowlingBall(); if (!o) { missing.push(name); o = standIn(name, size); } prep(o); o.userData.prop = name; scene.add(o); return o; };
  const place = cfg => {   // on：貼齊傢俱的 __surface_；in：放進抽屜（pos 是相對抽屜中央）
    scene.updateMatrixWorld(true); for (const c of cfg.objects) { const o = props[c.name]; if (c.on) { const ys = []; props[c.on].traverse(s => /__surface_/.test(s.name) && ys.push(s.getWorldPosition(new T.Vector3()).y)); if (ys.length) o.position.y = ys.sort((a, b) => Math.abs(a - c.pos[1]) - Math.abs(b - c.pos[1]))[0] + (c.loose ? .06 : .0005); }
      if (c.in) { const d = scene.getObjectByName(c.in); if (!d) continue; const b = new T.Box3().setFromObject(d), m = b.getCenter(new T.Vector3()); d.worldToLocal(m); d.add(o); o.position.set(m.x + c.pos[0] * .6, m.y + .02, m.z + c.pos[2]); } } };
  const props = {}; await Promise.all(config.objects.map(async c => { const o = props[c.name] = await load(c.name, c.size); o.position.set(...c.pos); o.rotation.y = c.rot * Math.PI / 180; })); place(config);
  const pinSrc = have.has('push_pin') ? (await glb('props/push_pin.glb')).scene : new T.Mesh(new T.SphereGeometry(.006), new T.MeshStandardMaterial({ color: '#c33' })); prep(pinSrc);
  const pad = i => String(i + 1).padStart(2, '0'), names = (p, c) => [...Array(c.count)].map((_, i) => p + pad(i)); await Promise.all([...names('book_', config.books).map(async n => props[n] = await load(n, config.books.size)), ...names('wood_block_', config.blocks).map(async n => props[n] = await load(n, config.blocks.size))]);
  const get = n => scene.getObjectByName(n), at = n => { scene.updateMatrixWorld(true); const b = get(n); return b ? new T.Box3().setFromObject(b).getCenter(new T.Vector3()) : new T.Vector3(0, 2, 0); };
  const outside = createOutside(scene, have.has('outside') && (await glb('props/outside.glb')).scene);
  for (const [w, h, d, x, y, z] of [[5, .1, 4.7, 0, 2.6, .1], [.1, 3.2, 4.7, -2.1, 1.1, .1], [.1, 3.2, 4.7, 2.1, 1.1, .1], [1.14, 2.9, .05, -1.63, 1.2, -2.32], [1.74, 2.9, .05, 1.33, 1.2, -2.32], [1.52, .99, .05, -.3, .395, -2.32], [1.52, .44, .05, -.3, 2.43, -2.32]]) { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: '#000' })); m.position.set(x, y, z); m.castShadow = true; scene.add(m); }   // 屋外遮板（窗牆那面留窗洞）：陽光才不會從接縫漏進來
  { const b = get('ceiling_light__bulb'); if (b?.geometry) { b.geometry = b.geometry.clone(); b.geometry.computeVertexNormals(); b.material.roughness = .8; b.position.y -= .009; b.material.side = T.DoubleSide; } }
  const lamp = (p, cd, col, size) => { const l = new T.PointLight(col, cd, 0, 2); l.position.copy(p); l.castShadow = true; l.shadow.mapSize.setScalar(size); l.shadow.bias = -.003; l.shadow.normalBias = .02; l.shadow.radius = 5; l.userData.cd = cd; scene.add(l); return l; };
  const ceil = lamp(at('ceiling_light__bulb').setY(2.32), 6, '#ffe2bd', low ? 512 : 1024), desk = lamp(at('desk_lamp__bulb'), 1.3, '#ffc98f', 512), tv = new T.PointLight('#a8c4ff', 0, 5, 2); tv.position.set(.95, .95, 1.55); scene.add(tv);
  // 燈罩離燈泡只有四到六公分，陰影相機預設從半公尺外才開始算，燈罩等於不存在，光會穿過去照亮後面的牆。近端縮短幾倍，bias 就要跟著縮幾倍，否則遠處會漏光
  desk.shadow.bias *= .02 / desk.shadow.camera.near; desk.shadow.camera.near = .02; desk.shadow.camera.updateProjectionMatrix();
  // 光源算成一個點，貼近的燈罩內側會亮到跟燈泡分不開；燈泡有大小，所以對檯燈自己最近只算到 16 公分（桌面、牆都比這遠，不受影響）
  props.desk_lamp.traverse(o => { if (o.isMesh && !/bulb/.test(o.name)) o.material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_pars_begin>', T.ShaderChunk.lights_pars_begin.replace('getDistanceAttenuation( lightDistance, pointLight.distance', 'getDistanceAttenuation( max( lightDistance, .16 ), pointLight.distance')); }; });
  const sun = new T.DirectionalLight('#fff', 3); sun.position.set(3.5, 7.2, -7); sun.target.position.set(0, 1.2, 0); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 4, far: 15 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .02; sun.shadow.radius = 3; scene.add(sun, sun.target);
  const pm = new T.PMREMGenerator(r); let env, exposure = 1, target = 1; const L = { night: false, ceiling: false, lamp: false, curtain: 1, tv: 0 }, glow = (n, on, col, power = 3) => { const root = get(n); root?.traverse(b => { if (b.isMesh) { b.material.emissive.set(on ? col : '#000'); b.material.emissiveIntensity = power; } }); };
  // 烘好的檯燈光只對檯燈原本的位置是對的：它被搬走（away 0..1）就淡掉，換成一點均勻的暖光
  let away = 0; const bounce = I => { const W = weights.value; W[1].set(1, .86, .68).multiplyScalar(I[1] * L.ceiling * 1.6).addScaledVector(C(1, .74, .47), I[1] * L.lamp * away * .22); W[2].set(1, .74, .47).multiplyScalar(I[2] * L.lamp * 2 * (1 - away)); };
  function light(ch = {}) {
    Object.assign(L, ch); const I = lmi?.intensity || [0, 0, 0], d = L.night ? .014 : .1 + .9 * L.curtain, W = weights.value;
    if (flat) flat.intensity = L.night ? .05 + .7 * L.ceiling + .12 * L.lamp : .3 + .6 * L.curtain + .3 * L.ceiling;
    W[0].set(1, .975, .94).multiplyScalar(I[0] * d * 3); if (L.night) W[0].multiply(C(.6, .8, 1.3)); bounce(I);
    sun.color.set(L.night ? '#8fb0ff' : '#fff0d8'); sun.intensity = L.night ? .06 : 6; ceil.visible = L.ceiling; desk.visible = L.lamp; ceil.intensity = 6; glow('ceiling_light__bulb', L.ceiling, '#ffe6c4'); { const b = get('ceiling_light__bulb'); if (b?.material && !L.ceiling) { b.material.emissive.set('#fff3df'); b.material.emissiveIntensity = L.night ? .004 : .16 * L.curtain + .02; } } glow('ceiling_light__diffuser', L.ceiling, '#ffe6c4'); glow('desk_lamp__bulb', L.lamp, '#ffd7a0', 12);
    target = !L.night ? 2.8 - 1.2 * L.ceiling - .2 * L.lamp + .9 * (1 - L.curtain) : L.ceiling ? 1.45 : L.lamp ? 2.7 : 5; r.shadowMap.needsUpdate = true;
    camera.visible = false; const old = env; scene.environment = null; outside.set(L.night, L.night ? .45 : 1.75); env = pm.fromScene(scene, .02, .05, 200, { position: C(0, 1.3, .2) }); outside.set(L.night, L.night ? (L.ceiling ? .55 : .5) : .7); scene.environment = env.texture; old?.dispose(); camera.visible = true;
    scene.traverse(o => { if (o.isMesh && /^window_glass/.test(o.name)) o.material.color.setScalar(L.night ? .04 : .3); if (o.isMesh && o.material.isMeshStandardMaterial) o.material.envMapIntensity = /glass/.test(o.name) ? (L.night ? .12 : .5) : o.userData.lit ? .25 : 1; });
  }
  const contact = low ? null : createContact(r, scene, camera), closeup = createCloseup(r, () => resize());
  const resize = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.fov = w < h ? 78 : 64; camera.updateProjectionMatrix(); const p = Math.min(devicePixelRatio, closeup.on ? 2 : low ? 1.25 : 1.5); r.setPixelRatio(p); r.setSize(w, h); if (!closeup.on) contact?.setSize(Math.round(w * p), Math.round(h * p)); closeup.setSize(r.domElement.width, r.domElement.height); }; addEventListener('resize', resize); resize();
  const draw = () => { r.toneMappingExposure = exposure; contact ? contact.render() : r.render(scene, camera); };
  // Every material needs its own shader for each set of lamps that is on and for each kind of picture it is drawn into. Drawing compiles only what is in view at that moment, so the rest would stall the first look at it.
  // Go through all of them in idle time instead, seen or not, starting with the lighting of right now. Things that are only made later have no mesh in the room yet: their module puts one sample of each into spares
  const spares = new T.Group(), probe = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType }), looks = [[true, contact?.target || null], [false, probe], ...(contact ? [] : [[true, probe]])]; // the room itself, the room without reflections (to make the reflections) and, where the room goes straight to the screen, the room as the water in a glass sees it
  const kind = m => [...[m.material].flat().map(k => k.uuid), m.type, !!m.instanceColor, ...Object.entries(m.geometry.attributes).map(([k, a]) => k + a.itemSize), ...Object.keys(m.geometry.morphAttributes)].join(); // meshes of one kind share their shaders
  const warmLights = async nap => {
    let budget = 4; const idle = async () => { const t = performance.now(); await nap(); budget = Math.max(4, (performance.now() - t) / 8); }; // 每段最多佔一格的八分之一，快的機器 4 毫秒
    const now = [ceil.visible, desk.visible], far = c => (c[0] !== now[0]) + (c[1] !== now[1]), ready = new Set();
    // The lamps' shadows have shaders of their own, one for everything (whichever surface comes first decides which) and one for each kind of leaf that bends, and three makes them when the first lamp goes on. Shadows show the far side of a surface
    const shade = new T.Group().add(...[T.BackSide, T.DoubleSide].map(side => new T.Mesh(new T.BoxGeometry(), new T.MeshDistanceMaterial({ side })))); scene.traverse(m => { const s = m.customDistanceMaterial; if (s) { const { side, shadowSide, map, alphaMap, alphaTest } = m.material; Object.assign(s, { side: shadowSide ?? [T.BackSide, T.FrontSide, T.DoubleSide][side], map, alphaMap, alphaTest }); shade.add(new T.Mesh(m.geometry, s)); } });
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
  const api = { dim: 1, closeup, prime, spares, warmLights, pin: () => pinSrc.clone(), T, scene, camera, renderer: r, props, get, light, L, tv, desk, lampAway(k) { if (Math.abs(k - away) > .004 || k !== away && !(k % 1)) { away = k; bounce(lmi?.intensity || [0, 0, 0]); } }, missing, shadows: shadows.changed, redoShadows: shadows.redo, instant() { exposure = target; }, render(dt) { exposure += (target * api.dim - exposure) * Math.min(1, dt * 2.5); r.info.autoReset = false; r.info.reset(); closeup.render(dt, draw); } }; return api;
}
