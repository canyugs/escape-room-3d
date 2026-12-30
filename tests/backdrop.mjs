// 重拍開場墊底的小圖（src/back/*.webp）。房間的樣子或一開始站的位置改了才需要：先 npm run build、npm run preview，再 URL=http://localhost:4173/ node tests/backdrop.mjs
// 橫的拍很寬、直的拍到 3:4：畫面上下固定、左右裁掉，跟遊戲的視角剛好對得上
import { mkdirSync, writeFileSync } from 'fs'; import { launch, URL0 } from './browser.mjs';
const br = await launch(); mkdirSync('src/back', { recursive: true });
for (const [tall, width, height] of [['', 1536, 640], ['-tall', 630, 840]]) {
  const p = await (await br.newContext({ viewport: { width, height }, ...(tall && { hasTouch: true, isMobile: true }) })).newPage();
  await p.goto(URL0 + '?debug&nolock'); await p.waitForFunction(() => window.room, null, { timeout: 60000 });
  for (const [name, say, s] of [['day', '白天', {}], ['night', '晚上', { night: true }], ['night-lamp', '晚上開檯燈', { night: true, lamp: true }], ['night-ceil', '晚上開吸頂燈', { night: true, ceiling: true }], ['night-lampceil', '晚上兩盞都開', { night: true, lamp: true, ceiling: true }]]) {
    const url = await p.evaluate(async s => { room.world.light({ night: false, lamp: false, ceiling: false, ...s }); room.world.instant(); dispatchEvent(new Event('resize')); for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame); const put = (s, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, w, h); return c; }, v = document.querySelector('#back canvas'), k = v.width / v.height, c = put(put(put(v, k * 160, 160), k * 40, 40), k * 80, 80); return c.toDataURL('image/webp', .85); }, s);
    const b = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(`src/back/${name}${tall}.webp`, b); console.log(say, tall ? '直' : '橫', b.length, '位元組');
  }
}
await br.close();
