// 還原打包時壓過的檔案（壓的那一半在 pack.js）。還原出來跟 public/models 裡的原檔每個位元組都一樣，打包時就核對過；開發模式讀的是原檔，照原樣交回去。
import { decompress } from 'fzstd';
export const MARK = 0x4B434150;   // 'PACK'，放在原本是 'JSON' 的位置
export const unzip = b => { const o = decompress(new Uint8Array(b)); return o.byteOffset || o.byteLength !== o.buffer.byteLength ? o.slice().buffer : o.buffer; };
// 頂點和索引存成：先跟前一筆相減（或互斥），再把每筆的第一個位元組排在一起、第二個排在一起……，這樣才壓得小
export function unfilter(src, out, at, size, [mode, stride, wide]) {
  if (!mode) { out.set(src, at); return; } const n = size / stride;
  for (let k = 0, p = 0; k < stride; k++) for (let i = 0, q = at + k; i < n; i++, q += stride) out[q] = src[p++];
  if (mode === 3) for (let q = at + stride, end = at + size; q < end; q++) out[q] ^= out[q - stride];
  if (mode === 2) { const v = wide === 4 ? new Uint32Array(1) : wide === 2 ? new Uint16Array(1) : new Uint8Array(1);
    for (let q = at, end = at + size; q < end; q += wide) { let z = 0, was = 0; for (let k = wide - 1; k >= 0; k--) { z = z << 8 | out[q + k]; if (q >= at + stride) was = was << 8 | out[q - stride + k]; } v[0] = (z >>> 1 ^ -(z & 1)) + was; let x = v[0]; for (let k = 0; k < wide; k++) { out[q + k] = x; x >>>= 8; } } }
}
// 檔案：12 位元組的 GLB 檔頭（長度是壓過的長度）、4 位元組放目錄長度、'PACK'、目錄（JSON）、共用貼圖以外的貼圖、壓過的其餘內容
// 目錄：n 原檔長度；s 依序的每一段 [長度, 來源, 濾法…]，來源 0 是壓過的內容、1 是這個檔案裡的貼圖、2 是共用貼圖（後面接它在 shared.bin 的位置）
export function unpack(b, shared) {
  const v = new DataView(b); if (v.getUint32(16, true) !== MARK) return b;
  const len = v.getUint32(12, true), dir = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, len))), out = new Uint8Array(dir.n); let img = 20 + len, p = 0, at = 0;
  const z = new Uint8Array(unzip(new Uint8Array(b, img + dir.i)));
  for (const [size, from, ...how] of dir.s) { if (from === 1) { out.set(new Uint8Array(b, img, size), at); img += size; } else if (from === 2) out.set(new Uint8Array(shared, how[0], size), at); else { unfilter(z.subarray(p, p + size), out, at, size, how); p += size; } at += size; }
  return out.buffer;
}
export const needsShared = b => { const v = new DataView(b); return v.getUint32(16, true) === MARK && JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, v.getUint32(12, true)))).s.some(s => s[1] === 2); };
