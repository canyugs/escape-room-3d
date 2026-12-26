// 畫紙：鉛筆、色鉛筆、麥克筆、橡皮擦。
// 畫面 = 紙 + 墨水層。橡皮擦只擦墨水層，紙紋不受影響。
// 存檔只存筆畫（座標用差分 + 變長編碼壓成字串），不存圖片。

export const TOOLS = {
  pencil: { label: '鉛筆', color: '#3b3a3d', size: 4, sizes: [2, 4, 8] },
  colored: { label: '色鉛筆', color: '#c8453b', size: 11, sizes: [6, 11, 20] },
  marker: { label: '麥克筆', color: '#2463a8', size: 18, sizes: [9, 18, 32] },
  eraser: { label: '橡皮擦', color: '#000000', size: 34, sizes: [16, 34, 64] },
};
export const COLOURS = ['#3b3a3d', '#c8453b', '#e58a2c', '#e8c53a', '#4d8a46', '#2463a8', '#6b4c9a', '#8a5a32', '#e58fa8', '#ffffff'];

const MAX_STATE = 290000;   // 合約上限 300 KB，留一點餘裕
const MIN_STEP = 1.5;       // 兩點之間最短距離（像素）
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function encodePoints(pts) {   // [x0,y0,x1,y1,…] 整數
  let out = '', px = 0, py = 0;
  const put = v => {
    let u = v >= 0 ? v * 2 : -v * 2 - 1;
    do { const d = u % 32; u = Math.floor(u / 32); out += ABC[d + (u ? 32 : 0)]; } while (u);
  };
  for (let i = 0; i < pts.length; i += 2) { put(pts[i] - px); put(pts[i + 1] - py); px = pts[i]; py = pts[i + 1]; }
  return out;
}
export function decodePoints(str) {
  const pts = [];
  let u = 0, mul = 1, px = 0, py = 0;
  for (const ch of str) {
    const d = ABC.indexOf(ch);
    if (d < 0) return [];
    u += (d % 32) * mul;
    if (d >= 32) { mul *= 32; continue; }
    const v = u % 2 ? -(u + 1) / 2 : u / 2;
    u = 0; mul = 1;
    if (pts.length % 2 === 0) { px += v; pts.push(px); } else { py += v; pts.push(py); }
  }
  return pts.length % 2 ? pts.slice(0, -1) : pts;
}

function makeCanvas(w, h) {
  const c = typeof document !== 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(w, h);
  c.width = w; c.height = h;
  c.getContext('2d', { willReadFrequently: true });   // 固定用 CPU 繪圖，重畫結果才會和當下一致
  return c;
}
function random(seed) { let a = seed; return () => { a = (a * 9301 + 49297) % 233280; return a / 233280; }; }

// 紙張：米白底、細顆粒、纖維
function makePaper(w, h, colour) {
  const c = makeCanvas(w, h), g = c.getContext('2d'), r = random(17);
  g.fillStyle = colour; g.fillRect(0, 0, w, h);
  const img = g.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 11; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
  g.lineWidth = 0.7;
  for (let i = 0; i < 1400; i++) {
    const x = r() * w, y = r() * h, q = r() * 6.3, l = 3 + r() * 9;
    g.strokeStyle = r() > 0.5 ? 'rgba(120,100,70,.10)' : 'rgba(255,255,255,.5)';
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(q) * l * 0.5 + 2, y + Math.sin(q) * l * 0.5, x + Math.cos(q) * l, y + Math.sin(q) * l); g.stroke();
  }
  return c;
}

export function createDrawing(options = {}) {
  const W = options.width || 1024, H = options.height || 724;   // A4 橫放比例
  const paperColour = options.paper || '#f7f4ec';
  const canvas = makeCanvas(W, H), g = canvas.getContext('2d');
  const paper = makePaper(W, H, paperColour);
  const ink = makeCanvas(W, H), ig = ink.getContext('2d');
  const work = makeCanvas(W, H), wg = work.getContext('2d');
  const patterns = new Map();
  let strokes = [], cleared = null, live = null;
  let tool = 'pencil';
  const settings = Object.fromEntries(Object.entries(TOOLS).map(([k, v]) => [k, { color: v.color, size: v.size }]));
  const snapshots = [];   // {count, canvas}：讓復原不必從頭重畫
  const SNAP = 30;

  // 紙的齒紋：固定在畫布座標上，所以重畫結果和當下一模一樣
  function grain(colour, coarse) {
    const key = colour + coarse;
    if (!patterns.has(key)) {
      const n = 128, c = makeCanvas(n, n), cg = c.getContext('2d'), r = random(coarse ? 91 : 43);
      cg.fillStyle = colour; cg.fillRect(0, 0, n, n);
      const img = cg.getImageData(0, 0, n, n), d = img.data;
      for (let i = 0; i < d.length; i += 4) { const v = r(); d[i + 3] = coarse ? (v < 0.22 ? 15 : 80 + v * 175) : (v < 0.15 ? 40 : 130 + v * 125); }
      cg.putImageData(img, 0, 0);
      patterns.set(key, c);
    }
    return patterns.get(key);
  }

  function trace(ctx, pts, dx = 0, dy = 0) {
    ctx.beginPath();
    ctx.moveTo(pts[0] + dx, pts[1] + dy);
    if (pts.length < 6) { ctx.lineTo(pts[pts.length - 2] + dx + 0.01, pts[pts.length - 1] + dy); return; }
    let i = 2;
    for (; i < pts.length - 2; i += 2) ctx.quadraticCurveTo(pts[i] + dx, pts[i + 1] + dy, (pts[i] + pts[i + 2]) / 2 + dx, (pts[i + 1] + pts[i + 3]) / 2 + dy);
    ctx.lineTo(pts[i] + dx, pts[i + 1] + dy);
  }

  function paintStroke(ctx, s, pts) {
    if (!pts.length) return;
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    const run = (width, alpha, style, dx, dy) => { ctx.lineWidth = width; ctx.globalAlpha = alpha; ctx.strokeStyle = style; trace(ctx, pts, dx, dy); ctx.stroke(); };
    if (s.t === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      run(s.s, 0.82, '#000'); run(s.s * 0.6, 0.85, '#000');
    } else if (s.t === 'marker') {
      ctx.globalCompositeOperation = 'multiply';
      run(s.s, 0.8, s.c);
    } else if (s.t === 'colored') {
      const p = ctx.createPattern(grain(s.c, true), 'repeat');
      ctx.globalCompositeOperation = 'multiply';
      run(s.s, 0.7, p); run(s.s * 0.55, 0.45, p, 0.8, -0.6);
    } else {
      const p = ctx.createPattern(grain(s.c, false), 'repeat');
      run(s.s, 0.72, p); run(s.s * 0.45, 0.6, p, 0.7, 0.5);
    }
    ctx.restore();
  }

  function compose(changedOnly = true) {
    wg.clearRect(0, 0, W, H);
    wg.drawImage(ink, 0, 0);
    if (live && changedOnly) paintStroke(wg, live, live.pts);
    g.globalCompositeOperation = 'source-over';
    g.drawImage(paper, 0, 0);
    g.globalCompositeOperation = 'multiply';
    g.drawImage(work, 0, 0);
    // 白色色筆在 multiply 下看不見，另外疊一次
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 0.35; g.drawImage(work, 0, 0); g.globalAlpha = 1;
  }

  function commit(s, pts) {
    paintStroke(ig, s, pts);
    const count = strokes.length;
    if (count % SNAP === 0) {
      const c = makeCanvas(W, H);
      c.getContext('2d').drawImage(ink, 0, 0);
      snapshots.push({ count, canvas: c });
      if (snapshots.length > 3) snapshots.shift();
    }
  }

  function rebuild() {
    while (snapshots.length && snapshots[snapshots.length - 1].count > strokes.length) snapshots.pop();
    const snap = snapshots[snapshots.length - 1];
    ig.clearRect(0, 0, W, H);
    if (snap) ig.drawImage(snap.canvas, 0, 0);
    for (let i = snap ? snap.count : 0; i < strokes.length; i++) paintStroke(ig, strokes[i], decodePoints(strokes[i].p));
    compose();
  }

  const stateObject = () => ({ v: 1, w: W, h: H, strokes });
  const stateSize = () => JSON.stringify(stateObject()).length;
  let size = stateSize();
  const changed = () => options.onChange?.();

  function simplify(pts, step) {
    if (pts.length <= 4) return pts;
    const out = [pts[0], pts[1]];
    for (let i = 2; i < pts.length - 2; i += 2) {
      if (Math.hypot(pts[i] - out[out.length - 2], pts[i + 1] - out[out.length - 1]) >= step) out.push(pts[i], pts[i + 1]);
    }
    out.push(pts[pts.length - 2], pts[pts.length - 1]);
    return out;
  }

  function finish() {
    if (!live) return;
    let pts = live.pts;
    const s = { t: live.t, c: live.c, s: live.s, p: encodePoints(pts) };
    let cost = JSON.stringify(s).length + 1;
    if (size + cost > MAX_STATE) { pts = simplify(pts, 6); s.p = encodePoints(pts); cost = JSON.stringify(s).length + 1; }
    live = null;
    if (size + cost > MAX_STATE) { options.onFull?.(); compose(); return; }
    strokes.push(s); size += cost; cleared = null;
    commit(s, pts);
    compose();
    changed();
  }

  compose();

  return {
    canvas,
    // type: 'down' | 'move' | 'up'（'cancel' 視同 'up'）；u,v 從左上角起算 0..1
    pointer(type, u, v) {
      const x = Math.round(Math.max(0, Math.min(1, u)) * W), y = Math.round(Math.max(0, Math.min(1, v)) * H);
      if (type === 'down') {
        finish();
        live = { t: tool, c: settings[tool].color, s: settings[tool].size, pts: [x, y] };
        options.onSound?.(tool === 'eraser' ? 'paper' : 'pencil');
      } else if (!live) return false;
      else {
        const p = live.pts;
        if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) >= MIN_STEP) p.push(x, y);
        else if (type === 'move') return false;
        if (type === 'up' || type === 'cancel') { finish(); return true; }
        if (p.length > 6000) { finish(); live = { t: tool, c: settings[tool].color, s: settings[tool].size, pts: [x, y] }; }   // 超長的一筆分段
      }
      compose();
      return true;
    },
    // setTool('marker', { color, size }) 或 setTool({ tool: 'marker', color, size })
    setTool(name, opts = {}) {
      if (typeof name === 'object' && name) { opts = name; name = name.tool || tool; }
      if (!TOOLS[name]) return this.getTool();
      finish();
      tool = name;
      if (/^#[0-9a-f]{6}$/i.test(opts.color || '')) settings[tool].color = opts.color.toLowerCase();
      if (Number.isFinite(opts.size)) settings[tool].size = Math.max(1, Math.min(90, Math.round(opts.size)));
      return this.getTool();
    },
    getTool: () => ({ tool, ...settings[tool] }),
    undo() {
      finish();
      if (cleared) { strokes = cleared; cleared = null; }   // 剛清空：一次救回整張
      else if (strokes.length) strokes.pop();
      else return false;
      size = stateSize(); rebuild(); changed();
      return true;
    },
    clear() {
      finish();
      if (!strokes.length) return false;
      cleared = strokes; strokes = []; snapshots.length = 0;
      size = stateSize(); rebuild(); options.onSound?.('paper'); changed();
      return true;
    },
    canUndo: () => !!(strokes.length || cleared),
    isEmpty: () => !strokes.length,
    stateSize: () => size,
    getState: () => JSON.parse(JSON.stringify(stateObject())),
    setState(json) {
      let data = json;
      try { if (typeof data === 'string') data = JSON.parse(data); } catch { return false; }
      if (!data || data.v !== 1 || !Array.isArray(data.strokes)) return false;
      const sx = data.w ? W / data.w : 1, sy = data.h ? H / data.h : 1;
      strokes = data.strokes.filter(s => s && TOOLS[s.t] && typeof s.p === 'string' && /^#[0-9a-f]{6}$/i.test(s.c) && s.s > 0 && s.s <= 90).map(s => {
        const p = sx === 1 && sy === 1 ? s.p : encodePoints(decodePoints(s.p).map((v, i) => Math.round(v * (i % 2 ? sy : sx))));
        return { t: s.t, c: s.c, s: s.s, p };
      });
      live = null; cleared = null; snapshots.length = 0;
      size = stateSize(); rebuild();
      return true;
    },
    dispose() {
      strokes = []; cleared = live = null; snapshots.length = 0; patterns.clear();
      for (const c of [canvas, ink, work, paper]) c.width = c.height = 0;
    },
  };
}
