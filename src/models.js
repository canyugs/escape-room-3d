// 載入模型並擺到房間裡：牆和地板、光照圖、每一樣傢俱和小東西
import * as T from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bowlingBall } from './bowling.js'; import { createOutside } from './outside.js'; import { standIn } from './stand-in.js'; import { shareMaterials } from './share.js'; import { needsShared, unpack } from './unpack.js';
const base = import.meta.env.BASE_URL + 'models/';
// weights：光照圖三個顏色各多亮，由 lights 那邊隨時改（room-light.js）
export async function loadModels(scene, config, low, weights) {
  let shared = null;
  const boot = window.roomLoad, loader = new GLTFLoader(), json = f => boot.get(base + f).then(b => JSON.parse(new TextDecoder().decode(b))), glb = async f => {
    const z = await boot.get(base + f), pool = needsShared(z) ? await (shared ||= boot.get(base + 'shared.bin')) : null;
    await boot.breathe();
    const b = unpack(z, pool);
    const g = await loader.parseAsync(b, '');
    boot.parsed();
    return g;
  };   // 檔案由 boot.js 下載，下載不到會停在讀取條等重試
  const [room, lmi, man] = await Promise.all([glb('room.glb'), json('lightmap.json'), json('props/manifest.json')]);
  const have = new Set((man?.models || []).map(o => o.name)), missing = [];
  const lmTex = lmi?.intensity && await boot.get(base + 'lightmap.webp').then(async b => { const u = URL.createObjectURL(new Blob([b], { type: 'image/webp' })); try { return await new T.TextureLoader().loadAsync(u); } finally { URL.revokeObjectURL(u); } }); if (lmTex) { lmTex.flipY = false; lmTex.channel = 1; }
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
  shareMaterials(scene);
  const [city, terrace] = await Promise.all(['outside', 'balcony'].map(async n => have.has(n) && (await glb(`props/${n}.glb`)).scene)), outside = createOutside(scene, city, terrace);
  return { props, missing, lmi, pinSrc, outside };
}
