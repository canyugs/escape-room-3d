// 玩過頭才會發生的怪事。平常每樣東西都完全正常；怪事不存檔，重新整理與全部還原一律回到正常。每件一個檔案，在 gags/。
// 怪事進行中的東西會在 userData.gag 記著原位：存檔寫的是原位，pickup 也不會去動它。
import { createFloor } from './gags/floor.js';
import { create as mug } from './gags/mug.js';
import { create as clock } from './gags/clock.js';
import { create as remote } from './gags/remote.js';
import { create as slippers } from './gags/slippers.js';
import { create as cushion } from './gags/cushion.js';
export function create(ctx) {
  const P = ctx.world.props, G = { now: 0, floor: createFloor(ctx) }, on = {}; for (const [n, make, prop] of [['mug', mug, 'mug'], ['clock', clock, 'alarm_clock'], ['remote', remote, 'remote'], ['slippers', slippers, 'slippers'], ['cushion', cushion, 'cushion']]) if (P[prop]) { on[n] = make(ctx, G); if (on[n].api) ctx.register(P[prop], on[n].api); }
  const all = Object.values(on), of = o => ({ mug: on.mug, cushion: on.cushion, slippers: on.slippers })[o.userData.prop];
  return { ...on, floor: G.floor, get now() { return G.now; }, exit(o) { const g = of(o); (g?.exit || g?.hide || g?.touch)?.(); }, step() { on.remote?.step(); },
    update(dt) { G.now += dt; for (const g of all) g.update(dt); }, getState: () => null, setState() { for (const g of all) (g.reset || g.hide)(); } };
}
