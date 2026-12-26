// 用跟 GitHub Pages 一樣的條件測建置結果：網站放在 /escape-room-3d/ 底下，找不到就是 404，檔名分大小寫。
// node tests/site.mjs [桌機|手機|操作]　不加參數就依序全跑。DIST 可指定別的建置資料夾；SERVE=1 只開伺服器。
import { createServer } from 'http'; import { readFileSync, readdirSync } from 'fs'; import { join, extname } from 'path'; import { spawn } from 'child_process';
const BASE = '/escape-room-3d/', DIST = process.env.DIST || 'dist', files = new Set(readdirSync(DIST, { recursive: true, withFileTypes: true }).filter(d => d.isFile()).map(d => join(d.parentPath, d.name)));
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8', '.glb': 'model/gltf-binary' };
const srv = createServer((q, r) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = u.startsWith(BASE) ? join(DIST, u.slice(BASE.length) || 'index.html') : '';
  if (!files.has(f)) return r.writeHead(404, { 'content-type': 'text/html' }).end('404');
  r.writeHead(200, { 'content-type': TYPE[extname(f)] || 'application/octet-stream' }).end(readFileSync(f));
});
await new Promise(ok => srv.listen(+process.env.PORT || 0, '127.0.0.1', ok)); const site = `http://127.0.0.1:${srv.address().port}${BASE}`; console.log('網站：' + site);
if (!process.env.SERVE) {
  const which = process.argv[2]; if (which && !['桌機', '手機', '操作'].includes(which)) throw Error('只能選 桌機、手機 或 操作');
  const run = (...a) => new Promise(ok => spawn(process.execPath, a, { stdio: 'inherit', env: { ...process.env, URL: site } }).on('exit', c => ok(c ?? 1)));
  let bad = 0; if (which !== '操作') bad += await run('tests/run.mjs', ...(which ? [which] : [])); if (!which || which === '操作') bad += await run('tests/lock.mjs'); process.exit(bad ? 1 : 0);
}
