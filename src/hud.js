// 畫面上的字：準心指著什麼、按鈕寫什麼、有哪些按鍵可以用
import * as T from 'three'; import { $ } from './common.js';
export function createHud(ctx, regs, eyes, say) {
  const { world, player, game, coarse: touch, interact: I } = ctx, { camera } = world, { ray, fwd, pick } = eyes;
  const hint = () => { const s = player.seat; return s?.node ? (touch ? '圓盤：左右轉椅子、上下滑動' : 'A D 轉椅子　W S 滑動　空白鍵 起身') : touch ? '' : s ? 'C ' + ctx.posture.next() + '　空白鍵 起身' : player.low ? 'C 站起來' : game.fresh ? 'W A S D 走動' : ''; };
  // 準星指著什麼、提示和按鈕：每 4 張畫面更新一次
  // 手機的動作提示只寫在右下角的按鈕上（中間的 #prompt 不顯示）；只能拖的東西（api 的 dragOnly）按了沒有用途，就沒有按鈕。蓄力時「放開會怎樣」疊在按鈕原本的字上，按鈕不變大也不移位；在畫面上按住推東西、準心又沒對著別的，右下沒有按鈕可寫，就讓 #keys 移到右下角
  const onButton = (say, held, txt) => {
    for (const [b, on] of [['#throw', held], ['#act', !held && txt]]) { const e = $(b); if (say && on) e.dataset.go = say.replace(' ', '\n').replace(/出去$/, '出'); else delete e.dataset.go; }
    document.body.classList.toggle('told', !!say && !!(held || txt));
    document.body.classList.toggle('lone', !!say && !held && !txt);
  };
  // 桌機瞄準的時候（拿著槍、按住準備丟、準心對著靶或靶上的鏢），提示讓到右下角，準心附近只留準心和力道圈
  const disc = new T.Box3(), at = new T.Vector3(), aiming = () => !!I.pickup.held && (I.gun.on || I.pickup.power !== null) || !!game.target && I.darts.holds(game.target) || !!pick.at && !!disc.setFromObject(world.props.dartboard).expandByScalar(.01).expandByPoint(at.set(disc.max.x, disc.max.y, disc.max.z + .2)) /* 鏢尾伸出來的地方也算 */ && (disc.containsPoint(pick.at) || I.pickup.items.includes(pick.o) && ray.ray.set(camera.position, fwd).intersectsBox(disc)) /* 剛丟出去的東西正飛過準心，還是在看靶 */;
  // Standing still in a room where nothing moves, what the crosshair is on stays the same. Whatever changes in the room asks for new shadows; what casts none is found by looking again anyway every AGAIN times (about half a second)
  const AGAIN = 8, from = new T.Vector3(), toward = new T.Vector3(); let kept = null, seat = null, low = null, times = 0;
  const look = () => {
    const calm = !I.pickup.held && !ctx.physics.awake && !world.closeup.on;
    if (calm && kept && (!kept.target || regs.has(kept.target)) /* it may have just been taken away, such as a drawing off the wall */ && kept.version === world.stirred && ++times < AGAIN && seat === player.seat && low === player.low && from.distanceToSquared(camera.position) < 1e-10 && toward.distanceToSquared(fwd) < 1e-10) { pick.at = kept.at; pick.o = kept.o; return kept.target; }
    pick.at = pick.o = null; const target = pick(fwd) || ctx.posture.aim(camera.position, fwd);
    kept = calm ? { version: world.stirred, at: pick.at, o: pick.o, target } : null; times = 0; seat = player.seat; low = player.low; from.copy(camera.position); toward.copy(fwd); return target;
  };
  const hud = () => {
    if (game.mode || !game.started || I.hold.o) { pick.at = pick.o = kept = null; game.target = game.mode || !game.started ? null : I.hold.o; } else game.target = look();
    const H = I.pickup.held;
    I.band.seek(game.target);
    const B = I.band.on, txt = game.mode ? '' : say(H, game.target);
    const label = !H && game.target && regs.get(game.target).dragOnly?.(game.target) ? '' : txt;
    for (const [b, t] of [['#prompt', txt], ['#act', label]]) if ($(b).textContent !== t) $(b).textContent = t;
    const go = I.pickup.power !== null;
    const rise = player.seat ? '　空白鍵 起身' : player.low ? '　C 站起來' : '' /* 桌機手上有東西時也要寫，不然不知道怎麼起來 */, keys = game.mode ? '' : go ? (H ? I.toss.busy ? '' : '放開 ' + (!B ? '丟出' : I.band.ammo ? '射出' : '彈出去') + (touch ? '' : '　R 取消') : '放開 推出去') : H && !touch ? (I.gun.on ? 'E 放下　F 細看' /* 左鍵是扣扳機 */ : B ? '按住 拉開' + (I.band.ammo ? '' : '　F 細看') : I.toss.o ? I.toss.ready ? '按住 丟' : '按住 揉成團再丟' + (I.toss.next && '　Q ' + I.toss.next) : I.toss.on ? '按住 再丟一張　Q 抽一張　F 細看' : (I.toss.next && 'Q ' + I.toss.next + '　') + (I.scraps.get(H) || I.scraps.turns ? '按住 丟　' + (I.scraps.tears && 'Q 撕開　') + (I.scraps.turns && 'G ' + I.scraps.turns + '　') + 'F 細看　R 旋轉' : '按住 丟　F 細看　R 旋轉' + (I.pickup.pours ? '（按住傾倒）' : ''))) + rise : !H && game.target && !I.hold.on && regs.get(game.target).hint?.(game.target) || hint();
    $('#keys').textContent = !touch && keys === txt ? '' : keys;   // 電腦上準心下已經寫了同一句（例如「搬動盆栽」），不再寫一次
    if (touch) onButton(go && keys, H, label);
    { const t = game.mode ? '' : ctx.posture.next(); if ($('#pose').textContent !== t) $('#pose').textContent = t; }
    for (const [b, t] of [['#sheet', I.toss.next || I.scraps.tears], ['#roll', I.scraps.turns]]) { const x = game.mode ? '' : t; if ($(b).textContent !== x) $(b).textContent = x; }
    document.body.classList.toggle('paper', !!I.toss.o || !!I.band.ammo);
    { const t = B ? '拉' : I.gun.on ? '射' : '丟'; if ($('#throw').textContent !== t) $('#throw').textContent = t; }
    document.body.classList.toggle('sling', I.toss.on && !game.mode);
    document.body.classList.toggle('haul', I.movable.hauling);
    document.body.classList.toggle('held', !!H && !game.mode);
    document.body.classList.toggle('sat', !!player.seat && !game.mode);
    document.body.classList.toggle('aim', !!txt);
    document.body.classList.toggle('away', !touch && !game.mode && aiming());
  };
  return hud;
}
