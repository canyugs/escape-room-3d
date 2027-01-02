import './style.css';
import { createVeil } from './veil.js';
import * as T from 'three';
import './ray.js';
import { mergeStill } from './merge.js';
import config from './config/room.json';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';
import { $ } from './common.js';
import { KEY, store, createSave } from './save.js';
import { createModes } from './modes.js';
import { createPick } from './pick.js';
import { createAct } from './act.js';
import { createInput } from './input.js';
import { createButtons } from './buttons.js';
import { createHud } from './hud.js';
import { createPosture } from './posture.js';
import { createPhysics, loadEngine } from './physics.js';
import { SPEC } from './physics/materials.js';
import { splitRoom, WEIGHT, NAMES } from './split.js';
import { create as hold } from './interact/hold.js';
import { create as water } from './interact/water.js';
import { create as staples } from './interact/staples.js';
import { create as boxes } from './interact/boxes.js';
import { create as parts } from './interact/parts.js';
import { create as seats } from './interact/seats.js';
import { create as lights } from './interact/lights.js';
import { create as sky } from './interact/sky.js';
import { create as calendar } from './interact/calendar.js';
import { create as pickupT } from './interact/pickup.js';
import { create as screens } from './interact/screens.js';
import { create as books } from './interact/books.js';
import { create as draw } from './interact/draw.js';
import { create as inspect } from './interact/inspect.js';
import { create as tissues } from './interact/tissues.js';
import { create as movable, HEAVY } from './interact/movable.js';
import { create as scraps } from './interact/scraps.js';
import { create as toss } from './interact/toss.js';
import { create as band } from './interact/band.js';
import { create as gun } from './interact/gun.js';
import { create as darts } from './interact/darts.js'; import { create as tally } from './interact/tally.js';
const Q = new URLSearchParams(location.search), touch = matchMedia('(pointer: coarse)').matches;
const files = import.meta.glob('./modules/*/index.js'), modules = {}; await Promise.all(Object.entries(files).map(async ([p, f]) => { modules[p.split('/')[2]] = await f(); })); const boot = window.roomLoad; boot.code();   // 沒下載到就停在讀取條，由 boot.js 顯示「重試」
const quality = store.get(KEY + '-q') || (touch ? 'low' : 'high'), world = (await Promise.all([createWorld($('#stage'), config, quality), loadEngine()]))[0], { camera, renderer } = world, audio = modules.audio?.createAudio?.(); audio?.setMuted(store.get(KEY + '-mute') === '1');
const names = { phone: '手機', water_cup: '水杯', magazine: '雜誌', paper_ball: '紙團', mug: '馬克杯', pencil: '鉛筆', pen_cup: '筆筒', scissors: '剪刀', tape_roll: '膠帶', chopstick_gun: '筷子槍', notebook: '筆記本', key_ring: '鑰匙圈', rubber_band: '橡皮筋', alarm_clock: '鬧鐘', headphones: '耳機', tissue_box: '面紙盒', tissue: '面紙', waste_bin: '垃圾桶', slippers: '拖鞋', cushion: '抱枕', photo_frame: '相框', wood_block: '積木', bowling_ball: '保齡球', remote: '遙控器', book: '書', plant: '盆栽' };
const regs = new Map(), toast = m => { const t = $('#toast'); if (!m) return t.classList.remove('on'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2200); };
// What the player would think at the moment: what is missing, or why it cannot be done. Thinking the same again only keeps it there longer
const think = m => { const t = $('#think'); if (!t.matches('.on') || t.textContent !== m) t.textContent = m; t.classList.add('on'); clearTimeout(think.t); think.t = setTimeout(() => t.classList.remove('on'), 2600); }; let amb = null;
const player = createPlayer(world, () => audio?.play('footstep', { volume: .35 }));
const ctx = { world, config, coarse: touch, game: { mode: null, target: null, started: false, fresh: false } /* 現在的情況：在哪個畫面、指著什麼、進房間了沒、還沒走過 */, modules, audio, player, names, ui: { toast, think }, register(o, api) { if (o) { regs.set(o, api); o.userData.pick = true; } }, unregister: o => regs.delete(o), sound: (n, o, volume = .8) => audio?.play(n, { volume, position: o?.getWorldPosition?.(new T.Vector3()) }), ambience() { amb?.stop(); amb = audio?.loop(world.L.night >= .5 ? 'room_night' : 'room_day', { volume: .35 }); },
  viewFrom(pos, to, up) { const o = new T.PerspectiveCamera(); if (up) o.up.copy(up); o.position.copy(pos); o.lookAt(to); return { pos: pos.clone(), quat: o.quaternion.clone() }; } }, { game } = ctx;
Object.assign(SPEC, WEIGHT);
Object.assign(names, NAMES);
const split = splitRoom(world), I = ctx.interact = {}, saves = createSave(ctx);
createModes(ctx);
const eyes = createPick(ctx, regs), { act, say } = createAct(ctx, regs, eyes);
ctx.physics = await createPhysics(ctx);
I.hold = hold(ctx, regs);
I.parts = parts(ctx);
I.seats = seats(ctx);
I.lights = lights(ctx);
I.sky = sky(ctx);
I.calendar = calendar(ctx);
I.physics = ctx.physics;
I.pickup = ctx.pickup = pickupT(ctx);
world.scene.updateMatrixWorld(true);
for (const c of config.objects) { const o = world.props[c.name]; if (c.solid) player.boxes.push(Object.assign(new T.Box3().setFromObject(o), { of: o })); if (c.loose) I.pickup.add(o); }
for (const [n, o] of Object.entries(world.props)) if (/^wood_block/.test(n)) I.pickup.add(o);
for (const n of new Set([...split, ...HEAVY])) if (world.props[n]) I.pickup.add(world.props[n]);
// 窗前的地上：有人把幾本書和積木一堆一堆立著，排成三角形，尖的一頭朝向房間
function layRack() {
  const { apex, gap, rows } = config.rack, b = new T.Box3(), v = new T.Vector3();
  rows.forEach((row, r) => row.forEach((pile, k) => {
    let y = apex[1];
    for (const [n, yaw, stand] of pile) {
      const o = world.props[n];
      if (!o) continue;
      o.position.set(0, 0, 0);
      o.rotation.set(0, yaw * Math.PI / 180, (stand || 0) * Math.PI / 180, 'YXZ');
      o.updateMatrixWorld(true);
      b.setFromObject(o, true).getCenter(v);
      o.position.set(apex[0] + (k - r / 2) * gap[0] - v.x, y - b.min.y, apex[2] - r * gap[1] - v.z);
      y += b.max.y - b.min.y;
      o.updateMatrixWorld(true);
      I.pickup.rehome(o);
    }
  }));
}
await boot.step('build');
I.books = books(ctx);
layRack();
I.screens = screens(ctx);
I.draw = draw(ctx);
I.inspect = inspect(ctx);
I.tissues = tissues(ctx);
I.scraps = scraps(ctx);
I.movable = movable(ctx);
I.toss = toss(ctx);
I.band = band(ctx);
I.darts = darts(ctx);
I.tally = tally(ctx);
I.gun = gun(ctx);
I.staples = staples(ctx);
I.boxes = boxes(ctx);
ctx.physics.build(I.pickup.items);
I.water = water(ctx);
I.movable.weigh();
I.darts.weigh();
ctx.posture = createPosture(ctx);
mergeStill(world.scene);
world.scene.traverse(o => { if (/^(floor|ceiling|wall_(door|left|right|window)|still_wall_paint)$/.test(o.name)) o.renderOrder = .5; });   // the shell of the room last: most of it is behind something, and what is hidden costs nothing
const saved = saves.read();
// 第一次來又是晚上：檯燈先亮著，才看得到書桌。index.html 選墊底的圖時已經決定好，這裡照著做，圖和房間才會一樣。壞掉的存檔不算第一次
const welcome = store.get(KEY) === null && $('#help').dataset.lit === 'lamp', fresh = lamp => ({ ...initial, lights: { ...initial.lights, lamp } });
const only = new URLSearchParams(location.search).has('settle'); if (!only) world.prime(saved ? saved.s.lights : { lamp: welcome }); await boot.step('settle');   // 顯示卡的程式在背景編，同時讓東西放穩
// 剛擺好的東西要放穩，得算三秒份的物理。打包時已經用同一套程式算過（settle.js），直接擺上去；沒有這份結果，或跟現在的東西對不起來，就照樣現場算
const settled = (() => { try { const l = JSON.parse(document.getElementById('settled').textContent), has = new Set(l.map(e => e[0])), now = I.pickup.getState(); return l.length === now.length && has.size === l.length && now.every(e => has.has(e[0])) ? l : null; } catch { return null; } })();
if (settled) I.pickup.setState(settled); else { I.pickup.settleAll(true); ctx.physics.relax(); }
world.scene.updateMatrixWorld(true);
I.movable.mark();
const initial = saves.snap();
if (settled) initial.pickup = settled;
if (only) { window.settling = { I, T, physics: ctx.physics, used: !!settled, list: initial.pickup, enter() { saves.restore(initial); ctx.physics.update(.001); } }; await new Promise(() => {}); }   // settle.js 只要到這裡，還沒用到顯示卡
await boot.step('restore'); saves.open(saved, fresh(welcome)); saves.begin();
const reset = () => { ctx.leave(); player.reset(); saves.restore(fresh(window.roomClock.name() === 'night')); /* 還原就是重新來過，跟第一次來一樣看現在的天色 */ player.jump(); ctx.physics.update(.001); saves.now(); if (game.started) ctx.ambience(); else veil.redo(); toast('房間已回到原來的樣子。'); };
const hands = createInput(ctx, eyes, act); createButtons(ctx, act, hands, { quality, flush: saves.flush, reset });
// 進房間之後，趁空檔一樣一樣先編譯近看用的著色器，第一次拿起東西才不會停頓
const idle = () => new Promise(r => (window.requestIdleCallback || setTimeout)(r, window.requestIdleCallback ? { timeout: 800 } : 60)), warm = async () => {
  // Things that only appear later: each module hands over one mesh of every kind it can make. They are kept, as a shader goes away with the last material that uses it
  const near = [...I.pickup.items]; for (const m of Object.values(I)) { await idle(); const s = m?.samples?.(); if (s?.room) world.spares.add(...s.room); if (s?.close) near.push(...world.closeup.keep(s.close)); } ctx.sampled = true;
  await world.warmLights(idle).catch(() => {}); ctx.lightsWarmed = true; // first, as a lamp switched on unprepared freezes the picture the longest
  for (const o of near) { await idle(); await world.closeup.warm([o]).catch(() => {}); } await idle(); world.closeup.warmPasses(); await world.check(idle); await I.tissues.ready(idle); ctx.warmed = true;
};
$('#enter').onclick = () => { game.started = true; $('#help').close(); audio?.unlock(); if (!amb) { setTimeout(warm, 1200); ctx.ambience(); I.screens?.sync(); } $('#enter').ariaLabel = $('#enter').title = '回到房間'; if (!game.mode) hands.lock(); };
game.fresh = !touch && !store.get(KEY + '-walked') && (!saved?.at || Math.hypot(saved.at[0] - player.start[0], saved.at[1] - player.start[1]) < .01);
const hud = createHud(ctx, regs, eyes, say);
const stats = { fps: 0, time: 0 }; let last = performance.now(), n = 0, acc = 0, tick = 0; // 載入很忙時，瀏覽器給第一格的時間會比 last 還早好幾秒；時間不能倒退，不然飄著的面紙會停在半空等它補回來
const veil = createVeil(world, $('#help')), step = now => {
  const gone = Math.max(0, now - last) / 1000, dt = Math.min(.05, gone);
  acc += gone;
  last = now;
  stats.time += dt;
  if (++n === 30) { stats.fps = 30 / acc; n = acc = 0; }
  player.update(dt);
  camera.updateMatrixWorld();
  camera.getWorldDirection(eyes.fwd);
  for (const a of Object.values(I)) a?.update?.(dt, eyes.fwd);
  if (tick++ % 4 === 0) { hud(); if (tick % 12 === 1) audio?.setListener(camera.position, eyes.fwd); }
  { const k = I.pickup.power; if (k !== step.k) { step.k = k; $('#cross').style.setProperty('--p', k ?? 0); document.body.classList.toggle('charge', k !== null); } }
  veil.render(dt);
  stats.triangles = renderer.info.render.triangles;
  stats.calls = renderer.info.render.calls;
};
ctx.ui.icons(); await boot.step('draw'); veil.redo(); step(performance.now()); await boot.paint(); renderer.setAnimationLoop(step);   // 第一格真的畫出來了，才算可以進房間
 document.body.classList.toggle('touch', touch);
 const measure = Q.has('measure') && (await import('./measure.js')).measure; boot.ready(); if (measure) measure({ ctx, step, reset, hands, quality, enter: () => $('#enter').click() });   // ?measure: how fast this device is. Nobody else downloads it
 if (Q.has('debug')) window.room = { clock: window.roomClock, settled: !!settled, ctx, world, player, I, stats, act, pick: eyes.pick, front: eyes.front, regs, reset, flush: saves.flush, hud, T, get mode() { return game.mode; }, get target() { return game.target; } };
