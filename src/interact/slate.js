// 靶旁邊的小黑板：木框、舊石板、粉筆寫的數字。上面三行是每一支的分數，橫線下面是總分。
// 整塊只有一個網格、一張貼圖，分數變了才重畫。
import * as T from 'three';
const W = .27, H = .44, RIM = .014, DEEP = .016, SINK = .003, GAP = .425;   // 公尺；GAP：離靶心往右多遠，在靶和牆角的正中間
const PX = 1800, SW = Math.round((W - RIM * 2) * PX), SH = Math.round((H - RIM * 2) * PX), WOOD = 44, CH = SH + WOOD + 8;   // 貼圖上半是石板，最下面一條是木紋
const ROW = [.066, .148, .230], TOTAL = .345, SMALL = .06, BIG = .092, RIGHT = .192, LINE = .280;   // 每一行的中線、字高、靠右對齊的位置，從石板左上角算
// 手寫的筆畫：寬 .6、高 1 的格子，y 往下。s：轉折是尖的
const PEN = [
  [[[.34, .01], [.1, .16], [.03, .55], [.13, .9], [.32, 1], [.52, .86], [.58, .45], [.47, .1], [.3, 0]]],
  [{ s: [[.16, .2], [.36, 0], [.34, 1]] }],
  [[[.05, .24], [.14, .05], [.34, 0], [.53, .13], [.5, .38], [.27, .69], [.04, .97]], { s: [[.04, .97], [.6, .95]] }],
  [[[.07, .1], [.3, 0], [.51, .13], [.45, .36], [.23, .46]], [[.23, .46], [.53, .54], [.57, .8], [.33, 1], [.03, .89]]],
  [{ s: [[.39, 0], [.02, .66], [.6, .64]] }, { s: [[.43, .36], [.41, 1]] }],
  [{ s: [[.11, .03], [.08, .44]] }, [[.08, .44], [.32, .36], [.56, .52], [.54, .84], [.29, 1], [.03, .9]], { s: [[.11, .03], [.55, .01]] }],
  [[[.47, .01], [.2, .24], [.05, .62], [.12, .91], [.33, 1], [.55, .84], [.51, .6], [.3, .52], [.08, .69]]],
  [{ s: [[.03, .04], [.57, .02], [.23, 1]] }],
  [[[.5, .15], [.3, 0], [.09, .14], [.17, .36], [.45, .6], [.55, .82], [.3, 1], [.05, .82], [.14, .6], [.43, .36], [.5, .13]]],
  [[[.53, .27], [.34, .5], [.09, .39], [.08, .13], [.31, 0], [.52, .13], [.53, .4], [.47, .72], [.3, 1]]],
];
const dice = s => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; };
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

// 擦過很多次的石板和木框的木紋；每次打開都一樣
function base() {
  const [c, g] = sheet(SW, CH), R = dice(11); g.fillStyle = '#3b413e'; g.fillRect(0, 0, SW, SH);
  g.save(); g.beginPath(); g.rect(0, 0, SW, SH); g.clip(); g.lineCap = 'round';
  for (let i = 0; i < 46; i++) { const x = R() * SW, y = R() * SH, r = 40 + R() * 110, s = g.createRadialGradient(x, y, 0, x, y, r), k = i % 3 ? '205,210,200' : '0,0,0'; s.addColorStop(0, `rgba(${k},.07)`); s.addColorStop(1, `rgba(${k},0)`); g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 70; i++) { const x = R() * SW, y = R() * SH, a = -.5 + R() * .5, l = 40 + R() * 150; g.strokeStyle = `rgba(214,216,206,${.014 + R() * .028})`; g.lineWidth = 6 + R() * 22; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l * .5, y + a * l * .5 - 12, x + l, y + a * l); g.stroke(); }   // 板擦留下的粉
  for (let i = 0; i < 1500; i++) { g.fillStyle = R() > .5 ? 'rgba(220,222,212,.07)' : 'rgba(0,0,0,.16)'; g.fillRect(R() * SW, R() * SH, 1 + R(), 1 + R()); }
  const e = 16; for (const [x, y, x1, y1] of [[0, 0, 0, e], [0, SH, 0, SH - e], [0, 0, e, 0], [SW, 0, SW - e, 0]]) { const s = g.createLinearGradient(x, y, x1, y1); s.addColorStop(0, 'rgba(0,0,0,.42)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(0, 0, SW, SH); }   // 框的影子
  g.restore(); g.fillStyle = '#94683f'; g.fillRect(0, SH, SW, CH - SH);
  for (let i = 0; i < 90; i++) { const y = SH + R() * (CH - SH), t = R() * 5 - 2.5; g.strokeStyle = R() > .45 ? `rgba(48,26,12,${.08 + R() * .2})` : `rgba(206,160,112,${.06 + R() * .12})`; g.lineWidth = .6 + R() * 1.8; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(SW * .3, y + t, SW * .7, y - t, SW, y + t * .5); g.stroke(); }
  return c;
}
// 粉筆沾不到的凹洞：畫好的字用它挖掉一些
function grain() { const [c, g] = sheet(128, 128), R = dice(5), d = g.createImageData(128, 128); for (let i = 3; i < d.data.length; i += 4) { const v = R(); d.data[i] = v > .84 ? 190 : v > .6 ? 45 : 0; } g.putImageData(d, 0, 0); return c; }

function curve(g, l) { g.moveTo(...l[0]); for (let i = 0; i < l.length - 1; i++) { const a = l[Math.max(0, i - 1)], b = l[i], c = l[i + 1], d = l[Math.min(l.length - 1, i + 2)]; g.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, ...c); } }

// 正面四條斜接的框、裡外兩圈側面、石板和背面。原點在背面中心，正面朝 +Z
function solid() {
  const pos = [], nor = [], uv = [], w = W / 2, h = H / 2, a = w - RIM, b = h - RIM, face = DEEP - SINK, v0 = 1 - (SH + 6) / CH, v1 = 3 / CH;
  const quad = (p, n, t) => { for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...p[i]); nor.push(...n); uv.push(...t[i]); } };
  const out = [[-w, -h], [w, -h], [w, h], [-w, h]], ins = [[-a, -b], [a, -b], [a, b], [-a, b]], N = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, k = i % 2 ? 1 : W / H, s = RIM / H, n = N[i], wood = [[0, v1], [k, v1], [k - s, v0], [s, v0]], edge = [[0, v1], [k, v1], [k, v0], [0, v0]];
    quad([[...out[i], DEEP], [...out[j], DEEP], [...ins[j], DEEP], [...ins[i], DEEP]], [0, 0, 1], wood);
    quad([[...out[i], 0], [...out[j], 0], [...out[j], DEEP], [...out[i], DEEP]], n, edge);
    quad([[...ins[j], face], [...ins[i], face], [...ins[i], DEEP], [...ins[j], DEEP]], n.map(x => -x), edge); }
  quad(ins.map(p => [...p, face]), [0, 0, 1], [[0, 1 - SH / CH], [1, 1 - SH / CH], [1, 1], [0, 1]]);
  quad([out[1], out[0], out[3], out[2]].map(p => [...p, 0]), [0, 0, -1], [[0, v1], [1, v1], [1, v0], [0, v0]]);
  const g = new T.BufferGeometry(); for (const [k, l, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(l, s)); return g;
}

export function slate(centre) {
  const blank = base(), holes = grain(), [c, g] = sheet(SW, CH), [layer, k] = sheet(SW, SH), map = new T.CanvasTexture(c); g.drawImage(blank, 0, 0); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const mesh = new T.Mesh(solid(), new T.MeshStandardMaterial({ map, roughness: .92 })); mesh.name = 'chalkboard'; mesh.material.name = 'slate'; mesh.castShadow = mesh.receiveShadow = true; mesh.position.set(centre.x + GAP, centre.y, centre.z); mesh.rotation.z = -.006;
  // 每一行的字有自己的歪法，跟前一輪寫的不完全一樣
  const number = (n, y, size, seed) => { const R = dice(seed), l = [...String(n)].map(Number); let x = RIGHT; for (const d of l.reverse()) { const wide = d === 1 ? .42 : .6; x -= size * wide; k.save(); k.translate((x + (R() - .5) * .003) * PX, (y - size / 2 + (R() - .5) * .005) * PX); k.rotate((R() - .5) * .09); k.transform(1, 0, -.06, 1, 0, 0); k.scale(size * PX, size * PX); k.lineWidth = .008 / size; for (let i = 0; i < 2; i++) { k.globalAlpha = i ? .7 : 1; k.beginPath(); for (const s of PEN[d]) { const p = (s.s || s).map(([u, v]) => [u + (R() - .5) * .025, v + (R() - .5) * .025]); if (s.s) p.forEach((q, j) => (j ? k.lineTo(...q) : k.moveTo(...q))); else curve(k, p); } k.stroke(); } k.restore(); x -= size * .17; } };
  return { mesh, map, writes: 0, write(round) {
    this.writes++; g.drawImage(blank, 0, 0);
    if (round.length) {
      k.globalCompositeOperation = 'source-over'; k.clearRect(0, 0, SW, SH); k.strokeStyle = '#fbf9f1'; k.lineCap = k.lineJoin = 'round'; const sum = round.reduce((a, b) => a + b);
      round.forEach((n, i) => number(n, ROW[i], SMALL, n * 7 + i * 131 + 3)); k.globalAlpha = .85; k.lineWidth = .006 * PX; k.beginPath(); k.moveTo(.03 * PX, (LINE + .002) * PX); k.quadraticCurveTo(.12 * PX, (LINE - .002) * PX, .214 * PX, LINE * PX); k.stroke(); number(sum, TOTAL, BIG, sum * 5 + 77);
      k.globalAlpha = 1; k.globalCompositeOperation = 'destination-out'; k.fillStyle = k.createPattern(holes, 'repeat'); k.fillRect(0, 0, SW, SH);
      g.drawImage(layer, 0, 0);
    }
    map.needsUpdate = true;
  } };
}
