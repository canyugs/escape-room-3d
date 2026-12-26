// 接觸陰影：由深度算出縫隙與接地處的暗角（半解析度取樣，再依深度模糊），最後一併做色調映射。
import * as T from 'three';
const vs = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', head = `varying vec2 v;uniform sampler2D tDepth;uniform mat4 inv;uniform vec2 px;
vec3 P(vec2 q){vec2 f=px*.5;q=(floor(q/f)+.5)*f;vec4 a=inv*vec4(vec3(q,texture2D(tDepth,q).r)*2.-1.,1.);return a.xyz/a.w;}`;
export function createContact(r, scene, camera) {
  const main = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4, depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType) }), half = new T.WebGLRenderTarget(1, 1), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)), s2 = new T.Scene(); quad.frustumCulled = false; s2.add(quad);
  const mat = (u, f, toneMapped) => new T.ShaderMaterial({ uniforms: { tDepth: { value: main.depthTexture }, inv: { value: camera.projectionMatrixInverse }, px: { value: new T.Vector2() }, ...u }, vertexShader: vs, fragmentShader: head + f, depthTest: false, depthWrite: false, toneMapped });
  const ao = mat({ proj: { value: 1 } }, `uniform float proj;void main(){vec3 p=P(v);if(-p.z>12.){gl_FragColor=vec4(1);return;}
vec3 a=P(v+vec2(px.x,0.))-p,b=p-P(v-vec2(px.x,0.)),c=P(v+vec2(0.,px.y))-p,d=p-P(v-vec2(0.,px.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
float R=min(.16,-p.z*.11),s=0.,rot=6.2831*fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));vec2 asp=vec2(px.x/px.y,1.);float rad=min(R*proj/-p.z*.5,.22);
for(int i=0;i<14;i++){float t=(float(i)+.5)/14.,g=rot+float(i)*2.39996*1.7;vec3 w=P(v+vec2(cos(g),sin(g))*asp*rad*t)-p;float vv=dot(w,w),f=max(R*R-vv,0.);s+=f*f*f*max((dot(w,n)-.002+.0015*p.z)/(vv+.0006),0.);}
gl_FragColor=vec4(max(0.,1.-s*.48/(pow(R,6.)*14.)));}`, false);
  const out = mat({ tColor: { value: main.texture }, tAO: { value: half.texture } }, `uniform sampler2D tColor,tAO;void main(){float z=P(v).z,s=0.,w=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 q=v+vec2(x,y)*px;float k=max(0.,1.-abs(P(q).z-z)*30.)+.001;s+=texture2D(tAO,q).r*k;w+=k;}
vec3 c=texture2D(tColor,v).rgb;float a=s/w,l=dot(c,vec3(.3,.6,.1));gl_FragColor=vec4(c*mix(a,1.,smoothstep(1.5,6.,l)),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`, true);
  return { target: main, setSize(w, h) { main.setSize(w, h); half.setSize(w >> 1, h >> 1); for (const m of [ao, out]) m.uniforms.px.value.set(2 / w, 2 / h); }, render() { const t = r.info; r.setRenderTarget(main); r.render(scene, camera); const keep = { ...t.render }; ao.uniforms.proj.value = camera.projectionMatrix.elements[5]; quad.material = ao; r.setRenderTarget(half); r.render(s2, cam); quad.material = out; r.setRenderTarget(null); r.render(s2, cam); Object.assign(t.render, keep); } };
}
