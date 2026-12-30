import * as T from 'three';
// 模型還沒到時的替身：名稱與零件都照 MODULES.md
export function standIn(name, [w, d, h]) {
  const g = new T.Group(), m = new T.MeshStandardMaterial({ color: '#a39a8c', roughness: .7 }), add = (n, s, p, par = g) => { const o = new T.Mesh(new T.BoxGeometry(...s), m); o.name = n; o.position.set(...p); par.add(o); return o; }, node = (n, p, ry = 0) => { const o = new T.Object3D(); o.name = n; o.position.set(...p); o.rotation.y = ry; g.add(o); return o; };
  const screen = (n, y, z) => { const o = new T.Mesh(new T.PlaneGeometry(w * .95, w * .95 * 9 / 16), new T.MeshStandardMaterial()); const uv = o.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); o.name = n; o.position.set(0, y, z); g.add(o); }; g.name = name; g.userData.standIn = true;
  if (name === 'desk') { add('', [w, .03, d], [0, h - .015, 0]); add('', [.03, h, d], [-w / 2 + .015, h / 2, 0]); add('', [.03, h, d], [w / 2 - .015, h / 2, 0]); [1, 2, 3].forEach(i => { const p = node('desk__drawer_' + i, [.45, h - .02 - i * .15, d / 2]); add('', [.4, .13, .02], [0, 0, 0], p); add('', [.38, .01, .5], [0, -.06, -.26], p); }); }
  else if (name === 'cabinet') { add('', [w, .03, d], [0, h - .015, 0]); add('', [w, .03, d], [0, .03, 0]); add('', [w, h, .02], [0, h / 2, -d / 2]); [-1, 1].forEach(s => add('', [w / 2, h - .06, .02], [-s * w / 4, 0, 0], node('cabinet__door_' + (s < 0 ? 'l' : 'r'), [s * w / 2, h / 2, d / 2]))); }
  else if (name === 'bookshelf') { [-1, 1].forEach(s => add('', [.02, h, d], [s * w / 2, h / 2, 0])); add('', [w, h, .01], [0, h / 2, -d / 2]); for (let i = 0; i < 6; i++) { add('', [w, .02, d], [0, .05 + i * .345, 0]); node('bookshelf__surface_' + (i + 1), [0, .06 + i * .345, 0]); } }
  else if (name === 'chair') { const s = node('chair__seat', [0, 0, 0]); add('', [w, .08, d], [0, .44, 0], s); add('', [w, .5, .06], [0, .75, -d / 2], s); node('chair__sit', [0, 1.15, 0], Math.PI); }
  else {
    add('', [w, h, d], [0, h / 2, 0]);
    if (name === 'bed') node('bed__sit', [-.45, 1.1, .3], Math.PI * .8);
    if (name === 'computer' || name === 'tv') screen(name + '__screen', h - w * .3, d / 2 + .002);
    if (/lamp|ceil/.test(name)) { const b = add(name + '__bulb', [.06, .06, .06], [0, name[0] === 'c' ? -.03 : h, 0]); b.material = new T.MeshStandardMaterial({ color: '#fff' }); }
    if (name === 'wall_switch') add('wall_switch__rocker', [.03, .05, .01], [0, h / 2, d / 2]);
  }
  return g;
}
