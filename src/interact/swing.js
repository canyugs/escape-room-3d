// 放開按鍵到真的離手之間那一下：手把東西從身前送到畫面正中央再鬆開，看起來才是從準心丟出去的。
// 只管手怎麼揮。每走一小步都確認那裡放得下，前面有牆、桌面或別的東西就停在碰到之前，從那裡離手；離手之後全部交給物理。
import { Vector3 as V, Quaternion as Q } from 'three';
const REACH = .6, NEAR = .3, GAP = .06, STEP = 8, SHORT = .06, LONG = .2;   // REACH：手伸多遠（公尺）；NEAR：前面有牆時最近停在哪；GAP：離牆多遠；STEP：一趟分幾小步檢查；SHORT、LONG：揮多久（秒），丟得愈快揮得愈快
export function create({ world, physics: phys }, cast) {
  const cam = world.camera, at = new V(), turn = new Q(), local = o => phys.live.get(o)?.local; let s = null;
  // 東西的正中央（握著的那一點不一定在中間），和它往 n 伸出去多遠
  const heart = (o, q) => local(o)?.getCenter(new V()).applyQuaternion(q) || new V(), reach = (o, q, n, on = []) => { let most = 0; for (const [i, p, r] of [[o, new V(), new Q()], ...on]) { const b = local(i); if (b) for (let k = 0; k < 8; k++) most = Math.max(most, at.set(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).applyQuaternion(r).add(p).applyQuaternion(q).dot(n)); } return most; };
  const stop = () => { const i = s && phys.live.get(s.o); if (i) i.swing = false; s = null; }, end = () => { const { go } = s; stop(); go(); };
  return { get o() { return s?.o || null; }, get k() { return s.k; }, heart, reach,
    // o 用 k 的力從現在的位置送到 d 方向的正中央，離手時轉成 to；speed：離手多快；move(位置)：搬動它；go()：鬆手；reached：停在多遠，不給就伸直手
    start(o, k, d, speed, to, move, go, reached) { const h = heart(o, to), deep = reach(o, to, d) - h.dot(d), wall = cast(cam.position, d, REACH + deep + GAP), far = reached ?? (wall ? Math.max(NEAR, wall.distance - deep - GAP) : REACH), from = o.position.clone().sub(cam.position), way = d.clone().multiplyScalar(far).sub(h).sub(from), ahead = way.dot(d);
      s = { o, k, from, ahead: d.clone().multiplyScalar(ahead), side: way.clone().addScaledVector(d, -ahead), q0: o.quaternion.clone(), q1: to.clone(), t: 0, len: Math.max(SHORT, Math.min(LONG, 2 * way.length() / speed)), move, go }; phys.remove(o, true); const i = phys.live.get(o); if (i) i.swing = true; o.userData.fall = { v: 0 }; /* 已經丟出去了，只是還沒離手 */ },
    // 往前是愈揮愈快，往中間靠是先快後慢：離手時已經在正中央，速度也接得上
    update(dt) { const { o, len } = s, t0 = s.t; s.t = Math.min(1, t0 + dt / len); const n = Math.max(1, Math.ceil((s.t - t0) * STEP)); for (let k = 1; k <= n; k++) { const t = t0 + (s.t - t0) * k / n, p = s.from.clone().addScaledVector(s.ahead, t * t).addScaledVector(s.side, 1 - (1 - t) ** 2).add(cam.position); turn.slerpQuaternions(s.q0, s.q1, t); if (local(o) && !phys.clear(o, p, turn)) return end(); s.move(p, turn); } if (s.t === 1) end(); },
    end() { if (s) end(); }, stop };
}
