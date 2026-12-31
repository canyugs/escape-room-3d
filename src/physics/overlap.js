// Things stuck in each other: how deep, what is inside which container, and backing out without going through a wall.
import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
const V = T.Vector3, Q = T.Quaternion, ASKS = 12 /* 找空位在這一格已經問了引擎這麼多次，就等下一格 */, SUNK = .02;   // 陷得比這深就不等：等的時候引擎會一直往外推，抱枕會自己滑開十幾公分
const wide = (c, l) => (c.box ? Math.max(Math.abs(l.x) / c.box[0], Math.abs(l.z) / c.box[1]) * c.r : Math.hypot(l.x, l.z));   // 離容器中間多遠；方的盒子照長寬換算成一樣的單位
export const bowl = j => !!j.cup?.base;   // 有底的才裝得住東西。膠帶是個沒有底的圈：遙控器插進洞裡時要讓它們分開，不能當成「裝在裡面」就誰都不動
export function overlap(lab) {
  const { W, live, byCol, free } = lab;
  return {
    // 這樣東西陷進別的東西最深多少、要往哪邊退
    deep(i, f = () => true) {
      let far = 0;
      const out = new V(), soft = { d: 0 };
      for (const c of i.cols) W.contactPairsWith(c, d => {
        const j = byCol.get(d.handle)?.own;
        if (d.parent()?.handle === this.me.handle || i.under?.has(j) || j?.under?.has(i) || !f(d)) return;
        W.contactPair(c, d, (m, flip) => { for (let k = 0; k < m.numContacts(); k++) { const x = -m.contactDist(k); if (x > far) { far = x; const n = m.normal(); out.set(n.x, n.y, n.z).multiplyScalar(flip ? 1 : -1); soft.d = this.soft(d) && !j?.body /* 壓在床上凹一點是對的；兩樣會動的東西互相卡住還是要退開 */ ? Math.min(.004, Math.min(i.size.x, i.size.y, i.size.z) * .1) : 0; } } });
      });
      return { far, out, soft: soft.d };
    },
    // 還沒停、卻在原地卡進別人裡面將近一秒（兩樣一起掉下來，一樣的角插進另一樣的縫）：引擎每一步都在推，推不開就一直抖，阻力再大也停不下來。不等全部停下來，先讓它退出來
    yields(i) { return d => { const j = byCol.get(d.handle)?.own; return !j?.body || j.chair || j.kg > i.kg * .2; }; },   // 輕的讓重的：一片紙夾在洗衣籃邊，不該是籃子一直往上搬
    jam(i, speed) {
      if (i.hunt || bowl(i) || i.air /* 紙又輕又軟，疊著、夾著都會陷一點，搬它只會讓它從堆上掉下來 */ || this.time - (i.look ?? -1) < .2) return;
      i.look = this.time;
      const { far, out, soft } = this.deep(i, this.yields(i)), hard = i.kg < 1 && far > .008 + soft /* 小東西陷進別人裡面快一公分：不可能是疊著，引擎也只會越擠越深，最後從薄薄的桶底穿出去。早一點讓，而且直接找空位 */;
      i.jams = far > .002 + soft && (hard || !(i.lull > .3 && !this.boxed(i))) /* 疊在一起的本來就會陷一點，靜靜的不算卡住；推它反而把疊好的弄散。塞在桶子裡互相卡住的不一樣，要讓開 */ && speed < .12 && (hard || this.time - i.here > .6) ? (i.jams || 0) + (hard ? 2 : 1) : Math.max(0, (i.jams || 0) - 1) /* 抖的時候深淺一直在變，淺一下不算解開了 */;
      if (i.jams < 4 || (i.nudged || 0) > 7) return;
      i.jams = 0;
      i.nudged = (i.nudged || 0) + 1;
      this.part(i);
      const p = new V().copy(i.body.translation());
      this.leave(i, p, out, far, false, (hard || i.nudged > 1) && !this.laden(i) && this.mid(i, p.clone().setY(p.y + .03), i.nudged > 3), () => { const d = this.deep(i, this.yields(i)); return d.far > .002 + d.soft && d; });
    },
    // 退出來：from 是從哪裡開始找空位（不用找就是 false），找不到就照卡住的方向退 far。again 再看一次還卡不卡
    leave(i, p, out, far, any, from, again) {
      const may = this.side(i, any);
      if (!from) { const to = this.back(i, p, out, far); if (may(to)) i.body.setTranslation(to, true); return; }
      const r = i.body.rotation(), q = new Q(r.x, r.y, r.z, r.w);
      i.hunt = { p, q, out, far, any, may, again, look: this.look(i.o, from, q, may), late: false };
      this.hunt(i);
    },
    // 大的軟東西（抱枕）旁邊擠滿時，要看過一百多個位置才知道沒有空位，一口氣看完畫面會停一下。這一格的份用完了，就留在原地，下一格從下一個位置接著看
    hunt(i) {
      const h = i.hunt, b = i.body, p = new V().copy(b.translation()), r = b.rotation(), q = new Q(r.x, r.y, r.z, r.w), big = i.soft && i.size.x * i.size.y * i.size.z > .005;   // 只有大的軟東西分開找。別的一開始找就一次找完（這一格已經有誰找很久了，就下一格才開始）：分開找的時候東西還在抖，常常來不及找完就要重來，一堆東西會晚四分之一的時間才停
      if (i.grip || !b.isEnabled() || p.distanceTo(h.p) > .003 || q.angleTo(h.q) > .05) { i.hunt = null; return; }   // 已經不在原來的地方：前面看的不算數，還卡著的話會重新來過
      for (;;) {
        if (h.far < SUNK && (big || !h.on) && this.asked >= ASKS) { h.late = true; if (b.isSleeping()) b.wakeUp(); return; }
        h.on = true;
        const n = h.look.next();
        if (!n.done) continue;
        i.hunt = null;
        // 隔了幾格，旁邊的可能動過：還卡著才動它，找到的位置也要現在還空著、還去得了
        const now = h.late ? h.again() : h;
        if (!now) return;
        const may = h.late ? this.side(i, h.any) : h.may, to = this.clear(i.o, n.value, q) ? n.value : this.back(i, p, now.out, now.far);
        if (h.late) { this.part(i); i.wait = 0; }
        if (may(to)) b.setTranslation(to, true);
        return;
      }
    },
    // 每一格開頭：額度重新算，上一格沒找完的先接著找
    hunts() { this.asked = 0; for (const i of live.values()) if (i.hunt) this.hunt(i); },
    // 東西的重心（或 at）是不是在容器 j 裡面：1 裡面，0 外面，.5 杯口正上方
    holds(j, i, at = i.body.worldCom()) {
      const p = j.body.translation(), r = j.body.rotation(), l = new V(at.x - p.x, at.y - p.y, at.z - p.z).applyQuaternion(new Q(-r.x, -r.y, -r.z, r.w)), w = j.cup.rings, d = wide(j.cup, l);
      if (l.y > w[0][1] + j.cup.h) return d < w[w.length - 1][0] * .6 ? .5 : 0;
      let n = 1;
      while (n < w.length - 1 && l.y > w[n][1]) n++;
      const [[a, y], [b, h]] = [w[n - 1], w[n]];
      return +(l.y > w[0][1] && d < a + (b - a) * (l.y - y) / (h - y));
    },
    // 幫它換位置時不能隔著容器的壁換到另一邊：桶子裡的還在桶子裡，外面的還在外面，只有從桶口上方才進得去、出得來
    // 被別的東西壓在底下的，也不能穿過去、換到它上面：該讓開的是上面那個。一起塞在桶子裡的除外，那裡只有往上才有空位
    // 在抽屜裡（或夾在抽屜前板上緣的縫）、頭上被桌面蓋住的，只能在桌面底下換位置：往上找空位會隔著桌面，把它搬到桌上去
    // 只看重心不夠：斜卡在縫裡的紙，重心在桌緣外幾公釐、後半張還在桌面底下，往上搬一樣會穿過桌面。外框上蓋在桌面底下的每一點，往上時頭頂都不能有東西；先往前退出桌緣再往上就可以
    side(i, any) {
      const c = i.body.worldCom(), t = i.body.translation(), lid = this.lid(c), roofed = this.roofed(i), l = [...live.values()].filter(j => bowl(j) && j !== i && free(j)).map(j => [j, this.holds(j, i)]), over = (any || this.boxed(i) ? [] : this.over(i)).map(j => [j.body.worldCom().y, new T.Box3().setFromObject(j.o)]);
      return p => {
        const x = c.x + p.x - t.x, y = c.y + p.y - t.y, z = c.z + p.z - t.z;
        return (!lid || (y <= lid.y && lid.in(x, z))) && (p.y <= t.y || roofed.every(([q, o]) => !this.roof(p.clone().sub(t).setY(0).add(q), o, p.y - t.y))) && over.every(([h, b]) => y < h || x < b.min.x || x > b.max.x || z < b.min.z || z > b.max.z) && l.every(([j, was]) => { const now = this.holds(j, i, { x, y, z }); return now === was || now === .5 || was === .5; });
      };
    },
    // 容器的底是實心的。桶底很薄，小東西被別的東西擠著，引擎偶爾會把它從底下擠出去：剛剛還在裡面、一下子就到底的下面，中間沒經過開口，就放回裡面的空位
    floor(i) {
      const j = i.into, c = i.body.worldCom(), t = i.body.translation();
      if (j?.cup && this.time - i.intoAt < .5 /* 之後才放到它下面的不算；剛蓋上的盒子是實心的，沒有裡面 */ && live.get(j.o) === j && free(j) && !this.holds(j, i)) {
        const p = j.body.translation(), r = j.body.rotation(), q = new Q(r.x, r.y, r.z, r.w), o = new V(p.x, p.y, p.z), l = new V(c.x, c.y, c.z).sub(o).applyQuaternion(q.clone().invert()), [w, y] = j.cup.rings[0];
        if (l.y <= y && l.y > y - .1 && wide(j.cup, l) < w) {
          const s = i.body.rotation(), k = new Q(s.x, s.y, s.z, s.w), v = j.body.linvel(), may = a => this.holds(j, i, { x: c.x + a.x - t.x, y: c.y + a.y - t.y, z: c.z + a.z - t.z }) > 0;
          for (let h = .03; h < j.cup.h + .2; h += .03) { const a = new V(0, y + h, 0).applyQuaternion(q).add(o), to = this.gap(i, a.add(new V(t.x - c.x, t.y - c.y, t.z - c.z)), k, may); if (to) { this.part(i); i.body.setTranslation(to, true); i.body.setLinvel(v, true); return; } }
        }
      }
      const h = !i.air?.leaf && this.within(i);
      if (h && this.above(h, i)) { i.into = h; i.intoAt = this.time; }
    },
    // 重心在底的上面。被杯子壓著的紙，重心會有一點在杯底的厚度裡，那不是裝在裡面
    above(j, i) { const c = i.body.worldCom(), p = j.body.translation(), r = j.body.rotation(); return new V(c.x - p.x, c.y - p.y, c.z - p.z).applyQuaternion(new Q(-r.x, -r.y, -r.z, r.w)).y > j.cup.rings[0][1] + j.cup.base; },
    // 真的裝在容器 j 裡。被杯子壓在底下的紙捲，中心也會比杯腳高，但它的底比杯底低
    packed(j, i) { return bowl(j) && this.holds(j, i) === 1 && new T.Box3().setFromObject(i.o).min.y > new T.Box3().setFromObject(j.o).min.y; },
    boxed(i) { return [...live.values()].some(j => j !== i && free(j) && this.packed(j, i)); },
    // 壓在它正上方的東西（裝著它的容器不算）
    over(i) { const c = i.body.worldCom(), b = new T.Box3(); return [...live.values()].filter(j => j !== i && !j.chair && free(j) && j.body.worldCom().y > c.y && !this.packed(j, i) && (b.setFromObject(j.o), c.x > b.min.x && c.x < b.max.x && c.z > b.min.z && c.z < b.max.z && b.min.y < c.y + i.size.length())); },
    // 在容器裡貼著壁卡住的，原地上方常常沒有空位：退了幾次都不行，就改從容器的正中間往上找
    mid(i, p, on) { const j = on && this.within(i); if (j) { const c = i.body.worldCom(), t = i.body.translation(), m = j.body.translation(); p.x = m.x + t.x - c.x; p.z = m.z + t.z - c.z; } return p; },
    // 紙箱這種敞開的箱子沒有 cup，裡面照樣裝得了東西：重心在它的外框裡，正下方又是它（不是陷在它的厚度裡）
    laden(i) { if (i.cup) return false; /* 有 cup 的照 packed() 算 */ const h = i.size.y, a = new V(); i.o.updateWorldMatrix(true, false); return [...live.values()].some(j => { if (j === i || j.chair || !free(j) || !i.local.containsPoint(i.o.worldToLocal(a.copy(j.body.worldCom())))) return false; const hit = W.castRay(new R.Ray(j.body.worldCom(), { x: 0, y: -1, z: 0 }), h, true, undefined, undefined, undefined, j.body, c => byCol.get(c.handle)?.own === i); return hit?.timeOfImpact > .001; }); },
    within(i) { return [...live.values()].find(j => bowl(j) && j !== i && free(j) && this.holds(j, i) === 1); },
    // 退開的方向朝下時，容器裡的東西不能往下退：底很薄，一推就穿過去了
    back(i, p, out, far) { const to = p.clone().addScaledVector(out, far); if (to.y < p.y && this.within(i)) to.y = p.y; return to; },
    // 要把它移開一點了：旁邊的東西一起叫醒
    part(i) { const b = new T.Box3().setFromObject(i.o).expandByScalar(.015), c = new T.Box3(); for (const j of live.values()) if (j === i || (free(j) && c.setFromObject(j.o).intersectsBox(b))) { j.body.wakeUp(); j.still = false; j.eased = this.time; if (!j.chair) j.o.userData.fall ||= { v: 0 }; } },
    // 全部停下來時，還有卡進別人裡面的（尖角楔進縫裡，引擎解不開）：退出來再停一次。退幾次都不行又陷得深，才往上找空位
    ease(i) {
      const own = d => byCol.get(d.handle)?.own, hard = d => { const j = own(d); return !j?.air || !!i.air || j.kg > i.kg * .2; } /* 硬的東西不為一片紙讓開 */;
      let hit = this.deep(i, hard);
      if (i.bent && hit.far < .0033 + hit.soft) hit = this.deep(i, d => hard(d) && !own(d)?.o?.userData.band) /* 橡皮筋靠著紙捲凹一點是對的，紙捲不必為它一直讓 */;
      const { far, out, soft } = hit;
      if (far < (i.bent ? .0015 /* 撞彎的紙捲又輕又細，一頭壓進書本兩三公釐就看得出來，引擎也不會自己退 */ : .0033) + soft || (i.tries || 0) > (far > .005 ? 11 : (i.nudged || 0) > 7 ? 1 : 5) /* 還看得出陷進去就再多試幾次、抬高一點找空位：東西還在滾的時候退掉的次數不算，那時退開了又會被重的壓回來。只剩一點點的，停下來之前已經退過八次就不必再重來一輪 */ || i.eased === this.time || (i.cup && [...live.values()].some(j => j !== i && free(j) && this.packed(i, j))) /* 裝著東西的容器不退：它一移開，裡面的東西就到外面去了。讓裡面的退 */) return false;
      const k = i.tries || 0, p = new V().copy(i.body.translation()), from = (k > 0 || (soft && out.y < -.5)) && !this.laden(i) /* 裡面的東西擋著，附近找不到空位，會一路找到它上面去：箱子自己跳起來，再掉在桶子上 */ && this.mid(i, p.clone().setY(p.y + .03 * Math.max(1, k - 1)), k > 2);
      this.part(i);
      i.tries = k + 1;
      this.leave(i, p, out, far, k > 2 && far > .005 /* 在原地讓了三次還陷很深，才准越過壓著它的東西 */, from, () => { const d = this.deep(i, hard); return d.far > .0033 + d.soft && d; });
      return true;
    }
  };
}
