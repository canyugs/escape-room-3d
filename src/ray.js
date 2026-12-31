// A ray sent through the room (what is under the crosshair, where a drop of water lands) tried every triangle of everything its way passes near: 3 to 5 ms at a time on a slow computer, a visible hitch in one frame.
// Triangles that follow each other in a model lie close together, so each run of 64 gets a box and three only tries the runs whose box the ray meets. Same triangles, same order, same sums: the hits are the same, there are only fewer misses to work out
import { Box3, Mesh, Vector3 } from 'three';
const RUN = 64 * 3, FEW = RUN * 4, known = new WeakMap(), box = new Box3(), at = new Vector3(), plain = Mesh.prototype._computeIntersections;
const boxes = (P, I, count) => {
  const out = new Float64Array(Math.ceil(count / RUN) * 6);
  for (let i = 0, k = 0; i < count; i += RUN, k += 6) {
    box.makeEmpty();
    for (let j = i, end = Math.min(count, i + RUN); j < end; j++) box.expandByPoint(at.fromBufferAttribute(P, I ? I.getX(j) : j));
    box.expandByScalar(1e-6 + 1e-6 * Math.max(...box.min.toArray().map(Math.abs), ...box.max.toArray().map(Math.abs))); // a flat run is a box without a thickness
    box.min.toArray(out, k);
    box.max.toArray(out, k + 3);
  }
  return out;
};
function some(ray, hits, local) {
  const g = this.geometry, P = g.attributes.position, I = g.index, count = I ? I.count : P?.count;
  if (!P || count < FEW || this.isSkinnedMesh || g.morphAttributes.position || Array.isArray(this.material)) return plain.call(this, ray, hits, local);
  const ver = (P.isInterleavedBufferAttribute ? P.data.version : P.version) + '/' + (I ? I.version : ''); let e = known.get(g);
  if (!e || e.P !== P || e.I !== I || e.ver !== ver || e.count !== count) { known.set(g, { P, I, ver, count, b: null }); return plain.call(this, ray, hits, local); } // cloth and leaves change shape all the time: boxes are only worth making for a shape that is met twice
  const b = e.b ||= boxes(P, I, count), { start, count: many } = g.drawRange, end = Math.min(count, start + many);
  if (start % 3) return plain.call(this, ray, hits, local);
  try {
    for (let i = 0, from = -1; i < count + RUN; i += RUN) { // one turn past the end, for the runs still waiting
      const k = i / RUN * 6, meets = i < count && local.intersectsBox(box.set(box.min.fromArray(b, k), box.max.fromArray(b, k + 3)));
      if (meets) { if (from < 0) from = i; continue; }
      if (from < 0) continue;
      const a = Math.max(start, from), z = Math.min(end, i); from = -1;
      if (z > a) { g.drawRange.start = a; g.drawRange.count = z - a; plain.call(this, ray, hits, local); }
    }
  } finally { g.drawRange.start = start; g.drawRange.count = many; }
}
some.plain = plain; // the check compares the two
Mesh.prototype._computeIntersections = some;
