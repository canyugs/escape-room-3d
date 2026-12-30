// How staples, sticks and the cutting mat look: textures, materials and the shape of one row.
import * as T from 'three';
import * as G from './staple-geometry.js';
import { print, rubber, sheet } from './craft-mat.js';
const shapes = new Map();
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
  // Each wire is round: normals lean to both sides across one stripe, which gives metal its fine glints
  const round = (() => {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 4;
    const g = c.getContext('2d');
    for (let i = 0; i < 32; i++) { const x = (i + .5) / 16 - 1; g.fillStyle = `rgb(${Math.round(127.5 + 127.5 * x * .8)},128,${Math.round(127.5 + 127.5 * Math.sqrt(1 - x * x * .64))})`; g.fillRect(i, 0, 1, 4); }
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  })();
  const steel = new T.MeshStandardMaterial({ map: lines, color: '#e4e7ea', metalness: .82, roughness: .3, vertexColors: true }), shiny = Object.assign(steel.clone(), { envMapIntensity: 1.7, roughness: .26, metalness: .92, normalMap: round, normalScale: new T.Vector2(.8, .8) }), lit = shiny.clone();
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
