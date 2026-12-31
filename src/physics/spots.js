// Where there is room: free spots, what lies in a drawer or under a table top.
import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
import { ANY, group, ITEM, SOLID } from '../common.js';
const V = T.Vector3, Q = T.Quaternion, UP = new T.Vector3(0, 1, 0);
export function spots(lab) {
  const { W, live, byCol, parts, meshes, skin, there, step } = lab;
  return {
    asked: 0,
    each(i, p, q, f) { const e = new V(), r = new Q(); for (const c of skin(i)) { if (c.frame) continue; /* 骨架就在整片紙裡面，查空位看整片就夠了 */ const wp = c.translationWrtParent(), wr = c.rotationWrtParent(); if (f(c, e.copy(wp).applyQuaternion(q).add(p), r.copy(q).multiply(new Q(wr.x, wr.y, wr.z, wr.w)))) return true; } return false; },
    clear(o, p, q, alone, skip) {
      const i = live.get(o), ok = skip ? c => there(c) && !skip.has(c.handle) : there;
      if (!alone && this.along?.(o).some(([c, l, r]) => !this.clear(c, l.clone().applyQuaternion(q).add(p), q.clone().multiply(r), false, skip))) return false; /* 容器裡裝著東西：連伸出開口的部分一起看 */
      return !this.each(i, p, q, (c, cp, cq) => W.intersectionWithShape(cp, cq, c.shape, undefined, ANY, undefined, i.body, ok));
    },
    fall(o, p, q, far, skip) {
      const i = live.get(o), side = new Set(skip), ok = skip ? c => there(c) && !side.has(c.handle) : there;
      let d = far;
      this.each(i, p, q, (c, cp, cq) => { for (;;) { /* 略過的不會再碰到，所以一定會停；桶子一個就有十幾塊 */ const h = W.castShape(cp, cq, { x: 0, y: -1, z: 0 }, c.shape, 0, far, true, undefined, ANY, undefined, i.body, ok); if (skip && h && h.time_of_impact < 1e-4) { side.add(h.collider.handle); continue; } if (h) d = Math.min(d, h.time_of_impact); break; } return false; });
      return d;
    },   // 給了 skip 時，p 是稍微抬高的位置：一開始就重疊的在旁邊或上面，不是底下撐著它的
    reach(o, from, dir, far) { const h = W.castRay(new R.Ray(from, dir), far, true, undefined, ANY, undefined, live.get(o)?.body); return h ? h.timeOfImpact : far; },
    // 輕放：在瞄準的點附近找一個放得下的位置，只往旁邊挪一點點；真的沒空位就放在上面，讓重心決定會不會倒
    // 一個位置要行，得整個外形都沒碰到東西、底下 2.4 到 4.5 公分有東西接著。只要有一塊不行就是不行，而隔壁的位置多半是同一塊不行，所以先問上次不行的那塊，也先看底下的距離對不對，對了才問有沒有碰到；耳機有二十塊，不用每個位置都問完
    spot(o, p, q, may) { const l = this.look(o, p, q, may); for (;;) { const r = l.next(); if (r.done) return r.value; } },
    // 跟 spot() 一樣，只是每看一個位置就停一下，讓 hunt() 決定這一格還要不要往下看。asked：總共問了引擎幾次
    *look(o, p, q, may = () => true) {
      const t = new V(), at = new V(), { body } = live.get(o), own = skin(live.get(o)).filter(c => !c.frame).map(c => { const a = c.translationWrtParent(), b = c.rotationWrtParent(); return { shape: c.shape, p: new V(a.x, a.y, a.z).applyQuaternion(q), q: q.clone().multiply(new Q(b.x, b.y, b.z, b.w)) }; }), low = [...own], first = (l, k) => { if (k) l.unshift(...l.splice(k, 1)); };
      const hits = c => ++this.asked && W.intersectionWithShape(at.copy(c.p).add(t), c.q, c.shape, undefined, ANY, undefined, body, there), down = (c, far) => ++this.asked && (W.castShape(at.copy(c.p).add(t), c.q, { x: 0, y: -1, z: 0 }, c.shape, 0, far, true, undefined, ANY, undefined, body, there)?.time_of_impact ?? far);
      const clear = (k = 0) => { for (; k < own.length; k++) if (hits(own[k])) { first(own, k); return false; } return !this.along?.(o).some(([c, l, r]) => !this.clear(c, l.clone().applyQuaternion(q).add(t), q.clone().multiply(r))); };
      const fall = (far, least = 0) => { for (let k = 0; k < low.length; k++) { far = Math.min(far, down(low[k], far)); if (far < least) { first(low, k); break; } } return far; };
      let best = null;
      for (let r = 0; r <= .1; r += .0125) for (let k = 0, n = r ? 12 : 1; k < n; k++) {
        yield;
        const a = k / n * 6.28319, near = !best && r < .03;   // 還沒有備用的位置時，要知道離底下到底多遠
        t.set(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r);
        if (Math.abs(t.x) > 1.78 || Math.abs(t.z) > 2.18 || !may(t) || hits(own[0])) continue;
        if (near && !clear(1)) continue;
        const d = near ? fall(.08) : fall(.045, .024);   // 4.5 公分以上一律不收，再往下看也不會變成收，所以只看到那裡
        if (d >= .024 && d < .045) { if (near || clear(1)) return t.setY(t.y - Math.max(0, d - .0008)).clone(); }
        else if (near) best = t.clone().setY(t.y - Math.max(0, d - .0008));
      }
      if (best) return best; for (let y = .02; y < .6; y += .02) { yield; t.set(p.x, p.y + y, p.z); if (may(t) && clear()) return t.setY(t.y - Math.max(0, fall(.08) - .0008)).clone(); } return p.clone(); },
    // 存檔裡沒有的東西：原本的地方空著就放那裡；被別的東西佔了，就在同一片地上由近到遠找一塊空的
    make(o) {
      const p = o.position.clone(), q = o.quaternion, t = new V();
      p.y += .004;
      W.timestep = 2e-4;
      step();
      for (let r = 0; r < 1.6; r += .08) for (let k = 0, n = r ? 16 : 1; k < n; k++) {
        const a = k / n * 6.28319;
        t.set(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r);
        if (Math.abs(t.x) > 1.68 || Math.abs(t.z) > 2.08 || !this.clear(o, t, q)) continue;
        if (r) { o.position.copy(t).setY(t.y - Math.max(0, this.fall(o, t, q, .08) - .0008)); this.adopt(o, true); /* 直接貼地放好：只要有一樣在動，整間都睡不著，抱枕會慢慢滑掉 */ }
        return;
      }
      this.adopt(o, false);
    },
    // 往上找空位。spot() 找不到時會回傳起點，那裡可能正好在壓著它的盒子裡面：真的空著才算數
    gap(i, p, q, may) { const to = this.spot(i.o, p, q, may); return this.clear(i.o, to, q) && to; },
    // 這一點在哪個抽屜裡
    drawer(c) {
      let home;
      for (const k of parts) if (/__drawer_/.test(k.o.name)) {
        k.o.updateWorldMatrix(true, false);
        const l = k.o.worldToLocal(c.clone()), b = k.inside ||= (() => {
          const m = k.o.matrixWorld.clone().invert(), x = new T.Box3();
          for (const g of meshes(k.o, g => { for (let q = g; q && q !== k.o; q = q.parent) if (live.has(q)) return false; return true; })) x.union(new T.Box3().setFromBufferAttribute(g.geometry.attributes.position).applyMatrix4(m.clone().multiply(g.matrixWorld)));
          return x;
        })();
        if (b.containsPoint(l)) home = k;
      }
      return home;
    },
    // 在抽屜裡的這一點，頭上有沒有桌面或上一格蓋著：有的話，多高、以及哪些位置可以去。夾在前板上緣那條縫裡的，中心比抽屜高一點點，可以從前面出來
    lid(c, up = .02) { const p = new V().copy(c), k = this.drawer(p), at = k || this.drawer(p.setY(c.y - up)), h = at && this.roof(c, at.o, .3); return h && { o: at.o, y: c.y + h.timeOfImpact, in: (x, z) => { const l = at.o.worldToLocal(p.set(x, c.y, z)), { min, max } = at.inside; return !k || (l.x > min.x && l.x < max.x && l.z > min.z && l.z < max.z); } }; },
    roof(c, o, far) { return W.castRay(new R.Ray(c, UP), far, true, undefined, group(ITEM, SOLID), undefined, undefined, d => byCol.get(d.handle)?.own !== o); },
    // 外框（中心、邊、角）有哪些點在抽屜裡、頭上又被蓋住。確定有一部分在桌面底下，才連已經陷進桌面裡的角也算：單純放在桌上、陷下去一點的，要能往上退
    roofed(i) { const { min, max } = i.local, t = i.body.translation(), r = i.body.rotation(), q = new Q(r.x, r.y, r.z, r.w), s = max.clone().sub(min), at = [0, .5, 1], all = at.flatMap(x => at.flatMap(y => at.map(z => new V(x, y, z).multiply(s).add(min).applyQuaternion(q).add(t)))), find = up => all.map(p => [p, this.lid(p, up)?.o]).filter(l => l[1]); return find(.02).length ? find(.035) : []; }
  };
}
