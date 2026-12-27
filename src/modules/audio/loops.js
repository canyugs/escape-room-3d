// 循環音。先合成「長度 + 重疊段」的底噪，再把尾巴交叉淡化進開頭，接縫處就是連續的。
// 零星事件（鳥叫、蟲鳴、音符）用 wrap 方式放置，超出尾端的部分會繞回開頭。
import { rng, SOUND_NAMES, kit, bell, lumpy, rustle, normalize } from './sounds.js';

const FADE = 1.0;
function bed(len, sr, r, layers) {
  const k = kit(len + FADE, sr, r);
  for (const [type, f, q, gain, wobble = 0] of layers) {
    const env = wobble ? lumpy(r, Math.round(len * wobble), () => 1) : () => 1;
    k.add(k.noise(len + FADE, type, f, q, env), 0, gain);
  }
  const n = Math.round(len * sr), f = Math.round(FADE * sr), out = k.out.slice(0, n);
  for (let i = 0; i < f; i++) { const p = i / f * Math.PI / 2; out[i] = k.out[i] * Math.sin(p) + k.out[n + i] * Math.cos(p); }
  return out;
}
// 整數個週期的正弦，接縫不會斷
function hum(out, sr, f, amp, trem = 0) {
  const len = out.length / sr, ff = Math.round(f * len) / len, t2 = Math.round(0.7 * len) / len;
  for (let i = 0; i < out.length; i++) out[i] += amp * Math.sin(2 * Math.PI * ff * i / sr) * (1 + trem * Math.sin(2 * Math.PI * t2 * i / sr));
}
function events(out, sr, r, fn) {
  const len = out.length / sr, k = kit(len, sr, r);
  fn(k, len);
  for (let i = 0; i < out.length; i++) out[i] += k.out[i];
}
const note = (k, t, f, dur, gain) => {
  const env = p => Math.min(1, p * 30) * Math.exp(-p * 3.5) * Math.min(1, (1 - p) * 10);
  k.add(k.tone(dur, f, f, env), t, gain, true);
  k.add(k.tone(dur, f * 2, f * 2, env), t, gain * 0.18, true);
};

const CHANNELS = [
  // 1 輕音樂
  (sr, r) => { const out = bed(16, sr, r, [['lp', 300, 0.7, 0.004]]); events(out, sr, r, k => {
    const scale = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3], bass = [130.8, 110, 87.3, 98];
    for (let b = 0; b < 32; b++) { if (r() > 0.2) note(k, b * 0.5, scale[Math.floor(r() * scale.length)], 0.9, 0.1); if (b % 8 === 0) note(k, b * 0.5, bass[b / 8], 3.6, 0.16); }
  }); return out; },
  // 2 大自然：溪水與鳥
  (sr, r) => { const out = bed(14, sr, r, [['bp', 700, 0.6, 0.12, 5], ['bp', 2400, 1, 0.05, 9], ['lp', 250, 0.7, 0.1]]); events(out, sr, r, k => {
    for (let i = 0; i < 9; i++) { let t = r() * 14; const f = 2600 + r() * 1500; for (let j = 0; j < 2 + r() * 4; j++, t += 0.13) k.add(k.tone(0.08, f * (1 + r() * 0.15), f * (0.85 + r() * 0.3), bell), t, 0.05, true); }
  }); return out; },
  // 3 談話節目：聽不出內容的人聲
  (sr, r) => { const out = bed(15, sr, r, [['lp', 200, 0.7, 0.01]]); events(out, sr, r, (k, len) => {
    let t = 0.1;
    while (t < len - 0.3) {
      const pitch = (t % 7 < 3.6) ? 125 : 205;
      for (let s = 0; s < 4 + r() * 8 && t < len - 0.2; s++) {
        const d = 0.09 + r() * 0.12, f0 = pitch * (0.9 + r() * 0.25), F1 = 350 + r() * 450, F2 = 1000 + r() * 1300;
        for (let h = 1; h * f0 < 3200; h++) { const f = h * f0, a = (Math.exp(-(((f - F1) / 160) ** 2)) + 0.6 * Math.exp(-(((f - F2) / 250) ** 2)) + 0.04) / h ** 0.3; k.add(k.tone(d, f, f * 0.95, bell), t, a * 0.05); }
        t += d * 0.95;
      }
      t += 0.2 + r() * 0.35;
    }
  }); return out; },
  // 4 料理節目：鍋子滋滋聲與切菜
  (sr, r) => { const out = bed(12, sr, r, [['hp', 3500, 0.7, 0.05, 11], ['bp', 1200, 0.8, 0.025, 6]]); events(out, sr, r, k => {
    for (let i = 0; i < 130; i++) k.add(k.noise(0.006, 'hp', 4000 + r() * 3000, 0.7, p => Math.exp(-p * 5)), r() * 12, 0.05 + r() * 0.12, true);
    for (let t = 3; t < 6; t += 0.28) k.add(k.modes([[260, 0.02, 1], [900, 0.008, 0.5]], 0.12), t, 0.18, true);
  }); return out; },
  // 5 球賽：觀眾聲
  (sr, r) => { const out = bed(13, sr, r, [['bp', 500, 0.7, 0.14, 2], ['bp', 1400, 0.9, 0.08, 3], ['lp', 200, 0.7, 0.1]]); events(out, sr, r, k => {
    k.add(k.noise(3.2, 'bp', 1000, 0.8, p => bell(p) ** 2), 5, 0.22, true);
    for (let t = 9; t < 12; t += 0.45) rustle(k, t, 0.06, 0.12, 1800, r, 3);
  }); return out; },
  // 6 沒有訊號：雪花雜訊
  (sr, r) => bed(8, sr, r, [['hp', 900, 0.7, 0.09, 13], ['lp', 3000, 0.7, 0.05]]),
];

const LOOPS = {
  room_day: [0.12, (sr, r) => { const out = bed(18, sr, r, [['lp', 180, 0.7, 0.2, 0.4], ['bp', 900, 0.5, 0.012, 0.5], ['hp', 5000, 0.7, 0.003]]); events(out, sr, r, k => {
    for (const at of [2.5, 7.8, 8.6, 14.2]) { let t = at; const f = 3000 + r() * 900; for (let j = 0; j < 3; j++, t += 0.14) k.add(k.tone(0.09, f, f * (1.1 + r() * 0.15), bell), t, 0.014, true); }
    for (let t = 0; t < 18; t += 1) k.add(k.modes([[t % 2 ? 1900 : 2300, 0.006, 1]], 0.03), t + 0.25, 0.01, true);  // 時鐘滴答
  }); return out; }],
  room_night: [0.11, (sr, r) => { const out = bed(16, sr, r, [['lp', 140, 0.7, 0.18, 0.3], ['hp', 6000, 0.7, 0.002]]); events(out, sr, r, k => {
    for (let t = 0.3; t < 16; t += 0.8 + r() * 0.5) for (let j = 0; j < 4; j++) k.add(k.tone(0.028, 4300, 4250, bell), t + j * 0.042, 0.012, true);
    for (let t = 0; t < 16; t += 1) k.add(k.modes([[t % 2 ? 1900 : 2300, 0.006, 1]], 0.03), t + 0.25, 0.014, true);
  }); return out; }],
  computer_fan: [0.14, (sr, r) => { const out = bed(8, sr, r, [['lp', 500, 0.7, 0.2, 0.6], ['bp', 1800, 0.8, 0.025]]); hum(out, sr, 118, 0.016, 0.15); hum(out, sr, 236, 0.008); return out; }],
  // 拖動抽屜和門：音量由 src/interact/parts.js 依速度決定。聲音短，第一次拖的時候才不會頓一下
  drawer_slide: [0.3, (sr, r) => bed(2, sr, r, [['bp', 420, 0.9, 0.5, 14], ['bp', 1500, 1.2, 0.16, 24], ['lp', 160, 0.7, 0.7, 8]])],
  door_swing: [0.12, (sr, r) => bed(2, sr, r, [['lp', 300, 0.7, 0.4, 5], ['bp', 640, 7, 0.35, 17], ['bp', 1180, 9, 0.1, 21]])],
};

export const LOOP_NAMES = [...Object.keys(LOOPS), ...CHANNELS.map((_, i) => `tv_channel_${i + 1}`)];
export const ALL_NAMES = [...SOUND_NAMES, ...LOOP_NAMES];

// 回傳 { peak, make(sr, r) }；tv_channel_n 超過現有數量時會循環使用
export function loopSpec(name) {
  if (LOOPS[name]) return { peak: LOOPS[name][0], make: LOOPS[name][1] };
  const m = /^tv_channel_([1-9]\d*)$/.exec(name);
  return m ? { peak: 0.3, make: CHANNELS[(m[1] - 1) % CHANNELS.length] } : null;
}

export function renderLoop(name, sr, seed = 1) {
  const spec = loopSpec(name);
  return spec ? normalize(spec.make(sr, rng(seed * 104729 + name.length + name.charCodeAt(name.length - 1))), spec.peak) : null;
}
