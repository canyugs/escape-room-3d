import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { minifySync } from 'vite';
import { hash, packModels, zip } from './pack.js';
// 物理引擎的 wasm 原本以 base64 塞在 JS 裡（多三分之一，手機也要多花時間解析）。打包時抽成站內的獨立檔案，並用 zstd 壓好（比網站自己的 gzip 再小兩成）；開發模式照原樣。
const rapierWasm = () => ({ name: 'rapier-wasm', apply: 'build', transform(code, id) {
  if (!/rapier3d-compat\/dist\/rapier\.mjs/.test(id)) return null;
  const find = s => s.match(/\w+\.toByteArray\("(AGFzbQ[A-Za-z0-9+/=]+)"\)\.buffer/) || this.error('找不到 Rapier 內嵌的 wasm，套件版本變了'), m = find(code), wasm = [m[1], find(readFileSync(new URL('node_modules/@dimforge/rapier3d-simd-compat/dist/rapier.mjs', import.meta.url), 'utf8'))[1]].map(s => Buffer.from(s, 'base64'));
  // 同一個引擎編了兩份：simd 那份一次算四個數，快很多，但舊手機開不了。兩份都放進網站，瀏覽器只下載它能用的那一份（boot.js 的 engine）。外面的程式共用同一份，所以進出口要一模一樣
  const doors = wasm.map(b => { const w = new WebAssembly.Module(b); return JSON.stringify([WebAssembly.Module.imports(w), WebAssembly.Module.exports(w)]); }); if (doors[0] !== doors[1]) this.error('兩份 Rapier 對不起來，版本要一樣');
  const [ref, vec] = ['rapier', 'rapier-simd'].map((n, i) => this.emitFile({ type: 'asset', name: n + '.zst.wasm', source: zip(wasm[i]) }));
  return { code: `import { unzip as roomUnzip } from ${JSON.stringify(fileURLToPath(new URL('src/unpack.js', import.meta.url)))};` + code.replace(m[0], () => `yield window.roomLoad.engine(import.meta.ROLLUP_FILE_URL_${ref}, import.meta.ROLLUP_FILE_URL_${vec}).then(roomUnzip)`), map: null };
} });
// 把 src/clock.js（時間）和 src/boot.js 連同「要下載哪些檔案、各多大」寫進 index.html 的 <!--boot-->。清單照 room.json 與模型的 manifest.json 算出來，不用手動維護。
// 模型壓過（pack.js）才放進 dist，檔名不變；網址後面加上內容的代號，網站更新後不會拿到快取裡的舊檔。
const roomBoot = () => { let dev = false, dist = '', packed = new Map(); return { name: 'room-boot', configResolved(c) { dev = c.command === 'serve'; dist = c.build.outDir; }, buildStart() { if (!dev) packed = packModels(fileURLToPath(new URL('public/models', import.meta.url))); },
  closeBundle() { for (const [n, b] of packed) writeFileSync(new URL(`${dist}/models/${n}`, import.meta.url), b); },  transformIndexHtml: { order: 'post', handler(html, { bundle }) {
  const json = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8')), room = json('src/config/room.json'), have = new Set(json('public/models/props/manifest.json').models.map(m => m.name)), nth = (p, n) => [...Array(n)].map((_, i) => p + String(i + 1).padStart(2, '0'));
  const props = [...room.objects.map(o => o.name), 'outside', 'push_pin', ...nth('book_', room.books.count), ...nth('wood_block_', room.blocks.count)].filter(n => have.has(n));
  const files = ['lightmap.json', 'props/manifest.json', 'room.glb', 'lightmap.webp', 'shared.bin', ...props.map(n => `props/${n}.glb`)].filter(f => packed.has(f) || existsSync(new URL('public/models/' + f, import.meta.url))).map(f => { const b = packed.get(f) || readFileSync(new URL('public/models/' + f, import.meta.url)); return ['./models/' + f, b.length, gzipSync(b).length, 'model', dev ? '' : hash(b)]; });
  const out = Object.values(bundle || {}), code = out.filter(f => f.type === 'chunk' && !/src\/measure\.js$/.test(f.facadeModuleId)).map(f => ['./' + f.fileName, gzipSync(f.code).length]);
  for (const f of out) if (/\.wasm$/.test(f.fileName)) files.unshift(['./' + f.fileName, f.source.length, gzipSync(f.source).length, /rapier-simd/.test(f.fileName) ? 'engine-simd' : 'engine']);
  // 樣式只有 1.5 KB，直接放進頁面：讀取條不用等另一個檔案跟模型搶頻寬
  for (const f of out) if (/\.css$/.test(f.fileName)) { const n = html.length; html = html.replace(new RegExp(`\\s*<link rel="stylesheet"[^>]*${f.fileName}">`), () => `<style>${f.source}</style>`); if (html.length === n) throw Error('找不到樣式檔的 <link>'); delete bundle[f.fileName]; }
  if (!html.includes('<!--boot-->')) throw Error('index.html 少了 <!--boot-->');
  const src = readFileSync(new URL('src/clock.js', import.meta.url), 'utf8') + readFileSync(new URL('src/boot.js', import.meta.url), 'utf8').replace('__FILES__', () => JSON.stringify(files)).replace('__CODE__', () => JSON.stringify(code)), js = dev ? src : minifySync('boot.js', src).code;
  return html.replace('<!--boot-->', () => `<script>${js}</script>${code.map(([u]) => `<link rel="modulepreload" crossorigin href="${u}">`).join('')}`);
} } }; };
export default { base: './', plugins: [rapierWasm(), roomBoot()], build: { target: 'es2022', chunkSizeWarningLimit: 1500, modulePreload: { polyfill: false } } };
