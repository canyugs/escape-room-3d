// 房間音效。瀏覽器規定要在使用者手勢（點擊、按鍵、觸控）裡呼叫 unlock() 之後才會出聲。
import { renderSound, SOUND_NAMES } from './sounds.js';
import { renderLoop, loopSpec, LOOP_NAMES } from './loops.js';

export { SOUND_NAMES, LOOP_NAMES };

const VARIANTS = 4;
const xyz = v => Array.isArray(v) ? v : [v.x, v.y, v.z];
const clamp01 = v => Math.max(0, Math.min(1, Number.isFinite(+v) ? +v : 1));

// 軟限幅：0.8 以下完全不動，超過才平滑壓住，最大不超過 0.98
function limiterCurve() {
  const n = 4097, c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1) * 2 - 1, a = Math.abs(x);
    c[i] = Math.sign(x) * (a <= 0.8 ? a : 0.8 + 0.18 * Math.tanh((a - 0.8) / 0.18));
  }
  return c;
}

export function createAudio(options = {}) {
  let ctx = null, master = null, muted = false, volume = 1;
  const buffers = new Map(), last = new Map(), loops = new Set();
  let listener = { pos: [0, 1.6, 0], dir: [0, 0, -1] };

  // Sounds are made in a worker, one at a time: first what is being waited for, then the rest of those that must start at once when they are played
  const queue = []; let worker = null, busy = null, made = 0;
  const id = (name, seed) => `${name}:${seed}`;
  function keep(key, data) {
    const b = ctx.createBuffer(1, data.length, ctx.sampleRate);
    b.getChannelData(0).set(data);
    buffers.set(key, b);
    return b;
  }
  function next() {
    if (busy) return;
    while (queue.length && buffers.has(id(...queue[0].job))) queue.shift().then?.();
    if (!(busy = queue.shift() || null)) return;
    const [name, seed, loop] = busy.job;
    worker.postMessage([name, ctx.sampleRate, seed, loop]);
  }
  // Fetched with the rest of the page, long before anyone may hear a sound
  function hire() {
    if (options.context || worker || !globalThis.Worker) return;
    try { worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); } catch { return; }
    worker.onmessage = ({ data }) => { const { job, then } = busy, key = id(...job); busy = null; if (!buffers.has(key)) { made++; keep(key, data); } then?.(); next(); };
    // No worker after all: whoever waits gets the sound made here, as before
    worker.onerror = () => { const l = [busy, ...queue]; worker = busy = null; queue.length = 0; for (const q of l) q?.then?.(); };
  }
  function prepare() {
    hire(); if (!worker) return;
    for (let seed = 1; seed <= VARIANTS; seed++) for (const name of SOUND_NAMES) queue.push({ job: [name, seed, false] });
    for (const name of ['drawer_slide', 'door_swing']) queue.unshift({ job: [name, 1, true] });
    next();
  }

  function setup() {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!options.context && !AC) return false;
    ctx = options.context || new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : volume;
    const lim = ctx.createWaveShaper();
    lim.curve = limiterCurve();
    master.connect(lim).connect(ctx.destination);
    applyListener();
    prepare();
    return true;
  }
  function applyListener() {
    if (!ctx) return;
    const l = ctx.listener, [x, y, z] = listener.pos, [dx, dy, dz] = listener.dir;
    if (l.positionX) {
      l.positionX.value = x; l.positionY.value = y; l.positionZ.value = z;
      l.forwardX.value = dx; l.forwardY.value = dy; l.forwardZ.value = dz;
      l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    } else { l.setPosition(x, y, z); l.setOrientation(dx, dy, dz, 0, 1, 0); }
  }
  function output(position) {
    if (!position) return master;
    const p = ctx.createPanner(), [x, y, z] = xyz(position);
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1; p.rolloffFactor = 1; p.maxDistance = 20;
    if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z);
    p.connect(master);
    return p;
  }
  function buffer(name, seed, make) {
    const key = id(name, seed);
    return buffers.get(key) || keep(key, make(name, ctx.sampleRate, seed));
  }
  function source(buf, gainValue, position) {
    const src = ctx.createBufferSource(), gain = ctx.createGain(), out = output(position);
    src.buffer = buf; gain.gain.value = gainValue;
    src.connect(gain).connect(out);
    src.onended = () => { gain.disconnect(); if (out !== master) out.disconnect(); };
    return { src, gain };
  }
  function startLoop(h) {
    if (!ctx || h.node || h.stopped) return;
    if (worker && !buffers.has(id(h.name, 1))) { queue.unshift({ job: [h.name, 1, true], then: () => startLoop(h) }); next(); return; }
    h.node = source(buffer(h.name, 1, renderLoop), 0, h.position);
    h.node.src.loop = true;
    const g = h.node.gain.gain, t = ctx.currentTime;
    g.setValueAtTime(0, t); g.linearRampToValueAtTime(h.volume, t + h.fade);
    h.node.src.start();
  }

  hire();
  return {
    // 在使用者手勢的事件處理函式裡呼叫；重複呼叫沒關係
    unlock() {
      if (!ctx && !setup()) return Promise.resolve(false);
      loops.forEach(startLoop);
      const done = () => ctx.state === 'running';
      return ctx.state === 'suspended' && !options.context ? ctx.resume().then(done, () => false) : Promise.resolve(true);
    },
    // 回傳 true 表示有播放
    play(name, { volume: v = 1, position, rate } = {}) {
      if (!ctx || muted || !SOUND_NAMES.includes(name)) return false;
      let i = Math.floor(Math.random() * VARIANTS);
      if (i === last.get(name)) i = (i + 1) % VARIANTS;
      if (!buffers.has(id(name, i + 1))) for (let k = 1; k < VARIANTS; k++) { const j = (i + k) % VARIANTS; if (j !== last.get(name) && buffers.has(id(name, j + 1))) { i = j; break; } }   // rather one that is ready
      last.set(name, i);
      const { src } = source(buffer(name, i + 1, renderSound), clamp01(v) * (0.85 + Math.random() * 0.15), position);
      src.playbackRate.value = rate || 0.96 + Math.random() * 0.08;
      src.start();
      return true;
    },
    // 同一個名稱可以開多個；unlock() 之前呼叫的循環會在 unlock() 時開始
    loop(name, { volume: v = 1, position, fade = 0.6 } = {}) {
      if (!loopSpec(name)) return { stop() {}, setVolume() {} };
      const h = { name, volume: clamp01(v), position, fade, node: null, stopped: false };
      loops.add(h);
      startLoop(h);
      return {
        stop() {
          if (h.stopped) return;
          h.stopped = true; loops.delete(h);
          if (!h.node) return;
          const g = h.node.gain.gain, t = ctx.currentTime;
          g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + h.fade);
          h.node.src.stop(t + h.fade + 0.02);
        },
        setVolume(next) {
          h.volume = clamp01(next);
          if (h.node && !h.stopped) { const g = h.node.gain.gain; g.cancelScheduledValues(ctx.currentTime); g.setTargetAtTime(h.volume, ctx.currentTime, 0.08); }
        },
      };
    },
    setListener(pos, dir) {
      listener = { pos: xyz(pos), dir: dir ? xyz(dir) : listener.dir };
      applyListener();
    },
    setMuted(b) { muted = !!b; if (master) master.gain.value = muted ? 0 : volume; },
    isMuted: () => muted,
    setVolume(v) { volume = clamp01(v); if (master && !muted) master.gain.value = volume; },
    getVolume: () => volume,
    get made() { return { ready: buffers.size, here: buffers.size - made, left: queue.length + (busy ? 1 : 0) }; },
    dispose() {
      loops.forEach(h => { h.stopped = true; h.node?.src.stop(); });
      loops.clear(); buffers.clear(); queue.length = 0; busy = null; worker?.terminate(); worker = null;
      if (ctx && !options.context) ctx.close();
      ctx = master = null;
    },
  };
}
