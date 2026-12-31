// 載入進度。整段直接寫進 index.html（見 vite.config.js 的 room-boot），主程式還在下載時就能顯示，也同時開始下載模型和物理引擎。
// 進度只看兩件事：真的收到的位元組，和真的做完的步驟；沒有任何計時器會讓它前進。
// FILES 在打包時算好：[網址, 解壓後大小, 壓縮後大小, 種類, 內容的代號]。瀏覽器給的是解壓後的位元組，所以用解壓後的大小算收到幾成，不看 Content-Length；
// 壓縮後的大小當權重，走得多快才會接近網路真正的速度。CODE 是 [網址, 壓縮後大小]：程式由瀏覽器自己下載，一個檔案到齊才算。
window.roomLoad = ((FILES, CODE) => {
  const $ = s => document.querySelector(s), abs = u => new URL(u, document.baseURI).href;
  const DOWN = 70, STEPS = { models: [5, '正在整理模型'], build: [4, '正在擺放東西'], settle: [9, '正在讓東西放穩'], restore: [7, '正在還原房間的樣子'], draw: [4, '正在畫出房間'] }, ORDER = Object.keys(STEPS);
  const CODE_BAD = '程式沒有下載完。請檢查網路，再按「重試」。', GONE = '還是連不上。請檢查網路，再按「重試」。';
  const files = new Map(), code = new Map(CODE.map(([u, w]) => [abs(u), { w, done: false }]));
  let codeDone = false, parsed = 0, at = 0, shown = 0, ready = false, fatal = '', stalled = false, quiet = 0, painted = 0, painting = null;
  const all = () => [...files.values()], glbs = FILES.filter(f => /\.glb$/.test(f[0])).length;

  // ── 下載：每個檔案一次。失敗就停在那裡等「重試」，拿檔案的人（models.js、物理引擎）不用知道
  const whole = (b, f) => {   // 連線斷在一半，瀏覽器不一定會說；檔案自己記得應該多長
    const v = new DataView(b), n = b.byteLength; if (/\.json$/.test(f.url)) { try { JSON.parse(new TextDecoder().decode(b)); return true; } catch { return false; } }
    if (/\.glb$/.test(f.url)) return n > 12 && v.getUint32(0, true) === 0x46546C67 && v.getUint32(8, true) === n;
    if (/\.webp$/.test(f.url)) return n > 12 && v.getUint32(0, true) === 0x46464952 && v.getUint32(4, true) + 8 === n;
    return !f.raw || n === f.raw;
  };
  async function pull(f) {
    const ctl = f.ctl = new AbortController(); f.got = 0; f.err = '';
    try {
      const r = await fetch(f.url + (f.v && '?v=' + f.v), { signal: ctl.signal, cache: f.tries ? 'reload' : 'default', priority: f.kind === 'model' ? 'low' : 'auto' }); if (!r.ok) throw Object.assign(Error(), { why: 'HTTP ' + r.status });
      let b; if (r.body?.getReader) { const rd = r.body.getReader(), bits = []; for (let x; !(x = await rd.read()).done;) { if (f.ctl !== ctl) return; bits.push(x.value); f.got += x.value.length; quiet = 0; show(); } const o = new Uint8Array(f.got); let i = 0; for (const x of bits) { o.set(x, i); i += x.length; } b = o.buffer; } else b = await r.arrayBuffer();
      if (f.ctl !== ctl) return; if (!whole(b, f)) throw Object.assign(Error(), { why: 'broken' });
      f.done = true; quiet = 0; f.give(b); f.give = null;
    } catch (e) { if (f.ctl !== ctl) return; f.err = e.why || 'net'; f.tries++; }
    show();
  }
  const add = (url, raw = 0, w = 0, kind = 'model', v = '') => { const f = { url: abs(url), raw, w, kind, v, got: 0, done: false, err: '', tries: 0 }; f.data = new Promise(ok => { f.give = ok; }); files.set(f.url, f); pull(f); return f; };
  const get = url => { const f = files.get(abs(url)) || add(url), p = f.data; f.data = null; return p || add(url).data; };   // 交出去就不留著，免得佔記憶體

  // ── 顯示
  const percent = () => {
    const F = all(), C = [...code.values()], sum = F.reduce((s, f) => s + f.w, 0) + C.reduce((s, c) => s + c.w, 0) || 1, got = F.reduce((s, f) => s + f.w * (f.done ? 1 : f.raw ? Math.min(.99, f.got / f.raw) : 0), 0) + C.reduce((s, c) => s + (codeDone || c.done ? c.w : 0), 0);
    return DOWN * got / sum + ORDER.reduce((s, k, i) => s + STEPS[k][0] * (i < at ? 1 : i ? 0 : Math.min(1, parsed / (glbs || 1))), 0);
  };
  const trouble = () => {
    const F = all().filter(f => f.err), web = F.find(f => /HTTP/.test(f.err));
    if (fatal) return fatal; if (web) return `網站上有 ${F.length} 個檔案讀不到（${web.err}）。請按「重試」。`; if (F.length) return `有 ${F.length} 個檔案沒有下載完。請檢查網路，再按「重試」，已經下載好的不會重來。`;
    return stalled ? '網路好像停住了，還在等。也可以按「重試」。' : '';
  };
  const text = () => { const F = all().filter(f => !f.done); return at ? STEPS[ORDER[at]][1] : !codeDone && [...code.values()].some(c => !c.done) ? '正在下載程式' : F.some(f => f.kind === 'model') ? '正在下載模型和貼圖' : F.length ? '正在下載物理引擎' : STEPS.models[1]; };
  function show() {
    const bar = $('#gauge'); if (!bar) return; const bad = ready ? '' : trouble(), t = ready ? '房間準備好了' : bad || text(), n = shown = ready ? 100 : Math.max(shown, Math.min(99, Math.floor(percent())));
    if (bar.ariaValueNow !== String(n)) { bar.ariaValueNow = n; $('#pct').textContent = n + '%'; bar.firstElementChild.style.transform = `scaleX(${n / 100})`; }
    if ($('#step').textContent !== t) $('#step').textContent = t; const say = `${n}%，${t}`, r = $('#retry'), net = !!bad && !fatal; if (bar.ariaValueText !== say) bar.ariaValueText = say; $('#load').classList.toggle('bad', !!bad); if (bad && r.title !== bad) { r.title = bad; r.toggleAttribute('data-net', net || fatal === CODE_BAD || fatal === GONE); }   // 畫面上只有圖示：雲＝沒下載完，三角形＝其他；詳細的字給讀螢幕和滑鼠停留
    if ($('#retry').hidden !== !bad) { $('#retry').hidden = !bad; $('#enter').hidden = !!bad; if (bad) $('#retry').focus({ preventScroll: true }); }
  }
  // 讓瀏覽器有機會把剛才的進度畫出來，再做下一段很忙的事。分頁在背景時沒有下一格，不等
  const paint = () => painting ||= new Promise(ok => { const go = () => { painting = null; painted = performance.now(); ok(); }; if (document.hidden) return setTimeout(go); const k = setTimeout(go, 200); requestAnimationFrame(() => { clearTimeout(k); setTimeout(go); }); });

  function retry() {
    const F = all().filter(f => f.err || stalled && !f.done), again = fatal || stalled && !codeDone || F.some(f => f.err && f.err !== 'net' && f.tries > 1); fatal = ''; stalled = false; quiet = 0;
    if (!again) { for (const f of F) { f.ctl.abort(); pull(f); } return show(); }
    // 程式沒到齊，或網站換了新版，只能整頁重來。先確定連得上，免得變成瀏覽器的「沒有網路」頁面
    show(); fetch(location.href, { cache: 'reload' }).then(async r => { if (!r.ok) throw 0; await r.text(); location.reload(); }).catch(() => { fatal = GONE; show(); });
  }
  const broke = m => { if (ready || fatal) return; fatal = /WebGL/i.test(m) ? '這個瀏覽器開不了 3D 畫面。請換一個瀏覽器，或重新開啟後再試。' : /import|module script/i.test(m) ? CODE_BAD : '房間沒有準備好。請按「重試」。'; show(); };
  addEventListener('load', e => { const c = e.target.rel === 'modulepreload' && code.get(e.target.href); if (c) { c.done = true; quiet = 0; show(); } }, true);
  addEventListener('error', e => { const t = e.target; if (t === window) broke(e.message); else if (t.tagName === 'SCRIPT' || t.rel === 'stylesheet') { if (!ready) { fatal = CODE_BAD; show(); } } }, true);
  addEventListener('unhandledrejection', e => broke(String(e.reason?.message || e.reason)));
  // 20 秒完全沒有東西進來就提醒；下載照樣繼續，有動靜提醒就收起來。主程式忙的時候這個鐘也跟著停，不會誤報
  const watch = setInterval(() => { if (ready) return clearInterval(watch); if (at || codeDone && all().every(f => f.done)) return; const s = ++quiet > 20; if (s !== stalled) { stalled = s; show(); } }, 1000);

  // 物理引擎有兩份，只下載這個瀏覽器能用的：這一小段用到 simd 的程式它認得，就拿快的那份
  const simd = WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
  for (const f of FILES) if (f[3] !== (simd ? 'engine' : 'engine-simd')) add(...f);
  return {
    get, engine: (plain, fast) => get(simd ? fast : plain), paint, breathe: () => performance.now() - painted > 50 ? paint() : null,
    code() { codeDone = true; quiet = 0; show(); }, parsed() { parsed++; show(); },
    step(k) { at = ORDER.indexOf(k); show(); return paint(); },
    ready() { ready = true; show(); document.body.classList.remove('loading'); for (const s of ['#enter', '#gear', '#sound', '#sway', '#quality', '#reset']) $(s).disabled = false; if (!document.activeElement?.closest('#help button')) $('#enter').focus({ preventScroll: true }); },
    ui() {   // index.html 一讀到說明視窗就叫這個
      const d = $('#help'), side = [['#ask', '#how'], ['#gear', '#prefs']], turn = to => { for (const [b, p] of side) $(b).ariaExpanded = String(!($(p).hidden = p !== to)); $('#shut').hidden = !to; }; let inside = false; document.body.classList.add('loading'); document.body.classList.toggle('touch', matchMedia('(pointer: coarse)').matches); d.showModal(); d.focus({ preventScroll: true });   // 開始按鈕還不能按時，瀏覽器會把焦點放到「？」；先放在視窗上，讀完才移到開始
     
      // ✕ 和再按一次亮著的那顆都是關閉：開場時收起來，回到開始鈕；進過房間就直接回房間（跟按 ▶ 一樣）
      const shut = () => { if (inside) return $('#enter').click(); const at = side.find(([, p]) => !$(p).hidden); turn(); if (at) $(at[0]).focus(); }; $('#shut').onclick = shut;
      for (const [b, p] of side) $(b).onclick = () => ($(p).hidden ? turn(p) : shut());
      // Esc 也是關閉；還沒進過房間，這個畫面不能關掉，只收起說明或設定（瀏覽器連按兩次 Esc 攔不住，就再打開）
      d.addEventListener('cancel', e => { if (!inside) { shut(); e.preventDefault(); } }); d.addEventListener('close', () => { turn(); if (!inside) d.showModal(); }); $('#retry').onclick = retry; $('#enter').addEventListener('click', () => { inside = true; $('#load').hidden = true; }); show();
    },
  };
})(__FILES__, __CODE__);
