// 畫面：載入房間與傢俱、燈光、天色、後製。互動寫在 src/interact/。
import * as T from 'three';
import { createContact } from './contact.js';
import { createCloseup } from './closeup.js';
import { createShadows } from './shadows.js';
import { loadModels } from './models.js';
import { createLight } from './room-light.js';
import { createPrecompile, keepUntilReady } from './precompile.js';
import { createPixels } from './pixels.js';
export async function createWorld(host, config, quality) {
  const low = quality === 'low', r = new T.WebGLRenderer({ antialias: low, powerPreference: 'high-performance' }), scene = new T.Scene(), camera = new T.PerspectiveCamera(66, 1, .02, 200); scene.add(camera); host.prepend(r.domElement); keepUntilReady(r);
  r.toneMapping = T.AgXToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false; const shadows = createShadows(r, scene);
  // Drawing with another shader than the last thing sends the graphics card every lamp again, so things that share a shader are drawn one after another.
  // Where two surfaces are equally far away the last one drawn is seen, so the order must not change from picture to picture: it goes by the first shader a material ever got, not by the one it has now, which depends on what was drawn before
  const first = Symbol('first'), shader = m => m[first] ??= r.properties.get(m).programs?.values().next().value?.id ?? -1;   // settled the first time it is asked, even if it has none yet
  r.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || (a.material === b.material ? a.materialVariant - b.materialVariant || a.z - b.z || a.id - b.id : shader(a.material) - shader(b.material) || a.material.id - b.material.id));
  const weights = { value: [0, 0, 0].map(() => new T.Vector3()) }, { props, missing, lmi, pinSrc, outside } = await loadModels(scene, config, low, weights), get = n => scene.getObjectByName(n);
  const lights = createLight({ scene, camera, r, low, props, lmi, outside, weights, get }), { L, light, sky, made, tv, desk, lampAway, instant, follow } = lights;
  const contact = low ? null : createContact(r, scene, camera), closeup = createCloseup(r, () => resize()), pixels = createPixels(r, low, () => { if (!closeup.on) resize(true); });
  const resize = part => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.fov = w < h ? 78 : 64; camera.updateProjectionMatrix(); let p = Math.min(devicePixelRatio, closeup.on ? 2 : low ? 1.25 : 1.5); if (!closeup.on) { pixels.size(w * p, h * p); p *= pixels.ratio; } r.setPixelRatio(p); r.setSize(w, h); if (!closeup.on) contact?.setSize(Math.round(w * p), Math.round(h * p)); if (part !== true && (closeup.on || pixels.ratio === 1)) closeup.setSize(r.domElement.width, r.domElement.height); };
  addEventListener('resize', () => resize());
  resize();
  const draw = () => { r.toneMappingExposure = lights.exposure; contact ? contact.render() : r.render(scene, camera); };
  const { spares, warmLights, check, prime, ahead } = createPrecompile({ scene, camera, r, contact, ceil: lights.ceil, desk, pm: lights.pm }); lights.prepare(ahead);
  const api = { dim: 1, closeup, pixels, prime, spares, warmLights, check, pin: () => pinSrc.clone(), T, scene, camera, renderer: r, props, get, light, sky, made, L, get busy() { return lights.busy; }, tv, desk, lampAway, missing, get stirred() { return shadows.asked; }, shadows: shadows.changed, redoShadows: shadows.redo, instant, render(dt) { follow(dt, api.dim); r.info.autoReset = false; r.info.reset(); lights.step(); pixels.draw(() => closeup.render(dt, draw), closeup.on || closeup.k > 0); } };
  return api;
}
