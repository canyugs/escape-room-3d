// 站在瀏覽器和網站中間的伺服器，用來測讀取條：可以限速、扣住、斷線、壓縮、拿掉 Content-Length。
// rule(檔名, 第幾次) 回傳 { wait: Promise, status, cut: 送幾成就斷, quiet: 斷了也不說, gzip, length: 要不要給 Content-Length, cache, rate: 整條線每秒幾 MB }
import { createServer } from 'http'; import { gzipSync } from 'zlib';
export async function openLink(site) {
  const at = new URL(site), kept = new Map(), link = { rule: () => ({}), hits: new Map(), busy: 0, last: Date.now() }; let free = 0;   // busy：正在送的有幾個；last：最後一個什麼時候送完
  const fetchOnce = u => { if (!kept.has(u)) kept.set(u, fetch(at.origin + u).then(async r => ({ status: r.status, type: r.headers.get('content-type') || 'application/octet-stream', body: Buffer.from(await r.arrayBuffer()) }))); return kept.get(u); };
  const srv = createServer(async (q, r) => { try {
    const u = q.url, name = u.split('?')[0].split('/').pop() || 'index.html', n = (link.hits.get(name) || 0) + 1; link.hits.set(name, n);
    const o = link.rule(name, n) || {}, f = await fetchOnce(u); await o.wait; if (r.destroyed) return; link.busy++; r.once('close', () => { link.busy--; link.last = Date.now(); });
    if (o.status) return r.writeHead(o.status, { 'content-type': 'text/html' }).end('' + o.status);
    const b = o.gzip ? gzipSync(f.body) : f.body, most = o.cut === undefined ? b.length : Math.floor(b.length * o.cut);
    r.writeHead(f.status, { 'content-type': f.type, 'cache-control': o.cache ? 'max-age=600' : 'no-store', ...(o.gzip && { 'content-encoding': 'gzip' }), ...(o.length && { 'content-length': b.length }) }); r.flushHeaders();
    for (let i = 0; i < most && !r.destroyed; i += 32768) { if (o.rate) { const now = Date.now(); free = Math.max(free, now) + 32768 / (o.rate * 1e3); if (free - now > 4) await new Promise(k => setTimeout(k, free - now)); } if (!r.write(b.subarray(i, Math.min(most, i + 32768)))) await new Promise(k => { const go = () => { r.off('drain', go); r.off('close', go); k(); }; r.on('drain', go); r.on('close', go); }); }
    if (most < b.length && !o.quiet) setTimeout(() => r.destroy(), 50); else r.end();
  } catch { r.destroy(); } });
  await new Promise(k => srv.listen(0, '127.0.0.1', k)); link.url = `http://127.0.0.1:${srv.address().port}${at.pathname}`;
  link.close = () => { srv.closeAllConnections(); return new Promise(k => srv.close(k)); }; return link;
}
