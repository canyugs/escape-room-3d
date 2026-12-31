// How staples, sticks and the cutting mat look: textures, materials and the shape of one row.
import * as T from 'three';
import * as G from './staple-geometry.js';
import { print, rubber, sheet } from './craft-mat.js';
const shapes = new Map(), STEPS = 17;
// Every wire is equally wide, but on the screen one may cover only two or three pixels. A glint narrower than that is caught on some wires and missed on others, so they seem to differ in size.
// So each pixel shows the average over a short piece of the row, WIDE pixels long and at most one whole wire: seen close nothing changes, and from afar a row turns evenly grey and stays as bright.
// The averages are worked out beforehand in the texture `round`, so this costs one look per pixel, the same as a plain normal map. What the lean varies within that piece becomes a glint that is wider along the row only (NEAR and FAR: how much wider).
// The end of a row shows one wire from the side: there is no way along the row there, and its glint is round.
// DIM: an even grey looks brighter than thin bright lines with the same light in them. TINT: the slightly cold colour of `lines`
const even = s => {
  s.fragmentShader = s.fragmentShader
    .replace('#include <lights_physical_pars_fragment>', `vec3 along; vec2 rough;
float glint(vec3 h, float nh) { float x = dot(along, h) / rough.x, y2 = max(0., 1. - nh * nh - pow2(dot(along, h))) / pow2(rough.y), d = x * x + y2 + nh * nh; return RECIPROCAL_PI / (rough.x * rough.y * d * d); }
${T.ShaderChunk.lights_physical_pars_fragment.replace(/D_GGX\(\s*alpha,\s*dotNH\s*\)/g, 'glint(halfDir, dotNH)')}`)
    .replace('void main() {', `#define WIDE 2.5
#define NEAR 4.
#define FAR .5
#define DIM .3
#define TINT vec3(.956, 1., 1.053)
void main() {
  float wide = min(1., WIDE * length(vec2(dFdx(vMapUv.x), dFdy(vMapUv.x))));
  vec4 wire = texture2D(normalMap, vec2(vMapUv.x, (wide * float(STEPS - 1) + .5) / float(STEPS)));`.replaceAll('STEPS', STEPS))
    .replace('#include <map_fragment>', 'diffuseColor.rgb *= wire.g * TINT * (1. - DIM * wide);')
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  rough = vec2(sqrt(pow2(pow2(roughnessFactor)) + mix(NEAR, FAR, min(1., wide * 2.)) * wire.b), pow2(roughnessFactor));
  roughnessFactor = sqrt(rough.x);`)
    .replace('#include <normal_fragment_maps>', 'normal = normalize(tbn * vec3(wire.r * normalScale.x, 0., sqrt(1. - wire.r * wire.r))); along = tbn[0] - normal * dot(tbn[0], normal); along *= dot(along, along) > 1e-6 ? inversesqrt(dot(along, along)) : 0.;')
    .replace('#include <emissivemap_fragment>', `#ifdef USE_EMISSIVEMAP
  totalEmissiveRadiance *= wire.g * TINT;
#endif`);
};
export function createLook() {
  const lines = (() => {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 4;
    const g = c.getContext('2d'), e = g.createLinearGradient(0, 0, 16, 0);
    for (const [k, v] of [[0, '#82868c'], [.18, '#b9bdc2'], [.5, '#f1f3f5'], [.82, '#b9bdc2'], [1, '#82868c']]) e.addColorStop(k, v);
    g.fillStyle = e;
    g.fillRect(0, 0, 16, 4);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  })();
  // Each wire is round: normals lean to both sides across one stripe, which gives metal its fine glints. Across: one wire. Upwards: the average over an ever longer piece, from one point to a whole wire.
  // Red: how far it leans, green: how bright the stripe is, blue: how much the lean varies within that piece
  const round = (() => {
    const W = 32, FINE = 16, N = W * FINE, tone = lines.image.getContext('2d').getImageData(0, 0, 16, 1).data, bright = [...Array(16).keys()].map(i => new T.Color().setRGB(0, tone[i * 4 + 1] / 255, 0, T.SRGBColorSpace).g), data = new Float32Array(W * STEPS * 4);
    const at = i => { const u = ((i + .5) / N % 1 + 1) % 1, t = u * 16 - .5, k = Math.floor(t), m = t - k; return [(u * 2 - 1) * .8, bright[(k + 16) % 16] * (1 - m) + bright[(k + 1) % 16] * m]; };
    for (let y = 0; y < STEPS; y++) for (let x = 0; x < W; x++) {
      const n = Math.max(FINE, Math.round(N * y / (STEPS - 1))), from = Math.round((x + .5) * FINE - n / 2);
      let light = 0, lean = 0, square = 0;
      for (let i = from; i < from + n; i++) { const [l, b] = at(i); light += b; lean += l * b; square += l * l * b; }
      lean /= light;
      data.set([lean, light / n, y ? square / light - lean * lean : 0, 1], (y * W + x) * 4);
    }
    const t = new T.DataTexture(Uint16Array.from(data, v => T.DataUtils.toHalfFloat(v)), W, STEPS, T.RGBAFormat, T.HalfFloatType);
    t.wrapS = T.RepeatWrapping;
    t.minFilter = t.magFilter = T.LinearFilter;
    t.needsUpdate = true;
    return t;
  })();
  const steel = new T.MeshStandardMaterial({ map: lines, color: '#e4e7ea', metalness: .82, roughness: .3, vertexColors: true }), shiny = Object.assign(steel.clone(), { onBeforeCompile: even, envMapIntensity: 1.7, roughness: .26, metalness: .92, normalMap: round, normalScale: new T.Vector2(.8, .8) }), lit = Object.assign(shiny.clone(), { onBeforeCompile: even });
  Object.assign(lit, { emissive: new T.Color('#aebccb'), emissiveMap: lines, emissiveIntensity: .3 }); // the bench has its own studio light to reflect, and a selected row only gets a little brighter
  // Paper sticks and cotton, plain and matt
  const paper = new T.MeshStandardMaterial({ color: '#f3efe6', roughness: .9 }), glow = Object.assign(paper.clone(), { emissive: new T.Color('#aebccb'), emissiveIntensity: .25 }), skin = (r, on) => G.isStick(r) ? on ? glow : paper : on ? lit : shiny;
  const stick = r => {
    const l = G.length(r.n), parts = [new T.CylinderGeometry(1.2, 1.2, l - (r.k === G.SWAB ? 4 : 0), 14), ...(r.k === G.SWAB ? [1, -1].map(e => new T.CapsuleGeometry(2.4, G.COTTON - 4.8, 6, 14).translate(0, e * (l - G.COTTON) / 2, 0)) : [])].map(b => b.rotateX(Math.PI / 2).toNonIndexed()), g = new T.BufferGeometry();
    for (const k of ['position', 'normal']) g.setAttribute(k, new T.Float32BufferAttribute(parts.flatMap(b => [...b.attributes[k].array]), 3));
    return g;
  };
  // One row in millimetres. The texture draws one stripe per staple. The faces inside the channel are darker, as little light gets in there, so the opening between the legs reads at a glance
  const shape = r => {
    const { n } = r, id = n + (r.k || 0) * 1000;
    let g = shapes.get(id);
    if (g) return g;
    if (G.isStick(r)) { shapes.set(id, g = stick(r)); return g; }
    const pos = [], uv = [], nor = [], col = [];
    for (const [k, [c, h]] of G.plates(r).entries()) {
      const b = new T.BoxGeometry(h[0] * 2, h[1] * 2, h[2] * 2).translate(...c).toNonIndexed(), p = b.attributes.position;
      for (let i = 0; i < p.count; i++) uv.push(p.getZ(i) / G.PITCH + n / 2, (k ? p.getY(i) : p.getX(i)) / G.PITCH);
      for (let i = 0; i < p.count; i++) { const m = b.attributes.normal, s = (k ? m.getX(i) * -c[0] > .5 : m.getY(i) < -.5) ? .24 : 1; col.push(s, s, s); }
      pos.push(...p.array);
      nor.push(...b.attributes.normal.array);
    }
    g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    shapes.set(id, g);
    return g;
  };
  // The same mat twice: on the desk and, a thousand times larger, under the bench
  const face = print(), slab = sheet().scale(.001, .001, .001), board = () => { const m = new T.Mesh(slab, rubber(face)); m.castShadow = m.receiveShadow = true; m.name = 'craft_mat'; return m; };
  return { shape, skin, board, steel, shiny, lit, paper, glow };
}
