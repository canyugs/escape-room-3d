// 打包時把模型壓小，不動內容：幾何換個排法再用 zstd 壓，好幾個模型都有的同一張貼圖只留一份在 shared.bin。
// 每個檔案壓完立刻用網站上的同一支程式（src/unpack.js）還原，跟原檔有一個位元組不同就停止打包。
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { zstdCompressSync, constants as Z } from 'node:zlib';
import { MARK, unpack } from './src/unpack.js';
export const zip = (b, level = 22) => zstdCompressSync(b, { params: { [Z.ZSTD_c_compressionLevel]: level, [Z.ZSTD_c_windowLog]: 23 } });
export const hash = b => createHash('sha256').update(b).digest('hex').slice(0, 10);
const WIDE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, MANY = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
function filter(d, [mode, stride, wide]) {
  if (!mode) return d; const n = d.length / stride, t = Buffer.from(d), o = Buffer.alloc(d.length);
  if (mode === 3) for (let q = stride; q < d.length; q++) t[q] = d[q] ^ d[q - stride];
  if (mode === 2) for (let q = 0; q < d.length; q += wide) { const bits = 32 - wide * 8, x = (d.readUIntLE(q, wide) - (q >= stride ? d.readUIntLE(q - stride, wide) : 0)) << bits >> bits; t.writeUIntLE(((x << 1 ^ x >> 31) << bits >>> bits), q, wide); }
  for (let k = 0, p = 0; k < stride; k++) for (let i = 0; i < n; i++) o[p++] = t[i * stride + k]; return o;
}
const parts = b => {   // 把原檔切成一段一段：貼圖、每塊幾何，其餘（檔頭、JSON、補齊的空白）照原樣
  const len = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + len)), bin = 28 + len, views = j.bufferViews || [], pics = new Set((j.images || []).map(i => i.bufferView)), use = new Map();
  for (const a of j.accessors || []) if (a.bufferView !== undefined && !use.has(a.bufferView)) use.set(a.bufferView, a);
  const cut = views.map((v, i) => ({ at: bin + (v.byteOffset || 0), size: v.byteLength, pic: pics.has(i), a: use.get(i), stride: v.byteStride })).sort((x, y) => x.at - y.at), out = []; let at = 0;
  for (const c of cut) { if (c.at < at) throw Error('模型裡的資料重疊'); if (c.at > at) out.push({ at, size: c.at - at }); out.push(c); at = c.at + c.size; } if (at < b.length) out.push({ at, size: b.length - at }); return out;
};
const ways = c => { if (c.pic || !c.a) return [[0]]; const w = WIDE[c.a.componentType], s = c.stride || w * MANY[c.a.type]; return [[0], ...[s, ...(c.a.type === 'SCALAR' ? [s * 3] : [])].filter(s => c.size % s === 0).flatMap(s => [[1, s, w], [2, s, w], [3, s, w]])]; };
export function packModels(dir) {
  const names = readdirSync(dir, { recursive: true }).map(f => f.replaceAll('\\', '/')).filter(f => /\.glb$/.test(f)).sort(), src = new Map(names.map(n => [n, readFileSync(dir + '/' + n)])), seen = new Map();
  for (const b of src.values()) for (const k of new Set(parts(b).filter(c => c.pic).map(c => hash(b.subarray(c.at, c.at + c.size))))) seen.set(k, (seen.get(k) || 0) + 1);
  const shared = [], spot = new Map(), out = new Map(); let end = 0;
  const cut = new Map([...src].map(([n, b]) => [n, parts(b).map(c => { const d = b.subarray(c.at, c.at + c.size); if (!c.pic) return { c, d }; const k = hash(d); if (seen.get(k) < 2) return { c, d }; if (!spot.has(k)) { spot.set(k, end); shared.push(d); end += d.length; } return { c, d, spot: spot.get(k) }; })]));
  const pool = Buffer.concat(shared), poolBuf = new Uint8Array(pool).buffer;
  for (const [n, b] of src) {
    const s = [], pics = [], rest = [];
    for (const { c, d, spot } of cut.get(n)) if (spot !== undefined) s.push([d.length, 2, spot]); else if (c.pic) { s.push([d.length, 1]); pics.push(d); } else { const best = ways(c).map(w => { const f = filter(d, w); return { w, f, z: zip(f, 12).length }; }).reduce((m, x) => x.z < m.z ? x : m); s.push([d.length, 0, ...best.w]); rest.push(best.f); }
    const img = Buffer.concat(pics), dirText = Buffer.from(JSON.stringify({ n: b.length, i: img.length, s })), head = Buffer.alloc(20); b.copy(head, 0, 0, 8); head.writeUInt32LE(dirText.length, 12); head.writeUInt32LE(MARK, 16);
    const o = Buffer.concat([head, dirText, img, zip(Buffer.concat(rest))]); o.writeUInt32LE(o.length, 8);
    if (!b.equals(Buffer.from(unpack(new Uint8Array(o).buffer, poolBuf)))) throw Error(n + ' 還原後跟原檔不一樣'); out.set(n, o);
  }
  if (pool.length) out.set('shared.bin', pool); return out;
}
