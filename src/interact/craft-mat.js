import * as T from 'three';
// The cutting mat: an A4 sheet of matte green rubber with rounded corners and a bevelled edge, printed with a centimetre grid. All sizes in millimetres; the print is true to size.
// The grid, the rulers and the angle lines are worked out for every pixel, so they stay sharp however close one looks and fade evenly from afar. The texture only holds what cannot be worked out: worn rubber, old cuts and the numbers. It has one channel, so the whole mat takes less memory than a colour picture of a quarter of it.
export const MAT = { size: [300, 210], thick: 1.5, round: 4.5, bevel: .35, border: 5, px: 8.5, cell: [8, 4], cellPx: 16, across: 16 };
const { size: [W, H], thick, round, bevel, border, px, cell: [CW, CH], cellPx, across } = MAT, COLS = W - border * 2, ROWS = H - border * 2, SIDE = -9;
const LAST = COLS / 10, SIGNS = [...Array.from({ length: LAST + 1 }, (_, i) => String(i)), '45°', '60°'];
const TW = Math.ceil(W * px / 4) * 4, SH = Math.ceil(H * px), TOP = SH + 16, TH = TOP + Math.ceil(SIGNS.length / across) * CH * cellPx;
// Always the same numbers, so the mat has the same wear and the same old cuts on every visit
const dice = s => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; };

// Mid grey is untouched rubber, darker and lighter is how far it leans to either side, at twice the strength it is shown with.
// x runs along the long side and y towards the player, both from the far left corner. The numbers are in rows below the wear
export function print() {
  const c = document.createElement('canvas'), g = (c.width = TW, c.height = TH, c.getContext('2d', { willReadFrequently: true })), R = dice(7), tint = (k, a) => `rgba(${k > 0 ? '255,255,255' : '0,0,0'},${a * 2})`;
  g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, TW, TH); g.save(); g.beginPath(); g.rect(0, 0, TW, SH); g.clip();
  // rubber: slow patches first, then fine grain
  for (let i = 0; i < 120; i++) { const x = R() * TW, y = R() * SH, r = (12 + R() * 26) * px, s = g.createRadialGradient(x, y, 0, x, y, r), k = i % 2 || -1; s.addColorStop(0, tint(k, .035)); s.addColorStop(1, tint(k, 0)); g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2); }
  const t = document.createElement('canvas'); t.width = t.height = 256; const q = t.getContext('2d'), d = q.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = R(); d.data.fill(v > .5 ? 255 : 0, i, i + 3); d.data[i + 3] = Math.abs(v - .5) * 60; } q.putImageData(d, 0, 0); g.fillStyle = g.createPattern(t, 'repeat'); g.fillRect(0, 0, TW, SH);
  // old cuts: mostly along the grid, thin and pale, each with a dark lip; they go through the print
  g.scale(TW / W, SH / H); g.translate(border, border); g.lineWidth = .11;
  for (let i = 0; i < 210; i++) { const a = (R() < .7 ? Math.round(R() * 2) * 90 + (R() - .5) * 7 : R() * 180) * Math.PI / 180, l = 5 + R() ** 2 * (i % 9 ? 42 : 110), x = 8 + R() * (COLS - 16), y = 6 + R() * (ROWS - 12), u = Math.cos(a) * l / 2, v = Math.sin(a) * l / 2; for (const [o, k, m] of [[.09, -1, .24], [0, 1, .08 + R() * .15]]) { g.strokeStyle = tint(k, m); g.beginPath(); g.moveTo(x - u + o, y - v + o); g.lineTo(x + u + o, y + v + o); g.stroke(); } }
  g.restore(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; SIGNS.forEach((s, i) => { g.font = `600 ${(/°/.test(s) ? 1.8 : 2.1) * cellPx}px Arial,sans-serif`; g.fillText(s, (i % across + .5) * CW * cellPx, TOP + (Math.floor(i / across) + .5) * CH * cellPx); });
  const all = g.getImageData(0, 0, TW, TH).data, one = new Uint8Array(TW * TH); for (let i = 0; i < one.length; i++) one[i] = all[i * 4]; c.width = c.height = 0;
  const m = new T.DataTexture(one, TW, TH, T.RedFormat); m.magFilter = T.LinearFilter; m.minFilter = T.LinearMipmapLinearFilter; m.generateMipmaps = true; m.anisotropy = 16; m.needsUpdate = true; return m;
}

const f = (...l) => l.map(v => (+v).toFixed(4)).join(','), rgb = s => `vec3(${f(...[1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255))})`;
// `d` is how many millimetres one pixel covers. A line thinner than that keeps its width and gets paler instead, which is what stops it from flickering
const HELP = `
float matLine(float q,float w,float d){return clamp((.5*(max(w,d)+d)-abs(q))/d,0.,1.)*min(1.,w/d);}
float matLines(float x,float e,float w,float d){return mix(matLine(mod(x+.5*e,e)-.5*e,w,d),w/e,smoothstep(.25,.5,d/e));}
float matTicks(float s,float o,float d,float e){vec3 l=clamp((vec3(1.7,1.2,.75)-o)/e+.5,0.,1.);return max(max(matLines(s,10.,.12,d)*l.x,matLines(s,5.,.12,d)*l.y),matLines(s,1.,.12,d)*l.z);}
float matBox(vec2 p,vec2 h,float r){vec2 q=abs(p)-h+r;return min(max(q.x,q.y),0.)+length(max(q,0.))-r;}`;
// Colours are mixed as they are printed, in display space, and turned into light at the end
const FACE = `
{ const vec2 WHOLE=vec2(${f(W, H)}),SPAN=vec2(${f(COLS, ROWS)}),SHEET=vec2(${f(TW, TH)}),CELL=vec2(${f(CW, CH)});
  vec2 p=vMapUv,gx=dFdx(p),gy=dFdy(p),d=max(sqrt(gx*gx+gy*gy),vec2(1e-4)),q=p-${f(border)},v=vec2(q.x,SPAN.y-q.y); float one=max(d.x,d.y); vec3 c=${rgb('#317059')};
  if(p.y>${f(SIDE / 2)}){ c=${rgb('#24634f')}; float a=0.,frame=matBox(q-SPAN*.5,SPAN*.5,0.);
    if(frame<=0.){ vec2 thin=vec2(matLines(v.x,10.,.15,d.x),matLines(v.y,10.,.15,d.y))*.5,wide=vec2(matLines(v.x,50.,.36,d.x),matLines(v.y,50.,.36,d.y))*.62,g=max(thin,wide);
      a=1.-(1.-g.x)*(1.-g.y); for(int i=0;i<2;i++){ vec2 k=i==0?vec2(${f(Math.SQRT1_2, Math.SQRT1_2)}):vec2(${f(Math.sqrt(.75), .5)}); a=1.-(1.-a)*(1.-.42*matLine(dot(v,vec2(k.x,-k.y)),.16,length(k*d))); } }
    else{ bool lies=v.y<0.||v.y>SPAN.y; vec2 o=max(-v,v-SPAN); float s=lies?v.x:v.y,far=lies?o.y:o.x,n=floor(s/10.+.5),end=lies?SPAN.x:SPAN.y;
      if(min(o.x,o.y)<.06&&s>-.06&&s<end+.06) a=.7*matTicks(s,far,lies?d.x:d.y,lies?d.y:d.x);
      vec2 at=lies?vec2(s-n*10.,v.y<0.?q.y-SPAN.y-2.95:q.y+2.9):vec2(v.x<0.?v.x+3.05:v.x-SPAN.x-3.05,n*10.-s); bool shown=lies?n>=0.&&n<=${f(LAST)}:n>0.&&n*10.<SPAN.y;
      if(lies&&v.y>SPAN.y){ for(int i=0;i<2;i++){ float x=s-(i==0?${f(ROWS + 5)}:${f(ROWS / Math.tan(Math.PI / 3))}); if(abs(x)<2.3){ at.x=x; n=${f(LAST + 1)}+float(i); shown=true; } } }
      if(shown&&abs(at.x)<${f(CW / 2)}&&abs(at.y)<${f(CH / 2)}){ vec2 m=SHEET/${f(cellPx)},w=vec2(mod(n,${f(across)}),floor(n/${f(across)})); a=max(a,.85*clamp(textureGrad(map,((w+.5)*CELL+at+vec2(0.,${f(TOP / cellPx)}))/m,gx/m,gy/m).r*2.008-1.008,0.,1.)); } }
    a=max(a,.75*matLine(frame,.4,one)); c=mix(c,${rgb('#d6e2a0')},a);
    vec2 m=WHOLE*SHEET/vec2(SHEET.x,${f(SH)}); float t=textureGrad(map,p/m,gx/m,gy/m).r-.50196; c=mix(c,t>0.?${rgb('#d0ecd2')}:${rgb('#00160f')},abs(t));
    c=mix(c,${rgb('#5d9a82')},clamp((matBox(p-WHOLE*.5,WHOLE*.5,${f(round)})+${f(bevel)})/one+.5,0.,1.)); }
  diffuseColor*=sRGBTransferEOTF(vec4(c,1.)); }`;
// The bevel is painted by distance from the edge and not by its own faces, so from afar it blends into the green instead of flickering
export const rubber = map => Object.assign(new T.MeshStandardMaterial({ map, roughness: .95 }), { onBeforeCompile: s => { s.fragmentShader = s.fragmentShader.replace('void main() {', HELP + '\nvoid main() {').replace('#include <map_fragment>', FACE); }, customProgramCacheKey: () => 'craft_mat' });

// A closed solid exactly as large as the plain box it stands for, in millimetres, centred like one. Its texture coordinates are millimetres on the print too, and far off it for the plain sides
export function sheet() {
  const N = 6, pos = [], nor = [], uv = [];
  const ring = inset => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([x, z], i) => Array.from({ length: N + 1 }, (_, k) => { const a = (i + k / N) * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), r = round - inset; return { x: x * (W / 2 - round) + c * r, z: z * (H / 2 - round) + s * r, c, s }; }));
  const out = ring(0), top = ring(bevel), n = out.length, y = thick / 2;
  const add = (p, h, m, t) => { pos.push(p.x, h, p.z); nor.push(...m); uv.push(...t); }, face = p => [p.x + W / 2, p.z + H / 2], side = () => [0, SIDE], mid = { x: 0, z: 0 };
  const wall = (a, ha, b, hb, up, e) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n, k = Math.hypot(1, up), m = p => [p.c / k, up / k, p.s / k]; for (const [p, h] of [[a[i], ha], [a[j], ha], [b[i], hb], [a[j], ha], [b[j], hb], [b[i], hb]]) add(p, h, m(p), e(p)); } };
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; for (const p of [mid, top[j], top[i]]) add(p, y, [0, 1, 0], face(p)); for (const p of [mid, out[i], out[j]]) add(p, -y, [0, -1, 0], side()); }
  wall(top, y, out, y - bevel, 1, face); wall(out, y - bevel, out, -y, 0, side);
  const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(a, s)); return g;
}
