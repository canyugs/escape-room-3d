// The page that measures how fast a device is (?measure, src/measure.js). The checks run a short one: whether the numbers are good is up to the device
import { URL0, slow, within } from './browser.mjs';
const SCREENS = [['直的手機', 375, 600], ['橫的手機', 740, 320], ['直的平板', 744, 1000], ['橫的平板', 1180, 700], ['電腦', 1280, 800]], SMALL = 11; // px: the smallest letters allowed
export async function measure({ T, E, p, phone, until }) {
  const room = async () => { await p.goto(URL0 + '?debug&nolock'); await until(() => window.room, null, 30000); }; // leaving a page that is still loading is a failed request
  // calm: reads the save from a page without the game. The ordinary game saves once more when it is left, so its own save is still moving
  await p.route('**/calm', r => r.fulfill({ contentType: 'text/html', body: '<link rel="icon" href="data:,">' }));
  const size = p.viewportSize(), kept = () => E(() => JSON.stringify(Object.entries(localStorage).sort())), calm = async () => { await p.goto(URL0 + 'calm'); return kept(); }, is = (s, ms = 40000) => within(p.waitForSelector(`#measure[data-state=${s}]`, { timeout: 0 }), ms * slow, '測試頁 ' + s), press = () => (phone ? p.tap('#measure button') : p.click('#measure button'));
  const open = async n => { await p.goto(URL0 + '?measure=' + n); await is('start'); }, hide = () => E(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await T('測試頁：網址沒寫就完全不下載，也看不出來', async () => {
    const r = await E(async () => { const asked = performance.getEntriesByType('resource').map(e => e.name), page = await (await fetch('./')).text(); return { asked: asked.filter(n => /measure/.test(n)), files: asked.length, page: /assets\/measure/.test(page), there: !!document.querySelector('#measure'), own: Object.hasOwn(room.ctx.physics, 'update') && /performance/.test(room.ctx.physics.update) }; });
    if (r.files < 20) throw Error('沒有看到下載清單'); if (r.asked.length || r.page || r.there || r.own) throw Error(JSON.stringify(r)); return `${r.files} 個檔案裡沒有它`;
  });
  await T('測試頁：按一下就自己跑完，結果一頁看得完，存檔跟原本一樣', async () => {
    await E(() => { room.player.pos.x += .2; room.player.yaw = 1; localStorage.setItem('room3d-v1-mute', '1'); room.ctx.save(); room.flush(); }); const before = await calm(); if (!/room3d-v1"/.test(before)) throw Error('一開始就沒有存檔');
    await p.goto(URL0 + '?debug&measure=6'); await is('start'); if (await E(() => room.player.yaw === 1)) throw Error('用了玩家的房間'); await press(); await is('run', 90000);
    const going = await E(async () => { const n = room.world.renderer.info.render, f = n.frame, yaw = []; while (document.querySelector('#measure').dataset.state === 'run') { yaw.push(room.player.yaw); await new Promise(r => setTimeout(r, 50)); } return { help: document.querySelector('#help').open, drawn: n.frame - f, turned: Math.max(...yaw) - Math.min(...yaw), clock: room.clock.name() }; });
    await is('done'); if (going.help || going.drawn < 20 || going.turned < .5 || going.clock !== 'day') throw Error('房間沒有真的在動：' + JSON.stringify(going));
    const rows = await E(() => [...document.querySelectorAll('#measure tbody tr')].map(r => [...r.children].map(c => c.textContent))), info = await E(() => Object.fromEntries([...document.querySelectorAll('#measure dt')].map(e => [e.textContent, e.nextElementSibling.textContent])));
    if (rows.length !== 11 || rows.some(r => r.length !== 5)) throw Error('表格不完整 ' + JSON.stringify(rows)); const odd = rows.filter(r => r[0] !== '顯示晶片每格' && r.slice(1).some(v => !/^\d+(\.\d+)?%?$/.test(v))); if (odd.length) throw Error('沒有量到 ' + JSON.stringify(odd));
    const lost = ['3D 實際像素', '全尺寸', '螢幕更新率', '瀏覽器', '操作和畫質', '開頭比結尾'].filter(k => !/\d|畫質/.test(info[k] || '')); if (lost.length) throw Error('少了 ' + lost.join('、')); if (!info.操作和畫質.startsWith(phone ? '觸控，低' : '滑鼠鍵盤，高')) throw Error(info.操作和畫質);
    const seen = []; for (const [n, width, height] of SCREENS) { await p.setViewportSize({ width, height }); await E(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); const s = await E(() => { const e = document.querySelector('#measure'), b = e.getBoundingClientRect(), over = [...e.querySelectorAll('td,th,dd,dt,small,button')].filter(x => { const q = x.getBoundingClientRect(); return q.bottom > innerHeight + 1 || q.right > innerWidth + 1 || q.left < 0 || q.top < 0; }); return { px: parseFloat(getComputedStyle(e.querySelector('td')).fontSize), over: over.length, top: document.elementFromPoint(innerWidth / 2, 4).closest('dialog')?.id, all: b.width >= innerWidth && b.height >= innerHeight }; }); if (s.over || s.px < SMALL || s.top !== 'measure' || !s.all) throw Error(n + '看不完：' + JSON.stringify(s)); seen.push(`${n} ${s.px}px`); }
    await p.setViewportSize(size); const same = (now, when) => { if (now !== before) { let i = 0; while (now[i] === before[i]) i++; throw Error(`${when}存檔變了：${before.slice(i - 40, i + 40)} → ${now.slice(i - 40, i + 40)}`); } }; same(await kept(), '跑完'); same(await calm(), '離開後'); return seen.join('、');
  });
  await T('測試頁：中途切走、轉方向都不算，可以重跑', async () => {
    const before = await calm(); for (const [what, go, back] of [['切走', hide], ['轉方向', () => p.setViewportSize({ width: size.height, height: size.width }), () => p.setViewportSize(size)]]) {
      await open(60); await press(); if (what === '切走') await is('run', 90000); else await is('wait'); await go(); await is('void', 9000); const t = await p.textContent('#measure'); if (!/不算.*重跑/s.test(t) || /每秒/.test(t)) throw Error(`${what}之後寫的是「${t}」`); await back?.(); await press(); await is('start');
    }
    if (await kept() !== before) throw Error('存檔變了');
  });
}
