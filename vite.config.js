import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
// 物理引擎的 wasm 原本以 base64 塞在 JS 裡（多三分之一，手機也要多花時間解析）。打包時抽成站內的獨立檔案；開發模式照原樣。
const rapierWasm = () => ({ name: 'rapier-wasm', apply: 'build', transform(code, id) {
  if (!/rapier3d-compat\/dist\/rapier\.mjs/.test(id)) return null;
  const m = code.match(/\w+\.toByteArray\("(AGFzbQ[A-Za-z0-9+/=]+)"\)\.buffer/); if (!m) this.error('找不到 Rapier 內嵌的 wasm，套件版本變了');
  const ref = this.emitFile({ type: 'asset', name: 'rapier.wasm', source: Buffer.from(m[1], 'base64') });
  return { code: code.replace(m[0], () => `yield fetch(import.meta.ROLLUP_FILE_URL_${ref}).then(r => { if (!r.ok) throw Error('物理引擎載入失敗 ' + r.status); return r.arrayBuffer(); })`), map: null };
} });
export default { base: './', plugins: [rapierWasm()], build: { target: 'es2022', chunkSizeWarningLimit: 1500 } };
