// 檯燈、牆上開關、窗簾。天色不在這裡，跟著時間走（sky.js）。
import * as T from 'three';
function linen(m) {   // 薄亞麻：太陽從背面透進來、窗前微亮、褶谷較暗、下襬雙層
  m.side = T.DoubleSide; m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vCw; varying float vCh;\n' + s.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vCw = (modelMatrix * vec4(transformed, 1.)).xyz; vCh = uv.y * .16;');
    s.fragmentShader = 'varying vec3 vCw; varying float vCh;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float hem = 1. - smoothstep(.078, .081, vCh); diffuseColor.rgb *= mix(.6, 1., smoothstep(-2.06, -1.955, vCw.z)) * (1. - .3 * smoothstep(.0022, .0008, abs(vCh - .08)));`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        float thru = max(0., -dot(normal, directionalLights[0].direction)); vec2 w = smoothstep(vec2(-1.3, .45), vec2(-.8, 1.25), vCw.xy) * (1. - smoothstep(vec2(.2, 1.9), vec2(.7, 2.4), vCw.xy));
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vec3 c = vDirectionalShadowCoord[0].xyz + vec3(0., 0., directionalLightShadows[0].shadowBias - .004); float lit = 0.;   // 布會把光散開：多取幾點平均，光斑邊緣才柔。每點只查一次：getShadow 一次要查五個緊鄰的點，在這麼大的範圍裡看不出差別
          if (thru > 0.) for (int i = 0; i < 12; i++) { float r = sqrt((float(i) + .5) / 12.) * .05, a = float(i) * 2.4; lit += textureLod(directionalShadowMap[0], c + vec3(cos(a) * r, sin(a) * r, 0.), 0.); }
          thru *= lit / 12.;
        #endif
        reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * vec3(1., .9, .74) * (.075 * thru + .032 * w.x * w.y * (.4 + .6 * abs(inverseTransformDirection(normal, viewMatrix).z))) * (1. - .45 * hem);
      #endif`); };
}
export function create(ctx) {
  const { world } = ctx, { L } = world, panels = ['curtain_l', 'curtain_r'].map(world.get); let open = 1, goal = 1;
  // 窗簾：room.blend 裡有五個模擬好的形狀（開 1、.75、.5、.25、0）。在 CPU 混合，法線、陰影與點選範圍才會跟著變。
  const cloth = [], folds = []; for (const p of panels) p.traverse(o => { if (!o.isMesh) return; const g = o.geometry, b = g.attributes.position.array.slice(), keys = [b, ...(g.morphAttributes.position || []).map(a => b.map((v, i) => v + a.array[i]))]; g.morphAttributes = {}; o.updateMorphTargets(); cloth.push({ g, keys }); if (/linen/.test(o.material.name)) { linen(o.material); folds.push(o); } });
  // The folds lie many deep and the cloth is costly to light, so its depth goes in first and only the fold in front is lit. A hair further back, so that the cloth itself always passes
  for (const o of folds) { const m = new T.Mesh(o.geometry, new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetUnits: 4 })); m.renderOrder = -.1; m.userData.ghost = true; m.raycast = () => {}; m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); o.parent.add(m); }   // beside the cloth and not under it: precompile.js keeps the shaders in use one mesh at a time
  const shape = () => { const e = open * open * (3 - 2 * open), f = (1 - e) * 4, k = Math.min(3, Math.floor(f)), t = f - k; for (const { g, keys } of cloth) { if (!keys[k + 1]) continue; const a = keys[k], b = keys[k + 1], p = g.attributes.position; for (let i = 0; i < a.length; i++) p.array[i] = a[i] + (b[i] - a[i]) * t; p.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox(); } };
  shape(); const rocker = world.get('wall_switch__rocker'), tilt = () => { if (rocker) rocker.rotation.x = L.ceiling ? -.12 : .12; };
  const api = { prompt: o => (o.name.startsWith('curtain') ? (goal ? '拉上窗簾' : '拉開窗簾') : o === world.props.desk_lamp ? (L.lamp ? '關檯燈' : '開檯燈') : L.ceiling ? '關吸頂燈' : '開吸頂燈'),
    use(o) { if (o.name.startsWith('curtain')) { goal = +!goal; ctx.sound('curtain', o); } else { ctx.sound('switch', o); world.light(o === world.props.desk_lamp ? { lamp: !L.lamp } : { ceiling: !L.ceiling }, false, true); tilt(); } ctx.save(); },
    update(dt) { if (Math.abs(goal - open) < .001) return; open += Math.sign(goal - open) * Math.min(dt * .8, Math.abs(goal - open)); shape(); world.shadows(); if (Math.abs(goal - open) < .001) world.light({ curtain: open }, false, true); }, getState: () => ({ ceiling: L.ceiling, lamp: L.lamp, goal }), setState(s) { /* 以前的存檔還記著 night，現在不看它 */ s ||= { ceiling: false, lamp: false, goal: 1 }; open = goal = s.goal; shape(); world.light({ ceiling: s.ceiling, lamp: s.lamp, curtain: open }, false, ctx.game.started); world.instant(); tilt(); } };
  [...panels, world.props.desk_lamp, world.props.wall_switch, world.props.ceiling_light].forEach(o => ctx.register(o, api)); return api;
}
