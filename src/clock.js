// 房間的時間：月曆、手機、電腦、窗外的天色都看這一個。整段直接寫進 index.html（見 vite.config.js 的 room-boot），讀取畫面才能一開始就墊對的那張圖。
// 用的是裝置的時鐘和時區。不問位置、不連外，所以日出日落是估的：當作住在北緯 30 度，中午 12 點太陽最高。
// 差別：實際日落可能早晚一小時左右；夏令時間、時區的邊緣、離赤道很遠或很近會差更多；南半球的季節會相反。
// 網址有 ?debug 時可以把時間停住（&at=2026-06-21T18:50，當地時間），檢查和截圖才不會因為幾點跑而不同；也可以用 roomClock.set() 換時間，set(null) 回到現在。量速度（?measure）時一律當作這一天的中午，數字才能比。
window.roomClock = (() => {
  const Q = new URLSearchParams(location.search), measure = Q.has('measure'), debug = Q.has('debug') || measure, RAD = Math.PI / 180, LAT = 30 * RAD; let fixed = null;
  const set = t => { if (!debug) return; const d = t == null ? null : new Date(t); fixed = d && !isNaN(d) ? +d : null; }; set(Q.get('at') || (measure ? '2026-06-21T12:00' : null));
  const now = () => (fixed === null ? new Date() : new Date(fixed)), ramp = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // 太陽的高度，幾度（負的是在地平線下）
  const height = d => { const day = (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5, tilt = -23.44 * RAD * Math.cos(2 * Math.PI * (day + 10) / 365), turn = (d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600 - 12) * 15 * RAD; return Math.asin(Math.sin(LAT) * Math.sin(tilt) + Math.cos(LAT) * Math.cos(tilt) * Math.cos(turn)) / RAD; };
  // 天色：night、dusk 各佔幾成（0 到 1，剩下的是白天）。太陽低於 12 度開始變黃昏，低於地平線 2 度開始變晚上，低於 9 度全黑。dawn：1 是清晨，同樣的顏色調淡一點；只在中午和半夜換，那時 dusk 是 0，看不出來
  const sky = (d = now()) => { const h = height(d), night = 1 - ramp(-9, -2, h); return { night, dusk: (1 - ramp(3, 12, h)) * (1 - night), dawn: +(d.getHours() < 12) }; };
  const name = ({ night, dusk, dawn } = sky()) => (night >= .5 ? 'night' : dusk >= .5 ? (dawn >= .5 ? 'dawn' : 'dusk') : 'day');
  return { now, set, height, sky, name };
})();
