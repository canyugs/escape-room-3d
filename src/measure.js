// How smoothly the room runs on this device: open it with ?measure, tap once, and a minute later one page of numbers is there to take a picture of.
// Only then is this file loaded at all. Nothing is sent anywhere, and the player's own room is neither read nor written (save.js keeps everything in memory).
// ?measure=8 makes the whole thing 8 seconds long instead of 60. That is for the checks; such numbers say nothing.
const PARTS = [['站著', 12], ['走動', 20], ['丟東西', 20], ['結尾站著', 8]], LEAD = 1, WARM = 90; // seconds; LEAD passes at the start of every part before anything counts; WARM: the longest wait for the room to be ready
const SLACK = 1.5; // ms. Browsers round the time of a frame, Safari to whole milliseconds, so a frame only counts as longer than 16.7 or 33.3 when it is clearly longer
const at = (l, q) => l.length ? [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(q * l.length))] : NaN, mean = l => l.reduce((a, b) => a + b, 0) / l.length, over = (l, ms) => l.filter(x => x > ms + SLACK).length / l.length * 100;
const middle = l => { const m = at(l, .5); return mean(l.filter(x => Math.abs(x - m) < 1.1)); }; // the median, without the rounding: 16 and 17 in turn are 16.7
const num = (x, d = 1) => Number.isFinite(x) ? x.toFixed(d) : '拿不到', wan = (w, h) => `${w}×${h}（${Math.round(w * h / 1e4)} 萬）`;
// Name and version only. An iPad says it is a Mac, and that is how it is shown
const browser = ua => { const f = (re, n) => { const m = ua.match(re); return m && `${n} ${m[1]}`; }, os = f(/iPhone OS ([\d_]+)/, 'iOS') || f(/CPU OS ([\d_]+)/, 'iPadOS') || f(/Android ([\d.]+)/, 'Android') || (/Mac OS X/.test(ua) ? navigator.maxTouchPoints > 1 ? '自稱 Mac 的觸控裝置' : 'macOS' : /Windows/.test(ua) ? 'Windows' : '其他系統');
  return `${f(/CriOS\/([\d.]+)/, 'Chrome') || f(/FxiOS\/([\d.]+)/, 'Firefox') || f(/EdgA?\/([\d.]+)/, 'Edge') || f(/SamsungBrowser\/([\d.]+)/, 'Samsung Internet') || f(/Firefox\/([\d.]+)/, 'Firefox') || f(/Chrome\/([\d.]+)/, 'Chrome') || f(/Version\/([\d.]+).*Safari/, 'Safari') || '拿不到'}，${os.replaceAll('_', '.')}`; };
const CSS = `#measure{position:fixed;inset:0;margin:0;width:100%;height:100%;max-width:none;max-height:none;box-sizing:border-box;border:0;overflow:auto;background:#fbf8f2;color:#222;font:1em/1.35 system-ui,sans-serif;padding:max(.5em,env(safe-area-inset-top)) max(.7em,env(safe-area-inset-right)) max(.5em,env(safe-area-inset-bottom)) max(.7em,env(safe-area-inset-left));text-align:left;animation:none;transform:none;border-radius:0}
#measure::backdrop{background:none}
#measure h1{font-size:1.25em;margin:0 0 .3em;line-height:1.2}#measure p,#measure ul{margin:.4em 0}#measure ul{padding-left:1.3em}
#measure button{all:unset;box-sizing:border-box;cursor:pointer;background:#1f5f4a;color:#fff;border-radius:.5em;text-align:center}#measure button:focus-visible{outline:3px solid #e39b2d}
#measure .big{display:block;width:100%;max-width:20em;font-size:1.4em;font-weight:700;padding:.8em;margin-top:1em}
#measure .top{display:flex;justify-content:space-between;align-items:center;gap:1em;margin-bottom:.2em}#measure .top h1{margin:0}#measure .top button{padding:.35em .8em;white-space:nowrap}
#measure table{border-collapse:collapse;width:100%}#measure th,#measure td{padding:.16em .2em;border-bottom:1px solid #d9d2c4;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}#measure th:first-child{text-align:left}#measure tbody th{font-weight:400}#measure td{font-weight:600}
#measure dl{margin:.4em 0 0;display:grid;grid-template-columns:auto 1fr;gap:.12em .7em}#measure dt{color:#5d564a;white-space:nowrap}#measure dd{margin:0;font-weight:600}#measure small{display:block;margin-top:.3em;font-size:.8em;color:#5d564a}
#measure.wide .both{display:grid;grid-template-columns:1.15fr 1fr;gap:1.2em}#measure.wide dl{margin:0}
#measure.run{inset:max(.4em,env(safe-area-inset-top)) auto auto 50%;translate:-50% 0;width:max-content;height:max-content;overflow:visible;padding:.4em .9em;border-radius:.6em;font-size:16px;font-weight:600}`;

export function measure({ ctx, step, reset, hands, enter, quality }) {
  const { world, player: q, physics: P, coarse } = ctx, { renderer: r, scene } = world, ask = Number(new URLSearchParams(location.search).get('measure')), total = PARTS.reduce((s, p) => s + p[1], 0), scale = ask > 0 ? ask / total : 1, lead = LEAD * Math.min(1, scale * 2);
  const el = document.createElement('dialog'), style = document.createElement('style'); style.textContent = CSS; document.head.append(style); el.id = 'measure'; el.setAttribute('aria-label', '效能測試'); document.body.append(el);
  let state = 'start', last = 0, began = 0, ready = 0, part = -1, from = 0, next = 0, seed = 7, k = 0, list = [], phys = 0, said = '', shape = '', awake = null; const idle = [], data = PARTS.map(() => ({ gap: [], phys: [], code: [], chip: 0, size: null }));
  const show = (s, html) => { state = el.dataset.state = s; el.className = s; el.innerHTML = html; if (!el.open) el.showModal(); fit(); };
  // As big as the screen allows, but never so big that one picture does not hold it all
  const fit = () => { if (state === 'wait' || state === 'run') { el.style.fontSize = ''; return; } el.classList.toggle('wide', innerWidth > innerHeight); for (let s = state === 'done' ? 30 : Math.min(26, 12 + Math.min(innerWidth, innerHeight) / 40); s >= 9; s -= .5) { el.style.fontSize = s + 'px'; if (el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth) break; } };
  const again = () => location.reload(), button = f => { el.querySelector('button').onclick = f; };
  const stop = () => { r.setAnimationLoop(null); ctx.audio?.setMuted(true); awake?.release?.().catch(() => {}); awake = null; };
  // Anything that makes the device do something else in between spoils the numbers
  const spoil = why => { if (state !== 'wait' && state !== 'run') return; stop(); show('void', `<h1>這次不算，請重跑</h1><p>${why}</p><p>重跑時請不要碰螢幕、不要切走、不要轉方向，直到出現結果。</p><button class="big">重跑</button>`); button(again); };
  const now = () => `${document.documentElement.clientWidth > innerHeight}`, turned = () => { if (state !== 'wait' && state !== 'run') return fit(); const [o, w, h] = shape; if (now() !== o || document.documentElement.clientWidth !== w || Math.abs(innerHeight - h) > h * .25) spoil('中途轉了方向，或視窗大小變了。'); };
  document.addEventListener('visibilitychange', () => document.hidden && spoil('中途切到別的地方，或螢幕關掉了。')); addEventListener('pagehide', () => spoil('中途離開了這一頁。')); addEventListener('resize', turned); r.domElement.addEventListener('webglcontextlost', () => spoil('系統把 3D 畫面收掉了，可能是記憶體不夠。'));
  el.addEventListener('cancel', e => e.preventDefault()); for (const n of ['keydown', 'keyup']) addEventListener(n, e => { if (state === 'wait' || state === 'run') { e.preventDefault(); e.stopImmediatePropagation(); } }, true); // the open dialog already keeps mouse and fingers away from the room
  const say = t => { if (t !== said) el.textContent = said = t; };

  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647, toss = () => { const i = list[k++ % list.length]; if (!i?.body.isEnabled()) return; P.wake(i); i.body.setLinvel({ x: (random() - .5) * 5, y: 1.5 + random() * 2, z: (random() - .3) * 5 }, true); i.body.setAngvel({ x: random() * 9, y: random() * 9, z: random() * 9 }, true); };
  // Always the same way through the room and always the same things thrown, so two devices can be compared
  const act = (t, dt) => { if (part === 1) { q.yaw += 1.6 * dt; q.joy.y = -1; q.pitch = -.12 + .25 * Math.sin(t / 900); } else if (part === 2) for (; next <= t; next += 200) { toss(); toss(); } };
  const begin = t => { q.joy.x = q.joy.y = 0; if (part >= 0) Object.assign(data[part], { chip: world.pixels.cost, size: [r.domElement.width, r.domElement.height] }); if (++part === PARTS.length) return finish(); reset(); from = next = t; if (part === 2) list = [...P.live.values()].filter(i => i.body.isEnabled() && !i.chair && i.kg < 1.2 && i.o.parent === scene).slice(0, 40); };
  const { update } = P; P.update = function (...a) { const t = performance.now(); try { return update.apply(this, a); } finally { phys += performance.now() - t; } };
  const frame = t => {
    const gap = t - last, old = last; last = t; if (old && gap > 5000 && state !== 'start') return spoil('畫面停住超過 5 秒。');
    if (state === 'start') { if (old) { idle.push(gap); if (idle.length > 120) idle.shift(); } return step(t); }
    if (state === 'wait') { const s = (t - began) / 1000; say(`準備中，請不要碰（${Math.max(0, Math.floor(s))} 秒）`); if (began && (ctx.warmed || s > WARM)) { ready = ctx.warmed ? s : Infinity; show('run', ''); begin(t); } return step(t); }
    if (state !== 'run') return;
    if (t - from >= (PARTS[part][1] * scale + lead) * 1000) { begin(t); if (state !== 'run') return; }
    const counts = old > from + lead * 1000, d = data[part], t0 = performance.now(); phys = 0; act(t, Math.min(.05, gap / 1000)); step(t); if (counts) { d.gap.push(gap); d.phys.push(phys); d.code.push(performance.now() - t0); }
    say(`${PARTS[part][0]}（${part + 1}／${PARTS.length}）還有 ${Math.max(0, Math.ceil(PARTS.slice(part).reduce((s, p) => s + p[1] * scale + lead, 0) - (t - from) / 1000))} 秒`);
  };
  const finish = () => {
    stop(); const fps = data.map(d => 1000 / middle(d.gap)), hz = Math.max(1000 / middle(idle) || 0, ...fps.filter(Number.isFinite)), [a, z] = [data[0], data.at(-1)], slower = mean(z.gap) / mean(a.gap) - 1, more = mean(z.code) - mean(a.code), { width: w, height: h } = r.domElement, W = Math.round(innerWidth * devicePixelRatio), H = Math.round(innerHeight * devicePixelRatio), X = world.pixels.on, sizes = [...new Set(data.map(d => d.size.join('×')))];
    const row = (n, f) => `<tr><th scope="row">${n}</th>${data.map(d => `<td>${d.gap.length ? f(d) : '拿不到'}</td>`).join('')}</tr>`, line = (n, v) => `<dt>${n}</dt><dd>${v}</dd>`, pct = x => `${x.toFixed(x < 10 ? 1 : 0)}%`, engine = performance.getEntriesByType('resource').some(e => /rapier-simd/.test(e.name));
    show('done', `<div class="top"><h1>效能測試結果${scale === 1 ? '' : '（縮短版，不能比較）'}</h1><button>再跑一次</button></div><div class="both"><table><thead><tr><th scope="col">時間都是毫秒</th>${PARTS.map(p => `<th scope="col">${p[0].replace('結尾站著', '結尾')}</th>`).join('')}</tr></thead><tbody>${[
      row('每秒幾格，中間值', d => num(1000 / middle(d.gap))), row('每秒幾格，平均', d => num(1000 / mean(d.gap))), row('較慢 5% 的一格', d => num(at(d.gap, .95))), row('超過 16.7 的格', d => pct(over(d.gap, 16.7))), row('超過 33 的格', d => pct(over(d.gap, 33.3))), row('最長停頓', d => num(Math.max(...d.gap), 0)),
      row('物理每格，中間值', d => num(at(d.phys, .5))), row('物理每格，平均', d => num(mean(d.phys))), row('物理，較慢 5%', d => num(at(d.phys, .95))), row('程式每格，平均', d => num(mean(d.code))), row('顯示晶片每格', d => num(d.chip || NaN))].join('')}</tbody></table><div><dl>${[
      line('3D 實際像素', `${wan(w, h)}${sizes.length > 1 ? '，中途變過' : ''}`), line('全尺寸', `${wan(W, H)}，實際是 ${Math.round(w * h / W / H * 100)}%`), line('螢幕更新率', Number.isFinite(hz) && hz ? `約 ${Math.round(hz)} Hz` : '拿不到'), line('瀏覽器', browser(navigator.userAgent)), line('操作和畫質', `${coarse ? '觸控' : '滑鼠鍵盤'}，${quality === 'low' ? '低' : '高'}畫質`),
      line('自動降像素', X ? '有' : quality === 'low' ? '沒有（低畫質不做）' : '沒有（瀏覽器不給時間）'), line('物理引擎', engine ? '快的那份' : '相容的那份'), line('準備時間', Number.isFinite(ready) ? `${num(ready)} 秒` : `超過 ${WARM} 秒，沒等完就開始`),
      line('開頭比結尾', `${num(1000 / mean(a.gap))} → ${num(1000 / mean(z.gap))} 格，程式 ${num(mean(a.code))} → ${num(mean(z.code))} 毫秒，${slower > .1 || more > 1.5 && more > mean(a.code) * .25 ? '結尾變慢，可能過熱' : '差不多'}`)].join('')}</dl><small>瀏覽器的時間有 1 毫秒左右的誤差，多出 ${SLACK} 毫秒才算超過。沒有上傳，也沒有動存檔。</small></div></div>`); button(again);
  };
  idle.length = 0; r.setAnimationLoop(frame);
  show('start', '<h1>效能測試</h1><p>按下開始，房間會自己站著、走動、丟東西，大約兩分鐘，最後出現一頁結果。請把那一頁截圖。</p><ul><li>先關掉低耗電模式，電量最好超過一半</li><li>跑的時候不要碰螢幕、不要切走、不要轉方向</li><li>會有聲音</li></ul><p>不會上傳任何東西，也不會動到你的房間。</p><button class="big">開始</button>');
  button(() => { shape = [now(), document.documentElement.clientWidth, innerHeight]; hands.lock = ctx.relock = () => {}; navigator.wakeLock?.request('screen').then(l => { awake = l; }).catch(() => {}); began = last; enter(); show('wait', ''); });
}
