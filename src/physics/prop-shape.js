// The shape, weight and centre of gravity of one loose thing.
import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
import { MAT, spec } from './materials.js';
import { flat, lean, pieces, pillar, plate, S1, squared, thin, top } from './shapes.js';
import { BODY, CHAIR, FLOOR, ITEM, SOLID } from '../common.js';
const V = T.Vector3, Q = T.Quaternion, UP = new T.Vector3(0, 1, 0);
// 一圈圈緊挨著纏上去的橡皮筋：一圈一個凸塊，十八圈就佔掉整把筷子槍的一大半計算。大小差不多、只往一個方向錯開又貼在一起的，當成同一塊
const snug = P => {
  for (let n = 0; n < P.length; n++) for (let m = n + 1; m < P.length; m++) {
    const p = P[n], q = P[m], off = a => Math.abs(q.b.min[a] - p.b.min[a]) > .001 || Math.abs(q.b.max[a] - p.b.max[a]) > .001;
    if (p.lax || q.lax || Math.max(p.s.length(), q.s.length()) > .03 || ['x', 'y', 'z'].filter(off).length > 1 || !p.b.clone().expandByScalar(.0004).intersectsBox(q.b)) continue;
    const b = p.b.clone().union(q.b);
    P.splice(m, 1);
    P[n] = { ...p, t: [...p.t, ...q.t], b, s: b.getSize(new V()), c: b.getCenter(new V()) };
    m = n;
  }
  return P.sort((a, c) => c.s.length() - a.s.length());
};
export function propShape(lab) {
  const { W, live, byCol, meshes, put } = lab;
  return {
    shape(o) {
      const i = live.get(o), n = o.userData.prop, sheet0 = o.userData.paper, [mat, kg, k, ang = .6, lin = .08] = sheet0 ? [sheet0.mat, sheet0.kg, {}, sheet0.ang, sheet0.lin] : spec(n);
      for (const c of i.cols) { byCol.delete(c.handle); W.removeCollider(c, false); }
      i.cols = [];
      i.lax = null;
      o.updateWorldMatrix(true, true);
      const inv = o.matrixWorld.clone().invert(), ms = meshes(o, m => {
        for (let x = m; x !== o; x = x.parent) if (!x.visible) return false;
        return m.geometry.attributes.position && !(k.only && !k.only.test(m.material.name) && !k.parts?.test(m.material.name));
      }), all = sheet0 ? sheet0.pts : ms.flatMap(m => {
        const a = m.geometry.attributes.position, q = inv.clone().multiply(m.matrixWorld);
        return Array.from({ length: a.count }, (_, j) => new V().fromBufferAttribute(a, j).applyMatrix4(q));
      }), b = i.local = new T.Box3().setFromPoints(all), split = mat === 'leaf' && !!sheet0?.rods, add = (d, hits = FLOOR | SOLID | ITEM | BODY | CHAIR) => {
        const c = put(d, i.body, mat, ITEM, hits, i);
        if (c) { i.cols.push(c); if (sheet0?.air?.leaf && hits & ITEM) c.setActiveHooks(R.ActiveHooks.FILTER_CONTACT_PAIRS); }
      }, round = s => Math.min(.0016, Math.min(s.x, s.y, s.z) * .22), hull = (p, hits) => {
        p = thin(p, k.hull && mat === 'cloth'); if (mat !== 'leaf') p = lean(p, k.hull && mat === 'cloth' ? .0015 : .0003);
        const e = new T.Box3().setFromPoints(p), s = e.getSize(new V()), m = e.getCenter(new V()), r = round(s);
        add(r < 1e-4 ? R.ColliderDesc.convexHull(flat(p)) : R.ColliderDesc.roundConvexHull(flat(p.map(v => v.clone().sub(m).multiply(new V(1 - 2 * r / s.x, 1 - 2 * r / s.y, 1 - 2 * r / s.z)).add(m))), r), hits);
      }, brick = e => { const s = e.getSize(new V()), m = e.getCenter(new V()), r = round(s); add(R.ColliderDesc.roundCuboid(s.x / 2 - r, s.y / 2 - r, s.z / 2 - r, r).setTranslation(m.x, m.y, m.z)); };   // 邊角都帶一點圓：真的東西沒有刀刃般的角，引擎也才分得清正反面
      // 多邊形的平底引擎只給一個接觸點，會慢慢陷到地板、或一直輕輕搖；疊四塊方板才有四個角可以踩。它們跟底重疊，不另外計重
      const stand = (r, h, y) => { for (let j = 0; j < 4; j++) { add(R.ColliderDesc.cuboid(r * .94, h, r * .39).setTranslation(0, y, 0).setRotation({ x: 0, y: Math.sin(j * .3927), z: 0, w: Math.cos(j * .3927) })); i.cols.at(-1).bare = true; } };
      // 鑰匙圈也一樣：十二個角的薄片，引擎只拿其中四個相鄰的角來算，積木放上去只有一兩個接觸點，會慢慢歪過去、整塊沉進鑰匙圈裡，推開幾次都再沉回去。上下兩面各貼著四塊轉了角度的方板，都不超出輪廓。橡皮筋也是十二個角的薄片：只有一邊被撐住，另一邊就陷進盒底、盒壁七八公釐，再被別的東西壓到，引擎一口氣推開，會用每秒六公尺彈出去
      const deck = p => {
        const s = b.getSize(new V()), m = b.getCenter(new V()), r = round(s), far = Array.from({ length: 48 }, (_, k) => { const d = new V(Math.cos(k * Math.PI / 24), 0, Math.sin(k * Math.PI / 24)); return [d, top(p, d).dot(d)]; });
        for (let j = 0; j < 4; j++) {
          const q = new Q().setFromAxisAngle(UP, j * Math.PI / 4);
          let l = Math.max(s.x, s.z) / 2;
          while (l > .01 && !S1.every(x => S1.every(z => { const c = new V(x * l, 0, z * l * .42).applyQuaternion(q).add(m); return far.every(([d, w]) => c.dot(d) <= w); }))) l -= .0005;
          add(R.ColliderDesc.roundCuboid(l - r, s.y / 2 - r, l * .42 - r, r).setTranslation(m.x, m.y, m.z).setRotation(q));
          i.cols.at(-1).bare = true;
        }
      };
      const hollow = o.userData.crate; if (hollow) b.copy(hollow.box); else if (i.cup?.box) i.cup = null;
      const sheet = b.max.y - b.min.y < .025 && n === 'paper_ball';
      if (sheet0?.rods) {
        sheet0.hulls?.forEach(p => hull(p));
        for (const [p, q, r] of sheet0.rods) {
          const m = p.clone().add(q).multiplyScalar(.5), t = new Q().setFromUnitVectors(UP, q.clone().sub(p).normalize());
          add(R.ColliderDesc[sheet0.blunt ? 'cylinder' /* 紙捲兩頭是平口。用圓頭的話，斜靠著時看得到的邊會插進地板四五公釐 */ : 'capsule'](p.distanceTo(q) / 2, r).setTranslation(m.x, m.y, m.z).setRotation(t), split ? FLOOR | SOLID | CHAIR : undefined);
          if (split) i.cols.at(-1).bare = i.cols.at(-1).frame = true;
        }
      }
      if (sheet0 && !(sheet0.rods && !split)) hull(mat === 'leaf' ? plate(all, b) /* 微微捲翹的紙，相鄰的斜面角度差不到幾度，引擎會併成一個其實不平的面，接觸點就算錯高度：擱在上面的筆陷進去兩三公釐，還停得穩穩的。上下兩面真的平才算得對 */ : all, split ? ITEM | BODY : undefined); /* 攤平的小紙片：骨架踩在地板和家具上（薄殼只有一兩個接觸點，會陷進地毯再被推走），會動的東西照舊碰到整片紙。同一樣東西只會碰到其中一組，重量也只算整片紙的 */ else if (sheet0); else if (hollow) { for (const s of hollow.solid) s.isBox3 ? brick(s) : hull(s); i.cup = { ...hollow.cup, shell: i.cols.length }; } /* 打開的盒子：一片一片的壁，見 interact/boxes.js */ else if (k.ball) {
        i.round = b.max.y - b.min.y;
        i.round /= 2;
        i.ball = k.ball;
        i.arm = k.arm;
        add(R.ColliderDesc.ball(i.round).setTranslation(0, b.min.y + i.round, 0));
        i.cols[0]?.setFrictionCombineRule(R.CoefficientCombineRule.Min);
      } /* 真的圓球：滾得順，不會像很多面的凸塊那樣一格一格跳。ball：在地板上滾每秒慢多少；arm：手指扣著、整條手臂擺出去，丟起來像幾公斤的東西 */ else if (k.cup) {
        const [h, w, base] = k.cup, near = (y0, y1) => all.reduce((r, v) => (v.y >= y0 - 1e-4 && v.y <= y1 + 1e-4 /* 杯口常常剛好在這個高度，小數誤差不能把它漏掉 */ ? Math.max(r, Math.hypot(v.x, v.z)) : r), 0), r0 = near(b.min.y, b.min.y + h * .12), r1 = near(b.min.y + h * .93, b.min.y + h), N = 16, y0 = b.min.y, y1 = y0 + h, at = (a, r, y) => new V(Math.cos(a) * r, y, Math.sin(a) * r);
        const rings = [[r0, y0], [r1, y1]];
        if (!k.more) { let far = .002, belly; for (const v of all) { const t = (v.y - y0) / h, r = Math.hypot(v.x, v.z), d = r - r0 - (r1 - r0) * t; if (t > .12 && t < .93 && d > far) { far = d; belly = [r, v.y]; } } if (belly) rings.splice(1, 0, belly); } /* 碗的肚子比直筒鼓：在最鼓的地方多折一圈 */
        i.cup = { r: Math.min(r0, r1) - w, h, base, rings };
        for (let n = 1; n < rings.length; n++) for (let j = 0; j < (base && r1 > .1 ? N * 2 : N); j++) {
          const s = j < N ? 0 : .5, a = (j + s) / N * 6.28319, c = (j + s + 1) / N * 6.28319;
          hull([rings[n - 1], rings[n]].flatMap(([r, y]) => [[r, y], [s ? (r - w) / Math.cos(Math.PI / N) : r - w, y]]).flatMap(([r, y]) => [at(a, r, y), at(c, r, y)]), s ? ITEM : undefined);
          if (s) i.cols.at(-1).bare = true;
        } /* 壁是一片一片拼的。攤平的紙剛好對到兩片中間的縫，兩邊只會左右夾著它，沒有一片擋住它，紙邊就順著縫切進壁裡、卡在那裡。放得進紙片的桶子，每條縫上再疊一片錯開半格的：只擋東西，不碰地板和人，也不計重，桶子滾起來、推起來都跟原來一樣；內面剛好貼到原來的角，桶口不會變小（小了三公釐，整張紙就會卡在桶口掉不進去） */
        if (base) hull(Array.from({ length: N }, (_, j) => j / N * 6.28319).flatMap(a => [at(a, r0 - w, y0 + .0004), at(a, r0 - w, y0 + base)]));
        if (base) stand(r0 - w, base / 2 - .0002, y0 + base / 2 + .0002);
        i.cup.shell = i.cols.length;
        if (k.more) { const p = all.filter(k.more); if (p.length > 3) hull(p); }
        if (k.parts) for (const m of ms) if (k.parts.test(m.material.name)) for (const p of pieces(m, inv)) hull(p.t);
      }
      else if (k.box || sheet) { const main = new T.Box3(); for (const m of ms) if (!k.parts?.test(m.material.name)) for (const p of pieces(m, inv)) main.union(p.b); brick(main.isEmpty() ? b : main); if (k.parts) for (const m of ms) if (k.parts.test(m.material.name)) for (const p of pieces(m, inv)) hull(p.t); } else if (k.hex) {
        const r = .00374, y = (b.min.y + b.max.y) / 2;
        hull([b.min.x, k.hex].flatMap(x => Array.from({ length: 6 }, (_, j) => new V(x, y + r * Math.cos(j * Math.PI / 3), r * Math.sin(j * Math.PI / 3)))).concat(new V(b.max.x, y, 0))); /* 圓橡皮擦和金屬圈的十幾個小面角度太接近，擱著時接觸點一直換，筆會慢慢滾、突然掉一下。只留六個平面和筆尖 */
      } else if (k.hull) { const c = pillar(all, b); i.round = c && (b.max.x - b.min.x) / 2; if (c) add(c); else if (squared(all, b)) brick(b); else { hull(plate(all, b)); if (k.deck) deck(all); } }
      else {
        const P = ms.flatMap(m => pieces(m, inv).map(p => ({ ...p, lax: k.soft?.part.test(m.material.name) }))).sort((a, c) => c.s.length() - a.s.length()), kept = [], big = new T.Box3();
        for (const p of snug(P)) {
          if (p.s.length() <= .02 && p.b.min.y >= b.min.y + .003 && big.clone().expandByScalar(.001).containsBox(p.b)) continue;
          big.union(p.b);
          if (kept.some(q => q.b.clone().expandByScalar(.001).containsBox(p.b))) continue;
          if (k.arc && p.s.x > .1) {
            const w = p.s.x / k.arc;
            for (let j = 0; j < k.arc; j++) { const x = p.b.min.x + j * w, q = []; for (let t = 0; t < p.t.length; t += 3) { const tri = p.t.slice(t, t + 3); if (tri.some(v => v.x >= x - .001) && tri.some(v => v.x <= x + w + .001)) q.push(...tri.map(v => v.clone().setX(T.MathUtils.clamp(v.x, x - .002, x + w + .002)))); } if (q.length) hull(q); }
            continue;
          }
          kept.push(p);
          hull(p.lax ? this.fringe(i, p, k.soft, kg) : p.t);
        }
      }
      if (sheet0?.deck) deck(all);
      if (k.foot) stand(k.foot, .004, b.min.y + .0036);   // 圓平底的東西；方板的角在 1.02 倍半徑，foot 要取得比看得到的底小一點
      if (!i.cols.length) brick(b);
      const vol = i.cols.reduce((a, c) => a + (c.bare ? 0 : c.volume()), 0) || 1e-6;
      i.kg = (kg || vol * (mat === 'wood' ? 620 : 700)) + (o.userData.load || 0) /* 蓋著的盒子連裡面的東西一起算 */;
      i.cols.forEach(c => c.setDensity(c.bare ? 0 : i.kg / vol));
      i.damp = [lin, ang];
      i.k = -1;
      { const { x, y, z } = b.getSize(new V()); i.air = mat === 'ball' ? .36 * Math.PI / 4 * (x * y * z) ** (2 / 3) / i.kg : sheet0?.air || 0; }
      i.hitting = sheet0?.hit;
      i.soft = mat === 'cloth';
      this.stir(i);
      i.body.recomputeMassPropertiesFromColliders();
      i.m = MAT[mat];
      i.size = b.getSize(new V());
      if (sheet0?.firm || i.bent) { i.bent = !!sheet0?.firm; this.firm(i, sheet0?.firm || 0); } /* 攤平、揉成團就拿掉。只管紙捲：釘書針小車也用 stiff，換外形時不能動到它的 */ }
  };
}
