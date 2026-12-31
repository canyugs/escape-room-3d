// 牆上的月曆：印的是這個月，紅圈圈住今天，過了午夜就換。
// 最上面那一張紙從模型（lived_in.glb）的貼圖拆出來，換成自己畫的一張；形狀、位置、光影都不變。圖案照原本的樣子重畫：上半是山和太陽，下半是日期。
import * as T from 'three';
import { rnd } from './sheet.js';
const W = 716, H = 1024, SANS = '"Avenir Next","Helvetica Neue","PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif', RED = '#b03527', INK = '#33352f', CELL = [0, .25, .5, .75];   // 月曆在大貼圖裡佔的那一格：u 0 到 .25、v .5 到 .75
export const month = d => { const y = d.getFullYear(), m = d.getMonth(), first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate(); return { y, m: m + 1, today: d.getDate(), first, days, rows: Math.ceil((first + days) / 7) }; };
// 某一天印在紙上的哪裡（第幾格，星期日開頭）；檢查也用這個找紅圈
export const spot = (k, day) => { const i = k.first + day - 1; return [62 + (i % 7) * 98.7, 716 + Math.floor(i / 7) * (k.rows > 5 ? 52 : 62)]; };
function print(g, k) {
  const r = rnd(12), hill = (c, y, a, f, p) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, 532); for (let x = 0; x <= W; x += 4) g.lineTo(x, y - a * Math.sin(x * f + p) - a * .35 * Math.sin(x * f * 2.3 + p * 2)); g.lineTo(W, 532); g.fill(); };
  g.fillStyle = '#f1ede2'; g.fillRect(0, 0, W, H); g.fillStyle = '#8dacb0'; g.fillRect(0, 0, W, 532); g.fillStyle = '#efcd8f'; g.beginPath(); g.arc(532, 134, 40, 0, 7); g.fill();
  hill('#38605b', 400, 58, .0125, .2); hill('#203f42', 470, 44, .0105, 3.4); g.fillStyle = '#f1ede2'; g.fillRect(0, 532, W, H - 532);
  g.textBaseline = 'middle'; g.fillStyle = RED; g.textAlign = 'left'; g.font = `600 92px ${SANS}`; g.fillText(k.m, 40, 594); const wide = g.measureText(k.m).width; g.font = `500 32px ${SANS}`; g.fillText('月', 52 + wide, 616); g.fillStyle = INK; g.textAlign = 'right'; g.fillText(k.y, W - 44, 616);
  g.fillStyle = '#8b8a80'; g.fillRect(36, 648, W - 72, 2); g.textAlign = 'center'; const ink = i => (i % 7 === 0 || i % 7 === 6 ? RED : INK);
  g.font = `500 22px ${SANS}`; [...'日一二三四五六'].forEach((s, i) => { g.fillStyle = ink(i); g.fillText(s, 62 + i * 98.7, 672); });
  g.font = `600 36px ${SANS}`; for (let d = 1; d <= k.days; d++) { const [x, y] = spot(k, d); g.fillStyle = ink(k.first + d - 1); g.fillText(d, x, y); }
  // 今天：拿紅筆圈起來，頭尾不會剛好接上
  { const [x, y] = spot(k, k.today); g.strokeStyle = '#c8321f'; g.lineWidth = 4.5; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = -1.9 + i / 40 * 6.75, s = 1 + .05 * Math.sin(a * 2 + 1) + i / 40 * .07; g.lineTo(x + Math.cos(a) * 36 * s, y - 1 + Math.sin(a) * 26 * s); } g.stroke(); }
  // 紙和油墨的細小深淺
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() > .5 ? '#ffffff12' : '#4a3c2010'; g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); }
}
export function create(ctx) {
  const root = ctx.world.props.calendar; let tex = null, g = null, shown = null, key = '', wait = 0;
  const paint = () => { const d = window.roomClock.now(), k = d.toDateString(); if (!tex || k === key) return; key = k; shown = month(d); print(g, shown); tex.needsUpdate = true; };
  root?.traverse(m => { if (!m.isMesh || tex) return; const { uv } = m.geometry.attributes, ix = m.geometry.index, near = v => { const x = uv.getX(v), y = uv.getY(v); return x > CELL[0] - .001 && x < CELL[1] + .001 && y > CELL[2] - .001 && y < CELL[3] + .001; }, top = [], rest = []; if (!ix) return;
    for (let i = 0; i < ix.count; i += 3) { const t = [0, 1, 2].map(j => ix.getX(i + j)); (t.every(near) ? top : rest).push(...t); } if (!top.length) return;
    const c = document.createElement('canvas'); c.width = W; c.height = H; g = c.getContext('2d'); tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 8;
    const sheet = new T.Mesh(m.geometry.clone(), m.material.clone()), us = top.map(v => uv.getX(v)), vs = top.map(v => uv.getY(v)), [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)], flat = new Float32Array(uv.count * 2);
    for (let v = 0; v < uv.count; v++) { flat[v * 2] = (uv.getX(v) - u0) / (u1 - u0); flat[v * 2 + 1] = (uv.getY(v) - v0) / (v1 - v0); } sheet.geometry.setAttribute('uv', new T.BufferAttribute(flat, 2));
    sheet.geometry.setIndex(top); m.geometry.setIndex(rest); sheet.material.map = tex; sheet.name = 'calendar__page'; sheet.castShadow = m.castShadow; sheet.receiveShadow = m.receiveShadow; m.parent.add(sheet); sheet.position.copy(m.position); sheet.quaternion.copy(m.quaternion); sheet.scale.copy(m.scale); });
  paint();
  return { get shown() { return shown; }, get page() { return tex?.image; }, spot, getState: () => null, setState() {}, update(dt) { if ((wait -= dt) > 0) return; wait = 1; paint(); } };
}
