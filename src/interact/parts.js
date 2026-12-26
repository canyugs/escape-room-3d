// 會動的零件：抽屜（沿 +Z 拉出）與櫃門（繞鉸鏈轉）。名稱含 __drawer_ 或 __door_ 就會自動生效。
export function create(ctx) {
  const parts = [], { world } = ctx; world.scene.traverse(o => { const m = o.name.match(/__(drawer|door)_(\w+)$/); if (m && !parts.some(p => p.o === o.parent)) parts.push({ o, drawer: m[1] === 'drawer', dir: m[2] === 'l' ? -1 : 1, z0: o.position.z, r0: o.rotation.y, t: 0, goal: 0, v: 0, rest: 0 }); });
  const travel = p => p.travel ??= Math.min(.38, new world.T.Box3().setFromObject(p.o).getSize(new world.T.Vector3()).length() * .5), set = p => { if (p.drawer) p.o.position.z = p.z0 + p.t * travel(p); else p.o.rotation.y = p.r0 + p.dir * p.t * 1.75; world.shadows(); };
  const api = { parts, prompt: o => { const p = parts.find(p => p.o === o); return (p.goal ? '關上' : '打開') + (p.drawer ? '抽屜' : '櫃門'); }, use(o) { const p = parts.find(p => p.o === o); p.goal = +!p.goal; ctx.sound((p.drawer ? 'drawer' : 'door') + (p.goal ? '_open' : '_close'), o); ctx.save(); },
    // 有起步也有煞車，加速度不超過摩擦抓得住東西的程度，所以抽屜裡的東西會跟著走；夾到東西就退回去
    update(dt) { for (const p of parts) { p.rest = Math.max(0, p.rest - dt); const k = p.body ??= ctx.physics.parts.find(k => k.o === p.o); if (k?.jam && p.t !== p.goal && !p.rest) { p.goal = +!p.goal; p.v = 0; p.rest = 1.2; ctx.sound('hit_wood', p.o, .4); ctx.save(); } if (p.t === p.goal) continue;
      const d = p.goal - p.t, a = p.drawer ? 3 / travel(p) : 5.5, want = Math.sign(d) * Math.sqrt(2 * a * Math.abs(d)); p.v = Math.abs(want - p.v) < a * dt * 1.6 ? want : p.v + Math.sign(want - p.v) * a * dt; p.t += p.v * dt; if (Math.abs(p.goal - p.t) < .002 || (p.goal - p.t) * d < 0) { p.t = p.goal; p.v = 0; } set(p); } },
    getState: () => Object.fromEntries(parts.map(p => [p.o.name, p.goal])), setState: s => parts.forEach(p => { p.goal = p.t = s?.[p.o.name] ? 1 : 0; p.v = p.rest = 0; set(p); }) }; parts.forEach(p => ctx.register(p.o, api)); return api;
}
