// 專心做一件事的畫面（細看、電腦、書、畫圖、勞作……）：進去、換一個、離開，和下面那排按鈕
import { $ } from './common.js';
export function createModes(ctx) {
  const { world, player, game, interact: I } = ctx, { camera } = world;
  function bar(list) {
    $('#bar').replaceChildren(...list.map(([t, f, o]) => {
      const b = document.createElement('button');
      b.textContent = t;
      if (o?.on) { b.className = 'on'; b.ariaPressed = 'true'; }
      if (o?.color) { b.style.background = o.color; b.className += ' dot'; b.setAttribute('aria-label', t); b.textContent = ''; }
      b.onclick = () => f(b);
      return b;
    }));
  }
  ctx.bar = bar;
  Object.assign(ctx, {
    mode(m) {
      ctx.leave();
      I.hold.drop();
      I.pickup.cancel();
      player.joy.x = player.joy.y = 0;
      ctx.swap(m);
      world.dim = m.dim || 1;
      player.view = m.view || (m.freeze ? { pos: camera.position.clone(), quat: camera.quaternion.clone() } : null);
      player.keys.clear();
      if (document.pointerLockElement) { document.exitPointerLock(); }
    }, swap(m) { game.mode = m; ctx.rebar(); document.body.dataset.mode = m.id; }, rebar() { if (!game.mode) return; /* a mode that is closing puts its things back, and has no buttons any more */ const b = typeof game.mode.bar === 'function' ? game.mode.bar() : game.mode.bar; bar(game.mode.done === null ? b : [...b, [game.mode.done || '離開', () => ctx.leave()]]); }, leave() {
      if (!game.mode) return;
      const m = game.mode;
      game.mode = null;
      world.dim = 1;
      player.view = null;
      m.exit?.();
      $('#bar').replaceChildren();
      delete document.body.dataset.mode;
      $('#typing').blur();
      ctx.save();
    } });
}
