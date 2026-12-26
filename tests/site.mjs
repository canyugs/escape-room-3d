// 用跟 GitHub Pages 一樣的條件測建置結果：網站放在 /escape-room-3d/ 底下，找不到就是 404，檔名分大小寫。
// node tests/site.mjs [桌機|手機|操作|小物] [組名…]　不加參數就依序全跑；組名見 checks.mjs。DIST 可指定別的建置資料夾；SERVE=1 只開伺服器。
import { createServer } from 'http'; import { readFileSync, readdirSync } from 'fs'; import { join, extname } from 'path'; import { spawn } from 'child_process'; import { DEVICES, OTHERS } from './checks.mjs';
const BASE = '/escape-room-3d/', DIST = process.env.DIST || 'dist', files = new Set(readdirSync(DIST, { recursive: true, withFileTypes: true }).filter(d => d.isFile()).map(d => join(d.parentPath, d.name)));
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8', '.glb': 'model/gltf-binary' };
const srv = createServer((q, r) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = u.startsWith(BASE) ? join(DIST, u.slice(BASE.length) || 'index.html') : '';
  if (!files.has(f)) return r.writeHead(404, { 'content-type': 'text/html' }).end('404');
  r.writeHead(200, { 'content-type': TYPE[extname(f)] || 'application/octet-stream' }).end(readFileSync(f));
});
await new Promise(ok => srv.listen(+process.env.PORT || 0, '127.0.0.1', ok)); const site = `http://127.0.0.1:${srv.address().port}${BASE}`; console.log('網站：' + site);
if (!process.env.SERVE) {
  const [which, ...groups] = process.argv.slice(2), can = [...DEVICES, ...OTHERS]; if (which && !can.includes(which)) throw Error('只能選 ' + can.join('、'));
  const run = (...a) => new Promise(ok => spawn(process.execPath, a, { stdio: 'inherit', env: { ...process.env, URL: site } }).on('exit', c => ok(c ?? 1)));
  let bad = 0; if (!OTHERS.includes(which)) bad += await run('tests/run.mjs', ...(which ? [which, ...groups] : [])); if (!which || which === '操作') bad += await run('tests/lock.mjs'); if (!which || which === '小物') bad += await run('tests/livedin.mjs'); process.exit(bad ? 1 : 0);
}
