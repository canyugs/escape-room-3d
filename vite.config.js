import { existsSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { minifySync } from 'vite';
// 物理引擎的 wasm 原本以 base64 塞在 JS 裡（多三分之一，手機也要多花時間解析）。打包時抽成站內的獨立檔案；開發模式照原樣。
const rapierWasm = () => ({ name: 'rapier-wasm', apply: 'build', transform(code, id) {
  if (!/rapier3d-compat\/dist\/rapier\.mjs/.test(id)) return null;
  const m = code.match(/\w+\.toByteArray\("(AGFzbQ[A-Za-z0-9+/=]+)"\)\.buffer/); if (!m) this.error('找不到 Rapier 內嵌的 wasm，套件版本變了');
  const ref = this.emitFile({ type: 'asset', name: 'rapier.wasm', source: Buffer.from(m[1], 'base64') });
  return { code: code.replace(m[0], () => `yield window.roomLoad.get(import.meta.ROLLUP_FILE_URL_${ref})`), map: null };
} });
// 把 src/boot.js 連同「要下載哪些檔案、各多大」寫進 index.html 的 <!--boot-->。清單照 room.json 與模型的 manifest.json 算出來，不用手動維護。
const roomBoot = () => { let dev = false; return { name: 'room-boot', configResolved(c) { dev = c.command === 'serve'; }, transformIndexHtml: { order: 'post', handler(html, { bundle }) {
  const json = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8')), room = json('src/config/room.json'), have = new Set(json('public/models/props/manifest.json').models.map(m => m.name)), nth = (p, n) => [...Array(n)].map((_, i) => p + String(i + 1).padStart(2, '0'));
  const props = [...room.objects.map(o => o.name), 'outside', 'push_pin', ...nth('book_', room.books.count), ...nth('wood_block_', room.blocks.count)].filter(n => have.has(n));
  const files = ['lightmap.json', 'props/manifest.json', 'room.glb', 'lightmap.webp', ...props.map(n => `props/${n}.glb`)].filter(f => existsSync(new URL('public/models/' + f, import.meta.url))).map(f => { const b = readFileSync(new URL('public/models/' + f, import.meta.url)); return ['./models/' + f, b.length, gzipSync(b).length, 'model']; });
  const out = Object.values(bundle || {}), code = out.filter(f => f.type === 'chunk').map(f => ['./' + f.fileName, gzipSync(f.code).length]);
  for (const f of out) if (/\.wasm$/.test(f.fileName)) files.unshift(['./' + f.fileName, f.source.length, gzipSync(f.source).length, 'engine']);
  // 樣式只有 1.5 KB，直接放進頁面：讀取條不用等另一個檔案跟模型搶頻寬
  for (const f of out) if (/\.css$/.test(f.fileName)) { const n = html.length; html = html.replace(new RegExp(`\\s*<link rel="stylesheet"[^>]*${f.fileName}">`), () => `<style>${f.source}</style>`); if (html.length === n) throw Error('找不到樣式檔的 <link>'); delete bundle[f.fileName]; }
  if (!html.includes('<!--boot-->')) throw Error('index.html 少了 <!--boot-->');
  const src = readFileSync(new URL('src/boot.js', import.meta.url), 'utf8').replace('__FILES__', () => JSON.stringify(files)).replace('__CODE__', () => JSON.stringify(code)), js = dev ? src : minifySync('boot.js', src).code;
  return html.replace('<!--boot-->', () => `<script>${js}</script>${code.map(([u]) => `<link rel="modulepreload" crossorigin href="${u}">`).join('')}`);
} } }; };
export default { base: './', plugins: [rapierWasm(), roomBoot()], build: { target: 'es2022', chunkSizeWarningLimit: 1500, modulePreload: { polyfill: false } } };
