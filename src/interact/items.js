// 每樣小東西近看時的擺法、能做的事，以及湊近看才需要的細節（封面、螢幕、紙的皺褶）。沒有寫在這裡的東西就只有轉動與縮放。
import * as T from 'three';
const V = T.Vector3, FLAT = [1.22, 0, 0], SANS = '"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif', INSIDE = [1.32, 0, 0];
const POSE = { remote: FLAT, phone: [1.3, 0, 0], magazine: [1.36, 0, 0], notebook: [1.3, 0, 0], scissors: [1.3, 0, 0], key_ring: [1.3, 0, 0], pencil: [.9, 0, .5], tape_roll: [.8, 0, 0], slippers: [.75, -.35, 0], cushion: [.95, 0, 0], photo_frame: [.06, -.2, 0], alarm_clock: [.12, -.2, 0], headphones: [.25, -.5, 0], book: [.1, -1.15, 0] };
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; }, texture = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
const rnd = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
// 揉過的紙：好幾組方向不同的摺痕疊在一起，每一組都是一折一折的平面，所以摺線是銳利的（0 到 1）
const creases = (n, seed, dim, f0, f1) => { const r = rnd(seed), d = Array.from({ length: n }, (_, i) => { const v = [r() * 2 - 1, r() * 2 - 1, dim === 3 ? r() * 2 - 1 : 0], l = Math.hypot(...v) || 1, f = f0 + (f1 - f0) * i / (n - 1); return [...v.map(x => x / l * f), r(), 1 / (1 + i * .35)]; }), sum = d.reduce((t, q) => t + q[4], 0); return (x, y, z = 0) => d.reduce((t, q) => { const k = x * q[0] + y * q[1] + z * q[2] + q[3]; return t + Math.abs(k - Math.round(k)) * 2 * q[4]; }, 0) / sum; };
export function createItems(ctx) {
  const { world, modules } = ctx, P = world.props, A = modules.activities, kind = o => o.userData.prop.replace(/_\d+$/, ''), find = (o, name) => { let m = null; o?.traverse(q => { if (q.isMesh && q.material.name === name) m = q; }); return m; };
  const cover = (o, w, h, y, tex, extra) => { const m = new T.Mesh(new T.PlaneGeometry(w, h).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: tex, ...extra })); m.position.y = y; m.receiveShadow = true; o.add(m); return m; };

  // 雜誌封面：照原本的配色重畫成清楚的字
  const magCover = canvas(768, 1024, (g, w, h) => { g.fillStyle = '#c9693f'; g.fillRect(0, 0, w, h); g.fillStyle = '#eccd9e'; g.beginPath(); g.arc(456, 640, 222, 0, 7); g.fill(); g.fillStyle = '#3d565d'; g.beginPath(); g.arc(290, 744, 138, 0, 7); g.fill(); g.fillStyle = '#f6eddc'; g.font = `800 128px ${SANS}`; g.textBaseline = 'top'; g.fillText('週末散步', 50, 58, 668); g.font = `500 34px ${SANS}`; g.fillText('生活月刊　秋天號', 56, 214); g.font = `600 40px ${SANS}`; ['三條三十分鐘的路線', '走累了，煮一鍋湯', '認識路邊的樹'].forEach((t, i) => g.fillText(t, 56, 292 + i * 58)); g.font = `500 28px ${SANS}`; g.fillText('把手機留在口袋裡', 56, 956); g.fillStyle = '#fff'; g.fillRect(588, 902, 130, 84); g.fillStyle = '#222'; for (let x = 598, i = 0; x < 706; i++) { const b = 2 + i * 7 % 4; g.fillRect(x, 910, b, 68); x += b + 2 + i * 5 % 3; } const e = g.createLinearGradient(0, 0, 26, 0); e.addColorStop(0, '#0005'); e.addColorStop(1, '#0000'); g.fillStyle = e; g.fillRect(0, 0, 26, h); });
  if (P.magazine) cover(P.magazine, .2045, .2715, .0087, texture(magCover), { roughness: .42 });
  // 相框裡的山：原本的貼圖只有 256 像素，湊近看山稜線是鋸齒，照同樣的顏色和山形重畫一張
  P.photo_frame?.traverse(q => {
    if (!q.isMesh || q.material.name !== 'photo') return;
    const t = texture(canvas(704, 1024, (g, w, h) => {
      const fill = (y0, y1, a, b) => { const e = g.createLinearGradient(0, y0 * h, 0, y1 * h); e.addColorStop(0, a); e.addColorStop(1, b); return e; }, r = rnd(9);
      g.fillStyle = fill(0, .5, '#7fa5c2', '#c6c3b4'); g.fillRect(0, 0, w, h);
      for (const [a, b, ...y] of [['#9bafbf', '#8199a8', .38, .4, .44, .47, .49, .52, .5, .41, .378, .382], ['#6d8b95', '#587880', .452, .487, .55, .563, .61, .643, .56, .455, .44, .452], ['#3f6458', '#2f5049', .626, .67, .688, .715, .745, .7, .62, .597, .607, .624]]) {
        const X = i => i / (y.length - 1) * w, Y = i => y[Math.max(0, Math.min(y.length - 1, i))] * h;
        g.beginPath(); g.moveTo(0, h); g.lineTo(0, Y(0)); for (let i = 0; i < y.length - 1; i++) g.bezierCurveTo(X(i + 1 / 3), Y(i) + (Y(i + 1) - Y(i - 1)) / 6, X(i + 2 / 3), Y(i + 1) - (Y(i + 2) - Y(i)) / 6, X(i + 1), Y(i + 1)); g.lineTo(w, h); g.closePath();
        g.fillStyle = fill(Math.min(...y), 1, a, b); g.fill(); g.save(); g.clip();
        for (let i = 0; i < 260; i++) { g.fillStyle = r() > .5 ? '#ffffff09' : '#00000009'; g.beginPath(); g.ellipse(r() * w, (Math.min(...y) + r() * .6) * h, 20 + r() * 70, 3 + r() * 9, (r() - .5) * .3, 0, 7); g.fill(); } g.restore();
      }
    })); t.flipY = false; q.material = q.material.clone(); q.material.map = t;
  });
  const noteCover = canvas(768, 1110, (g, w, h) => { g.fillStyle = '#26302c'; g.fillRect(0, 0, w, h); const r = rnd(5); for (let i = 0; i < 14000; i++) { g.fillStyle = r() > .5 ? '#ffffff0a' : '#0000001c'; g.fillRect(r() * w, r() * h, 2 + r() * 3, 2); } g.fillStyle = '#8b3f2c'; g.fillRect(w - 96, 0, 30, h); });
  const EXTRA = { magazine: { data: A?.extras?.magazine, cover: magCover }, notebook: { data: A?.extras?.notebook, cover: noteCover } };

  // 手機：鎖定畫面顯示現在的時間，可以關掉再點亮
  const phone = { on: true, at: '' }, screen = P.phone && canvas(536, 1168, () => {}), screenTex = screen && texture(screen), glass = P.phone && cover(P.phone, .067, .146, .0088, null, { color: '#040506', roughness: .12, emissive: '#fff', emissiveMap: screenTex, emissiveIntensity: .5 });
  const paint = () => { if (!screen) return; const g = screen.getContext('2d'), w = 536, h = 1168, now = new Date(), t = [now.getHours(), now.getMinutes()].map(n => String(n).padStart(2, '0')).join(':'); if (phone.at === t + phone.on) return; phone.at = t + phone.on; g.fillStyle = '#000'; g.fillRect(0, 0, w, h); if (phone.on) { const b = g.createLinearGradient(0, 0, 0, h); b.addColorStop(0, '#2b3f52'); b.addColorStop(.55, '#7a6a6c'); b.addColorStop(1, '#2a2230'); g.fillStyle = b; g.fillRect(0, 0, w, h); g.fillStyle = '#1d2733'; g.beginPath(); g.moveTo(0, 860); g.lineTo(150, 740); g.lineTo(270, 830); g.lineTo(400, 700); g.lineTo(w, 820); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `300 150px ${SANS}`; g.fillText(t, w / 2, 330); g.font = `500 36px ${SANS}`; g.fillText(now.toLocaleDateString('zh-TW', { month: 'long', day: 'numeric', weekday: 'long' }), w / 2, 180); g.globalAlpha = .7; g.fillRect(w / 2 - 80, h - 34, 160, 8); g.globalAlpha = 1; } screenTex.needsUpdate = true; }; paint();

  // 紙團：重做成有折痕的樣子；攤開是一張寫壞的紙
  let sheet = null, ball = null, fold = 0, foldTo = 0; const crumple = o => { ball = null; o.traverse(q => { if (q.isMesh) ball ||= q; }); if (!ball) return; const R = .035, r = rnd(17), memo = new Map(), at = (v, amp) => { const k = v.toArray().map(x => Math.round(x * 1e4)).join(); let m = memo.get(k); if (!m) memo.set(k, m = v.clone().add(new V(r() - .5, r() - .5, r() - .5).multiplyScalar(amp))); return m; };
    // 先亂推二十面體的頂點做出大摺面，再把每個面切兩次、每次只推一點點，就是有大有小的皺褶
    const g = new T.IcosahedronGeometry(1, 3), p = g.attributes.position, out = []; const cut = (a, b, c, n) => { if (!n) return void out.push(...a, ...b, ...c); const amp = n > 1 ? .085 : .03, mid = (x, y) => at(x.clone().add(y).multiplyScalar(.5), amp), ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); cut(a, ab, ca, n - 1); cut(ab, b, bc, n - 1); cut(ca, bc, c, n - 1); cut(ab, bc, ca, n - 1); };
    const corner = i => { const v = new V().fromBufferAttribute(p, i).normalize(), k = 'c' + v.toArray().map(x => Math.round(x * 1e4)).join(); let m = memo.get(k); if (!m) memo.set(k, m = v.add(new V(r() - .5, r() - .5, r() - .5).multiplyScalar(.2)).multiplyScalar(.78 + r() * .24)); return m; }; for (let i = 0; i < p.count; i += 3) cut(corner(i), corner(i + 1), corner(i + 2), 2);
    g.deleteAttribute('uv'); g.setAttribute('position', new T.Float32BufferAttribute(out.map(x => x * R), 3)); g.computeVertexNormals(); g.computeBoundingBox(); g.translate(0, -g.boundingBox.min.y, 0); g.computeBoundingSphere(); ball.geometry = g; ball.position.set(0, 0, 0); ball.quaternion.identity(); ball.scale.setScalar(1); ball.material = new T.MeshStandardMaterial({ color: '#e2ddd0', roughness: .92, flatShading: true }); };
  if (P.paper_ball) crumple(P.paper_ball);
  const makeSheet = () => { const W = .148, H = .21, nx = 60, ny = 84, g = new T.PlaneGeometry(W, H, nx, ny).rotateX(-Math.PI / 2), p = g.attributes.position, a = p.array.slice(), b = a.slice(), c1 = creases(5, 7, 2, .5, 1.3), c2 = creases(5, 13, 2, 1.8, 3); ball.geometry.computeBoundingSphere(); const mid = ball.geometry.boundingSphere.center;
    for (let i = 0; i < p.count; i++) { const u = a[i * 3] / W * 2, v = a[i * 3 + 2] / H * 2; a[i * 3 + 1] = .02 * c1(u, v) + .008 * c2(u, v) + mid.y - .013; const th = u * 3.4, ph = (v * .5 + .5) * Math.PI, r = .024 + .007 * Math.sin(u * 9 + v * 5) * Math.cos(v * 11); b[i * 3] = Math.sin(ph) * Math.cos(th) * r; b[i * 3 + 1] = Math.cos(ph) * r + mid.y; b[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r; }
    const map = texture(canvas(740, 1050, (x, w, h) => { x.fillStyle = '#f1ede1'; x.fillRect(0, 0, w, h); x.strokeStyle = '#9fb4c466'; x.lineWidth = 2; for (let y = 110; y < h - 40; y += 46) { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); } x.strokeStyle = '#4a4d55'; x.lineWidth = 3.4; x.lineCap = x.lineJoin = 'round'; const r = rnd(21); x.beginPath(); for (let i = 0; i < 90; i++) { const t = i / 90, X = 150 + t * 360 + Math.sin(i * 1.9) * 46, Y = 250 + Math.cos(i * 1.9) * 40 + r() * 14; i ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.stroke(); x.beginPath(); x.ellipse(330, 560, 120, 84, 0, .3, 5.6); x.stroke(); x.beginPath(); x.moveTo(190, 640); x.lineTo(500, 470); x.moveTo(200, 480); x.lineTo(480, 650); x.stroke(); }));
    sheet = new T.Mesh(g, new T.MeshStandardMaterial({ map, color: '#eeeae0', side: T.DoubleSide, roughness: .92, flatShading: true })); sheet.castShadow = sheet.receiveShadow = true; sheet.frustumCulled = false; sheet.userData.shapes = [b, a]; sheet.visible = false; P.paper_ball.add(sheet); };
  const setFold = k => { if (!sheet) return; fold = k; const [b, a] = sheet.userData.shapes, p = sheet.geometry.attributes.position, e = k * k * (3 - 2 * k); for (let i = 0; i < a.length; i++) p.array[i] = b[i] + (a[i] - b[i]) * e; p.needsUpdate = true; sheet.geometry.computeVertexNormals(); sheet.visible = k > 0; ball.visible = k <= .04; };

  // 水杯：每喝一口水面低一點
  const FULL = 4, water = find(P.water_cup, 'lived_plastic'), wy = water && (water.geometry = water.geometry.clone()).attributes.position.array.slice(); let level = FULL, seen = FULL;
  const pour = l => { seen = l; if (!water) return; const p = water.geometry.attributes.position; let lo = 9, hi = -9; for (let i = 1; i < wy.length; i += 3) { lo = Math.min(lo, wy[i]); hi = Math.max(hi, wy[i]); } const k = Math.max(.02, l / FULL); for (let i = 1; i < wy.length; i += 3) p.array[i] = lo + (wy[i] - lo) * k; p.needsUpdate = true; water.visible = l > .02; };
  // 面紙：抽走一張，下一張跟著冒出來
  const tissue = find(P.tissue_box, 'tissue'); let pull = 1, ring = 0, squash = 0, tilt = 0; const ty = tissue?.position.y || 0;
  const look = (t, z = 1.5) => ({ label: t.inside ? '看外面' : '看裡面', fn: () => t.look(t.inside ? null : INSIDE, z) }), tv = () => ctx.interact.screens, say = m => ctx.ui.toast(m), gag = n => ctx.interact.gags[n];
  const ACT = {
    book: t => [{ label: '翻開來看', fn: t.read }], magazine: t => (EXTRA.magazine.data ? [{ label: '翻開來看', fn: t.read }] : []), notebook: t => (EXTRA.notebook.data ? [{ label: '翻開來看', fn: t.read }] : []),
    remote: t => { const S = tv(); if (!S?.list.tv) return []; const off = () => say('電視沒有開，先按電源。'), press = f => () => { ctx.sound('key_click', P.remote, .6); const idle = f(); t.refresh(); if (idle) gag('remote').press(); }, tune = d => press(() => { const n = S.tune(d); n ? say(`電視：第 ${n} 台`) : off(); return !n; }), loud = d => press(() => { const n = S.loud(d); n === false ? off() : say(`電視音量 ${n}`); return n === false; }); if (gag('remote').on) return [{ label: '對房間按', fn: gag('remote').zap }, { label: '拍一拍', fn: gag('remote').pat }]; return [{ label: '電源', fn: press(() => { S.power(); say(S.list.tv.unit.isOn() ? '電視打開了' : '電視關掉了'); return true; }) }, { label: '上一台', fn: tune(-1) }, { label: '下一台', fn: tune(1) }, { label: '小聲', fn: loud(-.1) }, { label: '大聲', fn: loud(.1) }]; },
    phone: () => [{ label: phone.on ? '關螢幕' : '點亮螢幕', fn: () => { phone.on = !phone.on; paint(); ctx.sound('mouse_click', P.phone, .5); } }],
    paper_ball: t => [{ label: foldTo ? '揉回去' : '攤開', fn: () => { if (!sheet) makeSheet(); foldTo = +!foldTo; t.frame(foldTo ? { pose: [1.3, 0, 0], size: [.148, .02, .21] } : null); ctx.sound('paper', P.paper_ball); } }],
    mug: t => [look(t)], pen_cup: t => [look(t)], waste_bin: t => [look(t, 1.25)],
    water_cup: () => (level ? [{ label: '喝一口', fn: () => { level--; tilt = 1; ctx.sound('sip', P.water_cup); if (!level) say('喝完了。'); ctx.save(); } }] : []),
    alarm_clock: () => (gag('clock').state === 'mad' ? [] : [{ label: '試鈴', fn: () => { ring = gag('clock').ring() ? 1.8 : 1.25; ctx.sound('alarm', P.alarm_clock); } }]), key_ring: () => [{ label: '搖一搖', fn: () => { ring = .5; ctx.sound('keys', P.key_ring); } }],
    tissue_box: () => [{ label: '抽一張', fn: () => { pull = 0; ctx.sound('paper', P.tissue_box, .6); } }], cushion: () => [{ label: '捏一下', fn: () => { squash = 1; ctx.sound('putdown_soft', P.cushion); gag('cushion').squeeze(); } }],
  };
  // 放大時貼圖斜看也要清楚
  const best = world.renderer.capabilities.getMaxAnisotropy(), sharpen = o => o.traverse(q => { if (q.isMesh) for (const k of ['map', 'normalMap', 'roughnessMap']) { const t = q.material[k]; if (t && t.anisotropy < best) { t.anisotropy = best; t.needsUpdate = true; } } });
  const still = o => { o.children.forEach(c => { if (c.userData.rest) { c.position.copy(c.userData.rest.p); c.rotation.copy(c.userData.rest.r); c.scale.copy(c.userData.rest.s); } }); }, rest = o => o.children.forEach(c => { c.userData.rest ||= { p: c.position.clone(), r: c.rotation.clone(), s: c.scale.clone() }; });
  return {
    pose: o => POSE[kind(o)] || [.42, -.45, 0], actions: (o, t) => ACT[kind(o)]?.(t) || [], content: o => EXTRA[kind(o)],
    enter(o) { sharpen(o); rest(o); paint(); }, exit(o) { ctx.interact.gags.exit(o); ring = squash = tilt = 0; pull = 1; still(o); if (tissue) { tissue.position.y = ty; tissue.scale.setScalar(1); } foldTo = 0; setFold(0); pour(level); phone.on = true; paint(); },
    update(dt, o) {
      if (!o) return; const n = kind(o); if (n === 'phone') paint(); if (n === 'remote' && tv()?.list.tv?.unit.isOn() && (tv.t = (tv.t || 0) + dt) > .5) { tv.t = 0; world.closeup.stale = true; }
      if (n === 'paper_ball' && fold !== foldTo) setFold(T.MathUtils.clamp(fold + Math.sign(foldTo - fold) * dt / .7, 0, 1));
      if (n === 'water_cup') { if (Math.abs(seen - level) > .001) pour(seen + (level - seen) * Math.min(1, dt * 5)); if (tilt > 0) { tilt = Math.max(0, tilt - dt / .9); o.children.forEach(c => c.rotation.x = c.userData.rest.r.x + Math.sin(tilt * Math.PI) * .35); } }
      if (ring > 0) { ring = Math.max(0, ring - dt); o.children.forEach(c => c.rotation.z = c.userData.rest.r.z + Math.sin(ring * (n === 'key_ring' ? 34 : 90)) * (n === 'key_ring' ? .12 : gag('clock').state === 'mad' ? .09 : .025) * Math.min(1, ring * 5)); }
      if (squash > 0) { squash = Math.max(0, squash - dt / .8); const s = Math.sin(squash * Math.PI) * .28; o.children.forEach(c => c.scale.set(1 + s * .12, 1 - s, 1 + s * .12)); }
      if (pull < 1 && tissue) { pull = Math.min(1, pull + dt / .9); const a = pull < .5; tissue.position.y = ty + (a ? pull * .34 : -.05 * (1 - (pull - .5) * 2)); tissue.scale.setScalar(a ? Math.max(.001, 1 - (pull * 2) ** 4) : .5 + (pull - .5)); }
    },
    getState: () => ({ water: level }), setState(s) { level = Number.isInteger(s?.water) ? T.MathUtils.clamp(s.water, 0, FULL) : FULL; pour(level); },
  };
}
