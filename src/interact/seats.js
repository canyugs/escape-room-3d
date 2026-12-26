// 可以坐的東西：模型裡有 <名稱>__sit 就會自動生效。
export function create(ctx) {
  const api = { prompt: o => (o.name.startsWith('bed') ? '在床邊坐下' : '坐下'), use(o) { const n = o.userData.prop; ctx.sound(n === 'bed' ? 'bed_sit' : 'chair_sit', o); ctx.player.sit(ctx.world.get(n + '__sit')); }, getState: () => null, setState() {} };
  for (const [n, o] of Object.entries(ctx.world.props)) if (ctx.world.get(n + '__sit')) ctx.register(o, api); return api;
}
