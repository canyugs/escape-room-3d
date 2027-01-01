// The parts of the room that never move (walls, skirting, window frame, sockets, the air conditioner's body) are some sixty meshes that share six materials, and each was handed to the graphics card on its own, again for every view and every shadow.
// Here those of one material are drawn as one mesh. The parts themselves stay where they are, with their names, for whatever looks for them, points at them or wets them; only cameras no longer see them.
import * as T from 'three';
// Not the door casing: its pieces overlap in one plane, and which of them shows there depends on the order they are drawn in
const STILL = /^(aircon(_pipe|_line|_slot)?$|outlet_|window_(frame|sash|track)_|door_(leaf$|mould_|rose$)|skirting_|rug_edge_|wall_(door|left|right|window)$)/, UNSEEN = 10;   // no camera looks at layer 10, every ray does
for (const k of ['intersectObject', 'intersectObjects']) { const plain = T.Raycaster.prototype[k]; T.Raycaster.prototype[k] = function (...a) { this.layers.enable(UNSEEN); return plain.apply(this, a); }; }
const join = list => {
  const first = list[0].geometry.attributes, out = new T.BufferGeometry(), at = new T.Vector3(), turn = new T.Matrix3(), index = []; let total = 0, from = 0;
  for (const m of list) total += m.geometry.attributes.position.count;
  for (const [n, a] of Object.entries(first)) out.setAttribute(n, new T.BufferAttribute(new Float32Array(total * a.itemSize), a.itemSize));
  for (const m of list) {
    const g = m.geometry, count = g.attributes.position.count, many = g.index?.count ?? count; turn.getNormalMatrix(m.matrixWorld);
    for (const n of Object.keys(first)) {
      const a = g.attributes[n], b = out.attributes[n];
      for (let i = 0; i < count; i++) {
        if (n === 'position') { at.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); b.setXYZ(from + i, at.x, at.y, at.z); } else if (n === 'normal') { at.fromBufferAttribute(a, i).applyMatrix3(turn).normalize(); b.setXYZ(from + i, at.x, at.y, at.z); } else for (let k = 0; k < a.itemSize; k++) b.setComponent(from + i, k, a.getComponent(i, k));
      }
    }
    for (let i = 0; i < many; i++) index.push(from + (g.index ? g.index.getX(i) : i));
    from += count;
  }
  out.setIndex(index); out.computeBoundingSphere(); return out;
};
export function mergeStill(scene) {
  const kinds = new Map(), made = []; scene.updateMatrixWorld(true);
  scene.traverseVisible(m => {
    if (!m.isMesh || !STILL.test(m.name) || Array.isArray(m.material) || m.material.transparent || m.geometry.attributes.tangent || m.matrixWorld.determinant() <= 0) return;
    const k = [m.material.uuid, m.castShadow, m.receiveShadow, m.renderOrder, m.layers.mask, ...Object.entries(m.geometry.attributes).map(([n, a]) => n + a.itemSize).sort()].join(); if (!kinds.has(k)) kinds.set(k, []); kinds.get(k).push(m);
  });
  for (const list of kinds.values()) {
    if (list.length < 2) continue; const one = new T.Mesh(join(list), list[0].material);
    Object.assign(one, { name: 'still_' + list[0].material.name, castShadow: list[0].castShadow, receiveShadow: list[0].receiveShadow, renderOrder: list[0].renderOrder, matrixAutoUpdate: false, raycast() {} });
    one.userData.ghost = true; one.userData.parts = list; scene.add(one); for (const m of list) m.layers.set(UNSEEN); made.push(one);
  }
  return made;
}
