// 自動驗證。先開伺服器：npx vite --port 4182 --strictPort，再執行 node src/modules/activities/verify.mjs
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
const BASE = 'http://localhost:4182/src/modules/';
const OUT = new URL('./test-output/', import.meta.url).pathname;
const errors = [], results = [];
const check = (name, ok, extra = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); };
const save = (file, url) => writeFileSync(OUT + file, Buffer.from(url.split(',')[1], 'base64'));
const watch = page => {
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  page.on('requestfailed', r => errors.push('request failed ' + r.url()));
};
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=user-gesture-required'] });

/* ── 書本 ── */
const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
const page = await ctx.newPage(); watch(page);
await page.goto(BASE + 'activities/demo.html');
const info = await page.evaluate(async () => {
  const m = await import('/src/modules/activities/index.js');
  return m.books.map(data => {
    const b = m.createBook(data);
    const sheet = document.createElement('canvas'), W = 384, H = 512, cols = 4;
    const imgs = [b.renderCover(), b.renderBack(), b.renderSpine()];
    const fits = [];
    for (let n = 0; n < b.pageCount; n++) { imgs.push(b.renderPage(n)); fits.push(b.fit(n)); }
    sheet.width = cols * W; sheet.height = Math.ceil(imgs.length / cols) * H;
    const g = sheet.getContext('2d');
    g.fillStyle = '#444'; g.fillRect(0, 0, sheet.width, sheet.height);
    imgs.forEach((c, i) => g.drawImage(c, (i % cols) * W + 2, Math.floor(i / cols) * H + 2, c.width / 2 - 4, c.height / 2 - 4));
    return { id: data.id, pages: b.pageCount, fits, sheet: sheet.toDataURL(), chars: data.pages.join('').length };
  });
});
for (const b of info) save(`${b.id}.png`, b.sheet);
check('12 本書，每本至少 8 頁', info.length === 12 && info.every(b => b.pages >= 8), `共 ${info.reduce((a, b) => a + b.pages, 0)} 頁`);
const over = info.flatMap(b => b.fits.map((f, n) => ({ ...f, at: `${b.id} p${n + 1}` }))).filter(f => f.overflow);
const shrunk = info.flatMap(b => b.fits.map((f, n) => ({ ...f, at: `${b.id} p${n + 1}` }))).filter(f => f.scale < 1);
check('所有頁面沒有超出版面', !over.length, over.map(f => f.at).join(', '));
const badArt = await page.evaluate(async () => {
  const { books } = await import('/src/modules/activities/index.js');
  return books.flatMap(b => b.pages.flatMap((t, i) => t.split('\n').filter(l => l.trim().startsWith('[圖') && !/^\[圖:[a-z]+(?::\d+)?\]$/.test(l.trim())).map(l => `${b.id} p${i + 1} ${l}`)));
});
check('插圖標記格式都可解析', !badArt.length, badArt.join(', '));
console.log('      自動縮小的頁面：', shrunk.map(f => `${f.at}=${f.scale}`).join(', ') || '無');
// 示範頁翻完每一本
let turns = 0;
for (const b of info) {
  await page.selectOption('#book', b.id);
  for (let i = 0; i < Math.ceil(b.pages / 2); i++) { await page.click('#next'); turns++; }
  if (b.id === 'book_01') await page.screenshot({ path: OUT + 'demo-book.png' });
}
check('示範頁翻完所有書', turns >= 48, `翻了 ${turns} 次`);

/* ── 畫紙：滑鼠 ── */
await page.setViewportSize({ width: 1100, height: 1900 });   // 整個畫紙區一次看得到，點按鈕不會捲動
await page.evaluate(() => localStorage.clear()); await page.reload();
await page.locator('#pad').scrollIntoViewIfNeeded();
const box = await page.locator('#pad').boundingBox();
const at = (u, v) => [box.x + u * box.width, box.y + v * box.height];
const hash = () => page.evaluate(() => { const c = window.demo.drawing.canvas, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) | 0; return h; });
async function stroke(points) {
  await page.mouse.move(...at(...points[0])); await page.mouse.down();
  for (const p of points.slice(1)) await page.mouse.move(...at(...p), { steps: 3 });
  await page.mouse.up();
}
const wave = (x0, y, len, amp) => Array.from({ length: 30 }, (_, i) => [x0 + len * i / 29, y + Math.sin(i / 3) * amp]);
const blank = await hash();
await stroke(wave(0.05, 0.14, 0.4, 0.05));
const one = await hash();
check('滑鼠畫得出鉛筆線', one !== blank);
await page.click('[data-tool=colored]'); await page.click('[data-color="#c8453b"]'); await stroke(wave(0.05, 0.32, 0.4, 0.06));
await page.click('[data-color="#4d8a46"]'); await stroke(wave(0.05, 0.37, 0.4, 0.06));
await page.click('[data-tool=marker]'); await page.click('[data-color="#2463a8"]'); await stroke(wave(0.05, 0.58, 0.4, 0.06));
await page.click('[data-color="#e8c53a"]'); await stroke([[0.1, 0.5], [0.4, 0.68]]);
await page.click('[data-tool=pencil]'); await stroke(Array.from({ length: 60 }, (_, i) => [0.72 + Math.cos(i / 9) * 0.15 * (1 - i / 90), 0.35 + Math.sin(i / 9) * 0.2 * (1 - i / 90)]));
for (let i = 0; i < 12; i++) await stroke([[0.55 + i * 0.02, 0.66], [0.6 + i * 0.02, 0.88]]);
const before = await hash();
await page.click('[data-tool=eraser]'); await stroke([[0.25, 0.05], [0.25, 0.75]]);
check('橡皮擦有作用', (await hash()) !== before);
await page.screenshot({ path: OUT + 'demo-drawing.png' });
save('drawing.png', await page.evaluate(() => window.demo.drawing.canvas.toDataURL()));
await page.click('#undo'); check('復原橡皮擦後像素完全一致', (await hash()) === before);
const full = await hash();
const tools = await page.evaluate(() => window.demo.drawing.getState().strokes.map(s => s.t));
check('每一筆都有記錄', tools.length === 18, `${tools.length} 筆：${tools.join(',')}`);
await page.click('#clear'); check('清空回到白紙', (await hash()) === blank);
await page.click('#undo'); check('清空可復原', (await hash()) === full);
const state = await page.evaluate(() => JSON.stringify(window.demo.drawing.getState()));
await page.reload();
check('重新整理後狀態相同', state.length > 1000 && (await page.evaluate(() => JSON.stringify(window.demo.drawing.getState()))) === state, `${state.length} bytes`);
check('重新整理後像素完全一致', (await hash()) === full);

/* ── 復原超過快照數量、滿版上限 ── */
const stress = await page.evaluate(async () => {
  const { createDrawing } = await import('/src/modules/activities/index.js');
  let full = 0;
  const d = createDrawing({ onFull: () => full++ });
  const px = () => d.canvas.toDataURL();
  const marks = [];
  let a = 3; const r = () => { a = (a * 9301 + 49297) % 233280; return a / 233280; };
  const scribble = n => { d.pointer('down', r(), r()); let u = r(), v = r(); for (let i = 0; i < n; i++) { u += (r() - 0.5) * 0.03; v += (r() - 0.5) * 0.03; d.pointer('move', u, v); } d.pointer('up', u, v); };
  for (let i = 0; i < 140; i++) { scribble(10); if (i === 4 || i === 63) marks.push(px()); }
  while (d.getState().strokes.length > 64) d.undo();
  const u1 = px() === marks[1];
  while (d.getState().strokes.length > 5) d.undo();
  const u2 = px() === marks[0];
  let t = performance.now(), n = 0;
  while (!full && n < 400) { scribble(800); n++; }
  const drawMs = performance.now() - t, size = JSON.stringify(d.getState()).length, count = d.getState().strokes.length;
  t = performance.now(); const e = createDrawing(); e.setState(d.getState()); e.canvas.getContext('2d').getImageData(0, 0, 1, 1);
  const loadMs = performance.now() - t;
  t = performance.now(); d.undo(); d.canvas.getContext('2d').getImageData(0, 0, 1, 1); const undoMs = performance.now() - t;
  return { u1, u2, full, size, count, drawMs, loadMs, undoMs, bad: [e.setState('not json'), e.setState({ v: 9 }), e.setState(null)] };
});
check('連續復原 (跨快照) 結果正確', stress.u1 && stress.u2);
check('畫滿時狀態仍低於 300 KB', stress.full > 0 && stress.size < 300000, `${stress.size} bytes / ${stress.count} 筆；載入 ${stress.loadMs.toFixed(0)} ms、復原 ${stress.undoMs.toFixed(0)} ms`);
check('壞的存檔不會丟例外', stress.bad.every(x => x === false));

/* ── 畫紙：觸控 ── */
const touchCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const t = await touchCtx.newPage(); watch(t);
await t.goto(BASE + 'activities/demo.html');
await t.locator('#pad').scrollIntoViewIfNeeded();
const tb = await t.locator('#pad').boundingBox(), cdp = await touchCtx.newCDPSession(t);
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([u, v], id) => ({ x: tb.x + u * tb.width, y: tb.y + v * tb.height, id })) });
const scrollBefore = await t.evaluate(() => scrollY);
await touch('touchStart', [[0.15, 0.2]]);
for (let i = 1; i <= 30; i++) await touch('touchMove', [[0.15 + i * 0.022, 0.2 + i * 0.02]]);
await touch('touchEnd', []);
await t.waitForTimeout(100);
const ts = await t.evaluate(() => window.demo.drawing.getState().strokes.length);
check('觸控畫得出一筆且頁面不捲動', ts === 1 && (await t.evaluate(() => scrollY)) === scrollBefore, `${ts} 筆`);
await t.screenshot({ path: OUT + 'demo-touch.png' });

/* ── 音效 ── */
const a = await ctx.newPage(); watch(a);
await a.goto(BASE + 'audio/demo.html');
const buttons = await a.locator('#one button, #loops button').count();
for (const b of await a.locator('#one button').all()) await b.click();
for (const b of await a.locator('#loops button').all()) await b.click();
await a.waitForTimeout(800);
await a.screenshot({ path: OUT + 'demo-audio.png', fullPage: true });
for (const b of await a.locator('#loops button').all()) await b.click();
await a.check('#positional'); await a.locator('#one button').first().click();
await a.check('#muted'); await a.locator('#one button').first().click();
check('示範頁每個聲音按鈕都能按', buttons >= 33, `${buttons} 個`);
const snd = await a.evaluate(async () => {
  const m = await import('/src/modules/audio/index.js');
  const SR = 48000;
  const render = async (sec, fn) => {
    const c = new OfflineAudioContext(2, Math.ceil(sec * SR), SR), au = m.createAudio({ context: c });
    await au.unlock(); fn(au);
    const b = await c.startRendering();
    return [b.getChannelData(0), b.getChannelData(1)];
  };
  const stats = d => { let p = 0, q = 0; for (const ch of d) for (const v of ch) { p = Math.max(p, Math.abs(v)); q += v * v; } return { peak: p, rms: Math.sqrt(q / (d[0].length * 2)) }; };
  const one = {}, loops = {};
  for (const n of m.SOUND_NAMES) one[n] = stats(await render(1.7, au => au.play(n, { rate: 0.96 })));
  for (const n of m.LOOP_NAMES) {
    const { renderLoop } = await import('/src/modules/audio/loops.js');
    const len = renderLoop(n, SR, 1).length;
    const d = await render(len / SR + 1, au => au.loop(n));
    const x = d[0];
    let step = 0; for (let i = SR; i < len - 100; i++) step = Math.max(step, Math.abs(x[i] - x[i - 1]));
    loops[n] = { ...stats(d), seam: Math.abs(x[len] - x[len - 1]), step };
  }
  const pile = stats(await render(2, au => { for (const n of m.SOUND_NAMES) au.play(n); m.LOOP_NAMES.forEach(n => au.loop(n, { fade: 0.01 })); }));
  const side = async x => { const d = await render(1, au => { au.setListener([0, 1.6, 0], [0, 0, -1]); au.play('block', { position: [x, 1.6, -0.5] }); }); return [stats([d[0]]).rms, stats([d[1]]).rms]; };
  const near = async z => stats(await render(1, au => au.play('block', { position: { x: 0, y: 1.6, z } }))).rms;
  const muted = stats(await render(1, au => { au.setMuted(true); au.play('switch'); au.loop('room_day'); })).peak;
  const locked = m.createAudio(), before = locked.play('switch');
  const variants = []; for (let i = 0; i < 6; i++) variants.push(stats(await render(1, au => au.play('footstep'))).rms.toFixed(6));
  return { one, loops, pile, left: await side(-2), right: await side(2), near: await near(-1), far: await near(-6), muted, before, variants: new Set(variants).size };
});
const bad = Object.entries({ ...snd.one, ...snd.loops }).filter(([, s]) => !(s.rms > 0.001 && s.peak < 0.99));
check('每個聲音離線算出來都有聲、沒有削波', !bad.length, bad.map(b => b[0]).join(','));
console.log('      峰值：' + Object.entries(snd.one).map(([n, s]) => `${n} ${s.peak.toFixed(2)}`).join(', '));
console.log('      循環 峰值/接縫跳動/一般最大跳動：' + Object.entries(snd.loops).map(([n, s]) => `${n} ${s.peak.toFixed(2)}/${s.seam.toFixed(3)}/${s.step.toFixed(3)}`).join(', '));
check('循環接縫沒有喀聲（跳動不大於平常波形）', Object.values(snd.loops).every(s => s.seam <= s.step * 1.05));
check('全部聲音同時播放也不超過 0.98', snd.pile.peak <= 0.981, snd.pile.peak.toFixed(3));
check('左右定位', snd.left[0] > snd.left[1] * 1.2 && snd.right[1] > snd.right[0] * 1.2);
check('距離衰減', snd.near > snd.far * 1.5);
check('靜音為完全無聲', snd.muted === 0);
check('unlock 之前不出聲', snd.before === false);
check('重複播放有變化', snd.variants >= 3, `6 次有 ${snd.variants} 種`);
const gesture = await ctx.newPage(); watch(gesture);
await gesture.goto(BASE + 'audio/demo.html');
await gesture.evaluate(async () => { const m = await import('/src/modules/audio/index.js'); const au = m.createAudio(); window.r = null; document.querySelector('h1').onclick = () => au.unlock().then(v => { window.r = v; }); });
await gesture.click('h1'); await gesture.waitForTimeout(500);
check('手勢後 AudioContext 進入 running', (await gesture.evaluate(() => window.r)) === true);

check('主控台沒有錯誤或警告', !errors.length, errors.slice(0, 5).join(' | '));
await browser.close();
console.log(`\n${results.filter(Boolean).length}/${results.length} 通過`);
process.exit(results.every(Boolean) ? 0 : 1);
