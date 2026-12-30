// 輸入：滑鼠、手指、滾輪、鍵盤和打字
import { $, toView } from './common.js'; import { KEY, store } from './save.js';
export function createInput(ctx, eyes, act) {
  const { world, audio, player, game, coarse: touch, interact: I } = ctx, { camera } = world, el = world.renderer.domElement, { ray, fwd, ndc, through, front, pick, touchAt } = eyes; let lockable = !touch && !new URLSearchParams(location.search).has('nolock');
  // 短按：使用，或把手上的東西輕輕放下。按住再放開：丟出手上的東西。空手時電腦按多久都一樣，放開做一次提示上寫的事，不推；按久了又換了目標就不做。只有手機按著畫面上的東西再放開才會推它一把
  // 能拖的東西（api 有 grab）按住移動就是拖，見 interact/hold.js；這時點一下要等放開才算
  const press = (o, id) => {
    if (id === 'lock' && I.gun.pull(true)) return;
    const H = I.pickup.held;
    let at = null, hold = false;
    if (!H && o) { camera.getWorldDirection(fwd); at = touchAt(o, fwd); hold = !!id && I.hold.press(id, o, at, 0, 0, front(fwd)); }
    if (H || ctx.physics.live.get(o)?.body.isEnabled()) I.pickup.press(o); else if (!hold) act(o);
  };
  const release = id => {
    if (id === 'lock' && I.gun.pull(false)) return;
    const was = I.hold.release(id);
    if (was === true) return;
    if (!I.pickup.pressing) return was && !game.mode && act(was);
    if (game.mode) return I.pickup.cancel();
    const o = I.pickup.held ? game.target : I.pickup.pressed, { long } = I.pickup;
    if (!I.pickup.release() && (!long || long === game.target)) act(o);
  };
  const tap = (e, only) => { if (I.pickup.held) return act(game.target); through(e); const d = ray.ray.direction.clone(); const o = pick(d) || ctx.posture.aim(camera.position, d, touch); if (!only || o === only) act(o); };
  const lock = () => { if (lockable && !document.pointerLockElement) Promise.resolve(el.requestPointerLock()).catch(() => { lockable = locked; }); };
  let locked = false;
  ctx.relock = lock;
  document.addEventListener('pointerlockchange', () => { locked ||= !!document.pointerLockElement; if (!document.pointerLockElement) I.hold.drop(); });
  document.addEventListener('pointerlockerror', () => { lockable = locked; });   // 鎖成功過，偶爾被瀏覽器拒絕就等下一次點擊再鎖
  const ptr = new Map();
  el.addEventListener('pointerdown', e => {
    audio?.unlock();
    if (!game.started) return;
    if (game.mode?.pointer) { el.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { mode: true }); game.mode.pointer('down', e); if (game.mode?.text?.()) { $('#typing').focus({ preventScroll: true }); e.preventDefault(); } return; }
    if (document.pointerLockElement) { if (e.button === 0) press(game.target, 'lock'); else if (e.button === 2) I.pickup.rotate(Math.PI / 8); return; }
    el.setPointerCapture(e.pointerId);
    ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, far: 0 });
    if (lockable || e.button || ptr.size > 1) return;
    if (I.pickup.held) { if (e.pointerType === 'mouse' && !I.gun.pull(true)) I.pickup.press(game.target); } else if (!player.joy.x && !player.joy.y) {
      through(e);
      const d = ray.ray.direction.clone(), o = pick(d), at = o && touchAt(o, d);
      if (o) I.hold.press(e.pointerId, o, at, ndc.x, ndc.y, front(d));
      if (ctx.physics.live.has(o)) I.pickup.press(o, e.pointerType !== 'mouse' && (at || o.getWorldPosition(fwd.clone())));
    }
    { const p = ptr.get(e.pointerId); if (p) p.armed = I.pickup.pressing; } });
  addEventListener('pointermove', e => {
    if (document.pointerLockElement) return I.hold.move('lock', e.movementX, e.movementY) || player.look(e.movementX * .0021, e.movementY * .0021);
    if (game.mode?.pointer) return e.target === el && game.mode.pointer('move', e);
    const p = ptr.get(e.pointerId);
    if (!p || p.mode) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.far += Math.hypot(dx, dy);
    p.x = e.clientX;
    p.y = e.clientY;
    if (I.hold.move(e.pointerId, dx, dy, ...toView(e.clientX, e.clientY))) return;
    if (p.far > 9 && I.pickup.pressing && I.pickup.power === null) I.pickup.cancel();
    if (p.far > 5) player.look(-dx * .0045, -dy * .0045);
  });
  const up = e => {
    const p = ptr.get(e.pointerId);
    ptr.delete(e.pointerId);
    if (!p) return e.button === 0 && release('lock');
    if (e.pointerType === 'mouse' && I.gun.pull(false)) return;
    const was = p.mode ? null : I.hold.release(e.pointerId);
    if (was === true) return;
    const { long } = I.pickup;
    if (I.pickup.pressing && e.target === el) { if (I.pickup.power !== null && e.type === 'pointerup') return I.pickup.release(); I.pickup.cancel(); } else if (p.armed && !was && !I.pickup.pressing) return; /* 按到一半按 R 取消了，放開不再算點一下 */
    if (p.mode) game.mode?.pointer?.('up', e); else if ((p.far < 9 || was) && e.type === 'pointerup') { if (lockable) lock(); else tap(e, long); }
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('wheel', e => { if (game.mode?.pointer) game.mode.pointer('wheel', e); else I.pickup.rotate(Math.sign(e.deltaY) * Math.PI / 12); }, { passive: true });
  const leaveSeat = () => { if (player.seat && !player.seat.node) player.stand(); };   // 坐在床上、地上或躺著時，一走動就起身；坐在椅子上則是用腳轉和滑
  const sheet = () => (I.scraps.tears ? I.scraps.tearInHand() : I.toss.step());   // 同一個按鍵：手上是紙就拿到眼前撕，拿著盒子就抽一張
  const MOVE = /^(Key[WASD]|Arrow\w+)$/; const send = e => game.mode.key?.(e), typing = $('#typing'); // 文字（含注音、手機鍵盤）經過隱藏的 textarea，轉成 text／composition 事件
  typing.addEventListener('compositionupdate', e => send({ type: 'composition', text: e.data })); typing.addEventListener('compositionend', e => { send({ type: 'composition', text: '' }); send({ type: 'text', text: e.data }); typing.value = ''; });
  typing.addEventListener('input', e => { if (e.isComposing) return; if (typing.value) send({ type: 'text', text: typing.value }); typing.value = ''; });
  typing.addEventListener('beforeinput', e => { if (touch && /^(deleteContentBackward|insertLineBreak)$/.test(e.inputType)) { e.preventDefault(); send({ type: 'keydown', key: e.inputType[0] === 'd' ? 'Backspace' : 'Enter', preventDefault() {} }); } });
  addEventListener('keydown', e => {
    if (!game.started || $('dialog[open]')) return;
    if (game.mode) {
      if (e.key === 'Escape') return game.mode.esc ? game.mode.esc() : ctx.leave();
      if (e.target.tagName === 'BUTTON' && /Enter|Space/.test(e.code)) return;
      if (e.code === 'Tab' && game.mode.tabs) return; // the buttons of this one can be walked through
      if (game.mode.key) {
        if (e.isComposing || e.keyCode === 229) return;
        if (game.mode.text?.() && (e.key.length === 1 && !e.ctrlKey && !e.metaKey || e.key === 'Process')) return;
        if (touch && /^(Backspace|Enter)$/.test(e.key) && e.target === typing) return;
        send(e);
        if (/Arrow|Space|Tab|Backspace|Enter/.test(e.code)) e.preventDefault();
        return;
      }
    }
    if (e.target.tagName === 'BUTTON' && /Enter|Space/.test(e.code)) return;
    if (MOVE.test(e.code)) { if (game.fresh) { game.fresh = false; store.set(KEY + '-walked', '1'); } if (game.mode?.id === 'tv') ctx.leave(); leaveSeat(); player.keys.add(e.code); e.preventDefault(); }
    if (e.repeat || game.mode) return;
    if (e.code === 'Space') { player.stand(); e.preventDefault(); }
    if (e.code === 'KeyC') ctx.posture.change();
    if (e.code === 'KeyE') press(game.target, 'key');
    if (e.code === 'KeyR') { I.pickup.rotate(Math.PI / 8); I.pickup.tilt(true); }
    if (e.code === 'KeyF') I.pickup.look();
    if (e.code === 'KeyQ') sheet();
    if (e.code === 'KeyG') I.scraps.turnHeld();
    if (e.code === 'KeyN') ctx.ui.night();
    if (e.code === 'KeyM') ctx.ui.mute();
  });
  addEventListener('blur', () => I.pickup.tilt(false));
  addEventListener('keyup', e => { player.keys.delete(e.code); if (e.code === 'KeyR') I.pickup.tilt(false); if (e.code === 'KeyE') release('key'); if (game.mode?.key) send(e); });
  addEventListener('blur', () => { player.keys.clear(); I.hold.drop(); I.pickup.cancel(); });
  addEventListener('resize', () => { if (game.mode?.reframe) player.view = game.mode.reframe(); game.mode?.resize?.(); });
  return { lock, leaveSeat, sheet };
}
