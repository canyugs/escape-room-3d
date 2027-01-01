// How water looks: the shaders for water in a cup, falling water and puddles, and the picture of the room that is seen through a glass.
import * as T from 'three';
const V = T.Vector3, LAYER = 5;
const ROOM = { min: [-1.8, 0, -2.2], max: [1.8, 2.5, 2.2] };
// 查「從 p 往 d 看出去是什麼」：房間當成一個盒子，加上容器底下那個平面。圖是從 uEye 拍的：玻璃杯用從杯子自己的位置拍的那張，其他用傢俱反光用的那張
const LOOK = `
#include <common>
uniform samplerCube uRoom, uStudio; uniform mat4 uTo; uniform vec3 uEye; uniform float uClose, uGain, uTime;
vec3 seen(vec3 p, vec3 d, float rough, float base){ p=(uTo*vec4(p,1.)).xyz; d=normalize(mat3(uTo)*d); vec3 lo=vec3(${ROOM.min.map(x => x.toFixed(2))}), hi=vec3(${ROOM.max.map(x => x.toFixed(2))});
  vec3 t=(mix(lo,hi,step(0.,d))-p)/(d+vec3(equal(d,vec3(0.)))*1e-5); float k=max(0.,min(t.x,min(t.y,t.z))); if(uClose<.5&&d.y<-1e-3){ float b=(base-p.y)/d.y; if(b*length(d.xz)<.5) k=min(k,max(0.,b)); }
  return textureLod(uRoom,normalize(p+d*k-uEye),max(rough,uClose*2.6)).rgb*uGain; }
vec3 shine(vec3 p, vec3 d, float base){ return uClose>.5?textureLod(uStudio,d,.5).rgb:seen(p,d,.3,base); }
float schlick(float c){ return .02+.98*pow(1.-clamp(c,0.,1.),5.); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f*=f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
`, END = `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;
export const BODY = { vs: `attribute float kind; varying vec3 vP; varying float vK; flat varying vec3 vC; void main(){ vP=position; vK=kind; vC=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`,
  // 光從水面進去轉彎，在杯子裡走到另一面再轉彎出來（太斜就整個反射，再走一次）：杯裡的倒影、放大、水面下的亮邊都是這樣來的
  fs: LOOK + `uniform mat4 modelMatrix; uniform vec3 uN; uniform float uH, uFloor, uR0, uSlope, uRip, uBase, uThin; varying vec3 vP; varying float vK; flat varying vec3 vC;
float wide(float y){ return uR0+uSlope*(y-uFloor); }
vec3 around(vec3 p){ return normalize(vec3(p.x,-uSlope*length(p.xz),p.z)); }
vec3 top(vec3 p){ float r=length(p.xz), e=max(0.,wide(p.y)-r); vec2 o=p.xz/max(r,1e-4); vec3 n=uN; n.xz-=o*.75*exp(-e/.0011);
  float a=sin(r*420.-uTime*26.)*.6+sin(dot(p.xz,vec2(260.,170.))+uTime*19.)*.5; vec2 s=o*a+vec2(cos(dot(p.xz,vec2(-190.,240.))-uTime*17.))*.35; n.xz+=s*uRip; return normalize(n); }
void main(){ vec3 I=normalize(vP-vC), N=vK>1.5?top(vP):vK>.5?vec3(0.,-1.,0.):around(vP); float under=(uH-dot(uN,vP)); if(vK<.5) N=normalize(N+uN*.8*smoothstep(.0014,0.,under)); if(uThin>.5&&vK<1.5) discard; if(dot(N,I)>-.02) N=normalize(N-I*(dot(N,I)+.02)); mat3 W=mat3(modelMatrix); vec3 w=(modelMatrix*vec4(vP,1.)).xyz;
  float F=schlick(-dot(N,I)); vec3 back=shine(w,normalize(W*reflect(I,N)),uBase);
  if(uThin>.5||uThin<-.5){ float rim=vK>1.5?exp(-max(0.,wide(vP.y)-length(vP.xz))/.0012):0.; float body=uThin>.5?.2:.07; gl_FragColor=vec4(back*(F*(uThin>.5?2.2:1.)+rim*.12),clamp(F+body+rim*.22,0.,1.)); } else {
  vec3 p=vP, d=refract(I,N,.7502), o=d; float len=0.; vec4 under2=vec4(0.); for(int i=0;i<3;i++){
    float t=1., f; int hit=0; vec3 q; float a=dot(d.xz,d.xz)-uSlope*uSlope*d.y*d.y, R=wide(p.y), b=dot(p.xz,d.xz)-uSlope*R*d.y, c=dot(p.xz,p.xz)-R*R, z=b*b-a*c; if(z>0.&&abs(a)>1e-6){ f=(-b+sqrt(z))/a; if(f>1e-5&&f<t){ t=f; hit=1; } }
    if(d.y<0.){ f=(uFloor-p.y)/d.y; if(f>1e-5&&f<t){ t=f; hit=2; } } float u=dot(uN,d); if(u>0.){ f=(uH-dot(uN,p))/u; if(f>1e-5&&f<t){ t=f; hit=3; } }
    if(hit==0) t=.01; p+=d*t; len+=t; vec3 n=hit==1?around(p):hit==2?vec3(0.,-1.,0.):hit==3?top(p):d; o=refract(d,-n,1.333); if(dot(o,o)>.1) break; if(hit==2&&i<2) under2=vec4(seen((modelMatrix*vec4(p,1.)).xyz,normalize(W*vec3(d.x,-.8,d.z)),.6,uBase),.6); d=reflect(d,n); o=d; }
  vec3 through=mix(seen((modelMatrix*vec4(p,1.)).xyz,normalize(W*o),.4,uBase),under2.rgb,under2.a)*exp(-len*vec3(3.4,1.1,.8)); float soft=uClose*(1.-smoothstep(.78,.93,uN.y));   // 近看又傾著：直接從杯口看進去，背景是糊的，折射太重會像金屬
  if(soft>0.){ vec3 g=textureLod(uStudio,normalize(W*vec3(vP.x,.02,vP.z)),5.).rgb; vec3 s=seen(w,normalize(W*mix(I,refract(I,N,.7502),.45)),1.2,uBase); s=s*exp(-len*vec3(3.4,1.1,.8))*.86+g*.13; through=mix(through,mix(s,through,.12),soft); back=mix(back,min(back,g*1.6),soft*.6); }
  gl_FragColor=vec4(mix(through,back,vK>1.5?F:F*.6),1.); }${END}}` };
export const JET = { vs: `attribute vec4 a, b; varying vec3 vN, vW; void main(){ vec3 d=b.xyz-a.xyz; float l=length(d); d=l>1e-5?d/l:vec3(0.,1.,0.); vec3 x=normalize(cross(d,abs(d.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))), z=cross(x,d); float r=mix(a.w,b.w,step(.5,position.y+.5)); vN=x*normal.x+d*normal.y+z*normal.z; vW=mix(a.xyz,b.xyz,step(0.,position.y))+vN*r; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
  fs: LOOK + `varying vec3 vN, vW; void main(){ vec3 N=normalize(vN), I=normalize(vW-cameraPosition); float F=schlick(-dot(N,I)); vec3 R=reflect(I,N), g=textureLod(uStudio,N,4.).rgb; gl_FragColor=vec4(mix(seen(vW,normalize(mix(I,refract(I,N,.7502),1.-uClose*.6)),.8,-9.)*.96+uClose*g*.1,uClose>.5?textureLod(uStudio,R,2.5).rgb:shine(vW,R,-9.),F),1.);${END}}` };
// 一灘水：貼在原本的面上，只畫圈圈裡面。輸出的顏色是疊加的反光，透明度是把底下的東西變深多少
export const SPOT = { vs: `varying vec3 vP, vW; varying vec3 vN; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*vec3(0.,0.,1.)); gl_Position=projectionMatrix*viewMatrix*w; }`,
  fs: LOOK + `uniform mat4 modelMatrix; uniform float uR, uWet, uSeed, uDark, uLong; uniform int uKind; varying vec3 vP, vW, vN; void main(){ if(abs(vP.z)>(uKind==1?.05:.012)) discard; vec2 p=vec2(vP.x,vP.y>0.?vP.y:vP.y/uLong); float l=length(p); if(l>uR*1.3) discard; vec2 o=p/max(l,1e-5);
  float edge=uR*(.78+.34*noise(o*1.6+uSeed)+.14*noise(o*4.5+uSeed*2.)), d=edge-l; if(uKind==1){ float f=noise(vP.xy*240.+uSeed)*.5+noise(vP.xy*70.)*.5, k=smoothstep(-.004,.012+.08*uR,d+(f-.5)*.009); gl_FragColor=vec4(0.,0.,0.,uDark*k*smoothstep(0.,.5,uWet)); return; }
  if(uKind==2){ gl_FragColor=vec4(0.,0.,0.,(uDark+.1*smoothstep(.003,0.,d))*smoothstep(0.,.0012,d+(noise(vP.xy*500.)-.5)*.0012)*smoothstep(0.,.5,uWet)); return; }
  if(d<0.) discard; float thick=.0045, s=exp(-d/thick), line=smoothstep(.0002,.0009,d)*smoothstep(.0034,.0012,d), on=smoothstep(0.,.3,uWet); vec3 e=normalize(mat3(modelMatrix)*vec3(o,0.)), N=normalize(vN+e*s*.9+.012*(noise(vP.xy*60.)-.5)*e), I=normalize(vW-cameraPosition); float F=schlick(-dot(N,I)), aa=smoothstep(0.,max(fwidth(d),1e-5),d); gl_FragColor=vec4(shine(vW,reflect(I,N),-9.)*(F*2.4+line*.12)*aa*on,clamp(F+uDark*(1.-line*.6)+s*.1,0.,1.)*aa*on);${END}}` };
export function createLook(ctx, now) {
  const { world } = ctx, { scene, closeup, L } = world, phys = ctx.physics, { p, q, v, m4, small } = now, quiet = o => { o.raycast = () => {}; o.userData.ghost = true; o.layers.set(LAYER); o.castShadow = o.receiveShadow = false; return o; };
  const all = { uRoom: { value: null }, uStudio: { value: null }, uTo: { value: new T.Matrix4() }, uClose: { value: 0 }, uGain: { value: 1 }, uTime: { value: 0 }, uEye: { value: new V(0, 1.3, .2) } }, own = { uRoom: { value: null }, uEye: { value: new V() } }, shader = (s, u, o) => new T.ShaderMaterial({ uniforms: { ...all, ...u }, vertexShader: s.vs, fragmentShader: s.fs, ...o }), over = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };
  for (const c of [world.camera, closeup.camera]) c.layers.enable(LAYER);   // 只有這兩個鏡頭看得到水：拍環境時不能拍到它自己
  // Called once every cup is known
  const through = glass => {
    // 從杯子的位置往六面拍房間，折射才看得到桌面和旁邊的東西。杯子換了地方、燈光變了、旁邊的東西動過才重拍，一格最多一面
    const rt = new T.WebGLCubeRenderTarget(small ? 128 : 256, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), eyes = new T.CubeCamera(.008, 200, rt), PACE = small ? 5 : 2; let face = 6, done = false, lit = '', count = 0, stirred = false; own.uRoom.value = rt.texture; eyes.coordinateSystem = world.renderer.coordinateSystem; eyes.updateCoordinateSystem();
    // Places and shadows are taken as they were on the screen a frame ago: the room itself is drawn right after this and works them out then, once instead of twice. The very first picture has no frame before it
    const shoot = i => { const r = world.renderer, map = r.shadowMap, was = [r.getRenderTarget(), glass.o.visible, world.camera.visible], need = map.needsUpdate, auto = scene.matrixWorldAutoUpdate; glass.o.visible = world.camera.visible = false; if (done) map.needsUpdate = scene.matrixWorldAutoUpdate = false; r.setRenderTarget(rt, i); r.render(scene, eyes.children[i]); r.setRenderTarget(was[0]); if (done) { map.needsUpdate = need; scene.matrixWorldAutoUpdate = auto; } [, glass.o.visible, world.camera.visible] = was; };
    // Whether the glass, or the water that shows the same picture, may be on the screen soon: well around the edges too, so the picture is ready before a turn of the head gets there
    const cone = new T.Frustum(), wide = new T.PerspectiveCamera(), ball = new T.Sphere(), seen = b => { const c = world.camera; if (now.drops.length) return true; wide.fov = Math.min(150, c.fov + 50); wide.aspect = Math.max(1, c.aspect); wide.near = c.near; wide.far = c.far; wide.updateProjectionMatrix(); cone.setFromProjectionMatrix(m4.multiplyMatrices(wide.projectionMatrix, c.matrixWorldInverse)); return cone.intersectsSphere(ball.set(b, .4)); };
    const view = () => { if (!glass || now.near || !glass.V || !scene.environment) return; count++; const sig = [L.hue, L.ceiling, L.lamp, L.tv > .02, Math.round(L.curtain * 10)].join(), b = p.copy(glass.at).addScaledVector(v.set(0, 1, 0).applyQuaternion(glass.turn || q.identity()), glass.floor + .03); if (count % 30 === 0) { const a = phys.awake > 0; if (stirred && !a) lit = ''; stirred = a; }
      if (face > 5) { const far = b.distanceTo(eyes.position); if (far < .02 && sig === lit) return; if (far < .3 && far > .02 && glass.vel.lengthSq() > 1e-4) return; lit = sig; face = 0; eyes.position.copy(b); eyes.updateMatrixWorld(true); }
      if (!done) { own.uEye.value.copy(eyes.position);for (; face < 6; face++) shoot(face); done = true; return; } if (count % PACE || world.busy || !seen(b)) return; /* the room's own reflections are being taken: after them, as each side draws the whole room and this one shows them too */ shoot(face++); if (face > 5) own.uEye.value.copy(eyes.position); };
    return view;
  };
  return { all, own, shader, over, quiet, through };
}
