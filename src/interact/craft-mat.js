import * as T from 'three';
// The cutting mat: a sheet of matte green rubber with rounded corners and a bevelled edge, printed with a centimetre grid. All sizes in millimetres; the print is true to size.
export const MAT = { size: [120, 90], thick: 1.5, round: 4.5, bevel: .35, border: 5, px: 12.8, edge: 32 };
const { size: [W, H], thick, round, bevel, border, px, edge } = MAT, COLS = W - border * 2, ROWS = H - border * 2;
const INK = a => `rgba(214,226,160,${a})`, BASE = '#24634f', BEVEL = '#5d9a82', SIDE = '#317059';
// Always the same numbers, so the mat has the same grain and the same old cuts on every visit
const dice = s => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; };

// Canvas x runs along the long side and y towards the player, both from the far left corner. The bevel is the outermost ring of the face, so from afar it blends into the green instead of flickering; the side has a plain band of its own below the face, so one material does for the whole mat
export function print() {
  const c = document.createElement('canvas'), w = c.width = W * px, h = H * px, g = c.getContext('2d'), R = dice(7); c.height = h + edge;
  g.fillStyle = BASE; g.fillRect(0, 0, w, h);
  // rubber: slow patches first, then fine grain
  for (let i = 0; i < 26; i++) { const x = R() * w, y = R() * h, r = (12 + R() * 26) * px, s = g.createRadialGradient(x, y, 0, x, y, r), k = i % 2 ? '255,255,235' : '0,16,10'; s.addColorStop(0, `rgba(${k},.03)`); s.addColorStop(1, `rgba(${k},0)`); g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2); }
  const t = document.createElement('canvas'); t.width = t.height = 256; const q = t.getContext('2d'), d = q.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = R(); d.data.fill(v > .5 ? 235 : 0, i, i + 3); d.data[i + 3] = Math.abs(v - .5) * 34; } q.putImageData(d, 0, 0); const grain = () => { g.fillStyle = g.createPattern(t, 'repeat'); g.fillRect(0, 0, w, h); };
  g.save(); g.scale(px, px); g.translate(border, border);
  const line = (x, y, u, v, wide, a) => { g.lineWidth = wide; g.strokeStyle = INK(a); g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); }, both = (f, step) => { for (let i = step; i < COLS; i += step) f(i, 0, i, ROWS, i); for (let i = step; i < ROWS; i += step) f(0, ROWS - i, COLS, ROWS - i, i); };
  // grid: every centimetre thin, every fifth one thick
  both((x, y, u, v, i) => (i % 50 ? line(x, y, u, v, .15, .5) : line(x, y, u, v, .36, .62)), 10);
  // angles from the near left corner, each with its number on the line
  g.save(); g.beginPath(); g.rect(0, 0, COLS, ROWS); g.clip(); for (const a of [45, 60]) { const s = Math.sin(a * Math.PI / 180), k = Math.cos(a * Math.PI / 180), l = ROWS / s; line(0, ROWS, k * l, 0, .16, .42); } g.restore();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [a, l] of [[45, 63.6], [60, 63.6]]) { const x = l * Math.cos(a * Math.PI / 180), y = ROWS - l * Math.sin(a * Math.PI / 180); g.fillStyle = BASE; g.beginPath(); g.arc(x, y, 2.1, 0, 7); g.fill(); g.lineWidth = .13; g.strokeStyle = INK(.5); g.stroke(); g.fillStyle = INK(.75); g.font = '600 1.9px Arial,sans-serif'; g.fillText(a + '°', x + .15, y + .1); }
  // frame and rulers: the ticks stand on the frame and point outwards, with the centimetres numbered from the near left corner
  g.lineWidth = .4; g.strokeStyle = INK(.75); g.strokeRect(0, 0, COLS, ROWS);
  const tick = i => (i % 10 ? i % 5 ? .75 : 1.2 : 1.7); g.fillStyle = INK(.85); g.font = '600 2px Arial,sans-serif';
  for (let i = 0; i <= COLS; i++) { const l = tick(i); line(i, 0, i, -l, .12, .7); line(i, ROWS, i, ROWS + l, .12, .7); if (i % 10 === 0) { g.fillText(i / 10, i, -2.85); g.fillText(i / 10, i, ROWS + 3); } }
  for (let i = 0; i <= ROWS; i++) { const l = tick(i), y = ROWS - i; line(0, y, -l, y, .12, .7); line(COLS, y, COLS + l, y, .12, .7); if (i && i % 10 === 0 && i < ROWS) { g.fillText(i / 10, -2.9, y); g.fillText(i / 10, COLS + 2.9, y); } }
  // old cuts: mostly along the grid, thin and pale, each with a dark lip; they go through the print
  for (let i = 0; i < 46; i++) { const a = (R() < .7 ? Math.round(R() * 2) * 90 + (R() - .5) * 7 : R() * 180) * Math.PI / 180, l = 5 + R() ** 2 * 42, x = 8 + R() * (COLS - 16), y = 6 + R() * (ROWS - 12), u = Math.cos(a) * l / 2, v = Math.sin(a) * l / 2; for (const [o, k, m] of [[.07, '0,22,15', .3], [0, '176,212,192', .1 + R() * .16]]) { g.lineWidth = .08; g.strokeStyle = `rgba(${k},${m})`; g.beginPath(); g.moveTo(x - u + o, y - v + o); g.lineTo(x + u + o, y + v + o); g.stroke(); } }
  g.restore(); grain();
  // bevel: everything outside its inner edge
  g.save(); g.scale(px, px); g.fillStyle = BEVEL; g.beginPath(); g.rect(0, 0, W, H); g.roundRect(bevel, bevel, W - bevel * 2, H - bevel * 2, round - bevel); g.fill('evenodd'); g.restore();
  g.fillStyle = SIDE; g.fillRect(0, h, w, edge);
  const m = new T.CanvasTexture(c); m.colorSpace = T.SRGBColorSpace; m.anisotropy = 16; return m;
}

// A closed solid exactly as large as the plain box it stands for, in millimetres, centred like one
export function sheet() {
  const N = 6, pos = [], nor = [], uv = [], full = H * px + edge, side = edge / 2 / full;
  const ring = inset => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([x, z], i) => Array.from({ length: N + 1 }, (_, k) => { const a = (i + k / N) * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), r = round - inset; return { x: x * (W / 2 - round) + c * r, z: z * (H / 2 - round) + s * r, c, s }; }));
  const out = ring(0), top = ring(bevel), n = out.length, y = thick / 2;
  const add = (p, h, m, t) => { pos.push(p.x, h, p.z); nor.push(...m); uv.push(...t); }, face = p => [p.x / W + .5, 1 - (p.z / H + .5) * H * px / full], mid = { x: 0, z: 0 };
  const wall = (a, ha, b, hb, up, e) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n, k = Math.hypot(1, up), m = p => [p.c / k, up / k, p.s / k]; for (const [p, h] of [[a[i], ha], [a[j], ha], [b[i], hb], [a[j], ha], [b[j], hb], [b[i], hb]]) add(p, h, m(p), e(p)); } };
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; for (const p of [mid, top[j], top[i]]) add(p, y, [0, 1, 0], face(p)); for (const p of [mid, out[i], out[j]]) add(p, -y, [0, -1, 0], [.5, side]); }
  wall(top, y, out, y - bevel, 1, face); wall(out, y - bevel, out, -y, 0, p => [p.x / W + .5, side]);
  const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(a, s)); return g;
}
