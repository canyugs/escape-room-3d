// How big are the staples really, wherever they are? Works from the drawn corners, not from constants.
// In the page. Every row that is drawn, in the room, in a box or on the bench, in millimetres: pitch = one stripe of the texture, wide and leg = the outside of the row, n = its stripes. px = how wide one staple is on the screen, facing the eye
export const sizes = () => {
  const { T, world: w, I } = room, steel = I.staples.samples().room[0].material, out = [], v = new T.Vector3(), B = I.staples.bench, EACH = 108; // corners of one row; in a box the rows lie one after another
  const look = (m, scale, cam, where) => {
    const { position: p, uv } = m.geometry.attributes, end = Math.min(p.count, m.geometry.drawRange.start + m.geometry.drawRange.count); m.updateWorldMatrix(true, false);
    for (let k = 0; k < end; k += EACH) {
      const at = [], u = []; for (let i = k; i < k + EACH; i++) { at.push(new T.Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); u.push(uv.getX(i)); }
      const lo = Math.min(...u), n = Math.max(...u) - lo, crown = at.slice(0, 36), near = crown.filter((_, i) => u[i] - lo < .5), other = crown.filter((_, i) => u[i] - lo > .5), short = l => l.filter(d => d.length() > 1e-9).sort((a, b) => a.length() - b.length())[0];
      const z = short(other.map(a => a.clone().sub(near[0]))).normalize(), y = short(near.map(a => a.clone().sub(near[0]))).normalize(), x = new T.Vector3().crossVectors(y, z).normalize(), span = d => { const l = at.map(a => a.dot(d)); return Math.max(...l) - Math.min(...l); };
      const mid = at.reduce((s, a) => s.add(a), new T.Vector3()).divideScalar(EACH), pitch = span(z) / n, deep = -v.copy(mid).applyMatrix4(cam.matrixWorldInverse).z; out.push({ where, n: Math.round(n), pitch: pitch * scale, wide: span(x) * scale, leg: span(y) * scale, px: pitch / deep / Math.tan(cam.fov * Math.PI / 360) * innerHeight / 2 });
    }
  }, all = (scene, scale, cam, name) => scene.traverseVisible(m => { const a = m.isMesh && m.geometry.attributes; if (a?.uv && a.color && a.position.count % EACH === 0 && (B || m.material === steel)) look(m, scale, cam, name(m)); });
  if (B) all(w.closeup.scene, 100, w.closeup.camera, m => B.g.some(g => g.rows.some(r => r.mesh === m)) ? 'mat' : 'box'); else all(w.scene, 1000, w.camera, m => { for (let o = m; o; o = o.parent) if (o.userData.prop) return o.userData.prop; return '?'; });
  return out;
};
// In the page. Films the newest row on the bench until it is called with false: how wide one of its staples is on the screen in every frame, as drawn
export const film = on => {
  if (!on) { const l = window.filmed; window.filmed = null; return l; }
  const B = room.I.staples.bench, cam = room.world.closeup.camera, v = new room.T.Vector3(), n = B.g.length, l = window.filmed = [];
  const f = () => { if (window.filmed !== l) return; const m = B.g.length > n && B.g.at(-1).rows[0].mesh; if (m) { m.updateWorldMatrix(true, false); const deep = -m.getWorldPosition(v).applyMatrix4(cam.matrixWorldInverse).z; l.push(.48 / 100 * m.scale.x / deep / Math.tan(cam.fov * Math.PI / 360) * innerHeight / 2); } requestAnimationFrame(f); }; f();
};
