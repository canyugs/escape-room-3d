// 兩隻手一起用：左手拿著一盒紙，右手抽一張、揉成團、瞄準、丟出去，盒子不用放下。站著、坐著、躺著都一樣。
// 這裡只管手的動作：紙從哪裡來、怎麼成形由「來源」和紙自己決定（見 MODULES.md），離手之後全部交給物理，不修正軌道，也不替桶子接。
import { Vector3 as V } from 'three';
const FAR = 1, SHOW = .22, MOUTH = .24;   // FAR：手離桶口超過一公尺才算是丟進去的；SHOW：抽出來先看得到一整張，再開始揉；MOUTH：桶口多高
export function create(ctx) {
  const { world, pickup, player } = ctx, cam = world.camera, bin = world.props.waste_bin, tag = document.querySelector('#streak'), sources = [ctx.interact.tissues.source], shots = [], look = new V(0, 0, -1), sim = o => o.userData.sim;
  let from = null, o = null, pulling = false, want = false, age = 0, off = 0, streak = 0;   // from：正從哪個盒子抽（這時盒子靠在左手邊）；o：右手上的紙；want：按住了，抽出來就接著揉；off：盒子相對於身體轉了多少；shots：丟出去還沒停下來的
  const source = () => sources.find(s => s.from === pickup.held), ready = () => !!o && sim(o).ball(), show = () => { if (streak > 1) tag.textContent = '連進 ' + streak; tag.classList.toggle('on', streak > 1); };
  // 鏡頭前面的一點：x 往右、y 往上、z 往前。中間隔著牆或家具就縮回來，手不會伸進去；自己坐著的椅子不算，手會越過扶手和椅背
  const spot = (x, y, z) => { const p = new V(Math.sign(x) * Math.min(Math.abs(x), Math.tan(cam.fov * Math.PI / 360) * z * cam.aspect * .56), y, -z).applyQuaternion(cam.quaternion), far = p.length(), h = pickup.cast(cam.position, p.divideScalar(far), far + .06, player.seat?.node && world.props.chair); return p.multiplyScalar(h ? Math.max(.12, h.distance - .06) : far).add(cam.position); };
  const pull = () => { const s = source(); if (!s || o || pulling) return; if (pickup.cargo.of === s.from) return ctx.ui.toast('上面放著東西，抽不出來。'); if (!s.left) return s.empty(); if (from !== s) { from = s; off = cam.aspect > 1 ? .35 : 1.25; } pulling = true; s.pull(m => { pulling = false; o = m; age = 0; }); };
  const release = (v, w) => { const x = o; if (!x) return null; o = null; sim(x).release(v, w); return x; };
  // 丟出去的紙團停下來才看結果，照丟的順序一個一個算。半路被撿走的不算進也不算沒進
  const judge = () => { while (shots.length) { const x = shots[0], live = ctx.physics.live.get(x); if (pickup.held !== x && pickup.out !== x && !pickup.cargo.has(x) && pickup.items.includes(x) && live) { if (x.userData.fall || !live.body.isEnabled()) return; streak = pickup.cargo.inside(bin).includes(x) ? streak + 1 : 0; show(); } shots.shift(); } };
  const api = { get o() { return o; }, get on() { return !!from && (!!o || pulling || from.left > 0); }, get busy() { return api.on && !ready(); }, get ready() { return ready(); }, get streak() { return streak; }, get flying() { return shots.length; },
    // 下一步能做什麼：給 Q 鍵和手機按鈕用。空字串是沒有
    get next() { const s = source(); return !s || pulling ? '' : !o ? s.label : ready() || sim(o).forming() ? '' : sim(o).shapes; },
    step() { if (o) sim(o).form(); else pull(); }, start() { if (!api.on) return; want = true; pull(); }, turn(a) { off += a; },
    spot, // 拿盒子的那隻手：靠在左下角
    rest: () => spot(-.27, -.25, .55),
    letGo() { const x = release(); if (x) ctx.sound('paper', x, .3); },
    // 朝準心看著的那一點丟：手在眼睛旁邊，不這樣算會整條偏一邊。還沒揉好就放開，紙留在手上
    fling(k) { want = false; if (!ready()) return api.step(); const at = o.position.clone(), h = pickup.cast(cam.position, look, 5), d = cam.position.clone().addScaledVector(look, Math.max(.8, h?.distance ?? 5)).sub(at).normalize(), { v, w } = pickup.thrust(k, ctx.physics.live.get(o)?.kg || 0, d); ctx.sound('toss', o, .25 + .5 * k); api.thrown(release(v, w), at); },
    // 任何揉成團的紙，用丟的離手都從這裡記一筆：手上抽的、從地上撿起來再丟的都一樣
    thrown(x, at) { if (at.distanceTo(bin.localToWorld(new V(0, MOUTH, 0))) >= FAR) shots.push(x); },
    update(dt, dir) { look.copy(dir); if (from && source() !== from) { from.stop(); api.letGo(); from = null; pulling = want = false; } if (shots.length) judge(); if (!api.on) return; pickup.face(player.yaw + off, dt); if (!pickup.pressing) want = false; if (!o) return; age += dt; if (want && age > SHOW && !ready()) sim(o).form();
      const k = pickup.power; sim(o).carry(k !== null && ready() ? spot(.09, -.115, .5 - .13 * k) : spot(.19, ready() ? -.11 : -.01, .5)); },
    // 手上的紙由面紙自己存；連進幾球不存，重新整理、全部還原就從頭算
    getState: () => null, setState() { from = o = null; pulling = want = false; shots.length = streak = 0; show(); } };
  return api;
}
