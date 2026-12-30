// 燈光：太陽、吸頂燈、檯燈、電視的光，日夜與窗簾，還有鏡頭要調多亮
import * as T from 'three';
const C = (r, g, b) => new T.Vector3(r, g, b);
export function createLight({ scene, camera, r, low, props, lmi, outside, weights, get }) {
  const flat = lmi?.intensity ? null : new T.HemisphereLight('#fff6ea', '#b89f86', 1); if (flat) scene.add(flat);   // 還沒烘光照圖（export:fast）時的替代環境光
  const at = n => { scene.updateMatrixWorld(true); const b = get(n); return b ? new T.Box3().setFromObject(b).getCenter(new T.Vector3()) : new T.Vector3(0, 2, 0); };
  for (const [w, h, d, x, y, z] of [[5, .1, 4.7, 0, 2.6, .1], [.1, 3.2, 4.7, -2.1, 1.1, .1], [.1, 3.2, 4.7, 2.1, 1.1, .1], [1.14, 2.9, .05, -1.63, 1.2, -2.32], [1.74, 2.9, .05, 1.33, 1.2, -2.32], [1.52, .99, .05, -.3, .395, -2.32], [1.52, .44, .05, -.3, 2.43, -2.32]]) {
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
  const pm = new T.PMREMGenerator(r); let env, exposure = 1, target = 1; const L = { night: false, ceiling: false, lamp: false, curtain: 1, tv: 0 }, glow = (n, on, col, power = 3) => { const root = get(n); root?.traverse(b => { if (b.isMesh) { b.material.emissive.set(on ? col : '#000'); b.material.emissiveIntensity = power; } }); };
  // 烘好的檯燈光只對檯燈原本的位置是對的：它被搬走（away 0..1）就淡掉，換成一點均勻的暖光
  let away = 0; const bounce = I => { const W = weights.value; W[1].set(1, .86, .68).multiplyScalar(I[1] * L.ceiling * 1.6).addScaledVector(C(1, .74, .47), I[1] * L.lamp * away * .22); W[2].set(1, .74, .47).multiplyScalar(I[2] * L.lamp * 2 * (1 - away)); };
  function light(ch = {}) {
    Object.assign(L, ch); const I = lmi?.intensity || [0, 0, 0], d = L.night ? .014 : .1 + .9 * L.curtain, W = weights.value;
    if (flat) flat.intensity = L.night ? .05 + .7 * L.ceiling + .12 * L.lamp : .3 + .6 * L.curtain + .3 * L.ceiling;
    W[0].set(1, .975, .94).multiplyScalar(I[0] * d * 3); if (L.night) W[0].multiply(C(.6, .8, 1.3)); bounce(I);
    sun.color.set(L.night ? '#8fb0ff' : '#fff0d8');
    sun.intensity = L.night ? .06 : 6;
    ceil.visible = L.ceiling;
    desk.visible = L.lamp;
    ceil.intensity = 6;
    glow('ceiling_light__bulb', L.ceiling, '#ffe6c4');
    { const b = get('ceiling_light__bulb'); if (b?.material && !L.ceiling) { b.material.emissive.set('#fff3df'); b.material.emissiveIntensity = L.night ? .004 : .16 * L.curtain + .02; } }
    glow('ceiling_light__diffuser', L.ceiling, '#ffe6c4');
    glow('desk_lamp__bulb', L.lamp, '#ffd7a0', 12);
    target = !L.night ? 2.8 - 1.2 * L.ceiling - .2 * L.lamp + .9 * (1 - L.curtain) : L.ceiling ? 1.45 : L.lamp ? 2.7 : 5; r.shadowMap.needsUpdate = true;
    camera.visible = false; const old = env; scene.environment = null; outside.set(L.night, L.night ? .45 : 1.75); env = pm.fromScene(scene, .02, .05, 200, { position: C(0, 1.3, .2) }); outside.set(L.night, L.night ? (L.ceiling ? .55 : .5) : .7); scene.environment = env.texture; old?.dispose(); camera.visible = true;
    scene.traverse(o => { if (o.isMesh && /^window_glass/.test(o.name)) o.material.color.setScalar(L.night ? .04 : .3); if (o.isMesh && o.material.isMeshStandardMaterial) o.material.envMapIntensity = /glass/.test(o.name) ? (L.night ? .12 : .5) : o.userData.lit ? .25 : 1; });
  }
  return { ceil, desk, tv, pm, L, light, lampAway(k) { if (Math.abs(k - away) > .004 || k !== away && !(k % 1)) { away = k; bounce(lmi?.intensity || [0, 0, 0]); }  }, instant() { exposure = target; }, get exposure() { return exposure; }, follow(dt, dim) { exposure += (target * dim - exposure) * Math.min(1, dt * 2.5); } };
}
