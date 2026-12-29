// 所有音效都是用程式即時合成的，沒有任何下載或取樣檔。
// render(name, sampleRate, seed) -> Float32Array（單聲道）。同名不同 seed 會略有差異。

const TAU = Math.PI * 2;
export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// RBJ biquad：type = lp | hp | bp
function filter(x, sr, type, f, q = 0.707) {
  const w = TAU * Math.min(f, sr * 0.45) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q);
  let b0, b1, b2;
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; }
  else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
  else { b0 = al; b1 = 0; b2 = -al; }
  const a0 = 1 + al, a1 = -2 * c, a2 = 1 - al, y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}

// 合成工具：往 out 上疊加各種聲音
export function kit(seconds, sr, r) {
  const out = new Float32Array(Math.ceil(seconds * sr));
  const add = (src, t, gain = 1, wrap = false) => {
    const o = Math.floor(t * sr);
    for (let i = 0; i < src.length; i++) {
      let j = o + i;
      if (j >= out.length) { if (!wrap) break; j %= out.length; }
      out[j] += src[i] * gain;
    }
  };
  // env(p)：p 是 0..1 的進度
  const noise = (dur, type, f, q, env) => {
    const n = Math.max(1, Math.floor(dur * sr)), x = new Float32Array(n);
    for (let i = 0; i < n; i++) x[i] = r() * 2 - 1;
    const y = filter(x, sr, type, f, q);
    for (let i = 0; i < n; i++) y[i] *= env(i / n);
    return y;
  };
  // 阻尼正弦：木頭、塑膠、金屬的共鳴
  const modes = (list, dur) => {
    const n = Math.floor(dur * sr), y = new Float32Array(n);
    for (const [f, decay, amp] of list) {
      const ff = f * (0.96 + r() * 0.08), ph = r() * 0.3;
      for (let i = 0; i < n; i++) { const t = i / sr; y[i] += amp * Math.exp(-t / decay) * Math.sin(TAU * ff * t + ph) * Math.min(1, t / 0.0008); }
    }
    return y;
  };
  const tone = (dur, f0, f1, env) => {
    const n = Math.floor(dur * sr), y = new Float32Array(n); let ph = 0;
    for (let i = 0; i < n; i++) { const p = i / n; ph += TAU * (f0 + (f1 - f0) * p) / sr; y[i] = Math.sin(ph) * env(p); }
    return y;
  };
  return { out, add, noise, modes, tone };
}

const hit = p => Math.min(1, p * 60) * Math.exp(-p * 6);          // 敲擊
export const bell = p => Math.sin(Math.PI * p) ** 2;                     // 柔和起落
const swell = p => Math.min(1, p * 8) * Math.min(1, (1 - p) * 8); // 持續
export const lumpy = (r, n, base = swell) => {                           // 忽大忽小的摩擦
  const v = Array.from({ length: n + 1 }, () => 0.35 + r() * 0.65);
  return p => { const x = p * n, i = Math.floor(x), k = x - i; return base(p) * (v[i] * (1 - k) + v[Math.min(n, i + 1)] * k); };
};

const knock = (k, t, gain, base = 180) => {
  k.add(k.modes([[base, 0.055, 1], [base * 2.3, 0.03, 0.5], [base * 4.1, 0.015, 0.3]], 0.35), t, gain);
  k.add(k.noise(0.04, 'bp', 1800, 0.8, hit), t, gain * 0.7);
};
const click = (k, t, gain, f = 2600) => {
  k.add(k.noise(0.012, 'hp', f, 0.7, hit), t, gain);
  k.add(k.modes([[f * 0.7, 0.006, 0.5], [f * 1.6, 0.003, 0.3]], 0.04), t, gain);
};
const thud = (k, t, gain, f = 90) => {
  k.add(k.modes([[f, 0.07, 1], [f * 1.7, 0.04, 0.4]], 0.4), t, gain);
  k.add(k.noise(0.16, 'lp', 380, 0.7, hit), t, gain * 1.6);
};
export const rustle = (k, t, dur, gain, f, r, grains = 14) => {
  k.add(k.noise(dur, 'bp', f, 0.6, lumpy(r, grains, bell)), t, gain);
  for (let i = 0; i < grains; i++) k.add(k.noise(0.004 + r() * 0.008, 'hp', 3000 + r() * 4000, 0.7, hit), t + r() * dur * 0.9, gain * 0.25 * r());
};
const creak = (k, t, dur, gain, f, r) => {
  // 一連串很短的脈衝（黏住又滑開）通過窄共鳴
  let at = 0; const base = 26 + r() * 14;
  while (at < dur) {
    const p = at / dur;
    k.add(k.modes([[f * (1 + 0.25 * p), 0.008, 1], [f * 2.4, 0.004, 0.4]], 0.03), t + at, gain * bell(p) * (0.5 + r() * 0.5));
    at += 1 / (base + 20 * p + r() * 8);
  }
};

function drawer(k, r, opening) {
  const d = 0.42 + r() * 0.08;
  if (!opening) k.add(k.noise(0.03, 'lp', 900, 0.7, hit), 0, 0.25);
  else click(k, 0, 0.15, 1600);
  k.add(k.noise(d, 'bp', 420, 0.9, lumpy(r, 16)), 0.02, 1.1);
  k.add(k.noise(d, 'bp', 1500, 1.2, lumpy(r, 28)), 0.02, 0.35);
  k.add(k.noise(d, 'lp', 160, 0.7, lumpy(r, 8)), 0.02, 1.6);
  knock(k, d, opening ? 0.3 : 0.75, opening ? 210 : 150);
}

// 每個一次性音效：[長度秒, 目標峰值, 產生函式]
const ONE = {
  drawer_open: [0.75, 0.6, (k, r) => drawer(k, r, true)],
  drawer_close: [0.75, 0.7, (k, r) => drawer(k, r, false)],
  door_open: [0.8, 0.55, (k, r) => { click(k, 0, 0.5, 1900); click(k, 0.05 + r() * 0.02, 0.25, 1300); creak(k, 0.09, 0.45, 0.13, 620, r); k.add(k.noise(0.5, 'lp', 300, 0.7, bell), 0.1, 0.35); }],
  door_close: [0.7, 0.7, (k, r) => { k.add(k.noise(0.28, 'lp', 420, 0.7, p => p * p), 0, 0.4); knock(k, 0.27, 0.9, 120); thud(k, 0.27, 0.5); click(k, 0.3, 0.3, 2100); }],
  switch: [0.2, 0.6, (k, r) => { click(k, 0.002, 0.8, 2300); click(k, 0.028 + r() * 0.008, 1, 3100); k.add(k.modes([[900, 0.012, 0.3], [340, 0.02, 0.25]], 0.1), 0.03); }],
  chair_sit: [1.0, 0.6, (k, r) => { rustle(k, 0, 0.45, 0.35, 900, r); thud(k, 0.14, 0.5, 80); k.add(k.noise(0.6, 'bp', 1100, 1.5, p => Math.min(1, p * 5) * (1 - p) ** 2), 0.16, 0.35); creak(k, 0.3, 0.4, 0.09, 780, r); }],
  chair_roll: [1.1, 0.5, (k, r) => { const d = 0.95; k.add(k.noise(d, 'lp', 240, 0.7, lumpy(r, 9, bell)), 0.02, 2); k.add(k.noise(d, 'bp', 700, 1.4, lumpy(r, 34, bell)), 0.02, 0.5); for (let t = 0.1; t < 0.9; t += 0.09 + r() * 0.07) click(k, t, 0.05 + r() * 0.07, 1400); }],
  bed_sit: [1.3, 0.55, (k, r) => { rustle(k, 0, 0.9, 0.45, 700, r, 10); k.add(k.noise(0.35, 'lp', 260, 0.7, hit), 0.1, 2.2); k.add(k.modes([[65, 0.12, 0.6]], 0.5), 0.1); creak(k, 0.2, 0.5, 0.035, 330, r); rustle(k, 0.6, 0.6, 0.15, 1500, r, 8); }],
  footstep: [0.35, 0.45, (k, r) => { thud(k, 0.005, 0.55, 75 + r() * 25); k.add(k.noise(0.09, 'bp', 1000 + r() * 500, 0.9, hit), 0.02 + r() * 0.015, 0.5); }],
  page_turn: [0.7, 0.45, (k, r) => { k.add(k.noise(0.42, 'bp', 2600, 0.8, lumpy(r, 18, bell)), 0.02, 0.9); rustle(k, 0.12, 0.34, 0.45, 4200, r, 16); k.add(k.noise(0.05, 'bp', 1400, 0.8, hit), 0.47 + r() * 0.04, 0.8); }],
  book_open: [0.6, 0.45, (k, r) => { creak(k, 0, 0.2, 0.05, 1100, r); rustle(k, 0.08, 0.35, 0.5, 2400, r); thud(k, 0.34, 0.14, 140); }],
  book_close: [0.45, 0.6, (k, r) => { rustle(k, 0, 0.14, 0.3, 2600, r, 6); thud(k, 0.13, 0.7, 120); k.add(k.noise(0.07, 'bp', 1600, 0.7, hit), 0.13, 1); }],
  pickup: [0.3, 0.3, (k, r) => { rustle(k, 0, 0.2, 0.7, 1800, r, 6); click(k, 0.02, 0.07, 1500); }],
  putdown_wood: [0.4, 0.6, (k, r) => { knock(k, 0.005, 0.8, 230 + r() * 60); knock(k, 0.07 + r() * 0.02, 0.12, 280); }],
  putdown_soft: [0.4, 0.4, (k, r) => { thud(k, 0.005, 0.35, 110); rustle(k, 0.01, 0.25, 0.5, 900, r, 6); }],
  curtain: [1.4, 0.45, (k, r) => { rustle(k, 0, 1.3, 0.7, 1200, r, 22); k.add(k.noise(1.2, 'lp', 500, 0.7, lumpy(r, 12, bell)), 0.05, 0.6); for (let t = 0.1; t < 1.1; t += 0.11 + r() * 0.09) k.add(k.modes([[2100 + r() * 900, 0.014, 1], [4700, 0.006, 0.4]], 0.05), t, 0.07); }],
  pencil: [0.7, 0.3, (k, r) => { let t = 0.01; for (let i = 0; i < 4; i++) { const d = 0.09 + r() * 0.07; k.add(k.noise(d, 'bp', 3200 + r() * 1400, 1.1, lumpy(r, 14, bell)), t, 0.7 + r() * 0.3); k.add(k.noise(d, 'lp', 700, 0.7, lumpy(r, 8, bell)), t, 0.25); t += d + 0.01 + r() * 0.03; } }],
  alarm: [1.3, 0.35, (k, r) => { for (let b = 0; b < 2; b++) for (let i = 0; i < 9; i++) k.add(k.modes([[2350, 0.05, 1], [3920, 0.03, 0.5], [6100, 0.015, 0.25]], 0.12), 0.01 + b * 0.62 + i * 0.05 + r() * 0.003, 0.8); }],
  keys: [0.6, 0.3, (k, r) => { for (let t = 0.01; t < 0.45; t += 0.03 + r() * 0.06) k.add(k.modes([[3100 + r() * 2600, 0.03, 1], [7200 + r() * 1500, 0.012, 0.4]], 0.12), t, 0.3 + r() * 0.7); }],
  sip: [0.7, 0.3, (k, r) => { k.add(k.noise(0.3, 'bp', 1900, 1.6, lumpy(r, 12, bell)), 0.02, 0.6); k.add(k.modes([[190, 0.05, 1], [330, 0.03, 0.4]], 0.2), 0.42, 0.8); }],
  tear_bit: [0.16, 0.34, (k, r) => { const d = 0.07 + r() * 0.05; k.add(k.noise(d, 'bp', 2100 + r() * 900, 0.7, lumpy(r, 14)), 0.002, 1); k.add(k.noise(d, 'hp', 5200, 0.7, lumpy(r, 20)), 0.004, 0.4); }],
  water_pour: [0.34, 0.26, (k, r) => { k.add(k.noise(0.3, 'bp', 1500 + r() * 900, 0.8, lumpy(r, 9, bell)), 0, 0.35); for (let t = 0; t < 0.26; t += 0.02 + r() * 0.035) { const f = 480 + r() * 1100; k.add(k.modes([[f, 0.022, 1], [f * 1.5, 0.012, 0.3]], 0.08), t, 0.25 + r() * 0.45); } }],
  water_drop: [0.22, 0.24, (k, r) => { const f = 700 + r() * 600; k.add(k.noise(0.03, 'bp', 2600, 0.8, hit), 0, 0.3); k.add(k.modes([[f, 0.03, 1], [f * 1.8, 0.014, 0.3]], 0.12), 0.012, 0.8); k.add(k.modes([[f * 1.25, 0.025, 1]], 0.1), 0.05 + r() * 0.05, 0.3); }],
  paper: [0.8, 0.4, (k, r) => { rustle(k, 0, 0.35, 0.8, 3000, r, 18); rustle(k, 0.3 + r() * 0.08, 0.3, 0.5, 2200, r, 10); }],
  band_snap: [0.32, 0.5, (k, r) => { const f = 190 + r() * 50; k.add(k.modes([[f, 0.07, 1], [f * 2.02, 0.045, 0.6], [f * 3.1, 0.025, 0.35]], 0.3), 0.002, 0.8); k.add(k.noise(0.014, 'hp', 2400, 0.7, hit), 0, 0.8); k.add(k.noise(0.06, 'bp', 700, 0.8, hit), 0.004, 0.5); }],
  tear: [0.5, 0.42, (k, r) => { const d = 0.26 + r() * 0.1; k.add(k.noise(d, 'bp', 2300 + r() * 700, 0.7, lumpy(r, 46, p => Math.min(1, p * 9) * (1 - p * 0.55))), 0.004, 1); k.add(k.noise(d, 'hp', 5200, 0.7, lumpy(r, 70, p => Math.min(1, p * 6) * (1 - p) ** 0.6)), 0.01, 0.4); rustle(k, d * 0.8, 0.16, 0.35, 2600, r, 8); }],
  tissue_pop: [0.4, 0.3, (k, r) => { rustle(k, 0, 0.16, 0.5, 2400, r, 8); k.add(k.modes([[210 + r() * 40, 0.02, 1], [430, 0.012, 0.4]], 0.12), 0.07, 0.5); k.add(k.noise(0.12, 'bp', 1500, 0.8, hit), 0.07, 0.8); }],
  pin: [0.3, 0.45, (k, r) => { k.add(k.noise(0.03, 'bp', 3000, 1, hit), 0.005, 0.5); click(k, 0.04, 0.4, 3600); knock(k, 0.055 + r() * 0.01, 0.35, 320); }],
  block: [0.4, 0.6, (k, r) => { const f = 520 + r() * 260; k.add(k.modes([[f, 0.03, 1], [f * 2.7, 0.014, 0.5], [f * 5.2, 0.006, 0.25]], 0.25), 0.003); click(k, 0.003, 0.3, 1800); if (r() > 0.4) k.add(k.modes([[f * 1.08, 0.02, 0.35]], 0.15), 0.06 + r() * 0.03); }],
  // 撞擊：每種材質自己的共鳴，大小聲由撞擊的力道決定（src/physics.js）
  hit_ceramic: [0.45, 0.6, (k, r) => { const f = 1500 + r() * 500; k.add(k.modes([[f, 0.05, 1], [f * 1.83, 0.035, 0.7], [f * 2.9, 0.02, 0.45], [f * 4.3, 0.01, 0.3]], 0.35), 0.003); click(k, 0.002, 0.35, 3200); knock(k, 0.003, 0.35, 340); }],
  hit_glass: [0.6, 0.55, (k, r) => { const f = 2300 + r() * 600; k.add(k.modes([[f, 0.13, 1], [f * 1.62, 0.09, 0.6], [f * 2.71, 0.05, 0.4], [f * 3.9, 0.03, 0.25]], 0.5), 0.003); click(k, 0.002, 0.3, 4200); knock(k, 0.003, 0.25, 420); }],
  hit_metal: [0.6, 0.5, (k, r) => { const f = 900 + r() * 400; k.add(k.modes([[f, 0.09, 1], [f * 2.32, 0.12, 0.7], [f * 3.87, 0.08, 0.5], [f * 6.1, 0.04, 0.35]], 0.5), 0.003); click(k, 0.002, 0.4, 3600); knock(k, 0.003, 0.3, 300); }],
  hit_wood: [0.35, 0.6, (k, r) => { const f = 300 + r() * 160; k.add(k.modes([[f, 0.035, 1], [f * 2.4, 0.018, 0.6], [f * 4.9, 0.008, 0.3]], 0.25), 0.003); click(k, 0.002, 0.3, 1500); }],
  hit_plastic: [0.3, 0.5, (k, r) => { const f = 620 + r() * 260; k.add(k.modes([[f, 0.018, 1], [f * 1.9, 0.012, 0.8], [f * 3.4, 0.006, 0.5]], 0.18), 0.003); click(k, 0.002, 0.5, 2400); }],
  hit_paper: [0.35, 0.45, (k, r) => { thud(k, 0.003, 0.6, 120 + r() * 40); rustle(k, 0.004, 0.14, 0.45, 2400, r, 8); }],
  hit_soft: [0.4, 0.4, (k, r) => { thud(k, 0.004, 0.8, 75 + r() * 20); rustle(k, 0.01, 0.2, 0.25, 900, r, 6); }],
  hit_keys: [0.5, 0.35, (k, r) => { for (let t = 0.003; t < 0.22; t += 0.02 + r() * 0.05) k.add(k.modes([[3300 + r() * 2600, 0.03, 1], [7400 + r() * 1500, 0.012, 0.4]], 0.12), t, (1 - t * 3.4) * (0.4 + r() * 0.6)); click(k, 0.002, 0.4, 3000); }],
  toss: [0.35, 0.18, (k, r) => { k.add(k.noise(0.3, 'bp', 700 + r() * 300, 0.8, p => Math.sin(Math.PI * p) ** 2), 0.01, 1); }],
  key_click: [0.14, 0.35, (k, r) => { click(k, 0.002, 0.7, 2000 + r() * 700); k.add(k.modes([[240 + r() * 80, 0.012, 0.5]], 0.08), 0.004); click(k, 0.07 + r() * 0.02, 0.25, 2800); }],
  mouse_click: [0.18, 0.35, (k, r) => { click(k, 0.002, 0.8, 3000 + r() * 500); click(k, 0.09 + r() * 0.02, 0.5, 3500 + r() * 500); }],
  tv_on: [0.9, 0.4, (k, r) => { click(k, 0.002, 0.6, 1200); thud(k, 0.04, 0.25, 70); k.add(k.noise(0.3, 'hp', 2500, 0.7, p => Math.exp(-p * 5) * Math.min(1, p * 20)), 0.08, 0.3); k.add(k.tone(0.7, 120, 180, bell), 0.1, 0.1); }],
  tv_off: [0.5, 0.4, (k, r) => { click(k, 0.002, 0.8, 1200); k.add(k.tone(0.25, 420, 60, p => (1 - p) ** 2 * Math.min(1, p * 20)), 0.02, 0.2); k.add(k.noise(0.2, 'hp', 3000, 0.7, p => (1 - p) ** 4), 0.02, 0.2); thud(k, 0.03, 0.12, 80); }],
};
export const SOUND_NAMES = Object.keys(ONE);

function normalize(x, peak) {
  let m = 0;
  for (const v of x) m = Math.max(m, Math.abs(v));
  if (m > 0) for (let i = 0; i < x.length; i++) x[i] *= peak / m;
  return x;
}

export function renderSound(name, sr, seed = 1) {
  const spec = ONE[name];
  if (!spec) return null;
  const [dur, peak, make] = spec, r = rng(seed * 7919 + name.length), k = kit(dur, sr, r);
  make(k, r);
  // 頭尾淡入淡出，避免爆音；同時移除直流偏移
  const out = filter(k.out, sr, 'hp', 35), n = out.length, a = Math.floor(sr * 0.001), z = Math.floor(sr * 0.02);
  for (let i = 0; i < a; i++) out[i] *= i / a;
  for (let i = 0; i < z; i++) out[n - 1 - i] *= i / z;
  return normalize(out, peak);
}
export { normalize };
