// Does every wire of a row look equally wide and equally bright? Draws one frame of the bench and reads the pixels along each row, wire by wire.
import * as G from '../src/interact/staple-geometry.js';
const turn = deg => G.turn([0, 1, 0], deg * Math.PI / 180), row = (x, z, deg) => { const q = turn(deg); return [[50, ...[x, 2.5, z].map(v => Math.round(v * 100)), ...q.map(v => Math.round(v * 1e4))]]; };
// Lying across, standing upright on the screen, and slanted, in several places: where the lamps glint decides which wires stand out
export const ROWS = [[-30, -50, 90], [30, -50, 90], [0, -34, 90], [-30, 44, 90], [30, 44, 90], [-45, -10, 0], [-15, -10, 0], [15, -10, 0], [45, -10, 0], [-34, 18, 70], [0, 18, 70], [34, 18, 20], [-60, 20, 20]].map(r => row(...r));
export const VIEWS = { 遠: [0, 84.5, 352, 0, -4], 中: [24, 50, 190, 0, 5], 近: [0, 80, 90, 0, 0] }; // which way, how steep, how far, and the place looked at
// In the page. For each row in full view: px per wire, contrast between a wire and the gap beside it, and how much the wires of the row differ. light: a wire's average, peak: its brightest line, both in steps of 255; width: how much of it is bright, in % of a wire
export const measure = async ([az, el, dist, x, z]) => {
  const { T, world: w, I } = room, B = I.staples.bench, G = I.staples.geometry, R = Math.PI / 180, avg = l => l.reduce((a, b) => a + b, 0) / l.length;
  Object.assign(B, { az: az * R, el: el * R, goal: el * R, to: null, dist }); B.at.x = x; B.at.z = z; for (let i = 0; i < 8; i++) await new Promise(requestAnimationFrame); w.render(0);
  const gl = w.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, a = new Uint8Array(W * H * 4), cam = w.closeup.camera; gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a);
  const px = (i, j) => { const k = (j * W + i) * 4; return .2126 * a[k] + .7152 * a[k + 1] + .0722 * a[k + 2]; }, lum = (x, y) => { const X = Math.floor(x - .5), Y = Math.floor(y - .5), u = x - .5 - X, v = y - .5 - Y; return (px(X, Y) * (1 - u) + px(X + 1, Y) * u) * (1 - v) + (px(X, Y + 1) * (1 - u) + px(X + 1, Y + 1) * u) * v; };
  // Light that changes gently along a row is right: only what is left after a line and a bow is unevenness
  const uneven = v => { const n = v.length, X = v.map((_, i) => 2 * i / (n - 1) - 1), b = [X.map(() => 1), X, X.map(x => x * x)], M = b.map(p => [...b.map(q => avg(p.map((x, i) => x * q[i]))), avg(p.map((x, i) => x * v[i]))]); for (let i = 0; i < 3; i++) { M[i] = M[i].map((x, _, m) => x / m[i]); for (let j = 0; j < 3; j++) if (j !== i) M[j] = M[j].map((x, k) => x - M[j][i] * M[i][k]); } return Math.sqrt(avg(v.map((y, i) => (y - M[0][3] - M[1][3] * X[i] - M[2][3] * X[i] ** 2) ** 2))); };
  let black = 0; for (let k = 0; k < a.length; k += 4) if (a[k] + a[k + 1] + a[k + 2] < 6) black++; // nothing on the bench is that dark, unless a sum in the shader went wrong
  const out = [];
  for (const [id, r] of B.g.flatMap(g => g.rows).entries()) {
    const at = (z, s) => { const v = new T.Vector3(...G.add(r.p, G.rot(r.q, [s * 4.5, 2.5, z]))).multiplyScalar(.01).project(cam); return [(v.x + 1) / 2 * W, (v.y + 1) / 2 * H]; }, lines = [];
    for (const s of [-.6, -.2, .2, .6]) {
      const wires = []; let long = 0, seen = true;
      for (let i = 2; i < r.n - 2; i++) { const p = at((i - r.n / 2) * G.PITCH, s), q = at((i + 1 - r.n / 2) * G.PITCH, s), l = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.max(8, Math.ceil(l * 4)); long += l; if ([p, q].some(([x, y]) => x < 4 || y < 4 || x > W - 4 || y > H - 4)) { seen = false; break; } wires.push(Array.from({ length: m }, (_, j) => lum(p[0] + (q[0] - p[0]) * (j + .5) / m, p[1] + (q[1] - p[1]) * (j + .5) / m))); }
      if (!seen) continue; const all = wires.flat().sort((a, b) => a - b), lo = all[Math.floor(all.length * .1)], hi = all[Math.floor(all.length * .9)];
      lines.push({ px: long / wires.length, mean: avg(all), contrast: hi - lo, light: uneven(wires.map(avg)), peak: uneven(wires.map(l => Math.max(...l))), width: 100 * uneven(wires.map(l => l.filter(x => x > (lo + hi) / 2).length / l.length)) });
    }
    if (lines.length) out.push({ id, black, ...Object.fromEntries(Object.keys(lines[0]).map(k => [k, avg(lines.map(l => l[k]))])) });
  }
  return out;
};
