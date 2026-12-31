// 門外的窄陽臺：看得到、走不出去，東西掉在那裡撿得回來
export async function balcony({ phone, p, E, W, T, shot, until, calm, stand, lay, load, btn, measured }) {
  await measured();
  const DAY = '2026-06-21T12:00', DUSK = '2026-06-21T18:50', NIGHT = '2026-06-21T23:00';
  await T('陽臺：站在門口看得到欄杆和三盆植物，光跟著天色和房裡的燈變，不投即時影子、不能點', async () => {
    await E(() => room.reset()); await stand([.05, -1.2], [-.1, 1, -2.9]); await W(400);
    const has = await E(() => { const { world: w } = room, l = []; w.scene.traverse(o => { if (o.isMesh && /^outside_balcony_/.test(o.name)) l.push([o.name.slice(16), o.castShadow, !!room.regs?.get(o)]); }); return l; });
    const names = has.map(x => x[0]); for (const n of ['balcony', 'leaf', 'terracotta', 'stem']) if (!names.includes(n)) throw Error('少了 ' + n + '：' + names); if (has.length > 6) throw Error('沒有合併，分成 ' + has.length + ' 份'); if (has.some(x => x[1] || x[2])) throw Error('會投影或能點 ' + JSON.stringify(has));
    // 只讀陽臺畫出來的顏色：藏起來再畫一次，不一樣的點就是它
    const see = (t, on) => E(([t, on]) => { const { world: w, clock, I } = room, gl = w.renderer.getContext(), X = gl.drawingBufferWidth, Y = gl.drawingBufferHeight, l = []; clock.set(t); I.sky.snap(); w.light({ lamp: false, ceiling: false, ...on }); w.scene.traverse(o => { if (/^outside_balcony_/.test(o.name)) l.push(o); });
      const px = () => { w.render(0); const a = new Uint8Array(X * Y * 4); gl.readPixels(0, 0, X, Y, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; }; const a = px(); l.forEach(o => { o.visible = false; }); const b = px(); l.forEach(o => { o.visible = true; }); let n = 0, s = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 6) { n++; s += (a[i] + a[i + 1] + a[i + 2]) / 3; } return { part: n / (X * Y), lit: s / n }; }, [t, on]);
    const day = await see(DAY); await shot('day'); const dusk = await see(DUSK), dark = await see(NIGHT), lamp = await see(NIGHT, { lamp: true }), both = await see(NIGHT, { ceiling: true }); await shot('night'); await E(() => room.world.light({ lamp: false, ceiling: false }));
    const say = Object.entries({ day, dusk, dark, lamp, both }).map(([n, v]) => `${n} ${v.lit.toFixed(0)}`).join('、'); if (day.part < .12) throw Error('陽臺只佔畫面 ' + day.part.toFixed(3)); if (!(day.lit > dusk.lit + 8 && dusk.lit > dark.lit + 20 && lamp.lit > dark.lit + 10 && both.lit > lamp.lit + 5)) throw Error('光沒有跟著變 ' + say); return say; });
  await T('陽臺：人走不出去，站在門口不會被卡住', async () => {
    const r = await E(() => { const q = room.player, l = []; for (const x of [-.6, -.1, .1, .3, .5]) { q.pos.set(x, 1.6, -1.4); q.yaw = 0; q.pitch = 0; q.jump(); q.joy.y = -1; for (let i = 0; i < 180; i++) q.update(1 / 60); const out = q.pos.z; q.joy.y = 1; for (let i = 0; i < 60; i++) q.update(1 / 60); q.joy.y = 0; l.push([x, out, q.pos.z]); } return l; });
    for (const [x, out, back] of r) { if (out < -2.2) throw Error(`從 ${x} 走出去了 ${out}`); if (Math.abs(back - out) < .2) throw Error(`在 ${x} 走到 ${out} 之後動不了`); } if (Math.min(...r.map(v => v[1])) > -1.7) throw Error('走不到門口 ' + JSON.stringify(r)); return '最近走到 ' + Math.min(...r.map(v => v[1])).toFixed(2); });
  await T('陽臺：丟到陽臺的東西停在地板上，站在門口撿得回來；丟過欄杆的回到房間', async () => {
    const mid = n => E(n => window.exact(room.world.props[n]).getCenter(new room.T.Vector3()).toArray(), n), at = n => E(n => { const b = window.exact(room.world.props[n]), c = b.getCenter(new room.T.Vector3()); return [c.x, b.min.y, c.z]; }, n), rest = () => calm(() => !room.ctx.physics.awake, null, 15000);
    await E(() => room.reset()); await rest(); const n0 = await E(() => room.ctx.physics.rescued);
    for (const [n, x, z] of [['mug', -.3, -2.42], ['pencil', -.95, -2.6], ['thermos', .5, -2.5]]) {
      await lay(n, [x, .25, z]); await rest(); const a = await at(n); if (a[2] > -2.3 || Math.abs(a[1] + .03) > .02) throw Error(`${n} 沒有停在陽臺地板上 ${a}`);
      // 走幾步換個角度，看到「拿起」才按
      let got = false;
      for (const [sx, sz] of [[.05, -1.95], [-.1, -1.75], [.05, -1.75], [.2, -1.75], [-.3, -1.8], [-.6, -1.8]]) { await stand([sx, sz], await mid(n)); await W(250); if (!/^拿起/.test(await E(() => document.querySelector('#prompt').innerText.trim()))) continue; await (phone ? p.tap('#act') : p.keyboard.press('KeyE')); await W(400); if (await E(() => !!room.mode)) await btn('拿著走'); await until(() => room.I.pickup.held && !room.mode); got = await E(n => room.I.pickup.held === room.world.props[n], n); if (got) break; }
      if (!got) throw Error(`撿不回 ${n}（${a.map(v => v.toFixed(2))}）`); await E(() => room.reset()); await rest(); }
    // 左半邊的門是關著的：最快丟過去也不會穿過玻璃
    for (const n of ['bowling_ball', 'mug', 'pencil']) for (const x of [-.85, -.6, -.4]) { const far = await E(([n, x]) => { const { world: w, ctx: { physics: P } } = room, o = w.props[n]; P.remove(o); w.scene.attach(o); o.position.set(x, 1.2, -1.5); o.rotation.set(0, 0, 0); P.adopt(o, false, { x: 0, y: 0, z: -14 }); let far = 0; for (let i = 0; i < 24; i++) { P.update(1 / 60); far = Math.min(far, P.live.get(o).body.worldCom().z); } return far; }, [n, x]); if (far < -2.22) throw Error(`${n} 從 ${x} 穿過關著的門 ${far.toFixed(2)}`); }
    await E(() => room.reset()); await rest();
    if (await E(() => room.ctx.physics.rescued) !== n0) throw Error('停在陽臺的被當成跑出去了'); await lay('mug', [.1, 1.4, -2.7], [0, 0, 0], [0, 1, -3]); await rest(); const a = await at('mug'); if (a[2] < -2.98 || a[1] < -.05) throw Error('丟過欄杆的不見了 ' + a); });
  await T('陽臺：扁的東西貼著地面滑向欄杆腳，擋得住，不會從底下鑽出去', async () => {
    await E(() => room.reset()); await calm(() => !room.ctx.physics.awake, null, 15000);
    const r = await E(() => { const { world: w, ctx: { physics: P }, T: { Vector3: V } } = room, l = [], q = Math.PI / 2;
      for (const n of ['rubber_band', 'pen_1', 'key_ring']) for (const [side, x, z, vx, vz] of [['前', -.95, -2.7, 0, -1], ['左', -1.08, -2.6, -1, 0], ['右', .52, -2.6, 1, 0]]) for (const speed of [1, 2.5]) {
        const o = w.props[n]; P.remove(o); w.scene.attach(o);
        // 躺平，長的那頭朝著欄杆：最容易鑽過去的樣子
        let best; for (const a of [0, q]) for (const b of [0, q]) for (const c of [0, q]) { o.position.set(0, 0, 0); o.rotation.set(a, b, c); const s = window.exact(o).getSize(new V()), k = s.y * 10 + (vx ? s.z : s.x); if (!best || k < best.k - 1e-6) best = { k, r: [a, b, c], tall: s.y }; }
        o.rotation.set(...best.r); const b = window.exact(o), c = b.getCenter(new V()); o.position.set(x - c.x, -.029 - b.min.y, z - c.z); const was = P.rescued; P.adopt(o, false, { x: vx * speed, y: 0, z: vz * speed });
        let near = 9; for (let i = 0; i < 90; i++) { P.update(1 / 60); const m = P.live.get(o).body.worldCom(); if (P.rescued === was) near = Math.min(near, vx < 0 ? m.x + 1.29 : vx ? .69 - m.x : m.z + 2.96); }
        l.push([n, side, speed, +near.toFixed(3), P.rescued - was, +best.tall.toFixed(3)]); P.remove(o); o.position.set(0, 1, 0); P.adopt(o, false); /* 拿回房裡，才不會擋到下一樣 */ }
      return l; });
    const out = r.filter(v => v[3] < 0 || v[4]); if (out.length) throw Error('鑽到欄杆底下 ' + out.map(v => v.join(' ')).join('、')); const far = r.filter(v => v[2] > 2 && v[3] > .12); if (far.length) throw Error('沒有滑到欄杆 ' + far.map(v => v.join(' ')).join('、')); return `${r.length} 次都留在陽臺，最近離欄杆 ${Math.min(...r.map(v => v[3]))} 公尺`; });
  await T('陽臺：以前的存檔裡放在窗臺上的東西，換到桌上和陽臺的矮花架上，自己放的落到地上，不會浮在半空', async () => {
    // 以前開場時，保溫瓶和多肉在窗臺上
    const raw = await E(async () => { room.reset(); room.flush(); const o = JSON.parse(localStorage.getItem('room3d-v1')); const old = { thermos: ['thermos', '', -.7, .9004, -2.135, 0, .0654, 0, .9979], succulent: ['succulent', '', .13, .9004, -2.14, 0, .1951, 0, .9808] }; const mine = ['mug', 'remote', 'wood_block_01', 'bowl'].map((n, k) => { const w = room.world.props[n], b = new room.T.Box3().setFromObject(w); w.updateWorldMatrix(true, false); const p = w.getWorldPosition(new room.T.Vector3()); return [n, '', -.5 + k * .28, .9 + p.y - b.min.y, -2.14, ...w.getWorldQuaternion(new room.T.Quaternion()).toArray()]; }); for (const e of mine) old[e[0]] = e; o.s.pickup = [...o.s.pickup.filter(e => !old[e[0]]), ...Object.values(old)]; room.ctx.save = () => {}; return JSON.stringify(o); });
    await p.addInitScript(s => { if (!sessionStorage.sill) { sessionStorage.sill = 1; localStorage.setItem('room3d-v1', s); } }, raw); await load(); await measured(); await calm(() => !room.ctx.physics.awake, null, 15000);
    const r = await E(() => ['thermos', 'succulent'].map(n => { const o = room.world.props[n], b = window.exact(o), c = b.getCenter(new room.T.Vector3()); return [n, c.x, b.min.y, c.z, new room.T.Vector3(0, 1, 0).applyQuaternion(o.getWorldQuaternion(new room.T.Quaternion())).y]; })); const home = { thermos: [-1.46, .74, -.37], succulent: [-.15, .23, -2.66] }; for (const [n, x, y, z, up] of r) if (up < .95 || Math.hypot(x - home[n][0], y - home[n][1], z - home[n][2]) > .06) throw Error(`${n} 在 ${[x, y, z, up].map(v => v.toFixed(2))}`);
    // 玩家自己放上去的：落到地上或陽臺裡，不浮著，也不掉到屋外
    const mine = await E(() => ['mug', 'remote', 'wood_block_01', 'bowl'].map(n => { const b = window.exact(room.world.props[n]), c = b.getCenter(new room.T.Vector3()); return [n, c.x, b.min.y, c.z]; })); for (const [n, x, y, z] of mine) if (y > .3 || y < -.05 || z < -2.98 || z > 2.2 || Math.abs(x) > 1.8) throw Error(`窗臺上的 ${n} 到了 ${[x, y, z].map(v => v.toFixed(2))}`); return mine.map(e => `${e[0]} ${e.slice(1).map(v => v.toFixed(2))}`).join('、'); });
}
