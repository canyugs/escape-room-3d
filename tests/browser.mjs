// 測試共用：開瀏覽器、等待、抓錯誤。沒有顯示卡的機器（CI，或自己設 SOFT=1）改用軟體算圖，畫面很慢，所以等待看「房間裡的時間」，不只看時鐘。
import { chromium } from 'playwright-core';
export const URL0 = process.env.URL || 'http://localhost:4173/', soft = !!(process.env.SOFT || process.env.CI), slow = +process.env.SLOW || (soft ? 15 : 1);
export const launch = () => chromium.launch({ channel: 'chrome', args: soft ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : ['--enable-gpu'] });
// 等 ms 毫秒，而且房間也真的往前走了 ms 毫秒（慢機器一格最多只算 50 毫秒）
export const waiter = p => async ms => { const t = await p.evaluate(() => window.room?.stats.time ?? null); await p.waitForTimeout(ms); if (t !== null) await p.waitForFunction(t => room.stats.time >= t, t + ms / 1000 - .03, { timeout: (5000 + ms * 4) * slow }); };
// 記下錯誤、警告、缺檔、跑到網站以外的請求
export function watch(p, bad) {
  p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) bad.push(m.text().slice(0, 300)); }); p.on('pageerror', e => bad.push(String(e.stack).slice(0, 400)));
  p.on('request', r => { if (!r.url().startsWith(URL0) && !/^(data|blob):/.test(r.url())) bad.push('網站以外的請求 ' + r.url()); }); p.on('response', r => { if (r.status() >= 400) bad.push(`HTTP ${r.status()} ${r.url()}`); });
  p.on('requestfailed', r => bad.push(`請求失敗 ${r.url()} ${r.failure()?.errorText}`));
}
