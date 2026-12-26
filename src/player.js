// 玩家：走路、碰撞、坐下、鏡頭飛到定點。
import { Vector3 as V, Euler, Quaternion, MathUtils } from 'three';
export function createPlayer(world, onStep) {
  const { camera } = world, R = .2, EYE = 1.6, room = { x: 1.79, z: 2.19 }, START = [.1, 1.25, .35], boxes = [], keys = new Set(), joy = { x: 0, y: 0 };
  const p = { pos: new V(START[0], EYE, START[1]), yaw: START[2], pitch: -.12, seat: null, view: null, boxes, keys, joy }; let walk = 0, cur = null;
  const free = (x, z) => Math.abs(x) <= room.x - R && Math.abs(z) <= room.z - R && !boxes.some(b => Math.hypot(x - MathUtils.clamp(x, b.min.x, b.max.x), z - MathUtils.clamp(z, b.min.z, b.max.z)) < R);
  p.unstick = () => { if (free(p.pos.x, p.pos.z)) return; let best = null, d = 9; for (let x = -1.55; x < 1.6; x += .05) for (let z = -1.95; z < 2; z += .05) { const q = Math.hypot(x - p.pos.x, z - p.pos.z); if (q < d && free(x, z)) { d = q; best = [x, z]; } } if (best) { p.pos.x = best[0]; p.pos.z = best[1]; } };
  p.sit = node => { const q = node.getWorldQuaternion(new Quaternion()), d = new V(0, 0, -1).applyQuaternion(q); p.seat = { pos: node.getWorldPosition(new V()), back: p.pos.clone() }; p.yaw = Math.atan2(-d.x, -d.z); p.pitch = -.05; keys.clear(); };
  p.stand = () => { if (!p.seat) return; p.pos.copy(p.seat.back).setY(EYE); p.seat = null; p.unstick(); };
  p.reset = () => { p.seat = p.view = null; p.pos.set(START[0], EYE, START[1]); p.yaw = START[2]; p.pitch = -.12; };
  p.look = (dx, dy) => { if (p.view) return; p.yaw -= dx; p.pitch = MathUtils.clamp(p.pitch - dy, -1.35, 1.3); };
  p.update = dt => {
    let bob = 0; if (!p.seat && !p.view) { const k = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0); let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + joy.x, z = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp') + joy.y, l = Math.hypot(x, z);
      if (l > .05) { if (l > 1) { x /= l; z /= l; l = 1; } const s = 1.7 * dt, c = Math.cos(p.yaw), n = Math.sin(p.yaw), dx = (x * c + z * n) * s, dz = (z * c - x * n) * s; if (free(p.pos.x + dx, p.pos.z)) p.pos.x += dx; if (free(p.pos.x, p.pos.z + dz)) p.pos.z += dz; const a = Math.floor(walk); walk += l * dt * 2.1; if (Math.floor(walk) > a) onStep(); bob = Math.sin(walk * Math.PI * 2) * .008; } }
    const goal = p.view ? p.view.pos : (p.seat ? p.seat.pos : p.pos), q = p.view ? p.view.quat : new Quaternion().setFromEuler(new Euler(p.pitch, p.yaw, 0, 'YXZ')); const moving = p.view || p.seat || cur !== null, t = moving ? 1 - Math.exp(-dt * 9) : 1;
    camera.position.lerp(goal, t); camera.quaternion.slerp(q, p.view || (cur && t < 1 && camera.quaternion.angleTo(q) > .3) ? t : 1); cur = p.view || p.seat ? 1 : camera.position.distanceTo(goal) > .02 ? cur : null; if (!moving) camera.position.y += bob;
  }; p.jump = () => { cur = null; camera.position.copy(p.pos); }; return p;
}
