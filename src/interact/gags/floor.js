// 會自己走路的東西共用：哪裡是空地、走過去會不會撞到、地面多高。空地的定義跟玩家走路一樣（player.boxes），再加上地上的小東西與打開的門。
import { Box3, MathUtils, Raycaster, Vector3 as V } from 'three';
const X = 1.8, Z = 2.19;
export function createFloor(ctx) {
  const { world, player } = ctx, ray = new Raycaster(), rugs = []; world.scene.traverse(o => { if (o.isMesh && /^rug/.test(o.name)) rugs.push(new Box3().setFromObject(o)); });
  const inside = (o, root) => { for (let x = o; x; x = x.parent) if (x === root) return true; return false; };
  const gap = (x, z, r, list) => Math.min(X - Math.abs(x), Z - Math.abs(z), ...list.map(b => Math.hypot(x - MathUtils.clamp(x, b.min.x, b.max.x), z - MathUtils.clamp(z, b.min.z, b.max.z)))) - r;
  const api = {
    ground: (x, z, r = 0) => rugs.reduce((y, b) => (x > b.min.x - r && x < b.max.x + r && z > b.min.z - r && z < b.max.z + r ? Math.max(y, b.max.y) : y), 0),
    // 擋路的東西：大傢俱、地上的小東西、打開的門；tall 連打開的抽屜也算（從上面落下時）。走路時也不穿過玩家
    blocks(self, tall) { const low = b => b.min.y < (tall ? 1.3 : .15), { x, z } = player.pos, me = new Box3(new V(x - .16, 0, z - .16), new V(x + .16, 1.7, z + .16));
      return [...player.boxes, me, ...ctx.pickup.items.filter(i => i !== self && i.visible && i !== ctx.pickup.held && i !== ctx.pickup.out).map(i => new Box3().setFromObject(i)).filter(low), ...ctx.interact.parts.parts.filter(p => p.t > .02 || p.goal).map(p => new Box3().setFromObject(p.o)).filter(low)]; },
    free: (x, z, r, list) => gap(x, z, r, list) >= 0,
    // 直線走過去有沒有路。一開始就貼著東西時，只要越走越開就算有路
    line(a, b, r, list) { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .04) || 1; let was = gap(a.x, a.z, r, list); for (let i = 1; i <= n; i++) { const g = gap(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n, r, list); if (g < 0 && g < was - 1e-4) return false; was = g; } return was >= 0; },
    nearest(x, z, r, list) { let best = null, d = 9; for (let u = -1.7; u <= 1.7; u += .1) for (let w = -2.1; w <= 2.1; w += .1) { const q = Math.hypot(u - x, w - z); if (q < d && gap(u, w, r, list) >= 0) { d = q; best = new V(u, 0, w); } } return best; },
    random: () => new V((Math.random() * 2 - 1) * 1.6, 0, (Math.random() * 2 - 1) * 2),
    // 從 a 到 b 的一束射線都沒有碰到東西（side：往兩旁各撐開多少）
    clear(a, b, self, side, ends = 0) { const d = b.clone().sub(a), far = d.length() - ends, s = new V(-d.z, 0, d.x).normalize().multiplyScalar(side), u = new V(0, side, 0); if (far <= 0) return true; d.normalize(); if (!s.lengthSq()) s.set(side, 0, 0);
      for (const o of [new V(), s, s.clone().negate(), u, u.clone().negate()]) { ray.set(a.clone().add(o), d); ray.far = far; if (ray.intersectObjects(world.scene.children, true).some(h => { if (!h.object.isMesh || /glass/.test(h.object.name) || inside(h.object, self) || inside(h.object, world.camera)) return false; for (let x = h.object; x; x = x.parent) if (!x.visible) return false; return true; })) return false; } return true; },
    // 原位還空著嗎（s：pickup 記的位置）
    vacant(o, s) { world.scene.updateMatrixWorld(true); const at = s.p.localToWorld(s.pos.clone()), b = new Box3().setFromObject(o), size = b.getSize(new V()), r = Math.min(size.x, size.z) / 2, me = new Box3(new V(at.x - r, at.y + .012, at.z - r), new V(at.x + r, at.y + Math.max(.02, size.y), at.z + r)); return !ctx.pickup.items.some(i => i !== o && i.visible && i !== ctx.pickup.held && new Box3().setFromObject(i).intersectsBox(me)); },
    // 上面有沒有疊著別的東西
    loaded(o) { const b = new Box3().setFromObject(o); return ctx.pickup.items.some(i => { if (i === o || !i.visible) return false; const q = new Box3().setFromObject(i); return q.min.y > b.min.y + .01 && q.min.y < b.max.y + .03 && q.max.x > b.min.x && q.min.x < b.max.x && q.max.z > b.min.z && q.min.z < b.max.z; }); },
  };
  return api;
}
