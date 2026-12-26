// 遙控器：電視沒開卻一直亂按，按到的就變成房間：靜音連腳步聲也沒了，換台換掉窗外。拍一拍、轉回第 1 台、全部還原或重新整理就正常了；不寫進存檔。
import { Vector3 as V } from 'three';
import { often } from './often.js';
import { NAMES } from './channels.js';
export function create(ctx, G) {
  const { world, audio } = ctx, mash = often(8, 5), C = new V(-.3, 1.52, -2.3); let user = null, told = false;   // user：遙控器靜音之前，本來有沒有靜音
  const view = () => { const t = Math.tan(world.camera.fov * Math.PI / 360), d = Math.min(3.1, Math.max(1.5 / (2 * t), 1.72 / (2 * t * world.camera.aspect))); return ctx.viewFrom(new V(C.x, C.y, C.z + d), C); }, on = () => world.channel.now > 0 || user !== null;
  const click = () => ctx.sound('key_click', world.props.remote, .6), hush = q => { if (q) { user = !!audio?.isMuted(); told = false; ctx.mute(true, false); } else if (user !== null) { const u = user; user = null; ctx.mute(u, false); } };
  const tune = (n, say = true) => { n = (n + NAMES.length) % NAMES.length; if (n === world.channel.now) return; world.setChannel(n); if (say) ctx.ui.toast(`窗外：第 ${n + 1} 台，${NAMES[n]}`); }, reset = () => { mash.reset(); hush(false); tune(0, false); };
  const pat = () => { reset(); ctx.sound('block', world.props.remote, .8); ctx.ui.toast('拍了兩下，房間恢復正常了。'); };
  const mode = () => ({ id: 'zap', view: view(), reframe: view, bar: () => [['上一台', () => { click(); tune(world.channel.now - 1); }], ['下一台', () => { click(); tune(world.channel.now + 1); }], [user === null ? '房間靜音' : '房間開聲音', () => { click(); hush(user === null); ctx.ui.toast(user === null ? '房間的聲音回來了。' : '整個房間被靜音了，走走看。'); ctx.rebar(); }], ['拍一拍', () => { pat(); ctx.rebar(); }]] });
  const zap = () => { ctx.interact.inspect.close(); ctx.mode(mode()); ctx.interact.lights.openCurtain(); };
  return { reset, zap, pat, get on() { return on(); }, get quiet() { return user !== null; }, forget() { user = null; },   // forget：使用者自己按了右上角的靜音鈕
    press() { if (!mash.hit(G.now)) return; zap(); tune(1, false); ctx.ui.toast('按太多下，遙控器改成控制整個房間了。'); },
    step() { if (user === null || told) return; told = true; ctx.ui.toast('（你的腳步聲也被靜音了）'); }, update(dt) { if (world.channel.now) world.channel.tick(dt); } };
}
