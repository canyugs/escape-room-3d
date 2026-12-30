// Air and rolling: falling paper, balls and rolls slowing down, thin sheets that cannot stand on edge.
import * as T from 'three';
import { S1 } from './shapes.js';
import { closer, FLOOR } from '../common.js';
const V = T.Vector3, Q = T.Quaternion, UP = new T.Vector3(0, 1, 0), X = new T.Vector3(1, 0, 0), Z = new T.Vector3(0, 0, 1), G = 9.81, SPIN = 60;
export function air(lab) {
  const { W, turn } = lab;
  return {
    touches(i) { let on = false; for (const c of i.cols) W.contactPairsWith(c, d => { if (!on) W.contactPair(c, d, m => { if (closer(m, .002)) on = true; }); }); return on; },   // 有沒有碰著任何東西
    // 紙團很輕，在空中主要是被空氣拖慢：減速跟速度平方成正比（½ρCdA/m，空氣 1.2 kg/m³、揉皺的球 Cd 約 .6，所以是 .36）。碰到東西之後才用滾動的阻力
    wind(i, h) {
      if (i.body.isSleeping()) return;
      i.tips = this.tips(i, h);
      if (i.hitting) { const v = i.body.linvel(), d = new V(v.x - i.v.x, v.y - i.v.y + G * h, v.z - i.v.z), n = d.length(); if (n > 1) i.hitting(n, Math.abs(d.dot(Z.clone().applyQuaternion(i.body.rotation()))) / n); }
      if (i.k > 0) return; /* 動了五秒以上還沒停的是卡著搖，不是在飛：交給 calm() 慢慢加大阻力 */
      const on = this.touches(i);
      if (on === !!i.fly) { i.fly = !on; i.body.setLinearDamping(on ? i.damp[0] + (12 - i.damp[0]) * i.k : 0); if (i.air.h || i.air.leaf) i.body.setAngularDamping(on ? i.damp[1] : 0); }
      if (on) { if (i.air.h) { const v = i.body.linvel(), w = i.body.angvel(), s = Math.hypot(v.x, v.y, v.z), k = s < .012 ? 0 : Math.exp(-h * 30); if (s < .09 && Math.hypot(w.x, w.y, w.z) * i.size.y < .4) { i.body.setLinvel({ x: v.x * k, y: v.y, z: v.z * k }, false); i.body.setAngvel({ x: w.x * k, y: w.y * k, z: w.z * k }, false); } /* 紙捲有一道紙邊，不圓：滾得很慢就停了 */ } return; }
      if (i.air.h || i.air.leaf) return this.glide(i, h);
      const v = i.body.linvel(), k = 1 / (1 + i.air * Math.hypot(v.x, v.y, v.z) * h);
      i.body.setLinvel({ x: v.x * k, y: v.y * k, z: v.z * k }, false);
    },
    // 平的紙片只靠一道邊站著，旁邊沒有東西讓它靠，是站不住的。但骨架比真的紙厚，那點厚度會變成假的底座；剛開始倒又很慢，引擎半秒就當它停了。所以把那點厚度撐住的力還回去，倒下去之前都不算停
    // 半截插在地板、地毯裡的時候，骨架每一根各自找最近的出口，有的往上、有的往下，整片就夾在裡面：地板不會把東西往下推，直接讓它回到上面。引擎會一直記著往下推的那個碰觸，移開了也不放，所以碰撞體要重做
    tips(i, h) {
      const l = i.cols.filter(c => c.frame), b = i.body;
      if (!l.length) return false;
      const n = UP.clone().applyQuaternion(b.rotation());
      if (Math.abs(n.y) > .7) return false;
      let on = false, held = false, top = -9;
      for (const c of i.cols) W.contactPairsWith(c, d => W.contactPair(c, d, (m, flip) => { const y = m.normal().y * (flip ? 1 : -1); for (let k = 0; k < m.numContacts(); k++) if (m.contactDist(k) < .002) { on = true; if (Math.abs(y) < .9) held = true; else if (y < 0 && c.frame && d.collisionGroups() >>> 16 === FLOOR) top = Math.max(top, d.translation().y + d.halfExtents().y); } }));
      if (top > -9) { const low = Math.min(...l.map(c => c.translation().y - Math.abs(UP.clone().applyQuaternion(c.rotation()).y) * c.halfHeight() - c.radius())), t = b.translation(); if (low < top) b.setTranslation({ x: t.x, y: t.y + top - low, z: t.z }, true); this.shape(i.o); return true; }
      if (!on || held) return false; b.applyTorqueImpulse(n.cross(UP).normalize().multiplyScalar((n.y < 0 ? -1 : 1) * i.kg * G * l[0].radius() * h), true); b.wakeUp(); return true; },
    // 圓柱躺著滾：引擎裡的圓柱沒有滾動阻力，在平地上會用同一個速度一直滾下去。真的木頭滾在地毯、地板上，每秒大約慢 .12 公尺
    roll(i, h) {
      const b = i.body;
      if (b.isSleeping() || (!i.ball && Math.abs(UP.clone().applyQuaternion(b.rotation()).y) > .5)) return;
      if (!this.touches(i)) return;
      const v = b.linvel(), w = b.angvel(), s = Math.max(Math.hypot(v.x, v.z), Math.hypot(w.x, w.y, w.z) * i.round), k = s > 1e-5 ? Math.max(0, 1 - (i.ball || .12) * h / s) : 0;
      b.setLinvel({ x: v.x * k, y: v.y, z: v.z * k }, false);
      b.setAngvel({ x: w.x * k, y: w.y * k, z: w.z * k }, false);
    },
    // 攤平的紙片和紙捲在空中：分成四塊各算各的風。迎風面大的地方被推得多，所以紙片會飄、會側滑、會翻；紙捲直直飛的時候幾乎只有尖端擋風，橫著就慢下來。沒有任何力把它轉回「好看」的方向
    glide(i, h) {
      const b = i.body, a = i.air, q = new Q().copy(b.rotation()), o = b.translation(), kg = i.kg, v = new V().copy(b.linvel()), s = v.length();
      if (a.rod) {
        const z = Z.clone().applyQuaternion(q), j = [];
        for (const k of [-.75, -.25, .25, .75]) { const p = z.clone().multiplyScalar(k * a.h).add(o), u = new V().copy(b.velocityAtPoint(p)), f = u.dot(z), c = u.addScaledVector(z, -f), w = a.side * c.length() * h, x = a.along * Math.abs(f) * h; j.push([p, c.multiplyScalar(-kg / 4 * w / (1 + w)).addScaledVector(z, -kg / 4 * f * x / (1 + x))]); }
        for (const [p, f] of j) b.applyImpulseAtPoint(f, p, false);
        return;
      }
      const n = UP.clone().applyQuaternion(q), inv = q.clone().invert(), t = v.clone().addScaledVector(n, -v.dot(n)), l = t.clone().applyQuaternion(inv), c = s > 1e-3 ? l.length() / s : 0, lead = l.lengthSq() > 1e-8 ? l.normalize().multiply(new V(a.hx, 0, a.hz)).multiplyScalar(.42 * c) : l.set(0, 0, 0), mid = new V().copy(b.worldCom()), I = turn(b), ax = X.clone().applyQuaternion(q), az = Z.clone().applyQuaternion(q), ix = ax.dot(ax.clone().applyMatrix3(I)), iz = az.dot(az.clone().applyMatrix3(I)), twist = new V(), j = [];
      let gx = 0, gz = 0;
      for (const x of S1) for (const z of S1) {
        const at = new V(x * a.hx / 2, 0, z * a.hz / 2), p = at.clone().applyQuaternion(q).add(o), u = new V().copy(b.velocityAtPoint(p)), un = u.dot(n), k = a.face * u.length() * h, g = kg / 4 * k / (1 + k), r = p.clone().sub(mid);
        gx += g * r.dot(az) ** 2 * ix;
        gz += g * r.dot(ax) ** 2 * iz;
        j.push([at.add(lead).applyQuaternion(q).add(o), n.clone().multiplyScalar(-g * un).addScaledVector(u.addScaledVector(n, -un), -.02 * g)]);
      }
      for (const [p, f] of j) { b.applyImpulseAtPoint(f, p, false); twist.add(p.sub(mid).cross(f)); }   // 迎著風的那一側受力比較大（壓力中心往前移），所以紙片不會乖乖平著掉
      // 撕下來的窄片很容易轉：照整步的風算，擋它轉的力會推過頭，下一步反過來推得更大力，越轉越快、停不下來。gx、gz 是這一步會擋掉幾倍的轉動，超過一倍就縮回剛好一倍；沒超過的完全不動，所以整張紙飄落的樣子不變
      for (const [e, g] of [[ax, gx], [az, gz]]) if (g > 1) b.applyTorqueImpulse(e.multiplyScalar(-twist.dot(e) * (1 - 1 / g)), false);
      // 引擎每一小步最多轉 45 度，小步的長短又跟著畫面快慢變：不自己先擋住，畫面越卡轉得越快，碰到東西就彈得很高
      const w = new V().copy(b.angvel()); if (w.length() > SPIN) b.setAngvel(w.setLength(SPIN), false); }
  };
}
