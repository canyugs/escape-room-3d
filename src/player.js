// 玩家：走路、蹲著走、碰撞、坐和躺、鏡頭飛到定點。能不能坐、鑽不鑽得過由 posture.js 判斷。
import { Vector3 as V, Euler, Quaternion, MathUtils } from 'three';
export function createPlayer(world, onStep) {
  const { camera } = world, R = .2, EYE = 1.6, SIT = .72, room = { x: 1.79, z: 2.19 }, START = [.1, 1.25, .35], boxes = [], keys = new Set(), joy = { x: 0, y: 0 }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const p = { start: START, pos: new V(START[0], EYE, START[1]), yaw: START[2], pitch: -.12, seat: null, view: null, low: false, care: 0, sway: true, boxes, keys, joy, fits: () => false, eye: () => .85 }; let walk = 0, cur = null; const ease = { yaw: 0, pitch: 0 }, go = { x: 0, z: 0 }; // care：端著一疊東西時，起步和停下每秒最多快多少、慢多少；0 是馬上走、馬上停。go：現在走多快。sway：走路時鏡頭要不要上下晃，只管畫面，不影響速度和腳步聲
  // 最近的一點：家具是正正的方塊；椅子會轉，用轉過的方塊算
  const near = (b, x, z) => { const t = b.turn; if (!t) return [MathUtils.clamp(x, b.min.x, b.max.x), MathUtils.clamp(z, b.min.z, b.max.z)]; const c = Math.cos(t.yaw), n = Math.sin(t.yaw), dx = x - t.x, dz = z - t.z, u = MathUtils.clamp(dx * c - dz * n, -t.w, t.w), v = MathUtils.clamp(dx * n + dz * c, -t.d, t.d); return [t.x + u * c + v * n, t.z - u * n + v * c]; }, gap = (b, x, z) => { const [a, c] = near(b, x, z); return Math.hypot(x - a, z - c); };
  const free = (x, z) => Math.abs(x) <= room.x - R && Math.abs(z) <= room.z - R && (!boxes.some(b => gap(b, x, z) < R) || p.low && p.fits(x, z));
  // 找最近的空位；四面被圍住的小角落不算。back 是原本站的地方，差不多近時優先回那一側
  const open = (from, back) => { const nx = 63, nz = 79, ok = new Uint8Array(nx * nz), X = i => -1.55 + i * .05, Z = k => -1.95 + k * .05; for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) ok[i * nz + k] = free(X(i), Z(k)) ? 1 : 0; let best = null, d = 99; for (let s = 0; s < ok.length; s++) { if (ok[s] !== 1) continue; const all = [s]; ok[s] = 2; for (let j = 0; j < all.length; j++) { const c = all[j], i = c / nz | 0, k = c % nz; for (const [a, b] of [[i + 1, k], [i - 1, k], [i, k + 1], [i, k - 1]]) if (a >= 0 && a < nx && b >= 0 && b < nz && ok[a * nz + b] === 1) { ok[a * nz + b] = 2; all.push(a * nz + b); } } if (all.length < 40 && best) continue; for (const c of all) { const x = X(c / nz | 0), z = Z(c % nz), q = Math.hypot(x - from.x, z - from.z) + (back ? .3 * Math.hypot(x - back.x, z - back.z) : 0) + (all.length < 40 ? 9 : 0); if (q < d) { d = q; best = [x, z]; } } } return best; };
  p.unstick = () => { if (free(p.pos.x, p.pos.z)) return; const b = open(p.pos); if (b) { p.pos.x = b[0]; p.pos.z = b[1]; } };
  // 換姿勢時身體先轉好，鏡頭慢慢跟上，不會跳一下
  const turn = (yaw, pitch) => { ease.yaw = wrap(p.yaw + ease.yaw - yaw); ease.pitch += p.pitch - pitch; p.yaw = yaw; p.pitch = pitch; cur = 1; }, facing = node => { const d = new V(0, 0, -1).applyQuaternion(node.getWorldQuaternion(new Quaternion())); return Math.atan2(-d.x, -d.z); }, back = () => (p.seat ? p.seat.back : p.pos.clone().setY(EYE));
  p.turn = turn;
  p.sit = node => { const yaw = facing(node); p.seat = { k: 'chair', node, pos: node.getWorldPosition(new V()), back: back(), turn: yaw }; p.low = false; turn(yaw, -.05); keys.clear(); };
  p.rest = s => { p.seat = { ...s, back: back(), pos: new V(s.x, s.k === 'lie' ? s.eye : s.y + SIT, s.z) }; p.low = false; turn(s.yaw, s.k === 'lie' ? .75 : -.12); keys.clear(); };
  p.stand = () => { const s = p.seat; if (!s) return p.low && p.rise(); const at = s.node ? s.pos : { x: s.foot[0], z: s.foot[1] }; p.seat = null; const b = open(at, s.back); p.pos.copy(s.back).setY(EYE); if (b) { p.pos.x = b[0]; p.pos.z = b[1]; } cur = 1; };
  // 站直：頭上是桌子就不行；只差一點點就順勢退出來
  p.rise = () => { p.low = false; if (free(p.pos.x, p.pos.z)) return true; const b = open(p.pos); if (b && Math.hypot(b[0] - p.pos.x, b[1] - p.pos.z) < .22) { p.pos.x = b[0]; p.pos.z = b[1]; cur = 1; return true; } p.low = true; return false; };
  p.reset = () => { p.seat = p.view = null; p.low = false; p.pos.set(START[0], EYE, START[1]); p.yaw = START[2]; p.pitch = -.12; };
  p.look = (dx, dy) => { if (p.view) return; p.yaw -= dx; p.pitch = MathUtils.clamp(p.pitch - dy, -1.35, 1.3); };
  p.input = () => { const k = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0); let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + joy.x, z = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp') + joy.y; const l = Math.hypot(x, z); return l > 1 ? { x: x / l, z: z / l } : { x, z }; };
  // 身體佔的地方，給物理用。坐在椅子上時身體跟著椅子算
  p.body = () => { const s = p.seat; if (p.view || s?.node) return null; return s ? { k: s.k, x: s.mid?.[0] ?? s.x, z: s.mid?.[1] ?? s.z, y: s.y, yaw: s.yaw } : { k: p.low ? 'low' : 'stand', x: p.pos.x, z: p.pos.z, y: 0, yaw: 0 }; };
  // 走路時碰到推得動的東西（椅子）：走慢一點，把它往前推
  const shove = (x, z, dt) => { let slow = 1; for (const b of boxes) { if (!b.push) continue; const X = p.pos.x + x * 1.5, Z = p.pos.z + z * 1.5, [nx, nz] = near(b, p.pos.x, p.pos.z), gx = nx - p.pos.x, gz = nz - p.pos.z; if (gap(b, X, Z) > R + .006) continue; const side = Math.abs(gx) > Math.abs(gz); if ((side ? gx * x : gz * z) <= 0) continue; slow = .6; b.push(side ? x * .66 / dt : 0, side ? 0 : z * .66 / dt, dt); } return slow; };
  p.update = dt => { const s = p.seat; if (s?.node) { s.node.getWorldPosition(s.pos); const a = facing(s.node); p.yaw += wrap(a - s.turn); s.turn = a; }
    let bob = 0; p.walking = false; if (!s && !p.view) { const { x, z } = p.input(), l = Math.hypot(x, z);
      const v = l > .05 ? (p.low ? .75 : 1.7) : 0, c = Math.cos(p.yaw), n = Math.sin(p.yaw), wx = (x * c + z * n) * v, wz = (z * c - x * n) * v, far = Math.hypot(wx - go.x, wz - go.z), part = p.care && far > p.care * dt ? p.care * dt / far : 1; go.x += (wx - go.x) * part; go.z += (wz - go.z) * part;
      if (l > .05 || go.x || go.z) { p.walking = true; let dx = go.x * dt, dz = go.z * dt; if (!free(p.pos.x, p.pos.z)) p.unstick(); const f = shove(dx, dz, dt); dx *= f; dz *= f; if (free(p.pos.x + dx, p.pos.z)) p.pos.x += dx; else go.x = 0; if (free(p.pos.x, p.pos.z + dz)) p.pos.z += dz; else go.z = 0; const a = Math.floor(walk); walk += (p.care ? Math.hypot(go.x, go.z) / (p.low ? .75 : 1.7) : l) * dt * (p.low ? 1.3 : 2.1); if (Math.floor(walk) > a) onStep(); if (p.sway) bob = Math.sin(walk * Math.PI * 2) * .008; }
      const y = p.low ? p.eye() : EYE; p.pos.y += (y - p.pos.y) * (Math.abs(y - p.pos.y) < .001 ? 1 : 1 - Math.exp(-dt * 8)); } else go.x = go.z = 0;
    const k = Math.exp(-dt * 6); ease.yaw = Math.abs(ease.yaw) < .001 ? 0 : ease.yaw * k; ease.pitch = Math.abs(ease.pitch) < .001 ? 0 : ease.pitch * k;
    const goal = p.view ? p.view.pos : (s ? s.pos : p.pos), q = p.view ? p.view.quat : new Quaternion().setFromEuler(new Euler(p.pitch + ease.pitch, p.yaw + ease.yaw, 0, 'YXZ')); const moving = p.view || s || cur !== null, t = moving ? 1 - Math.exp(-dt * 9) : 1;
    camera.position.lerp(goal, t); camera.quaternion.slerp(q, p.view || (cur && t < 1 && camera.quaternion.angleTo(q) > .3) ? t : 1); cur = p.view || s ? 1 : camera.position.distanceTo(goal) > .02 ? cur : null; if (!moving) camera.position.y += bob;
  }; p.jump = () => { cur = null; ease.yaw = ease.pitch = 0; camera.position.copy(p.seat ? p.seat.pos : p.pos); }; return p;
}
