// Light things under heavy ones: paper pressed flat, and extra weight for what has to carry a load.
import { bowl } from './overlap.js';
import { closer } from '../common.js';
export function pressing(lab) {
  const { W, live, byCol, holds } = lab;
  // 紙片很薄又很輕，夾在書和地毯中間時，引擎會把它擠進地毯裡。所以紙已經貼在某個面上、又被重的東西從上面壓住時，重量直接交給底下那個面，紙留在原地；等那樣東西離開才恢復
  const bears = (j, i, n = 0) => { for (const k of i.on || []) if (k === j || (k?.air?.leaf && n < 8 && bears(j, k, n + 1))) return true; return false; };   // j 直接、或隔著別的紙托著 i：箱子裡的紙碰到箱蓋，不能當成被箱子壓著
  const load = j => j.kg + (j.brace || 0);   // 壓下來有多重：筆上面還有盒子，就連盒子的一起算
  const nears = m => closer(m, .015);   // 引擎 2.5 公分外就開始回報碰觸。盒子架在積木上、離筆剛好那麼遠時，筆一變重就穿過紙沉下去，離遠了又變輕浮回來，停不下來。所以近到 1.5 公分才開始算，超出回報的距離才放開
  const pinned = (i, j) => {
    if (!i?.air?.leaf || !j?.body) return false;
    if (i.under?.has(j)) return true;
    if (!i.laid || j.chair || j.air?.leaf || load(j) < i.kg * 8 || Math.max(j.v.y, j.v.y - i.v.y) > -.15 /* 是紙自己彈起來的就不算 */ || !(j.y > i.y) || bears(j, i) || (bowl(j) && holds(j, i)) /* 裝著它的桶子是圍在旁邊，不是壓在上面：關掉推力，紙就從桶壁穿出去了 */) return false;
    (i.under ||= new Set()).add(j);
    return true;
  };   // 正從上面落下來的，碰到的那一刻就算；太快時等下一步才看，紙已經被打穿薄桌板了
  return { pinned, methods: {
    // 這片紙現在被哪些東西壓著：底下有東西托著，上面又來了比它重得多的，快碰到時就記下來；分開了才劃掉
    press(i) {
      const near = new Set(), top = new Set(), on = new Set(), nap = i.body.isSleeping();
      if (!i.grip) for (const c of i.cols) W.contactPairsWith(c, d => {
        const j = byCol.get(d.handle)?.own;
        W.contactPair(c, d, (m, flip) => { if (!m.numContacts()) return; const hit = closer(m, .001); near.add(j); const up = m.normal().y * (flip ? 1 : -1); if (hit && up > .7 && !i.under?.has(j)) on.add(j); if (up < -.7 && j?.body && !j.chair && !j.air?.leaf && load(j) > i.kg * 8) top.add(j); });
      });
      for (const j of i.under || []) if (!near.has(j) || load(j) < i.kg * 4 /* 筆上面的盒子拿走了，只剩一枝筆壓不住紙 */) i.under.delete(j);
      if (!nap || !i.on) i.on = on; /* 睡著時引擎不更新碰觸，沿用睡前的 */
      i.laid = !i.grip && (nap || on.size > 0);
      if (i.laid) for (const j of top) if (!bears(j, i)) (i.under ||= new Set()).add(j);
    },
    // 紙捲、紙團、襪子、筆、剪刀都有厚度，要真的撐住壓上來的東西。兩邊重量差上百倍時，引擎會把輕的擠進地板、桌板，再從上面那樣東西裡穿出去；所以被壓著的時候，讓它有對方四分之一重，離開就恢復
    // 引擎的碰觸很多，一樣一樣問很花時間，所以只問重得夠多的；真的有壓著的，才回頭問底下有沒有托著，問到一個就停
    brace(i, most) {
      let top = 0, on = false;
      const by = new Set(), heavy = i.kg * 8;
      if (i.body.isSleeping()) return;
      const see = (c, d, j) => W.contactPair(c, d, (m, flip) => { if (!m.numContacts()) return; const up = m.normal().y * (flip ? 1 : -1); on ||= up > .7; if (j && up < -.3 && (i.by?.has(j) || nears(m))) { by.add(j); top = Math.max(top, j.kg / 4); } });
      if (!i.grip && most > heavy) for (const c of i.cols) W.contactPairsWith(c, d => { const j = byCol.get(d.handle)?.own; if (j?.kg > heavy && j.body && !j.chair && !j.grip /* 手還端著、推著的，重量在手上：紙被撥開就好，不然箱子會騎到紙團上 */) see(c, d, j); });
      i.by = by; /* 盆栽的葉子推著它，也是壓著：葉子不走碰撞，give() 會記下來 */
      if (i.leafy && !i.grip) { if (this.time - i.leafy.t < .1 && live.get(i.leafy.by.o) === i.leafy.by && !i.leafy.by.grip) top = Math.max(top, Math.min(i.leafy.by.kg / 4, i.kg * 50 /* 不到一克的橡皮筋加上一公斤，被擠出來時會滾得很遠 */)); else i.leafy = null; }
      if (top) for (const c of i.cols) { if (on) break; W.contactPairsWith(c, d => { if (!on) see(c, d); }); }
      if (!on) top = 0;
      if (top !== (i.brace || 0)) { i.brace = top; this.bulk(i); }
    },
    // 最重的一樣有多重：比它的八分之一還重的，不會被誰壓著，brace() 連問都不用問
    most() { let kg = 0; for (const j of live.values()) if (!j.chair && !j.grip) kg = Math.max(kg, j.kg); return kg; },
    // 折彎的紙捲像拱橋一樣趴著時，繞長軸的轉動慣量不到橫向的百分之一，又輕到只有兩公克：引擎算不準，兩頭陷進地板五六公釐，力剛好撐住重量就不再往上推，拍不平也停不下來。
    // 補到橫向的十分之一就算得對了。彎的本來就滾不起來；直的不能補，會變得很難滾動
    firm(i, k) { const top = i.brace; i.stiff = i.brace = 0; this.bulk(i); const { x, y, z } = i.body.principalInertia(); i.stiff = Math.max(x, y, z) * k; i.brace = top; this.bulk(i); },
    // 額外的重量與轉動慣量只在這裡寫，才不會互相蓋掉：brace 是被壓著時的重量，stiff 是東西自己要的抗翻（釘書針小車）
    bulk(i) { const top = i.brace || 0, n = top * (i.size.length() / 2) ** 2 + (i.stiff || 0); i.body.setAdditionalMassProperties(top, i.body.localCom(), { x: n, y: n, z: n }, { x: 0, y: 0, z: 0, w: 1 }, false); /* 轉動也要一樣重：壓在邊角上時，細長的剪刀原本只會被撬開，兩頭各陷進去 4 公釐 */ i.body.recomputeMassPropertiesFromColliders(); /* 不重算的話，mass() 要到下一步才變：葉子會照舊的重量算力，剛放開的紙團、橡皮筋就被彈飛 */ }
  } };
}
