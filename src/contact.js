// 接觸陰影：由深度算出縫隙與接地處的暗角（半解析度取樣，再依深度模糊），最後一併做色調映射。
import * as T from 'three';
const vs = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', head = `varying vec2 v;uniform sampler2D tDepth;uniform vec4 eye;uniform vec2 px;
float Z(ivec2 i){return -eye.w/(texelFetch(tDepth,i,0).r*2.-1.+eye.z);}
`;
export function createContact(r, scene, camera) {
  // far: the distance of every second pixel, kept small because the shadow looks it up all over the picture
  // half: how dark each spot is, and how far away it is, so that it can be softened at half size, first across and then down (across holds what is in between)
  const main = new T.WebGLRenderTarget(1, 1, { ...(r.extensions.has('EXT_color_buffer_float') ? { type: T.UnsignedInt101111Type, format: T.RGBFormat } : { type: T.HalfFloatType }), samples: 4, depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType) }), half = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, format: T.RGFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false }), across = half.clone(), far = new T.WebGLRenderTarget(1, 1, { type: r.extensions.has('EXT_color_buffer_float') ? T.FloatType : T.HalfFloatType, format: T.RedFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false }), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)), s2 = new T.Scene(); quad.frustumCulled = false; s2.add(quad);
  // eye: from a pixel and its depth back to a place in front of the camera (width, height, and the two numbers that give the distance)
  const eye = { value: new T.Vector4() }, mat = (u, f, toneMapped) => new T.ShaderMaterial({ uniforms: { tDepth: { value: main.depthTexture }, eye, px: { value: new T.Vector2() }, ...u }, vertexShader: vs, fragmentShader: head + f, depthTest: false, depthWrite: false, toneMapped });
  const thin = mat({}, 'void main(){gl_FragColor=vec4(Z(ivec2(gl_FragCoord.xy)*2+1),0.,0.,1.);}', false);
  const ao = mat({ proj: { value: 1 }, tFar: { value: far.texture } }, `uniform float proj;uniform sampler2D tFar;ivec2 top;vec2 f;vec3 P(vec2 q){vec2 i=floor(q/px+.01);float z=texelFetch(tFar,clamp(ivec2(i),ivec2(0),top),0).r;return vec3(((i*2.+1.5)*f-1.)*eye.xy*-z,z);}
void main(){top=textureSize(tFar,0)-1;f=2./vec2(textureSize(tDepth,0));vec3 p=P(v);if(-p.z>12.){gl_FragColor=vec4(1.,p.z,0.,1.);return;}
vec3 a=P(v+vec2(px.x,0.))-p,b=p-P(v-vec2(px.x,0.)),c=P(v+vec2(0.,px.y))-p,d=p-P(v-vec2(0.,px.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
ivec2 i4=ivec2(gl_FragCoord.xy),x4=i4^i4.yx;float R=min(.16,-p.z*.11),s=0.,rot=6.2831*float((x4.x&1)*8+(i4.y&1)*4+(x4.x&2)+(i4.y&2)/2)/16.;vec2 asp=vec2(px.x/px.y,1.);float rad=min(R*proj/-p.z*.5,.22);
for(int i=0;i<14;i++){float t=(float(i)+.5)/14.,g=rot+float(i)*2.39996*1.7;vec3 w=P(v+vec2(cos(g),sin(g))*asp*rad*t)-p;float vv=dot(w,w),f=max(R*R-vv,0.);s+=f*f*f*max((dot(w,n)-.002+.0015*p.z)/(vv+.0006),0.);}
gl_FragColor=vec4(max(0.,1.-s*.48/(pow(R,6.)*14.)),p.z,0.,1.);}`, false);
  const soft = mat({ t: { value: null }, d: { value: new T.Vector2() } }, `uniform sampler2D t;uniform vec2 d;void main(){ivec2 q=ivec2(gl_FragCoord.xy),top=textureSize(t,0)-1;vec2 m=texelFetch(t,q,0).rg;float s=m.r,w=1.;
for(int i=-2;i<=2;i++)if(i!=0){vec2 n=texelFetch(t,clamp(q+ivec2(d)*i,ivec2(0),top),0).rg;float k=(abs(i)>1?.5:1.)*max(0.,1.-abs(n.g-m.g)*30.);s+=n.r*k;w+=k;}gl_FragColor=vec4(s/w,m.g,0.,1.);}`, false);
  // The screen can have more pixels than the picture (a close look on a sharp screen), so places go by v and not by pixel number.
  // Each pixel takes from the four spots around it, and leaves out those that belong to something nearer or further away
  const out = mat({ tColor: { value: main.texture }, tAO: { value: half.texture } }, `uniform sampler2D tColor,tAO;void main(){ivec2 q=ivec2(v*vec2(textureSize(tDepth,0))),h=(q-1)>>1,top=textureSize(tAO,0)-1;float z=Z(q),s=0.,w=0.;
for(int y=0;y<2;y++)for(int x=0;x<2;x++){ivec2 o=ivec2(x,y);vec2 g=mix(vec2(.25),vec2(.75),equal(o,1-(q&1))),t=texelFetch(tAO,clamp(h+o,ivec2(0),top),0).rg;float k=(max(0.,1.-abs(t.g-z)*30.)+.001)*g.x*g.y;s+=t.r*k;w+=k;}
vec3 c=texture2D(tColor,v).rgb;float a=s/w,l=dot(c,vec3(.3,.6,.1));gl_FragColor=vec4(c*mix(a,1.,smoothstep(1.5,6.,l)),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`, true);
  return { target: main, setSize(w, h) { main.setSize(w, h); for (const t of [far, half, across]) t.setSize(w >> 1, h >> 1); ao.uniforms.px.value.set(1 / (w >> 1), 1 / (h >> 1)); }, render() { const t = r.info; r.setRenderTarget(main); r.render(scene, camera); const keep = { ...t.render }; const e = camera.projectionMatrix.elements; ao.uniforms.proj.value = e[5]; eye.value.set(1 / e[0], 1 / e[5], e[10], e[14]); quad.material = thin; r.setRenderTarget(far); r.render(s2, cam); quad.material = ao; r.setRenderTarget(half); r.render(s2, cam); quad.material = soft; for (const [from, to, x, y] of [[half, across, 1, 0], [across, half, 0, 1]]) { soft.uniforms.t.value = from.texture; soft.uniforms.d.value.set(x, y); r.setRenderTarget(to); r.render(s2, cam); } quad.material = out; r.setRenderTarget(null); r.render(s2, cam); Object.assign(t.render, keep); } };
}
