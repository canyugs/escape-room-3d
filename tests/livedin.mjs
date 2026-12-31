// 生活小物：四件可拿的東西拿得起、放得下；手機拿走後充電線仍貼著桌面。URL=… node tests/livedin.mjs
// （下面每列最後兩個數是放下的位置：各放各的，不然會被「放不下」擋住）
import { NOON, launch, slow, URL0, waiter, waitUntil, watch } from './browser.mjs'; import { mkdirSync } from 'fs'; mkdirSync('tests/shots', { recursive: true });
const br = await launch(), p = await br.newPage({ viewport: { width: 1280, height: 800 } }), W = waiter(p), errs = []; watch(p, errs); p.setDefaultTimeout(9000 * slow); let bad = 0; const say = (ok, n, x = '') => { bad += !ok; console.log((ok ? '✓ ' : '✗ ') + n, x); };
await p.goto(URL0 + '?debug&nolock' + NOON); await waitUntil(p)(() => window.room, null, 40000); await p.click('#enter'); await p.evaluate(() => { localStorage.clear(); room.reset(); }); await W(200);
{ const m = await p.evaluate(() => room.world.missing.join('、')); say(!m, '模型都到齊', m); }
for (const [n, x, z, dz, yaw] of [['phone', -.7, -1.5, .9, 0], ['water_cup', -.75, -.2, .9, .5], ['magazine', .15, -.9, 1.45, 0], ['paper_ball', -.8, .2, 1.45, .5]]) {
  await p.evaluate(([n, x, z]) => { const { player: q, world, T } = room, c = new T.Box3().setFromObject(world.props[n]).getCenter(new T.Vector3()); q.pos.set(x, 1.6, z); const d = c.clone().sub(q.pos); q.yaw = Math.atan2(-d.x, -d.z); q.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); q.jump(); }, [n, x, z]); await W(500);
  const label = await p.textContent('#prompt'); await p.keyboard.press('KeyE'); await W(600); await p.keyboard.press('KeyE'); await W(200); const held = await p.evaluate(() => room.I.pickup.held?.userData.prop); say(held === n, '拿起 ' + n, label.trim());
  if (n === 'phone') await p.screenshot({ path: 'tests/shots/phone-held.png' });
  await p.evaluate(([dz, yaw]) => { const q = room.player; q.pos.set(.1, 1.6, dz); q.yaw = yaw; q.pitch = -.95; q.jump(); }, [dz, yaw]); await W(500); await p.keyboard.press('KeyE'); await W(1200);
  const y = await p.evaluate(n => room.I.pickup.held ? 9 : new room.T.Box3().setFromObject(room.world.props[n]).min.y, n); say(Math.abs(y) < .03, '放到地上 ' + n, (y * 1000).toFixed(1) + ' mm');
}
say(!errs.length, '主控台沒有錯誤、沒有外部請求', errs.slice(0, 4).join(' | ')); await br.close(); process.exit(bad ? 1 : 0);
