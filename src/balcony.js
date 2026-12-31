// 門外的窄陽臺：地板、欄杆、矮花架和三盆植物（balcony.glb）。光已經烘好，不吃房間的燈、不投即時影子，也不參與點選。
// 材質借位：map=顏色（沒有就只用頂點色）、emissiveMap=光（R 白天、G 房裡的燈、B 只有天光）。天色的變數跟街景共用（outside.js）。
import * as T from 'three';
export function createBalcony(group, model, u, tail) {
  if (!model) return { set() {} };
  const lamps = { value: new T.Vector3() };
  model.updateMatrixWorld(true); model.traverse(o => { if (!o.isMesh) return; const m = o.material, leaf = /leaf/.test(m.name); for (const t of [m.map, m.emissiveMap]) if (t) t.anisotropy = 4; o.name = 'outside_balcony_' + m.name;
    o.material = new T.ShaderMaterial({ name: m.name, side: leaf ? T.DoubleSide : T.FrontSide, defines: { ...m.map && { MAP: 1 }, ...leaf && { LEAF: 1 }, INDOOR: /stem/.test(m.name) ? '.35' : '1.', GLOW: leaf ? '.09' : '0.' }, uniforms: { ...u, lamps, tex: { value: m.map }, light: { value: m.emissiveMap } }, vertexColors: !!o.geometry.attributes.color,
      vertexShader: `attribute vec2 uv1;varying vec2 a,b;varying vec3 tint;void main(){a=uv;b=uv1;tint=vec3(1.);
#if defined(USE_COLOR)||defined(USE_COLOR_ALPHA)
tint=color.rgb;
#endif
gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float night,dusk,dawn,gain;uniform vec3 lamps;uniform sampler2D tex,light;varying vec2 a,b;varying vec3 tint;
void main(){vec3 k=tint,s=texture2D(light,b).rgb;s*=s;
#ifdef MAP
k*=texture2D(tex,a).rgb;
#endif
vec3 lit=s.r*vec3(1.55,1.47,1.36)*(1.-night-dusk)+s.b*mix(vec3(.86,.58,.46),vec3(.78,.71,.71),dawn)*dusk+s.b*vec3(.075,.078,.10)*night+s.g*lamps*INDOOR+GLOW*lamps;

#ifdef LEAF
lit=lit*2.4+vec3(.13,.15,.08)*(1.-night-dusk)+vec3(.07,.055,.04)*dusk;   // 葉子會透光，烘的時候只算了反射
#endif
gl_FragColor=vec4(k*lit*gain,1.);${tail}}` }); });
  group.add(model);
  return { set(L, gain) { lamps.value.set(1, .80, .56).multiplyScalar((L.ceiling * 1.5 + L.lamp * .4) / gain); } };   // 房裡的燈不跟著窗外的亮度調
}
