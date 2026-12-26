// 會動的零件：抽屜（沿 +Z 拉出）與櫃門（繞鉸鏈轉）。名稱含 __drawer_ 或 __door_ 就會自動生效。
export function create(ctx) {
  const parts = [], { world } = ctx; world.scene.traverse(o => { const m = o.name.match(/__(drawer|door)_(\w+)$/); if (m && !parts.some(p => p.o === o.parent)) parts.push({ o, drawer: m[1] === 'drawer', dir: m[2] === 'l' ? -1 : 1, z0: o.position.z, r0: o.rotation.y, t: 0, goal: 0 }); });
  const api = { parts, prompt: o => { const p = parts.find(p => p.o === o); return (p.goal ? '關上' : '打開') + (p.drawer ? '抽屜' : '櫃門'); }, use(o) { const p = parts.find(p => p.o === o); p.goal = +!p.goal; ctx.sound((p.drawer ? 'drawer' : 'door') + (p.goal ? '_open' : '_close'), o); ctx.save(); },
    update(dt) { for (const p of parts) if (Math.abs(p.goal - p.t) > .0005) { p.t += (p.goal - p.t) * (1 - Math.exp(-dt * 6)); if (Math.abs(p.goal - p.t) < .001) p.t = p.goal; const travel = p.travel ??= Math.min(.38, new world.T.Box3().setFromObject(p.o).getSize(new world.T.Vector3()).length() * .5); if (p.drawer) p.o.position.z = p.z0 + p.t * travel; else p.o.rotation.y = p.r0 + p.dir * p.t * 1.75; world.shadows(); } },
    getState: () => Object.fromEntries(parts.map(p => [p.o.name, p.goal])), setState: s => parts.forEach(p => { p.goal = s?.[p.o.name] ? 1 : 0; }) }; parts.forEach(p => ctx.register(p.o, api)); return api;
}
