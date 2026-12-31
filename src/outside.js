// 窗外：真的有遠近的街景（outside.glb）與天空。光已經烘在貼圖裡，不吃房間的燈，也不參與點選。
// 材質借位：map=外牆圖集（alpha：0 鏤空、.75 玻璃、1 牆）、emissiveMap=白天的光、roughnessMap.g=夜晚的光、uv2.x=每扇窗的亂數。
import * as T from 'three';
import { createBalcony } from './balcony.js';
const tail = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>';
const skyColor = `uniform float night,dusk,dawn;float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+7.;a*=.5;}return s;}
vec3 tri(vec3 a,vec3 b,vec3 c,vec3 d){return a*(1.-night-dusk)+mix(b,c,dawn)*dusk+d*night;}   // 白天、黃昏、清晨、晚上
vec3 haze(){return tri(vec3(.66,.74,.80),vec3(.60,.37,.27),vec3(.56,.51,.50),vec3(.030,.030,.045));}`;
export function createOutside(scene, model, terrace) {
  const u = { night: { value: 0 }, dusk: { value: 0 }, dawn: { value: 0 }, gain: { value: 1 } }, group = new T.Group(); group.name = 'outside_view';
  const sky = new T.Mesh(new T.SphereGeometry(185, 32, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}',
    fragmentShader: skyColor + `uniform float gain;varying vec3 d;void main(){vec3 n=normalize(d);float y=max(n.y,0.),az=atan(n.x,-n.z);
vec3 c=mix(haze(),tri(vec3(.16,.33,.62),vec3(.075,.115,.24),vec3(.15,.23,.38),vec3(.0035,.005,.013)),pow(smoothstep(0.,.75,y),.6));
vec2 q=n.xz/(y+.22);float k=smoothstep(.5,.78,fbm(q*1.5+3.))*smoothstep(.02,.2,y);c=mix(c,tri(vec3(1.,.98,.95),vec3(.52,.32,.29),vec3(.66,.54,.52),vec3(.028,.026,.034)),k*.75);
float s=max(dot(n,normalize(vec3(3.5,6.,-7.))),0.);c+=(1.-night-dusk)*(vec3(1.,.85,.6)*pow(s,24.)*.5+vec3(6.)*smoothstep(.9994,.9998,s));
c+=dusk*mix(vec3(.62,.27,.10),vec3(.40,.27,.17),dawn)*exp(-y*5.)*pow(max(dot(normalize(n.xz+1e-5),normalize(vec2(mix(3.5,-3.5,dawn),-7.))),0.),3.);   // 太陽剛下去（剛要出來）的那一邊，地平線上比較亮
for(int i=0;i<2;i++){float f=float(i),r=.035+.03*(1.-f)+.07*(fbm(vec2(az*(3.+f*2.)+f*9.,1.))-.5);if(n.y<r)c=mix(haze(),tri(vec3(.20,.29,.32),vec3(.10,.10,.14),vec3(.17,.19,.23),vec3(.007,.009,.014)),.35+.25*f);}
gl_FragColor=vec4(c*gain,1.);${tail}}` })); sky.renderOrder = 2; sky.frustumCulled = false; group.add(sky);
  model?.updateMatrixWorld(true); model?.traverse(o => { if (!o.isMesh) return; o.renderOrder = 1; const m = o.material; for (const t of [m.map, m.emissiveMap, m.roughnessMap]) if (t) t.anisotropy = 8;
    o.material = new T.ShaderMaterial({ side: T.DoubleSide, alphaToCoverage: true, uniforms: { ...u, tex: { value: m.map }, day: { value: m.emissiveMap }, dark: { value: m.roughnessMap } }, vertexColors: !!o.geometry.attributes.color,
      vertexShader: `attribute vec2 uv1,uv2;varying vec2 a,b;varying vec3 tint,p;flat varying float s;void main(){a=uv;b=uv1;s=uv2.x;tint=vec3(1.);
#ifdef USE_COLOR
tint=color.rgb;
#endif
#ifdef USE_COLOR_ALPHA
tint=color.rgb;
#endif
vec4 q=modelViewMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*q;}`,
      fragmentShader: skyColor + `uniform float gain;uniform sampler2D tex,day,dark;varying vec2 a,b;varying vec3 tint,p;flat varying float s;
void main(){vec4 t=texture2D(tex,a);float cut=clamp((t.a-.36)/max(fwidth(t.a),.0001)+.5,0.,1.);if(cut<.02)discard;
float glass=(1.-smoothstep(.79,.92,t.a))*step(.6,t.a)*step(.001,abs(floor(a.y*8.)-1.)),dist=length(p);vec3 k=t.rgb*mix(tint,vec3(1.),glass),c;
vec3 lit=texture2D(day,b).rgb*4.*(1.-night-dusk+dusk*mix(vec3(.43,.275,.205),vec3(.42,.38,.38),dawn));float n=texture2D(dark,b).g;lit+=(night+dusk*.3*(1.-dawn))*n*n*1.05*vec3(1.,.72,.42)+night*vec3(.010,.013,.022);float leaf=step(abs(floor(a.y*8.)-1.),.001)*step(abs(floor(a.x*8.)-5.),.001);
k=mix(k,k*1.7,leaf);lit=max(lit,leaf*tri(vec3(.42,.45,.34),vec3(.15,.12,.09),vec3(.18,.18,.15),vec3(0.)));                                                    // 葉子會透光
k=mix(vec3(dot(k,vec3(.3,.6,.1))),k,1.+.5*(1.-night));c=max(k,0.)*lit;
c+=glass*tri(vec3(.10,.13,.16),vec3(.10,.075,.075),vec3(.10,.10,.11),vec3(0.))*(.4+s);                                 // 玻璃映著天光
float w=fract(s*7.31),on=step(.66,s)*glass*(night+dusk*mix(.55,.2,dawn));c+=on*k*mix(vec3(1.,.62,.28),vec3(.75,.88,1.),step(.72,w))*(.35+1.1*fract(s*31.7));
c=mix(haze(),c,exp(-max(dist-6.,0.)*mix(.0024,.005,night)));gl_FragColor=vec4(c*gain,cut);${tail}}` }); });
  if (model) group.add(model); const balcony = createBalcony(group, terrace, u, tail); group.traverse(o => { o.castShadow = o.receiveShadow = false; o.raycast = () => {}; }); scene.add(group);
  return { set(L, gain) { u.night.value = +L.night; u.dusk.value = L.dusk; u.dawn.value = L.dawn; u.gain.value = gain; balcony.set(L, gain); } };
}
