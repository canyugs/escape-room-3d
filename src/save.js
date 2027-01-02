// 存檔：房間的樣子寫進瀏覽器、讀回來。每個互動模組自己交出要記的東西（getState），也自己擺回去（setState）
import * as T from 'three';
export const KEY = 'room3d-v1';
// While measuring (?measure) everything stays in memory: the player's settings count, but the room starts out new and nothing is written
const memory = new URLSearchParams(location.search).has('measure') && new Map();
export const store = memory ? { get: k => { if (!memory.has(k)) try { memory.set(k, k === KEY ? null : localStorage.getItem(k)); } catch { return null; } return memory.get(k); }, set: (k, v) => !!memory.set(k, v) } : { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } } };
export function createSave(ctx) {
  const { world, player, interact: I } = ctx; let timer = 0, dirty = false, loaded = false;
  ctx.save = () => { dirty = true; clearTimeout(timer); timer = setTimeout(flush, 400); };
  function snap() { return Object.fromEntries(Object.entries(I).filter(x => x[1]).map(([k, a]) => [k, a.getState()])); }
  function flush() {
    if (!dirty || !loaded) return; /* 讀到舊存檔之前不寫：載入時東西落定也會要求存檔，慢的裝置會把玩家的房間蓋成一開始的樣子 */
    dirty = false;
    clearTimeout(timer);
    const s = player.seat ? player.seat.back : player.pos;
    if (!store.set(KEY, JSON.stringify({ v: 1, at: [s.x, s.z, player.yaw], pose: ctx.posture.save(), s: snap() }))) flush.failed ||= (ctx.ui.toast('這個瀏覽器不能儲存，重新整理後會還原。'), true);
  }
  function read() { let saved = null; try { saved = JSON.parse(store.get(KEY)); } catch { /* 壞掉的存檔就當沒有 */ } if (saved?.v !== 1 || !saved.s) saved = null; return saved; }
  function restore(s) {
    const all = Object.entries(I).sort((a, b) => /^(scraps|staples|darts|boxes)$/.test(b[0]) - /^(scraps|staples|darts|boxes)$/.test(a[0])); /* 先有紙片、知道哪幾支飛鏢插著，pickup 才擺得回去 */
    for (const [k, a] of all) if (a) try { a.setState(s?.[k] ?? null); } catch (e) { console.warn('還原失敗', k, e); }
    world.shadows();
  }
  // 進房間之前就先讓東西躺定（全部還原也一樣）
  function open(saved, initial) {
    if (saved) {
      try { I.staples.upgrade(saved.s, initial); } catch (e) { console.warn('舊存檔換不成新的墊子', e); }
      // 以前放在窗臺上的兩樣：窗臺沒了，改放現在的原位
      const sill = e => /^(thermos|succulent)$/.test(e?.[0]) && !e[1] && Math.abs(e[3] - .9) < .02 && e[4] < -2.04 && e[4] > -2.25, home = n => initial?.pickup?.find(e => e[0] === n);
      if (Array.isArray(saved.s.pickup)) saved.s.pickup = saved.s.pickup.map(e => sill(e) && home(e[0]) || e);
      restore(saved.s);
      // 玩家自己放上窗臺的：睡著的東西不會往下掉，叫醒它，進房間前就落到地上
      const phys = ctx.physics, b = new T.Box3(), c = new T.Vector3();
      for (const i of [...phys.live.values()]) { if (i.chair || !i.body.isEnabled()) continue; b.setFromObject(i.o).getCenter(c); if (b.min.y > .85 && c.z < -1.95 && c.z > -2.34 && c.x > -1.1 && c.x < .5) phys.adopt(i.o, false); }
      if (saved.at?.every?.(Number.isFinite)) { player.pos.x = saved.at[0]; player.pos.z = saved.at[1]; player.yaw = saved.at[2]; player.low = saved.pose?.k === 'low'; }
    } else restore(initial);
    ctx.physics.update(.001);
    ctx.posture.load(saved?.pose);
    if (saved) ctx.physics.land();
    player.jump();
  }
  function begin() {   // 從這裡開始才寫存檔
    loaded = true; addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => document.hidden && (dirty = ctx.game.started, flush()));
  }
  return { snap, restore, flush, read, open, begin, now() { dirty = true; flush(); } };
}
