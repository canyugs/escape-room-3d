// The card boxes the craft material comes in: a tray, a lid hinged along its back edge, and the rows lying inside.
// One merged mesh per kind of row. Its draw range is what is left, so a row taken is a row gone and nothing is built again.
import * as T from 'three';
const V = T.Vector3, CARD = .0006, LAP = .0002, RIM = .005, WIDE = 112 * Math.PI / 180, TIME = .28;
// An open box in one connected piece, so that its hull is the whole box. `skin` is the outside with the rim, `lining` the inside
function tray(w, h, d, c = CARD) {
  const ring = (x, z, y) => [[-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z]], [a, b, e, f] = [ring(w / 2, d / 2, 0), ring(w / 2, d / 2, h), ring(w / 2 - c, d / 2 - c, h), ring(w / 2 - c, d / 2 - c, c)];
  const make = quads => { const p = quads.flatMap(([i, j, k, l]) => [i, j, k, i, k, l].flat()), g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.computeVertexNormals(); return g; }, round = (lo, hi) => [0, 1, 2, 3].map(i => { const j = (i + 1) % 4; return [lo[j], lo[i], hi[i], hi[j]]; });
  return { skin: make([[a[0], a[1], a[2], a[3]], ...round(a, b), ...round(b, e)]), lining: make([...round(e, f), [f[3], f[2], f[1], f[0]]]) };
}
// `lots`: { kind: { shape, material, at: [[x, y, z], …] } } in millimetres from the middle of the floor, bottom row first. Rows lie along x
function heap({ shape, material, at }) {
  const g = new T.BufferGeometry(), one = shape.clone().rotateY(Math.PI / 2).scale(.001, .001, .001), n = one.attributes.position.count;
  for (const [k, a] of Object.entries(one.attributes)) { const all = new Float32Array(a.array.length * at.length); at.forEach((p, i) => { all.set(a.array, i * a.array.length); if (k === 'position') for (let j = 0; j < a.array.length; j++) all[i * a.array.length + j] += p[j % 3] * .001; }); g.setAttribute(k, new T.BufferAttribute(all, a.itemSize)); }
  const m = new T.Mesh(g, material); m.receiveShadow = true; m.visible = false; m.position.y = CARD; return { m, n, full: at.length, left: at.length };
}
export function carton({ id, size: [w, h, d], card, lid, ink, inside, title, sub, lots }) {
  const o = new T.Group(), top = new T.Group(), dull = color => new T.MeshStandardMaterial({ color, roughness: .8 }), part = (g, m, to) => { const x = new T.Mesh(g, m); x.castShadow = x.receiveShadow = true; to.add(x); return x; };
  const body = tray(w, h, d), cap = tray(w + LAP * 2, RIM, d + LAP * 2), stuff = Object.fromEntries(Object.entries(lots).map(([k, l]) => [k, heap(l)])); part(body.skin, dull(card), o); const hidden = [part(body.lining, dull(inside), o)];
  // The lid is a tray upside down. Its origin is the crease at the back, where it turns
  top.position.set(0, h - .002, -d / 2 - LAP); const over = g => g.rotateX(Math.PI).translate(0, RIM, d / 2 + LAP); part(over(cap.skin), dull(lid), top); hidden.push(part(over(cap.lining), dull(inside), top)); o.add(top, ...Object.values(stuff).map(s => s.m)); hidden.push(...Object.values(stuff).map(s => s.m));
  const l = document.createElement('canvas'); l.width = 256; l.height = Math.round(256 * d / w); const g = l.getContext('2d'), m = l.height / 170; g.fillStyle = lid; g.fillRect(0, 0, 256, l.height); g.fillStyle = ink; g.textAlign = 'center'; g.font = `700 ${52 * Math.min(1, m * 1.2)}px "PingFang TC","Noto Sans TC",sans-serif`; g.fillText(title, 128, 84 * m); g.font = `600 ${34 * Math.min(1, m * 1.2)}px sans-serif`; g.fillText(sub, 128, 134 * m); const t = new T.CanvasTexture(l); t.colorSpace = T.SRGBColorSpace;
  const face = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, RIM + .0002, d / 2 + LAP), new T.MeshStandardMaterial({ map: t, roughness: .7 })); top.add(face); top.userData.moves = true; /* the lid keeps its own angle, leaving the close view must not put it back */ o.name = o.userData.prop = id;
  const lift = k => { top.rotation.x = -WIDE * k; for (const x of hidden) x.visible = k > 0; }, room = k => { lift(k); const b = new T.Box3().setFromObject(o, true); return { mid: b.getCenter(new V()), size: b.getSize(new V()).toArray() }; }, ways = [room(1), room(0)].reverse(); let at = 0, open = false;
  const show = s => s.m.geometry.setDrawRange(0, s.left * s.n), all = Object.values(stuff);
  return { o, get open() { return open; }, get moving() { return at !== +open; }, left: k => stuff[k].left, full: k => stuff[k].full, view: () => ways[+open], mid: () => ways[0].mid.clone().lerp(ways[1].mid, at),
    // `now` skips the swing
    set(to, now) { open = to; if (now) lift(at = +open); }, swing(dt) { at = T.MathUtils.clamp(at + (open ? dt : -dt) / TIME, 0, 1); lift(at * at * (3 - 2 * at)); },
    // Runs `f` as if the lid already stood where it is going, for whoever has to know the final outline
    settled(f) { const was = at; lift(+open); for (const s of all) s.m.visible = false; const r = f(); lift(was * was * (3 - 2 * was)); return r; },
    // The last row of a kind stays gone until the next one is wanted. Then a fresh pack goes in
    take(k) { const s = stuff[k]; if (!s.left) s.left = s.full; s.left--; show(s); }, back(k) { const s = stuff[k]; s.left = Math.min(s.full, s.left + 1); show(s); },
    get state() { return [+open, ...all.map(s => s.left)]; }, set state(l) { const ok = Array.isArray(l) && l.length === all.length + 1; all.forEach((s, i) => { const n = ok ? l[i + 1] : s.full; s.left = Number.isInteger(n) && n >= 0 && n <= s.full ? n : s.full; show(s); }); this.set(ok && l[0] === 1, true); } };
}
