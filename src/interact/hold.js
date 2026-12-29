// 按住拖曳：按著一樣東西移動，就是用手抓著它走；沒怎麼動就放開，仍然是原本的點一下（手機按久了是推一把）。
// 只管「手在哪裡、什麼時候抓、什麼時候放」；東西怎麼跟著手動由它自己的 api.grab(o, point) 決定。介面寫在 MODULES.md
import { Raycaster, Vector2, Vector3 as V } from 'three';
const FAR = 9, FAR_LOCK = 12, WAIT = .28, WALK = .05, LOOK = .0021, EDGE = .75, OWE = .1, MOST = 1, NEAR = .002;   // 移動幾個像素才算拖（滑鼠鎖定時手比較容易抖）；按著一會兒之後人走開多遠也算；鎖定時手離畫面中央最遠到哪裡；畫面卡住欠了超過 OWE 秒才補，最多補 MOST 秒，離手指的地方不到 NEAR 公尺就算到了
export function create(ctx, regs) {
  const { camera } = ctx.world, ray = new Raycaster(), hand = new Vector2(), from = new V(), cross = document.querySelector('#cross'), side = v => Math.max(-EDGE, Math.min(EDGE, v)); let h = null;   // rest：手已經放開，還要補幾秒。 h：這一次按住。on：grab 給的東西；asked：問過了；over：手指還按著，但已經沒抓著，到放開為止都不算轉頭
  const show = () => { cross.style.translate = h?.lock && h.on ? hand.x * innerWidth / 2 + 'px ' + -hand.y * innerHeight / 2 + 'px' : ''; };
  const start = () => { h.asked = true; h.on = regs.get(h.o)?.grab?.(h.o, h.point) || null; if (h.on) ctx.interact.pickup.cancel(); show(); };
  const loose = () => { const g = h.on; h.on = null; h.over = true; g.end(); show(); ctx.save(); };
  // 畫面卡住時，一格最多只算 0.05 秒，東西走得比手慢。欠下的時間記著：放手時還欠，就讓東西照手最後指的地方走完再放下，不然會停在半路、像沒拖過一樣
  const owe = dt => { const t = performance.now(); h.owed = Math.max(0, h.owed + (t - h.at) / 1000 - dt); h.at = t; };
  const api = { get on() { return !!h?.on; }, get o() { return h?.on ? h.o : null; },
    // id：哪一根手指或滑鼠；'lock'（滑鼠鎖定）和 'key'（E 鍵）的手從畫面中央開始。x、y 是畫面座標 -1..1
    // hit：手指底下最前面那樣東西 [物件, 距離, 位置]。小東西放寬了範圍才選得到，所以點的是 o，拖的可能是它旁邊真正碰到的抽屜
    press(id, o, point, x = 0, y = 0, hit = []) { if (h?.rest) api.drop(); const tap = o; if (!regs.get(o)?.grab && hit[1] <= (regs.get(hit[0])?.reach || 2.4)) [o, , point] = hit; if (h || !point || !regs.get(o)?.grab) return false; h = { id, o, tap, point: point.clone(), lock: typeof id === 'string', on: null, asked: false, over: false, t: 0, dx: 0, dy: 0, owed: 0, at: performance.now(), rest: 0 }; hand.set(x, y); from.copy(camera.position); return true; },
    // 手移動了 dx、dy 像素，現在在 x、y。回傳 true 表示這次移動歸手用，不要拿去轉頭
    move(id, dx, dy, x, y) {
      if (!h || h.rest || (h.lock ? id !== 'lock' : id !== h.id)) return false; h.dx += dx; h.dy += dy; if (!h.asked && Math.hypot(h.dx, h.dy) > (h.lock ? FAR_LOCK : FAR)) start(); if (h.asked && !h.on) return h.over;
      if (!h.lock) hand.set(x, y);
      else if (h.on) { const k = LOOK / Math.tan(camera.fov * Math.PI / 360), X = hand.x + dx * k / camera.aspect, Y = hand.y - dy * k; hand.set(side(X), side(Y)); ctx.player.look((X - hand.x) * camera.aspect / k * LOOK, (hand.y - Y) / k * LOOK); show(); }   // 滑鼠鎖定時頭不動、手動；手伸到畫面邊上了才跟著轉頭
      return true; },
    // 放開。true：剛才在拖；一樣東西：只是點了它；null：這次按住跟這裡無關
    release(id) { if (!h || h.rest || id !== h.id) return null; const { tap, asked, lock } = h; if (h.on) { owe(0); if (h.owed > OWE && h.on.left !== undefined) { h.rest = Math.min(h.owed, MOST); ray.setFromCamera(hand, camera); return true; } loose(); } const { over } = h; h = null; return over ? true : !asked || lock ? tap : null; },
    drop() { if (h?.on) loose(); h = null; },
    update(dt) { if (!h) return; if (h.rest) { if (!regs.has(h.o) || ctx.interact.pickup.held || h.on.move(ray.ray, dt) === false || h.on.left < NEAR || (h.rest -= dt) <= 0) api.drop(); return; } owe(dt); h.t += dt; if (!h.asked && h.t > WAIT && camera.position.distanceTo(from) > WALK) start(); if (!h.on) return; if (!regs.has(h.o) || ctx.interact.pickup.held) return loose(); ray.setFromCamera(hand, camera); if (h.on.move(ray.ray, dt) === false) loose(); },
    getState: () => undefined, setState() { api.drop(); } }; return api;
}
