// 選取：準心或手指按的那一點看到什麼、選到什麼
import * as T from 'three'; import { toView } from './common.js';
export function createPick(ctx, regs) {
  const { world, interact: I } = ctx, { camera } = world, ray = new T.Raycaster(), fwd = new T.Vector3(), ndc = new T.Vector2();
  const through = e => { ndc.set(...toView(e.clientX, e.clientY)); ray.setFromCamera(ndc, camera); };   // 從畫面上按的那一點看進房間
  ctx.rayUV = (e, mesh) => { through(e); ray.far = 9; return ray.intersectObject(mesh, false)[0]?.uv; };
  // 視線最先碰到的東西、多遠、碰到哪一點、哪一塊
  function front(dir) {
    ray.set(camera.position, dir);
    ray.far = 5;
    const hit = ray.intersectObjects(world.scene.children, true).find(h => {
      for (let x = h.object; x; x = x.parent) if (!x.visible || x === I.pickup.hand || x === I.toss.o || x === I.band.ammo || x === camera) return false;
      return h.object.isMesh && !/glass/.test(h.object.name);
    }), d = hit?.distance ?? 5;
    let o = hit?.object;
    while (o && !regs.has(o)) o = o.parent;
    return [o, d, hit?.point, hit?.object];
  }
  // 小東西在準心碰到的那一面後面一點點也選得到，比較好拿；但要露得出來：外框（跟著東西一起轉，斜躺的飛鏢才不會多出空的角）的角、邊、面和中心共 27 點，全被那件家具（關著的抽屜、櫃門、櫃子、桌面）擋住，就是隔著東西，不能拿。窗簾和別的小東西不算擋住
  const eyeRay = new T.Raycaster(), spot = new T.Vector3(), size = new T.Vector3(), PART = [0, .5, 1], item = x => { for (; x; x = x.parent) if (I.pickup.items.includes(x)) return true; return false; };
  const snug = new T.Box3(), piece = new T.Box3(), inv = new T.Matrix4(), rel = new T.Matrix4();
  function hidden(o, face) {
    if (!face || /curtain/.test(face.name) || item(face)) return false; let r = face; while (r.parent && r.parent !== world.scene) r = r.parent; if (!r.userData.prop) r = face;   // 牆、地板、窗台是一片一片的，只看碰到的那一片
    snug.makeEmpty(); inv.copy(o.matrixWorld).invert(); o.traverse(m => { if (!m.isMesh) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); snug.union(piece.copy(m.geometry.boundingBox).applyMatrix4(rel.multiplyMatrices(inv, m.matrixWorld))); });
    snug.getSize(size);
    for (let k = 13; k < 40; k++) {
      eyeRay.far = spot.set(PART[k % 3], PART[(k / 3 | 0) % 3], PART[(k / 9 | 0) % 3]).multiply(size).add(snug.min).applyMatrix4(o.matrixWorld).sub(camera.position).length() - .004;
      eyeRay.set(camera.position, spot.normalize());
      if (!eyeRay.intersectObject(r, true).some(h => h.object.isMesh && !/glass/.test(h.object.name) && !item(h.object))) return false;
    }
    return true;
  }
  const ring = new T.Box3();
  function pick(dir) {
    const [o, d, at, face] = front(dir), H = I.pickup.held, B = I.band.o;
    pick.at = at;
    pick.o = o;
    if (at && d <= 2.4 && B.visible && (!H || I.band.pairs(H, B)) && ring.setFromObject(B).expandByScalar(.004).containsPoint(at)) return B; /* 橡皮筋中間是空的：看著圈裡面就是在看它，不要選到旁邊比較高的東西 */
    const dart = !H && I.darts.near(ray.ray, Math.min(d, 2.4));
    if (dart && !hidden(dart, face)) return dart;
    if (!(H && I.band.pairs(H, o)) && !(H && (H === I.band.o || I.band.fits(H))) && o && d <= (regs.get(o).reach || 2.4) && !/__drawer|curtain/.test(o.name)) return o;
    let best = o && d <= (regs.get(o).reach || 2.4) ? o : null, bd = Math.min(d, 2.4) + .06;
    const b = new T.Box3(), v = new T.Vector3();
    for (const i of I.pickup.items) { if (!i.visible || (H && !I.band.pairs(H, i))) continue; b.setFromObject(i).expandByScalar(.018); if (ray.ray.intersectBox(b, v) && v.distanceTo(camera.position) < bd && !hidden(i, face)) { bd = v.distanceTo(camera.position); best = i; } }
    return best;
  }
  const touchAt = (o, dir) => { ray.set(camera.position, dir); ray.far = 5; return ray.intersectObject(o, true)[0]?.point; };
  return { ray, fwd, ndc, through, front, pick, touchAt };
}
