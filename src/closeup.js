// 近看：東西放在自己的小攝影棚裡（自己的鏡頭與燈光，白天晚上都一樣亮，也不會卡進傢俱）。
// 房間只在開始時畫一次、存成模糊的背景，之後每一格只畫手上的東西，手機也負擔得起。
import * as T from 'three';
const vs = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', DIM = .5;
export function createCloseup(r, resize) {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, .01, 8), key = new T.DirectionalLight('#fff4e4', 2.3), rim = new T.DirectionalLight('#dbe6ff', .9); key.castShadow = true; key.shadow.mapSize.setScalar(1024); key.shadow.radius = 4; scene.add(camera, key, key.target, rim, rim.target);
  const rt = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 }), small = [0, 1].map(() => new T.WebGLRenderTarget(1, 1)), quad = new T.Mesh(new T.PlaneGeometry(2, 2)), flat = new T.Scene(), ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; flat.add(quad); let sharp = null;
  const mat = (uniforms, fragmentShader, o) => new T.ShaderMaterial({ uniforms, vertexShader: vs, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...o });
  const blur = mat({ t: { value: null }, d: { value: new T.Vector2() } }, 'varying vec2 v;uniform sampler2D t;uniform vec2 d;void main(){vec4 c=vec4(0);float s=0.;for(int i=-6;i<=6;i++){float w=exp(-float(i*i)/14.);c+=texture2D(t,v+d*float(i))*w;s+=w;}gl_FragColor=vec4(c.rgb/s,1.);}');
  const out = mat({ item: { value: rt.texture }, sharp: { value: null }, soft: { value: small[0].texture }, k: { value: 0 }, live: { value: 0 } }, `varying vec2 v;uniform sampler2D item,sharp,soft;uniform float k,live;void main(){vec4 c=texture2D(item,v);vec3 b=texture2D(soft,v).rgb*${DIM};if(live<.5)b=mix(texture2D(sharp,v).rgb,b,k);
gl_FragColor=vec4(c.rgb/max(c.a,1e-4),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=vec4(mix(b,gl_FragColor.rgb,c.a),live<.5?1.:k);}`, { toneMapped: true, transparent: true });
  const pass = (m, to) => { quad.material = m; r.setRenderTarget(to); r.render(flat, ortho); };
  const studio = () => { if (scene.environment) return; const s = new T.Scene(), add = (g, c, p) => { const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: new T.Color(...c), side: T.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); }; add(new T.SphereGeometry(5, 16, 12), [.17, .165, .16], [0, 0, 0]); add(new T.PlaneGeometry(4, 3), [4, 3.85, 3.6], [-2.4, 3, 2]); add(new T.PlaneGeometry(1.4, 4), [3, 3.3, 3.8], [3.6, .8, 1]); add(new T.PlaneGeometry(6, 6), [.2, .18, .16], [0, -3, 0]); const p = new T.PMREMGenerator(r); scene.environment = p.fromScene(s, .03, .1, 20).texture; p.dispose(); s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); };
  const spares = [], api = { scene, camera, on: false, k: 0, stale: false,
    setSize(w, h) { rt.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); for (const s of small) s.setSize(Math.max(1, Math.round(w / h * 180)), 180); sharp?.dispose(); sharp = new T.FramebufferTexture(w, h); sharp.minFilter = sharp.magFilter = T.LinearFilter; api.stale = true; },
    start() { studio(); api.on = true; api.k = 0; resize(); }, stop() { if (!api.on) return; api.on = false; resize(); r.shadowMap.needsUpdate = true; },
    light(z, R, x = 0) { key.target.position.set(x, 0, z); key.position.set(x - R * 1.6, R * 2.6, z + R * 3); rim.target.position.set(x, 0, z); rim.position.set(x + R * 3, R, z - R * 1.5); const c = key.shadow.camera, d = Math.hypot(1.6, 2.6, 3) * R; Object.assign(c, { left: -R * 1.1, right: R * 1.1, top: R * 1.1, bottom: -R * 1.1, near: d - R * 1.2, far: d + R * 1.2 }); c.updateProjectionMatrix(); key.shadow.bias = -.002; key.shadow.normalBias = R * .012; },
    // 著色器先在背景編譯，第一次拿起東西才不會停頓
    async warm(roots) { studio(); const t = r.getRenderTarget(); r.setRenderTarget(rt); for (const o of roots) r.compile(o, camera, scene); r.setRenderTarget(t); }, // 不用 compileAsync：瀏覽器不支援平行編譯時它會印警告
    keep(l) { spares.push(...l); return l; }, // samples of things that are only made later
    // The two passes that put it on the screen
    warmPasses() { const t = r.getRenderTarget(), m = quad.material; for (const [k, to] of [[blur, small[0]], [out, null]]) { quad.material = k; r.setRenderTarget(to); r.compile(flat, ortho); } quad.material = m; r.setRenderTarget(t); },
    render(dt, live) {
      if (!api.on) { live(); if (api.k <= 0) return; api.k = Math.max(0, api.k - dt / .22); out.uniforms.k.value = api.k; out.uniforms.live.value = 1; r.autoClear = false; r.toneMappingExposure = 1; pass(out, null); r.autoClear = true; return; }
      if (api.stale) { api.stale = false; live(); r.setRenderTarget(null); r.copyFramebufferToTexture(sharp); let from = sharp; for (const f of [1, 1.7, 2.6]) { blur.uniforms.t.value = from; blur.uniforms.d.value.set(f / small[0].width, 0); pass(blur, small[1]); blur.uniforms.t.value = small[1].texture; blur.uniforms.d.value.set(0, f / 180); pass(blur, small[0]); from = small[0].texture; } }
      api.k = Math.min(1, api.k + dt / .3); r.info.reset(); r.shadowMap.needsUpdate = true; const a = r.getClearAlpha(); r.setClearAlpha(0); r.setRenderTarget(rt); r.render(scene, camera); r.setClearAlpha(a); out.uniforms.sharp.value = sharp; out.uniforms.k.value = api.k; out.uniforms.live.value = 0; r.toneMappingExposure = 1; pass(out, null); } };
  return api;
}
