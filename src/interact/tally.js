// 飛鏢的計分：針尖插在哪一格就是幾分，三支一輪，寫在靶旁邊的小黑板上（樣子在 slate.js）。
// 只看丟出去的飛鏢，不影響它怎麼飛、插不插得住。一開始插著的、放回原位的、鉛筆都不算。
import * as T from 'three'; import { FACE } from './darts.js'; import { slate } from './slate.js';
const V = T.Vector3, ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5], ROUND = 3;   // 從正上方順時針
// 各圈鐵絲離靶心多遠（公尺），照 dartboard.glb 的靶面量的：紅心、外紅心、三倍的內外、兩倍的內外
const BULL = .00635, OUTER = .0159, TRIPLE = [.099, .107], DOUBLE = [.162, .170], NEAR = .42;   // NEAR：往靶心這麼近的地方丟才算在丟靶（靶的半徑 .2265）
export function points(x, y) {
  const r = Math.hypot(x, y); if (r < BULL) return 50; if (r < OUTER) return 25; if (r > DOUBLE[1]) return 0;
  return ORDER[(Math.round(Math.atan2(x, y) / (Math.PI / 10)) + 20) % 20] * (r > DOUBLE[0] ? 2 : r > TRIPLE[0] && r < TRIPLE[1] ? 3 : 1);
}
export function create(ctx) {
  const { world, pickup, physics: P } = ctx, board = world.props.dartboard, c = new V(), air = new Map(), sign = board && slate(board.getWorldPosition(c)); let round = [], drawn = '';   // air：丟出去還沒有結果的飛鏢 → 是不是往靶丟的
  if (sign) { world.scene.add(sign.mesh); sign.mesh.updateMatrixWorld(true); }
  const add = n => { if (round.length === ROUND) round = []; round.push(n); ctx.save(); };
  return { sign, points, get round() { return [...round]; },
    // 飛鏢離手：順著方向直直看過去，或照重力落下，有一個落在靶的附近就是往靶丟。上一輪已經滿了，這一支開始新的一輪
    thrown(o, v) { if (!board || !ctx.interact.darts.tip(o)?.dart) return; const t = (o.position.z - c.z - FACE) / -v.z, at = t > 0 && [0, 4.905].some(g => Math.hypot(o.position.x + v.x * t - c.x, o.position.y + v.y * t - g * t * t - c.y) < NEAR); if (at && round.length === ROUND) { round = []; ctx.save(); } air.set(o, at); },
    // 插住了（x、y：針尖離靶心多遠）
    stuck(o, x, y) { if (air.delete(o)) add(points(x, y)); },
    update() {
      for (const [o, at] of air) { const b = P.live.get(o)?.body, on = b?.isEnabled() && !b.isSleeping() && pickup.held !== o; if (on && (b.linvel().y > 0 || b.translation().y > c.y - .5)) continue; air.delete(o); if (at) add(0); }   // 掉到靶的下面、停住或又被拿起來，就是沒插中
      if (sign && drawn !== round.join()) { drawn = round.join(); sign.write(round); }
    },
    getState: () => ({ v: 1, round: [...round] }),
    // 以前的存檔沒有分數：黑板是空的
    setState(s) { air.clear(); round = Array.isArray(s?.round) ? s.round.filter(n => Number.isInteger(n) && n >= 0 && n <= 60).slice(0, ROUND) : []; } };
}
