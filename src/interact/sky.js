// 窗外的天色跟著時間走（src/clock.js），玩家不能調。
// 平常一整個傍晚才變完；時鐘突然跳很多（電腦睡醒、換時區）就花幾秒追上，不會一下子換掉。
// 每一格只改顏色和亮度。環境反射要把整間房間重拍一次，很花時間，所以天色變了一小階（1/32）才重算，而且最快半秒一次；真的傍晚大約一兩分鐘一次。
const PACE = 8, STEP = 1 / 32, REST = .5;
export function create(ctx) {
  const { world } = ctx, { L } = world, clock = window.roomClock, keys = ['night', 'dusk', 'dawn'], cur = clock.sky(); let goal = { ...cur }, wait = 0, rest = 0, dark = null, made = 0;
  const mark = () => { const n = clock.name(cur), d = document.querySelector('#help').dataset; if (d.sky !== n) d.sky = n; const k = cur.night >= .5; if (k === dark) return; const first = dark === null; dark = k; if (!first && ctx.game.started) ctx.ambience(); };
  Object.assign(L, cur); mark();
  return {
    get made() { return made; }, get goal() { return goal; }, getState: () => null, setState() {},   // 不進存檔
    snap() { goal = clock.sky(); Object.assign(cur, goal); wait = rest = 0; made++; world.light(cur); mark(); world.instant(); },   // 不慢慢變，直接到位：檢查和拍圖換了時鐘之後用
    update(dt) {
      rest += dt; if ((wait -= dt) <= 0) { wait = .25; goal = clock.sky(); }
      let moved = false; for (const k of keys) { const far = goal[k] - cur[k]; if (!far) continue; moved = true; cur[k] = k === 'dawn' && cur.dusk < .01 ? goal[k] : Math.abs(far) <= dt / PACE ? goal[k] : cur[k] + Math.sign(far) * dt / PACE; }
      if (moved) { world.sky(cur); mark(); }
      // 變完了（白天、黃昏、晚上的正中間）就補到剛剛好，不留零頭
      const off = Math.max(...keys.slice(0, 2).map(k => Math.abs(cur[k] - world.made[k])), Math.abs(cur.dawn - world.made.dawn) * cur.dusk), done = cur.night % 1 === 0 && cur.dusk % 1 === 0;
      if ((off > STEP || off && done) && rest > REST) { rest = 0; made++; world.light(cur, true, true); }
    },
  };
}
