// 測試共用：開瀏覽器、等待、抓錯誤。沒有顯示卡的機器（CI，或自己設 SOFT=1）改用軟體算圖，畫面很慢，所以等待看「房間裡的時間」，不只看時鐘。
import { chromium } from 'playwright-core';
export const NOON = '&at=2026-06-21T12:00';   // 檢查都當作這一天的中午，幾點跑結果都一樣；要別的時間再用 room.clock.set() 換
export const URL0 = process.env.URL || 'http://localhost:4173/', soft = !!(process.env.SOFT || process.env.CI), slow = +process.env.SLOW || (soft ? 15 : 1);
// 分頁當掉時 Playwright 只說 Target crashed；把 Chrome 給的原因和代碼也印出來
export const launch = async () => { const b = await chromium.launch({ channel: 'chrome', args: soft ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : ['--enable-gpu'] }); const s = await b.newBrowserCDPSession(); s.on('Target.targetCrashed', e => console.log(`! 分頁當掉：${e.status}，代碼 ${e.errorCode}`)); await s.send('Target.setDiscoverTargets', { discover: true }); return b; };
// 等到 f(arg) 成立。期限看房間裡的時間：房間走了 limit 毫秒還不成立就是失敗，跟機器快慢無關。
// 另外三種也會停：時鐘上限（畫面極慢或整頁卡死）、房間的鐘不走了、room 還沒出現（這時沒有房間時間，只能看時鐘）。失敗訊息會寫明是哪一種。
const probe = (f, a, id, limit, wall, load) => {
  const R = window.room, now = performance.now(), w = window.__wait?.id === id ? window.__wait : (window.__wait = { id, now, frames: 0, idle: 0 });
  if (R) { const t = R.stats.time; if (w.t0 === undefined) { w.t0 = w.t = t; w.moved = now; } else if (t !== w.t) { w.t = t; w.frames++; w.idle = 0; w.moved = now; } else w.idle++; }
  const v = f(a); if (v) return { ok: true };
  const real = now - w.now, gone = R ? (w.t - w.t0) * 1000 : 0, why = !R ? real >= load && '房間一直沒有載入' : gone >= limit ? '房間時間到了還是不成立' : w.idle > 60 && now - w.moved > 3000 ? '房間的鐘停了' : real >= wall && '畫面太慢，到了時鐘上限'; if (!why) return null;
  const s = !R ? '' : JSON.stringify({ 模式: R.mode?.id ?? null, 坐著: !!R.player.seat, 手上: R.I.pickup.held?.userData.prop ?? null, 燈光: R.world.L, 窗簾目標: R.I.lights.getState().goal, 開關中: R.I.parts.parts.filter(x => x.t > 0 && x.t < 1).map(x => x.o.name) });
  return { why, text: `房間走了 ${(gone / 1000).toFixed(1)} 秒、實際 ${(real / 1000).toFixed(1)} 秒、${w.frames} 格（每秒 ${(w.frames / real * 1000).toFixed(1)} 格）；現在 ${s || '沒有 room'}` };
};
let ids = 0; const wallCap = ms => (5000 + ms * 5) * slow;
// 整頁卡死時 Playwright 自己的逾時也不會觸發，所以在這一側另外計時
export const within = (job, ms, what) => { let k; job.catch(() => {}); return Promise.race([job, new Promise((_, no) => { k = setTimeout(() => no(Object.assign(Error(`等不到「${what}」：整頁沒有回應，實際等了 ${(ms / 1000).toFixed(0)} 秒`), { frozen: true })), ms); })]).finally(() => clearTimeout(k)); };
async function wait(p, f, a, limit, wall, load, what) {
  const src = `(${probe})(${f}, ${JSON.stringify(a) ?? 'undefined'}, ${++ids}, ${limit}, ${wall}, ${load})`;
  const r = await within(p.waitForFunction(src, null, { timeout: 0 }).then(h => h.jsonValue()), Math.max(wall, load) + 5000 * slow, what);
  if (!r.ok) throw Error(`等不到「${what}」：${r.why}；${r.text}`);
}
export const waitUntil = p => (f, a, ms = 6000) => wait(p, f, a, ms, wallCap(ms), ms * slow, String(f).replace(/^\(?\w*\)?\s*=>\s*/, '').slice(0, 160) + (a == null ? '' : `（${JSON.stringify(a)}）`));
// 等東西停下來，不用看著它停。這裡一格一格照樣算（每格 1/60 秒，跟畫面更新走同一段 update），只是不畫，兩邊都這樣等。成立的條件與期限都不變。
// 每格固定 1/60 秒，測不到畫面忽快忽慢；checks.mjs 的 REAL 那幾組照真的時間等（real）。沒有顯示卡時畫圖太慢，一律快轉
const skip = (f, a, limit) => { const R = window.room, d = new R.T.Vector3(); let n = 0; const most = limit / 1000 * 60; while (n < most && !(f && f(a))) { R.player.update(1 / 60); R.world.camera.updateMatrixWorld(); R.world.camera.getWorldDirection(d); for (const m of Object.values(R.I)) m?.update?.(1 / 60, d); R.world.scene.updateMatrixWorld(); /* the game does this after every step, when it draws */ n++; } R.world.shadows(); return !f || !!f(a) || n; };
export const settler = (p, until, W, real) => async (f, a, ms = 6000) => { if (real && !soft) return f ? until(f, a, ms) : W(ms); const r = await within(p.evaluate(`(${skip})(${f}, ${JSON.stringify(a) ?? 'undefined'}, ${ms})`), wallCap(ms), '快轉房間'); if (r !== true) throw Error(`房間走了 ${(r / 60).toFixed(1)} 秒還等不到「${String(f).slice(0, 160)}」${a == null ? '' : `（${JSON.stringify(a)}）`}`); /* 提示、按鈕、蓄力圈是畫面更新時才換的：讓它們跟上，再真的畫一格 */ if (!soft) await p.evaluate(() => { window.room?.hud(); return new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => ok()))); }); };
// 等 ms 毫秒，而且房間也真的往前走了 ms 毫秒（慢機器一格最多只算 50 毫秒）
export const waiter = p => async ms => { const t = await within(p.evaluate(() => window.room?.stats.time ?? null), wallCap(ms), '房間的時間'); await p.waitForTimeout(ms); if (t !== null) await wait(p, t => room.stats.time >= t, t + ms / 1000 - .03, 1e9, wallCap(ms), wallCap(ms), `房間往前走 ${ms} 毫秒`); };
// 記下錯誤、警告、缺檔、跑到網站以外的請求
export function watch(p, bad) {
  p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) bad.push(m.text().slice(0, 300)); }); p.on('pageerror', e => bad.push(String(e.stack).slice(0, 400)));
  p.on('request', r => { if (!r.url().startsWith(URL0) && !/^(data|blob):/.test(r.url())) bad.push('網站以外的請求 ' + r.url()); }); p.on('response', r => { if (r.status() >= 400) bad.push(`HTTP ${r.status()} ${r.url()}`); });
  p.on('requestfailed', r => bad.push(`請求失敗 ${r.url()} ${r.failure()?.errorText}`));
}
