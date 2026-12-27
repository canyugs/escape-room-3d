// 椅子：坐下，坐著用腳轉、用腳滑；站著按住拖曳，抓著哪一點就從哪一點拉。其他能坐能躺的地方（床、地板）由 posture.js 現場量。
import { MathUtils, Vector3 as V } from 'three';
export function create(ctx) {
  const { player: p, physics: P, world } = ctx, o = world.props.chair, node = world.get('chair__sit'), base = world.get('chair__seat')?.parent.children.filter(m => m.isMesh) || []; let spin = 0, was = null, quiet = 0; const to = new V(), last = new V();
  const feet = a => { spin = a; for (const m of base) m.rotation.y = a; };
  const api = { prompt: () => (p.seat?.node ? '起身' : '坐下'), use() { if (p.seat?.node) return p.stand(); const no = ctx.posture.chair(node); if (no) return ctx.ui.toast(no); ctx.sound('chair_sit', o); p.sit(node); },
    hint: () => (p.seat ? '' : '按住拖曳 拉椅子'),
    // 手在抓住的那個高度上移動；眼睛跟手差不多高時看不出遠近，就維持原來的距離
    grab(q, point) { if (p.seat) return null; const l = o.worldToLocal(point.clone()), h0 = Math.hypot(point.x - p.pos.x, point.z - p.pos.z); let late = 0; return { end() {}, move({ origin: e, direction: d }, dt) { if (p.seat || p.view) return false; const c = Math.hypot(d.x, d.z) || 1e-3, drop = l.y - e.y, s = d.y * drop > 1e-4 ? drop / d.y * c : 9, k = MathUtils.clamp((Math.abs(drop) - .15) / .25, 0, 1), r = MathUtils.clamp(h0 + (Math.min(s, 3) - h0) * k, .3, Math.max(h0, 1.7)); to.set(e.x + d.x / c * r, 0, e.z + d.z / c * r); late = P.haul(l, to, dt) > .7 ? late + dt : 0; return late < .8; } }; },
    // 椅面轉、底下的五支腳不動；整張滑動時才一起走
    update(dt) { quiet -= dt; const v = last.distanceTo(o.position) / dt; last.copy(o.position); if (v > .2 && v < 5 && quiet < 0) { quiet = .9; ctx.sound('chair_roll', o, Math.min(.6, v * .5)); } if (!p.seat?.node) { was = null; return; } const y = P.live.get(o).body.rotation(), a = 2 * Math.atan2(y.y, y.w); if (was !== null) { const d = Math.atan2(Math.sin(a - was), Math.cos(a - was)); if (Math.abs(d) > 1e-5) feet(spin - d); } was = a; if (p.view) return; const { x, z } = p.input(); if (Math.hypot(x, z) > .05) P.ride(-x, -Math.sin(p.yaw) * -z, -Math.cos(p.yaw) * -z, dt); },
    getState: () => (spin ? { spin: +Math.atan2(Math.sin(spin), Math.cos(spin)).toFixed(3) } : null), setState(s) { was = null; feet(Number.isFinite(s?.spin) ? s.spin : 0); } };
  if (o && node) ctx.register(o, api); return api;
}
