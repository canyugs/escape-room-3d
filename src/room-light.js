// 燈光：太陽、吸頂燈、檯燈、電視的光，天色與窗簾，還有鏡頭要調多亮
import * as T from 'three';
const C = (r, g, b) => new T.Vector3(r, g, b);
// A light that is off, in shadow or behind the surface adds nothing, so skip the work for it: three.js does all of it for every light on every pixel. (A clear coat has its own normal, so it still gets everything.)
T.ShaderChunk.lights_fragment_begin = `#ifdef USE_CLEARCOAT
#define FACES true
#else
#define FACES ( dot( geometryNormal, directLight.direction ) > 0. )
#endif
` + T.ShaderChunk.lights_fragment_begin.replace(/directLight\.visible && receiveShadow/g, '$& && FACES').replace(/\tRE_Direct\(/g, '\tif ( FACES && directLight.color != vec3( 0. ) ) RE_Direct(');
export function createLight({ scene, camera, r, low, props, lmi, outside, weights, get }) {
  const flat = lmi?.intensity ? null : new T.HemisphereLight('#fff6ea', '#b89f86', 1); if (flat) scene.add(flat);   // 還沒烘光照圖（export:fast）時的替代環境光
  const at = n => { scene.updateMatrixWorld(true); const b = get(n); return b ? new T.Box3().setFromObject(b).getCenter(new T.Vector3()) : new T.Vector3(0, 2, 0); };
  for (const [w, h, d, x, y, z] of [[5, .1, 4.7, 0, 2.6, .1], [.1, 3.2, 4.7, -2.1, 1.1, .1], [.1, 3.2, 4.7, 2.1, 1.1, .1], [1.14, 2.9, .05, -1.63, 1.2, -2.32], [1.74, 2.9, .05, 1.33, 1.2, -2.32], [1.52, .3, .05, -.3, -.18, -2.32], [1.52, .44, .05, -.3, 2.43, -2.32]]) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: '#000' }));
    m.position.set(x, y, z);
    m.castShadow = true;
    scene.add(m);
  }   // 屋外遮板（窗牆那面留窗洞）：陽光才不會從接縫漏進來
  { const b = get('ceiling_light__bulb'); if (b?.geometry) { b.geometry = b.geometry.clone(); b.geometry.computeVertexNormals(); b.material.roughness = .8; b.position.y -= .009; b.material.side = T.DoubleSide; } }
  const lamp = (p, cd, col, size) => { const l = new T.PointLight(col, cd, 0, 2); l.position.copy(p); l.castShadow = true; l.shadow.mapSize.setScalar(size); l.shadow.bias = -.003; l.shadow.normalBias = .02; l.shadow.radius = 5; l.userData.cd = cd; scene.add(l); return l; };
  const ceil = lamp(at('ceiling_light__bulb').setY(2.32), 6, '#ffe2bd', low ? 512 : 1024), desk = lamp(at('desk_lamp__bulb'), 1.3, '#ffc98f', 512), tv = new T.PointLight('#a8c4ff', 0, 5, 2); tv.position.set(.95, .95, 1.55); scene.add(tv);
  // 燈罩離燈泡只有四到六公分，陰影相機預設從半公尺外才開始算，燈罩等於不存在，光會穿過去照亮後面的牆。近端縮短幾倍，bias 就要跟著縮幾倍，否則遠處會漏光
  desk.shadow.bias *= .02 / desk.shadow.camera.near; desk.shadow.camera.near = .02; desk.shadow.camera.updateProjectionMatrix();
  // 光源算成一個點，貼近的燈罩內側會亮到跟燈泡分不開；燈泡有大小，所以對檯燈自己最近只算到 16 公分（桌面、牆都比這遠，不受影響）
  props.desk_lamp.traverse(o => { if (o.isMesh && !/bulb/.test(o.name)) o.material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_pars_begin>', T.ShaderChunk.lights_pars_begin.replace('getDistanceAttenuation( lightDistance, pointLight.distance', 'getDistanceAttenuation( max( lightDistance, .16 ), pointLight.distance')); }; });
  const sun = new T.DirectionalLight('#fff', 3); sun.position.set(3.5, 7.2, -7); sun.target.position.set(0, 1.2, 0); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 4, far: 15 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .02; sun.shadow.radius = 3; scene.add(sun, sun.target);
  // Sunlight only comes in through the opening in the boards above, so nothing that moves in the room can change the sun's shadow anywhere else: this is the part of its map that looks through the opening (left, bottom, right, top, from 0 to 1, with 5 cm to spare)
  { sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.updateMatrices(sun); const b = new T.Box3(); for (const x of [-1.11, .51]) for (const y of [-.08, 2.26]) for (const z of [-2.345, -2.295]) b.expandByPoint(new T.Vector3(x, y, z).applyMatrix4(sun.shadow.matrix)); sun.userData.part = [b.min.x, b.min.y, b.max.x, b.max.y]; }
  const pm = new T.PMREMGenerator(r); let env, exposure = 1, target = 1; const L = { night: 0, dusk: 0, dawn: 0, ceiling: false, lamp: false, curtain: 1, tv: 0, hue: '' }, made = { night: 0, dusk: 0, dawn: 0 }, glow = (n, on, col, power = 3) => { const root = get(n); root?.traverse(b => { if (b.isMesh) { b.material.emissive.set(on ? col : '#000'); b.material.emissiveIntensity = power; } }); };
  // 烘好的檯燈光只對檯燈原本的位置是對的：它被搬走（away 0..1）就淡掉，換成一點均勻的暖光
  let away = 0; const bounce = I => { const W = weights.value; W[1].set(1, .86, .68).multiplyScalar(I[1] * L.ceiling * 1.6).addScaledVector(C(1, .74, .47), I[1] * L.lamp * away * .22); W[2].set(1, .74, .47).multiplyScalar(I[2] * L.lamp * 2 * (1 - away)); };
  // 三種天色各調好一套，照現在的比例混：白天、黃昏、晚上（清晨是黃昏調淡）。烘好的日光圖不變，只換顏色和亮度
  const three = (day, dusk, night) => day * (1 - L.night - L.dusk) + dusk * L.dusk + night * L.night, late = (dusk, dawn) => dusk + (dawn - dusk) * L.dawn, tint = (o, day, dusk, dawn, night) => o.setRGB(...[0, 1, 2].map(i => three(day[i], late(dusk[i], dawn[i]), night[i])));
  const rgb = h => new T.Color(h).toArray(), SUN = ['#fff0d8', '#ffb98a', '#ffdcc6', '#8fb0ff'].map(rgb), ROOM = [[1, .975, .94], [.29, .235, .222], [.33, .305, .315], [.6 * .04, .975 * .8 * .04, .94 * 1.3 * .04]], c = new T.Color();
  const gain = env => (env ? three(1.75, 1.5, .45) : three(.7, .62, L.ceiling ? .55 : .5));
  // 便宜的部分：每一格都可以改
  function sky(ch = {}) {
    Object.assign(L, ch); const I = lmi?.intensity || [0, 0, 0], W = weights.value, open = .1 + .9 * L.curtain;
    if (flat) flat.intensity = three(.3 + .6 * L.curtain + .3 * L.ceiling, .12 + .2 * L.curtain + .5 * L.ceiling, .05 + .7 * L.ceiling + .12 * L.lamp);
    tint(c, ROOM[0].map(x => x * open), ROOM[1].map(x => x * open), ROOM[2].map(x => x * open), ROOM[3]); W[0].set(c.r, c.g, c.b).multiplyScalar(I[0] * 3); bounce(I);
    tint(sun.color, ...SUN); sun.intensity = three(6, late(.5, .8), .09);
    { const b = get('ceiling_light__bulb'); if (b?.material && !L.ceiling) { b.material.emissive.set('#fff3df'); b.material.emissiveIntensity = three(.16 * L.curtain + .02, .05 * L.curtain + .008, .004); } }
    target = three(2.8 - 1.2 * L.ceiling - .2 * L.lamp + .9 * (1 - L.curtain), L.ceiling ? 1.7 : (L.lamp ? 2.9 : 3.6) + .9 * (1 - L.curtain), L.ceiling ? 1.45 : L.lamp ? 2.7 : 5); outside.set(L, gain(false));
  }
  // The costly part: the reflections, a picture of the whole room in all six directions. Done in one go it holds up the frame, so while someone is looking (soon) it takes a frame for each side and one to soften them, with the old reflections until then.
  // still: only the sky changed, neither the sun's direction nor a lamp, so the shadows stay as they are
  const box = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType, generateMipmaps: false, depthBuffer: true }), eye = new T.CubeCamera(.05, 200, box), shot = new T.Scene(); shot.background = box.texture; let turn = 0, ahead = null;
  eye.position.set(0, 1.3, .2); eye.coordinateSystem = r.coordinateSystem; eye.updateCoordinateSystem(); eye.updateMatrixWorld(true);
  const side = i => { const was = [r.getRenderTarget(), r.getActiveCubeFace(), r.getActiveMipmapLevel(), scene.environment, camera.visible, r.autoClear]; camera.visible = false; scene.environment = null; r.autoClear = true; outside.set(L, gain(true)); r.setRenderTarget(box, i); r.render(scene, eye.children[i]); outside.set(L, gain(false)); [, , , scene.environment, camera.visible, r.autoClear] = was; r.setRenderTarget(was[0], was[1], was[2]); };
  const soften = () => {
    const old = env; env = pm.fromScene(shot, .02, .05, 200); scene.environment = env.texture; old?.dispose();
    scene.traverse(o => { if (o.isMesh && /^window_glass/.test(o.name)) o.material.color.setScalar(three(.3, .15, .04)); if (o.isMesh && o.material.isMeshStandardMaterial) o.material.envMapIntensity = /glass/.test(o.name) ? three(.5, .35, .12) : o.userData.lit ? .25 : 1; });
  };
  const step = () => { if (!turn) return; if (turn < 2) turn = 2; /* the frame that draws the lamps' shadows again has enough to do */ else if (turn < 8) side(turn++ - 2); else { turn = 0; soften(); } };
  function light(ch = {}, still = false, soon = false) {
    sky(ch); Object.assign(made, { night: L.night, dusk: L.dusk, dawn: L.dawn }); L.hue = [L.night, L.dusk, L.dawn * L.dusk].map(x => Math.round(x * 32)).join();
    // A lamp whose shaders are not ready would freeze the picture until they are. While someone is looking, its bulb and the light it throws around the room (baked) come on at once, and its own beam and shadows, with the reflections of them, as soon as they can be drawn
    const { ceiling: c, lamp: d } = L, on = () => { if (env) ahead?.shown(ceil.visible, desk.visible); /* on screen until now, so going back needs no waiting */ ceil.visible = c; desk.visible = d; };
    const late = soon && env && ahead && (c !== ceil.visible || d !== desk.visible) && !ahead.ready(c, d); if (!late) on();
    else ahead.hurry(c, d).then(() => { if (L.ceiling !== c || L.lamp !== d || c === ceil.visible && d === desk.visible) return; on(); r.shadowMap.needsUpdate = true; turn = 1; });
    ceil.intensity = 6;
    if (L.ceiling) glow('ceiling_light__bulb', true, '#ffe6c4');
    glow('ceiling_light__diffuser', L.ceiling, '#ffe6c4');
    glow('desk_lamp__bulb', L.lamp, '#ffd7a0', 12);
    if (!still) r.shadowMap.needsUpdate = true;
    if (late) return; turn = 1; if (!soon || !env) while (turn) step();
  }
  return { ceil, desk, tv, pm, L, light, step, prepare(p) { ahead = p; }, get busy() { return turn > 0; }, sky, made, lampAway(k) { if (Math.abs(k - away) > .004 || k !== away && !(k % 1)) { away = k; bounce(lmi?.intensity || [0, 0, 0]); }  }, instant() { exposure = target; }, get exposure() { return exposure; }, follow(dt, dim) { exposure += (target * dim - exposure) * Math.min(1, dt * 2.5); } };
}
