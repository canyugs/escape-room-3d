// 畫面上的按鈕、選單和圓盤
import { $ } from './common.js'; import { KEY, store } from './save.js'; import { guardTaps } from './taps.js';
export function createButtons(ctx, act, { leaveSeat, sheet }, { quality, flush, reset }) {
  const { world, audio, player, game, interact: I } = ctx;
  // 右上角的圖示畫的是現在的樣子（太陽是白天、喇叭打叉是靜音），名稱寫的是按下去會怎樣
  const icon = (id, pic, say) => { const b = $(id); b.querySelector('use').setAttribute('href', '#i-' + pic); b.ariaLabel = b.title = say; };
  const icons = ctx.ui.icons = () => {
    icon('#night', ...world.L.night ? ['moon', '換成白天'] : ['sun', '換成夜晚']);
    icon('#mute', ...audio?.isMuted() ? ['silent', '開聲音'] : ['sound', '靜音']);
    $('#sound').ariaChecked = String(!audio?.isMuted());
    $('#help').toggleAttribute('data-night', world.L.night);
  }, night = ctx.ui.night = () => { I.lights.night(!world.L.night); icons(); }, mute = ctx.ui.mute = () => { const m = !audio?.isMuted(); audio?.setMuted(m); store.set(KEY + '-mute', m ? '1' : '0'); if (!m && game.started) { ctx.ambience(); I.screens?.sync(); } icons(); };
  $('#night').onclick = night;
  $('#mute').onclick = $('#sound').onclick = mute;
  for (const [b, tab] of [['#menu', '#ask'], ['#cog', '#gear']]) $(b).onclick = () => { icons(); I.hold.drop(); I.pickup.cancel(); document.exitPointerLock?.(); $('#help').showModal(); $(tab).click(); };
  $('#act').onclick = () => (player.seat && !game.target && !I.pickup.held ? player.stand() : act(game.target)); // 手機：「丟」按住蓄力、放開丟出；右下角的大按鈕只做上面寫的事，空手時按多久都一樣，不會推
  guardTaps();
  // 空手按 #act：手指放開時才算（按得久，有的手機不會送點擊來），隨後的點擊不再算一次。按著時換了目標、換了字、按鈕不見、手指滑開，都不算
  { const a = $('#act'), t = $('#throw'); let now = null, used = null; a.addEventListener('pointerdown', e => { now = used = I.pickup.held ? null : { id: e.pointerId, x: e.clientX, y: e.clientY, o: game.target, say: a.textContent }; });
    a.addEventListener('pointerup', e => {
      const d = now;
      if (!d) { used = I.pickup.power !== null; if (used) I.pickup.release(); else I.pickup.cancel(); return; }
      if (d.id !== e.pointerId) return;
      now = null;
      setTimeout(() => { if (used === d) used = null; }, 1000);
      const r = a.getBoundingClientRect(), on = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if ((on || Math.hypot(e.clientX - d.x, e.clientY - d.y) < 12) && !I.pickup.held && !I.pickup.pressing && game.target === d.o && a.textContent === d.say) act(game.target);
    });
    a.addEventListener('pointercancel', () => { if (!now) I.pickup.cancel(); now = used = null; }); a.addEventListener('click', e => { if (used) e.stopImmediatePropagation(); used = null; }, true);
    t.addEventListener('pointerdown', e => { t.setPointerCapture(e.pointerId); if (!I.gun.pull(true)) I.pickup.press(null, null, true); });
    t.addEventListener('pointerup', () => { if (I.gun.pull(false)) return; if (I.pickup.pressing && !I.pickup.release()) I.pickup.hurl(.05); });
    t.addEventListener('pointercancel', () => I.gun.pull(false) || I.pickup.cancel());
    t.addEventListener('click', e => { if (!e.detail && !(I.gun.pull(true) && I.gun.pull(false))) I.pickup.hurl(.5); });
    t.addEventListener('contextmenu', e => e.preventDefault());
    a.addEventListener('contextmenu', e => e.preventDefault()); }
  $('#stand').onclick = () => player.stand();
  $('#pose').onclick = () => ctx.posture.change();
  $('#look').onclick = () => I.pickup.look();
  $('#sheet').onclick = sheet;
  $('#roll').onclick = () => I.scraps.turnHeld();
  {
    const b = $('#turn');
    let used = false;
    b.onpointerdown = e => { used = false; b.setPointerCapture(e.pointerId); I.pickup.tilt(true); };
    b.onpointerup = b.onpointercancel = () => { used = I.pickup.tilt(false); };
    b.oncontextmenu = e => e.preventDefault();
    b.onclick = () => { if (!used) I.pickup.rotate(Math.PI / 8); used = false; };
  } /* 點一下轉一格，按住往前傾倒 */ 
  // 全部還原會清掉存檔，要按兩次：第一次變成紅色的「確定還原」，旁邊多一顆「取消」；按別的地方、關掉選單都算取消
  {
    const b = $('#reset'), ask = on => { b.toggleAttribute('data-sure', on); $('#keep').hidden = !on; b.ariaLabel = b.title = on ? '再按一次確定還原' : '全部還原'; };
    b.onclick = () => { if (!b.hasAttribute('data-sure')) return ask(true); ask(false); if (game.started) $('#help').close(); reset(); icons(); };
    $('#keep').onclick = () => b.focus();
    $('#help').addEventListener('click', e => { if (!e.target.closest('#reset')) ask(false); });
    for (const n of ['cancel', 'close']) $('#help').addEventListener(n, () => ask(false));
  }
  $('#quality').ariaChecked = String(quality === 'high'); $('#quality').onclick = () => { store.set(KEY + '-q', quality === 'high' ? 'low' : 'high'); flush(); location.reload(); };
  const joy = $('#joy'), jm = e => {
    const r = joy.getBoundingClientRect();
    let x = (e.clientX - r.x) / r.width * 2 - 1, y = (e.clientY - r.y) / r.height * 2 - 1, l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    player.joy.x = x;
    player.joy.y = y;
    joy.firstElementChild.style.transform = `translate(${x * 34}px,${y * 34}px)`;
  };
  joy.addEventListener('pointerdown', e => { joy.setPointerCapture(e.pointerId); audio?.unlock(); leaveSeat(); jm(e); });
  joy.addEventListener('pointermove', e => joy.hasPointerCapture(e.pointerId) && jm(e));
  for (const t of ['pointerup', 'pointercancel']) joy.addEventListener(t, () => { player.joy.x = player.joy.y = 0; joy.firstElementChild.style.transform = ''; });
  // 走路晃動：玩家選過就照他選的，沒選過跟著系統的「減少動態效果」，中途改系統設定也馬上跟著變。跟畫質、靜音一樣另外存，「全部還原」不會清掉
  {
    const b = $('#sway'), calm = matchMedia('(prefers-reduced-motion: reduce)');
    let own = store.get(KEY + '-sway');
    const show = () => { const on = player.sway = own ? own === '1' : !calm.matches; b.ariaChecked = String(on); };
    show();
    calm.addEventListener('change', show);
    b.onclick = () => { store.set(KEY + '-sway', own = player.sway ? '0' : '1'); show(); };
  }
}
