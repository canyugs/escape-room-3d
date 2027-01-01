// 打包的最後一步：用剛打包好的網站開一次房間，把一開始的東西放穩後的位置記進 dist/index.html，玩家進來就不用再算。
// 位置每次打包都重新算，加了東西不用手動改。這台電腦沒有 Chrome，或結果擺上去會動，就不記；房間會照原本的方式在進門前現場算。
import { createServer } from 'node:http'; import { existsSync, readFileSync, writeFileSync } from 'node:fs'; import { chromium } from 'playwright-core'; import { fewer } from './fewer.js';
const DIST = new URL('dist/', import.meta.url), page0 = new URL('index.html', DIST), MARK = '<!--settled-->', html = readFileSync(page0, 'utf8'); if (!html.includes(MARK)) throw Error('dist/index.html 少了 ' + MARK);
let now = html; const TYPE = { js: 'text/javascript', html: 'text/html' }, srv = createServer((q, r) => { const n = decodeURIComponent(q.url.split('?')[0].slice(1)) || 'index.html', f = new URL(n, DIST); if (n === 'index.html') return r.writeHead(200, { 'content-type': 'text/html' }).end(now); if (!f.href.startsWith(DIST.href) || !existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': TYPE[n.split('.').pop()] || 'application/octet-stream' }).end(readFileSync(f)); });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); let b, why = '';
// 只要物理的結果，不用畫面。給頁面一張什麼都不做的假顯示卡，沒有顯示卡的電腦（GitHub 的）也一樣快；讀取條當成在背景，不等畫面
const blind = () => {
  Object.defineProperty(document, 'hidden', { get: () => true }); const G = WebGL2RenderingContext.prototype, get = HTMLCanvasElement.prototype.getContext;
  const say = { getParameter: k => (k === G.VERSION ? 'WebGL 2.0' : k === G.SHADING_LANGUAGE_VERSION ? 'WebGL GLSL ES 3.00' : k === G.VIEWPORT || k === G.SCISSOR_BOX ? new Int32Array(4) : 4096), getExtension: () => null, getSupportedExtensions: () => [], getContextAttributes: () => ({}), isContextLost: () => false, getError: () => 0, getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }), checkFramebufferStatus: () => G.FRAMEBUFFER_COMPLETE };
  HTMLCanvasElement.prototype.getContext = function (kind, ...a) { if (!/webgl/.test(kind)) return get.call(this, kind, ...a); return this.fake ||= new Proxy({ canvas: this, drawingBufferWidth: 160, drawingBufferHeight: 100 }, { get: (o, k) => o[k] ?? say[k] ?? (typeof k === 'string' && typeof Object.getOwnPropertyDescriptor(G, k)?.value === 'number' ? G[k] : () => ({})) }); };
};
const visit = async f => { const cx = await b.newContext({ viewport: { width: 160, height: 100 } }), p = await cx.newPage(), bad = new Promise((_, no) => p.on('pageerror', no)); bad.catch(() => {}); await p.addInitScript(blind); await p.addInitScript(`window.fewer = (v, ...a) => ((window.plain ||= {})[v.length / 3] = (${fewer})(v, ...a));`); try { await p.goto(`http://127.0.0.1:${srv.address().port}/?settle`); await Promise.race([bad, p.waitForFunction(() => window.settling, null, { timeout: 120000 })]); return await p.evaluate(f); } finally { await cx.close(); } };
try {
  b = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu'] });
  // 通常算完就都停了；新加的東西要是還在滑，等它停好再記
  const { list, plain } = await visit(() => { const { I, physics: P, list } = settling, moving = l => l.some(e => e.length > 9); let l = list; P.early = false; for (let i = 0; i < 1500 && moving(l); i++) { P.update(.02); if (i % 25 === 24) l = I.pickup.getState(); } return { list: l, plain: window.plain || {} }; }); if (list.some(e => e.length !== 9)) throw Error('一直停不下來：' + list.filter(e => e.length !== 9).map(e => e[0]).join('、'));
  now = html.replace(MARK, () => `<script type="application/json" id="settled">${JSON.stringify(list).replace(/</g, '\\u003c')}</script><script type="application/json" id="plain">${JSON.stringify(plain)}</script>`);   // plain：簡化過的棉被，給物理用
  // 真的擺上去看三秒份的物理：不能有東西滑動或彈起
  const r = await visit(() => { const { I, T, physics: P, used, enter } = settling; enter(); const l = I.pickup.items.filter(o => o.visible), at = () => l.map(o => o.getWorldPosition(new T.Vector3())), a = at(); for (let i = 0; i < 150; i++) P.update(.02); const z = at(); return { used, moved: l.map((o, i) => [o.userData.prop, a[i].distanceTo(z[i])]).filter(x => x[1] > 2e-4) }; });
  if (!r.used) throw Error('擺不上去'); if (r.moved.length) throw Error('擺上去會動：' + r.moved.map(([n, d]) => `${n} ${(d * 1000).toFixed(1)} mm`).join('、'));
  writeFileSync(page0, now); console.log(`一開始的 ${list.length} 樣東西已經放穩，記進 dist/index.html`);
} catch (e) { why = e.message.split('\n')[0]; } finally { await b?.close(); srv.close(); }
if (why) { const say = '沒有記下放穩後的位置，房間會在進門前現場算：' + why; console.warn(process.env.GITHUB_ACTIONS ? '::warning title=房間會載入得比較慢::' + say : say); }   // 在 GitHub 上打包時，警告會顯示在那次執行的頁面上，不會默默變慢
