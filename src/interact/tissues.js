// 面紙：一盒 30 張，抽一張少一張。抽出來的每一張都是真的布料模擬，飄落、癱在碰到的東西上，停了就定住不再計算。
// 30 張各有一筆紀錄，永遠剛好在其中一種狀態：box 盒裡、hand 捏著、fall 落下、rest 散落、out 近看、toss 丟出去、bin 垃圾桶裡。所以總數不會變。
import * as T from 'three';
import { M, N, SIZE, STEP, cloth, skin, step } from './cloth.js';
import { cellOf, createSurfaces } from './surfaces.js';
import { crumpled } from './items.js';
export const TOTAL = 30;
const V = T.Vector3, C = N * N, R = .024, SLOT = .085, TIP = .094, FREE = .055, GRIP = [3, 4, 5], GRAIN = .00125, UPRIGHT = .42, HX = .115, HZ = .0575; // FREE：往上拉超過 5.5 公分就抽出來
const INDEX = (() => { const a = []; for (let k = 0; k < M - 1; k++) for (let i = 0; i < M - 1; i++) { const q = k * M + i; a.push(q, q + M, q + 1, q + 1, q + M, q + M + 1); } return a; })();
const pack = a => btoa(String.fromCharCode(...a.map(x => Math.max(0, Math.min(255, Math.round(x / GRAIN) + 128))))), unpack = s => { const b = atob(s); if (b.length !== C * 3) throw Error('面紙存檔長度不對'); return Float32Array.from(b, x => (x.charCodeAt(0) - 128) * GRAIN); };
export function create(ctx) {
  const { world, pickup, physics: phys } = ctx, { closeup, props: P } = world, box = P.tissue_box, field = createSurfaces(world.scene), stage = new T.Group(), inner = new T.Group(), ray = new T.Raycaster(); stage.add(inner); closeup.scene.add(stage);
  const part = n => { let m = null; box?.traverse(q => { if (q.isMesh && q.material.name === n) m = q; }); return m; }, tip = part('tissue'), slot = part('slot'), carton = part('carton'), paper = tip?.material, stack = tip && inside(); if (tip) { tip.geometry = tip.geometry.clone().translate(0, -SLOT, 0); tip.position.y = SLOT; }
  // 上蓋挖出真的抽取口，裡面是紙盒內壁和一疊面紙，抽掉幾張就矮多少
  function inside() {
    const g = carton.geometry, p = g.attributes.position, uv = g.attributes.uv, ix = [...g.index.array], keep = [], pos = [...p.array], nor = [...g.attributes.normal.array], tex = [...uv.array], X = .1135, Z = .056, flat = i => Math.abs(p.getY(i) - SLOT) < 1e-4; for (let t = 0; t < ix.length; t += 3) if (![0, 1, 2].every(k => flat(ix[t + k]))) keep.push(ix[t], ix[t + 1], ix[t + 2]);
    const corner = Math.atan2(Z, X), a = [...Array.from({ length: 40 }, (_, i) => i / 40 * Math.PI * 2 - Math.PI), corner, -corner, Math.PI - corner, corner - Math.PI].sort((x, y) => x - y), put = (x, z) => { pos.push(x, SLOT, z); nor.push(0, 1, 0); tex.push(x * 10 + .238, z * 10 + .4558); }, first = pos.length / 3;
    for (const t of a) { const c = Math.cos(t), s = Math.sin(t), k = Math.min(X / Math.max(1e-6, Math.abs(c)), Z / Math.max(1e-6, Math.abs(s))), e = 1 / Math.hypot(c / .07, s / .02); put(c * e, s * e); put(c * k, s * k); } for (let i = 0; i < a.length; i++) { const q = first + i * 2, n = first + (i + 1) % a.length * 2; keep.push(q, n, q + 1, n, n + 1, q + 1); }
    const h = new T.BufferGeometry(); h.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); h.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); h.setAttribute('uv', new T.Float32BufferAttribute(tex, 2)); h.setIndex(keep); carton.geometry = h; slot.visible = false;
    const wall = new T.BoxGeometry(.226, .081, .111).translate(0, .0425, 0), w = wall.index.array; for (let i = 0; i < w.length; i += 3) [w[i], w[i + 1]] = [w[i + 1], w[i]]; for (let i = 0; i < wall.attributes.normal.array.length; i++) wall.attributes.normal.array[i] *= -1; wall.setIndex([...w].filter((_, i) => Math.floor(i / 6) !== 2)); // 朝內，不要上蓋
    const m = slot.material.clone(); m.color.set('#a39a8c'); const card = new T.Mesh(wall, m), pile = new T.Mesh(new T.BoxGeometry(.214, 1, .1).translate(0, .5, 0), paper); card.receiveShadow = pile.receiveShadow = true; card.userData.ghost = pile.userData.ghost = true; pile.position.y = .0025; box.add(card, pile); return pile;
  }

  const S = Array.from({ length: TOTAL }, (_, id) => ({ id, st: 'box', ball: false, mesh: null })), of = (...st) => S.filter(s => st.includes(s.st)), left = () => of('box').length;
  let squash = 1, tuck = 1, felt = -1, fresh = false; const pull = { lift: 0, side: 0, rise: 1, grab: null, auto: null, turn: 1 }; let acc = 0, stale = 0, session = 0, open = false, hinted = false, ballGeo = null;
  const make = s => {
    if (s.mesh) return s.mesh; const g = s.sheet = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(M * M * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(M * M * 3), 3)); g.setIndex(INDEX); g.boundingSphere = new T.Sphere(new V(), .17); g.boundingBox = new T.Box3();
    const m = s.mesh = new T.Mesh(g, paper); m.name = m.userData.prop = 'tissue_' + String(s.id + 1).padStart(2, '0'); m.castShadow = m.receiveShadow = true; m.userData.tissue = true; m.userData.sim = { hold: () => hold(s), unhold: () => unhold(s), grip: () => grip(s), carry: p => { (s.to ||= new V()).copy(p); }, release: (v, w) => drop(s, v, w), ball: () => s.ball }; s.proxy = new T.Mesh(g, paper); s.proxy.castShadow = s.proxy.receiveShadow = true; return m;
  };
  const shape = s => { ballGeo ||= crumpled(R, 23, 1).translate(0, -R, 0); const g = s.ball ? ballGeo : s.sheet; s.mesh.geometry = s.proxy.geometry = g; s.mesh.userData.tissue = !s.ball; };
  const still = (s, on) => { s.mesh.userData.ghost = !on; }; // 只有定住的紙才能墊著別的東西；還在動的不能撞到自己
  // 紙團是真的東西：有重量、會滾、撞得到別的東西，交給物理；攤開的紙才用這裡的布料算
  const solid = (s, rest, v, w) => { shape(s); still(s, rest); if (!phys.live.has(s.mesh)) phys.add(s.mesh); phys.adopt(s.mesh, rest, v, w); s.st = rest ? 'rest' : 'fall'; };
  const place = s => { make(s); still(s, false); shape(s); if (s.mesh.parent !== world.scene) world.scene.add(s.mesh); s.mesh.visible = true; s.mesh.scale.setScalar(1); if (!pickup.items.includes(s.mesh)) pickup.add(s.mesh); };
  // 把 81 個點補滿成網格，順便算法線和外框
  const tmp = new Float32Array(C * 3), draw = (s, p) => {
    const g = s.sheet, out = g.attributes.position.array, nor = g.attributes.normal.array; let x = 0, y = 0, z = 0; for (let i = 0; i < C * 3; i += 3) { x += p[i]; y += p[i + 1]; z += p[i + 2]; } x /= C; y /= C; z /= C; skin(p, out, x, y, z); s.mesh.position.set(x, y, z); s.mesh.quaternion.identity(); finish(g, out, nor);
  }, finish = (g, out, nor) => {
    const b = g.boundingBox.makeEmpty(), lo = b.min, hi = b.max; for (let k = 0; k < M; k++) for (let i = 0; i < M; i++) { const a = (k * M + i) * 3, l = (k * M + Math.max(0, i - 1)) * 3, r = (k * M + Math.min(M - 1, i + 1)) * 3, u = (Math.max(0, k - 1) * M + i) * 3, d = (Math.min(M - 1, k + 1) * M + i) * 3, ax = out[d] - out[u], ay = out[d + 1] - out[u + 1], az = out[d + 2] - out[u + 2], bx = out[r] - out[l], by = out[r + 1] - out[l + 1], bz = out[r + 2] - out[l + 2]; const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, q = Math.hypot(nx, ny, nz) || 1; nor[a] = nx / q; nor[a + 1] = ny / q; nor[a + 2] = nz / q; lo.x = Math.min(lo.x, out[a]); hi.x = Math.max(hi.x, out[a]); lo.y = Math.min(lo.y, out[a + 1]); hi.y = Math.max(hi.y, out[a + 1]); lo.z = Math.min(lo.z, out[a + 2]); hi.z = Math.max(hi.z, out[a + 2]); }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  };
  // 目前形狀的 81 個點（房間座標）
  const v = new V(), points = s => { const a = s.sheet.attributes.position, p = new Float32Array(C * 3); s.mesh.updateWorldMatrix(true, false); for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) v.fromBufferAttribute(a, k * 2 * M + i * 2).applyMatrix4(s.mesh.matrixWorld).toArray(p, (k * N + i) * 3); return p; };

  // 近看時盒子在眼前，抽出來的紙卻要掉進房間：stage 把「眼前」和「玩家前方的房間」對起來，重力在兩邊都朝下
  const anchor = new V(), seat = () => {
    const cam = world.camera, f = cam.getWorldDirection(new V()).setY(0).normalize(), yaw = Math.atan2(-f.x, -f.z); refresh(); for (let d = .5; d >= 0; d -= .1) { anchor.copy(cam.position).addScaledVector(f, d); anchor.set(T.MathUtils.clamp(anchor.x, -1.45, 1.45), cam.position.y - .2, T.MathUtils.clamp(anchor.z, -1.85, 1.85)); const e = cellOf(anchor.x, anchor.z); if (!field.inside(e, anchor.y) && field.top(e, anchor.y + .1, anchor.y - .3) < -8) break; }
    stage.quaternion.setFromAxisAngle(new V(1, 0, 0), UPRIGHT).multiply(new T.Quaternion().setFromAxisAngle(new V(0, 1, 0), -yaw)); inner.position.copy(anchor).negate();
  }, sync = () => { stage.position.copy(box.parent.position); stage.updateMatrixWorld(true); box.updateWorldMatrix(true, false); }, toRoom = p => inner.worldToLocal(p), boxPoint = (x, y, z) => toRoom(box.localToWorld(new V(x, y, z)));
  const refresh = () => { stale = 0; return field.refresh(pickup.held); };

  // 從盒子裡冒出來的樣子：像折起來的扇子，上寬下窄
  const start = s => { const c = s.c = cloth(); for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { const w = .56 - k * .03, L = SIZE / (N - 1), q = boxPoint((i - 4) * L * w + pull.side * .3 * (1 - k / N), SLOT + TIP + pull.lift - k * L * .97, (i % 2 - .5) * L * Math.sqrt(1 - w * w) + Math.sin(i * 1.3 + s.id) * .004); q.toArray(c.p, (k * N + i) * 3); } s.prev = c.p.slice(); };
  const top = () => boxPoint(pull.side * .3, SLOT + TIP + pull.lift, 0);
  const pop = () => { const s = S.find(x => x.st === 'box'); place(s); start(s); s.st = 'hand'; s.session = session; s.to = top(); pins(s); inner.add(s.proxy); draw(s, s.c.p); pull.lift = pull.side = 0; pull.rise = 0; level(); ctx.sound('tissue_pop', box, .7); ctx.save(); return s; };
  const pins = s => { s.at = s.to.clone(); s.c.pins.clear(); for (const i of GRIP) s.c.pins.set(i, new V().fromArray(s.c.p, i * 3)); };
  const drop = (s, u, w) => { if (s.st !== 'hand') return; s.st = 'fall'; s.keep = null; if (s.ball) solid(s, false, u, w); else { s.c.pins.clear(); s.c.age = s.c.touch = s.c.quiet = 0; const push = u ? u.clone().multiplyScalar(.6).toArray() : [0, 0, 0]; for (let i = 0; i < C * 3; i++) s.c.v[i] = T.MathUtils.clamp(s.c.v[i], -1.6, 1.6) + push[i % 3]; } ctx.save(); };
  const level = () => { if (!tip) return; const n = left(); stack.visible = n > 0; stack.scale.y = Math.max(.001, .076 * n / TOTAL); tip.visible = n > 0; };
  const empty = () => { ctx.ui.toast('面紙抽完了，盒子是空的。'); ctx.sound('paper', box, .15); };
  const finishAuto = () => { const a = pull.auto; if (!a) return; pull.auto = null; if (!a.s) a.s = pop(); drop(a.s); };
  const auto = () => { finishAuto(); if (!left()) return empty(); pull.auto = { t: 0, side: pull.turn *= -1, s: null }; };

  // 散落的紙被拿起、拿在手上、放回、揉成團、丟進垃圾桶
  const hold = s => { still(s, false); if (s.st !== 'rest' && s.c) draw(s, s.c.p); s.c = null; world.scene.attach(s.mesh); s.keep ||= { p: s.ball ? null : points(s), pos: s.mesh.getWorldPosition(new V()), quat: s.mesh.quaternion.clone() }; s.st = 'out'; stale = 9; };
  const unhold = s => { const k = s.keep; place(s); if (s.ball) { s.mesh.position.copy(k.pos); s.mesh.quaternion.copy(k.quat); s.mesh.position.y += k.p ? R : 0; solid(s, false); } else { draw(s, k.p); s.st = 'rest'; s.base = null; still(s, true); wake(); } s.keep = null; stale = 9; };
  const grip = s => { still(s, false); s.st = 'hand'; s.to = s.mesh.position.clone(); if (s.ball) return; s.c = cloth(); s.c.p.set(points(s)); s.prev = s.c.p.slice(); world.scene.add(s.mesh); pins(s); };
  const ballShape = (() => { const a = []; for (let k = 0; k < M; k++) for (let i = 0; i < M; i++) { const t = (i / (M - 1) * 2 - 1) * 3.4, f = k / (M - 1) * Math.PI, r = R * (.8 + .2 * Math.sin(t * 5) * Math.cos(f * 6)); a.push(Math.sin(f) * Math.cos(t) * r, Math.cos(f) * r, Math.sin(f) * Math.sin(t) * r); } return a; })();
  const crush = (s, t) => { if (s.ball || s.crush) return; s.crush = { t: 0, from: s.sheet.attributes.position.array.slice(), at: s.mesh.position.clone().negate(), view: t }; ctx.sound('paper', box, .7); }, crushed = s => { const c = s.crush; s.crush = null; s.ball = true; shape(s); if (s.st === 'out') { s.mesh.position.set(0, 0, 0); c?.view.frame({ pose: [.4, -.4, 0], size: [R * 2, R * 2, R * 2] }); } ctx.save(); };
  const nook = k => { const n = k % 6, l = Math.floor(k / 6), a = n * 1.257 + l * .6; return n ? new V(Math.cos(a) * .062, .115 + l * .033, Math.sin(a) * .062) : new V(0, .121 + l * .033, 0); };
  const binned = (s, k) => { place(s); pickup.remove(s.mesh); phys.remove(s.mesh, true); s.st = 'bin'; s.c = null; P.waste_bin.add(s.mesh); s.mesh.position.copy(nook(k)); s.mesh.rotation.set(s.id * 1.7, s.id * 2.3, s.id); s.proxy.removeFromParent(); };
  const toss = s => { if (s.crush) crushed(s); s.ball = true; shape(s); s.st = 'toss'; s.c = s.keep = null; world.scene.attach(s.mesh); const to = P.waste_bin.getWorldPosition(new V()).add(new V(0, .24, 0)), d = to.clone().sub(s.mesh.position), t = .42 + d.length() * .16; s.fly = { t: 0, end: t, from: s.mesh.position.clone(), v: d.divideScalar(t).add(new V(0, 4.9 * t, 0)) }; ctx.sound('paper', s.mesh, .5); ctx.save(); };

  // 停下來就定住：補出來的點若陷進東西裡就抬上來；每張再錯開一點點，疊在一起才不會閃
  const freeze = s => { s.st = 'rest'; s.base = null; fresh = true; still(s, true); if (!s.ball) { const g = s.sheet, a = g.attributes.position.array, m = (draw(s, s.c.p), s.mesh.position); for (let i = 0; i < a.length; i += 3) { const y = a[i + 1] + m.y, t = field.top(cellOf(a[i] + m.x, a[i + 2] + m.z), y + .02, y - .0012); if (t > -8) a[i + 1] = t + .0012 - m.y; else { const e = cellOf(a[i] + m.x, a[i + 2] + m.z), u = e < 0 ? y : field.above(e, y); if (u > y && u < y + .03) a[i + 1] = u + .0012 - m.y; } } m.y += s.id * .00011; finish(g, a, g.attributes.normal.array); } s.c = null; if (!s.ball) pickup.adopt(s.mesh); stale = Math.max(stale, .1); ctx.save(); };
  // 底下的東西被拿走：撐著的點比剛停下來時少了，就重新落下（不能只看還有沒有碰到：搭在書上的紙，書抽走後四邊仍碰著地，會像帳篷一樣空撐著）
  const wake = () => {
    const loose = of('rest').filter(s => s.mesh.parent === world.scene); if (!loose.length) return; for (const s of loose) still(s, false); refresh();
    for (const s of loose) { const m = s.mesh.position, under = loose.filter(o => o !== s && Math.hypot(o.mesh.position.x - m.x, o.mesh.position.z - m.z) < .2 && o.mesh.position.y < m.y).length, gap = .012 + .002 * under + (under ? .03 * loose.filter(o => o.ball && o !== s && o.mesh.position.distanceTo(m) < .12).length : 0); if (s.ball) continue; let n = 0; const p = points(s); for (let i = 0; i < C * 3; i += 3) if (field.top(cellOf(p[i], p[i + 2]), p[i + 1] + .004, p[i + 1] - gap) > -8) n++; s.base ??= n; if (n < Math.max(5, s.base - 4)) { s.c = cloth(); s.c.p.set(p); s.prev = p.slice(); s.st = 'fall'; } }
    for (const s of loose) still(s, s.st === 'rest'); stale = 9;
  };

  const inv = new T.Matrix4(), fwd = new T.Matrix4(), avoid = s => { // 眼前的盒子不在房間裡，另外擋：放開的紙會從旁邊滑下去，不會穿過盒子
    const { p, v: w } = s.c, e = inv.elements; let cx = 0, cz = 0; for (let i = 0; i < C * 3; i += 3) { v.fromArray(p, i).applyMatrix4(inv); cx += v.x; cz += v.z; } const sx = cx < 0 ? -1 : 1, sz = cz < 0 ? -1 : 1, wide = Math.abs(cx) / C / HX > Math.abs(cz) / C / HZ, free = s.st === 'fall', ax = (wide ? sx : 0) * e[0] + (wide ? 0 : sz) * e[2], az = (wide ? sx : 0) * e[8] + (wide ? 0 : sz) * e[10];
    for (let i = 0; i < C * 3; i += 3) { v.fromArray(p, i).applyMatrix4(inv); if (Math.abs(v.x) > HX + .003 || Math.abs(v.z) > HZ + .003 || v.y > SLOT + .004 || v.y < 0) continue; if (!free && Math.abs(v.x) < .07 && Math.abs(v.z) < .02) continue; if (v.y > SLOT - .02) v.y = SLOT + .004; else { const dx = HX - Math.abs(v.x), dz = HZ - Math.abs(v.z); if (dx < dz) v.x = Math.sign(v.x) * (HX + .003); else v.z = Math.sign(v.z) * (HZ + .003); } v.applyMatrix4(fwd).toArray(p, i); if (free) { w[i] += ax * .12; w[i + 2] += az * .12; w[i + 1] = Math.max(-.3, w[i + 1]); } }
  };
  const tick = () => {
    for (const s of S) {
      if (s.st !== 'hand' && s.st !== 'fall') continue; if (s.ball) { if (s.st === 'fall') { if (!phys.live.get(s.mesh)?.body.isEnabled()) solid(s, false); else if (!s.mesh.userData.fall) freeze(s); } continue; }
      const c = s.c; s.prev.set(c.p); if (s.st === 'hand') { const d = v.copy(s.to).sub(s.at); d.clampLength(0, 3.4 * STEP); s.at.add(d); let j = 0; for (const q of c.pins.values()) q.lerp(d.copy(s.at).add(right).addScaledVector(right, j++ - 2), .5); }
      const done = step(c, field, s.st === 'hand'); if (open && s.session === session) avoid(s); if (done && s.st === 'fall') freeze(s);
    }
  }, right = new V();

  const actions = () => [{ label: '抽一張', fn: auto }], sheetActions = (o, t) => { const s = S.find(x => x.mesh === o); return s.ball ? [{ label: '丟進垃圾桶', fn: () => t.leave('toss') }] : [{ label: '揉成一團', fn: () => crush(s, t) }, { label: '丟進垃圾桶', fn: () => t.leave('toss') }]; };
  // 指標：按在露出來的面紙上就是抽，按在別的地方照舊是轉動盒子
  const ndc = new T.Vector2(), aim = e => { ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ndc, closeup.camera); return ray; }, onPlane = (e, z) => { const d = aim(e).ray.direction; return d.clone().multiplyScalar(z / d.z); };
  const grabAt = e => { if (!open || !tip) return false; sync(); const hit = aim(e).intersectObject(box, true).find(h => h.object.visible); if (hit?.object !== tip) { const px = (y => { const q = box.localToWorld(new V(0, y, 0)).project(closeup.camera); return [(q.x + 1) / 2 * innerWidth, (1 - q.y) / 2 * innerHeight]; }), a = px(SLOT), b = px(SLOT + TIP), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = T.MathUtils.clamp(((e.clientX - a[0]) * (b[0] - a[0]) + (e.clientY - a[1]) * (b[1] - a[1])) / l / l, 0, 1); if (hit && hit.object !== stack && hit.object !== carton || Math.hypot(e.clientX - a[0] - (b[0] - a[0]) * t, e.clientY - a[1] - (b[1] - a[1]) * t) > (left() ? 22 : 14) || (hit && t < .15 && left())) return false; } if (!left()) { empty(); return true; }
    finishAuto(); const z = box.localToWorld(new V(0, SLOT + TIP, 0)).z; pull.grab = { z, from: onPlane(e, z), s: null, off: null }; return true; };
  const dragTo = e => { const g = pull.grab; if (!g) return; const at = onPlane(e, g.z); if (g.s) { g.s.to = toRoom(at.add(g.off)); return; } const d = at.clone().sub(g.from), u = new V(0, 1, 0).transformDirection(box.matrixWorld), r = new V(1, 0, 0).transformDirection(box.matrixWorld), k = Math.hypot(u.x, u.y), l = k > .3 ? (d.x * u.x + d.y * u.y) / k / k : d.length(); pull.lift = Math.max(0, l); pull.side = T.MathUtils.clamp(d.x * r.x + d.y * r.y, -.05, .05); if (l > FREE) { const tipAt = box.localToWorld(new V(pull.side * .3, SLOT + TIP + pull.lift, 0)); pull.lift = Math.min(pull.lift, FREE * 1.2); g.off = tipAt.sub(at); g.s = pop(); g.s.to = toRoom(at.add(g.off)); } };
  const letGo = () => { const g = pull.grab; pull.grab = null; if (g?.s) drop(g.s); };

  level(); const api = { total: TOTAL, sheets: S, field, wake, actions, sheetActions, grab: grabAt, drag: dragTo, release: letGo, toss: o => toss(S.find(s => s.mesh === o)), get left() { return left(); }, get counts() { const n = { box: 0, hand: 0, fall: 0, toss: 0, rest: 0, out: 0, bin: 0 }; for (const s of S) n[s.st]++; return n; }, tipAt: () => { sync(); const q = box.localToWorld(new V(0, SLOT + TIP * .6, 0)).project(closeup.camera); return [(q.x + 1) / 2 * innerWidth, (1 - q.y) / 2 * innerHeight]; },
    // 趁空檔先把房間的碰撞表建好
    ready() { refresh(); },
    enter(o, hand) { if (o !== box) return; open = true; session++; field.keep(hand ? null : box); seat(); pull.lift = pull.side = 0; pull.rise = 1; if (!hinted && left()) { hinted = true; ctx.ui.toast('捏住面紙往上拉，就能抽一張。'); } },
    exit(o) { const s = S.find(x => x.mesh === o); if (s?.crush) crushed(s); if (o !== box || !open) return; letGo(); finishAuto(); open = false; field.keep(null); stale = 9; pull.lift = pull.side = 0; pull.rise = 1; pose(); for (const x of S) x.proxy?.removeFromParent(); },
    update(dt) {
      if (open) { sync(); fwd.copy(inner.matrixWorld).invert().multiply(box.matrixWorld); inv.copy(fwd).invert(); right.set(.006, 0, 0).applyQuaternion(world.camera.quaternion); } else right.set(.006, 0, 0).applyQuaternion(world.camera.quaternion);
      const a = pull.auto; if (a) { a.t += dt; if (!a.s) { pull.lift = Math.min(1, a.t / .13) * FREE; if (a.t >= .13) { a.s = pop(); a.t = 0; a.from = a.s.to.clone(); } } else { const k = Math.min(1, a.t / .26), e = k * k * (3 - 2 * k), up = Math.sin(k * 2.2) * .11; a.s.to = toRoom(inner.localToWorld(a.from.clone()).add(v.set(a.side * .2 * e, up, .1 * e))); if (k >= 1) { pull.auto = null; drop(a.s); } } }
      if (!pull.grab && !a) { const k = Math.exp(-dt * 16); pull.lift *= k; pull.side *= k; } if (pull.rise < 1) pull.rise = Math.min(1, pull.rise + dt / .26); if (open) { squash = tuck = 1; felt = -1; } else if (felt !== phys.steps) { felt = phys.steps; squash = crowd(); } pose();
      for (const s of S) { if (s.crush) { const c = s.crush, p = s.sheet.attributes.position.array; c.t = Math.min(1, c.t + dt / .4); const e = c.t * c.t * (3 - 2 * c.t); for (let i = 0; i < p.length; i += 3) { p[i] = c.from[i] + (c.at.x + ballShape[i] - c.from[i]) * e; p[i + 1] = c.from[i + 1] + (c.at.y + ballShape[i + 1] - c.from[i + 1]) * e; p[i + 2] = c.from[i + 2] + (c.at.z + ballShape[i + 2] - c.from[i + 2]) * e; } finish(s.sheet, p, s.sheet.attributes.normal.array); if (c.t >= 1) { crushed(s); ctx.rebar(); } }
        if (s.st === 'toss') { const f = s.fly; f.t += dt; if (f.t >= f.end) { binned(s, of('bin').length); ctx.sound('putdown_soft', P.waste_bin, .3); ctx.save(); } else { s.mesh.position.copy(f.from).addScaledVector(f.v, f.t); s.mesh.position.y -= 4.9 * f.t * f.t; s.mesh.rotation.x += dt * 9; } world.shadows(); } }
      const live = of('hand', 'fall'); if (!live.length) { acc = 0; if (fresh) { fresh = false; wake(); } return; } stale += dt; if (stale > .25) refresh(); acc = Math.min(acc + dt, STEP * 3); const began = performance.now(); while (acc >= STEP - 1e-6) { tick(); acc = Math.max(0, acc - STEP); if (performance.now() - began > 12) acc = Math.min(acc, STEP * .9); } // 很慢的機器同時飄一大堆：寧可飄慢一點，不要卡住畫面
      const k = acc / STEP; for (const s of live) { if (s.st !== 'hand' && s.st !== 'fall') continue; if (s.ball) { if (s.st === 'hand') s.mesh.position.lerp(s.to, 1 - Math.exp(-dt * 14)); continue; } const { p } = s.c, q = s.prev; for (let i = 0; i < C * 3; i++) tmp[i] = q[i] + (p[i] - q[i]) * k; draw(s, tmp); }
      if (open) for (const s of S) if (s.proxy?.parent) { s.proxy.position.setFromMatrixPosition(s.mesh.matrixWorld.compose(s.mesh.position, s.mesh.quaternion, s.mesh.scale)); s.proxy.quaternion.copy(s.mesh.quaternion); } if (!closeup.on) world.shadows();
    },
    // 存檔：盒裡的不寫，散落的存 81 個點（每個座標一個位元組），紙團存位置，垃圾桶裡的只存編號
    getState() { const l = []; for (const s of S) { if (s.st === 'box') continue; if (s.st === 'bin' || s.st === 'toss') { l.push([s.id, 't']); continue; } const h = s.keep, m = h ? h.pos : s.mesh.getWorldPosition(new V()), at = m.toArray().map(x => +x.toFixed(4)); if (s.ball) { const q = h ? h.quat : s.mesh.getWorldQuaternion(new T.Quaternion()); l.push([s.id, 'b', ...at, ...q.toArray().map(x => +x.toFixed(4)), ...(s.st === 'rest' && !s.mesh.userData.fall ? [] : [1])]); continue; } const p = h ? h.p : s.c ? s.c.p : points(s), c = [0, 0, 0]; for (let i = 0; i < C * 3; i++) c[i % 3] += p[i] / C; l.push([s.id, 's', ...c.map(x => +x.toFixed(4)), pack(Array.from(p, (x, i) => x - c[i % 3]))]); } return { l }; },
    setState(d) {
      pull.grab = pull.auto = null; pull.lift = pull.side = 0; pull.rise = 1; acc = 0; for (const s of S) { if (s.mesh) { phys.remove(s.mesh, true); pickup.remove(s.mesh); s.mesh.removeFromParent(); s.proxy.removeFromParent(); } Object.assign(s, { st: 'box', ball: false, base: null, c: null, keep: null, crush: null, fly: null }); }
      for (const [id, k, x, y, z, b, ...q] of Array.isArray(d?.l) ? d.l : []) { const s = S[id]; if (!s || s.st !== 'box') continue; if (k === 't') { s.ball = true; binned(s, of('bin').length); continue; } if (![x, y, z].every(Number.isFinite)) continue; let p = null; if (k !== 'b') try { p = unpack(b); } catch { continue; } s.ball = k === 'b'; place(s); if (p) { for (let i = 0; i < C * 3; i++) p[i] += [x, y, z][i % 3]; draw(s, p); } else { const turn = [b, ...q.slice(0, 3)]; s.mesh.position.set(x, y, z); if (turn.length === 4 && turn.every(Number.isFinite)) s.mesh.quaternion.fromArray(turn).normalize(); else { s.mesh.rotation.set(id, id * 2, 0); q[3] = 1; } solid(s, !q[3]); continue; } s.st = 'rest'; still(s, true); }
      for (const s of of('rest')) if (!s.ball) pickup.adopt(s.mesh); level(); felt = -1; pose(); wake();
    } };
  // 露在盒外的那一截是軟的：盒子倒扣、或上面壓了東西，就被壓扁
  const crowd = () => { tuck = 1; if (open || pickup.held === box || !phys.live.get(box)?.body.isEnabled()) return 1; box.updateWorldMatrix(true, false); const up = new V(0, 1, 0).transformDirection(box.matrixWorld); if (up.y < .6) tuck = .88; let d = TIP; for (const x of [-.03, 0, .03]) d = Math.min(d, phys.reach(box, box.localToWorld(new V(x, SLOT + .001, 0)), up, TIP)); return Math.max(.04, d / TIP); };
  function pose() { if (!tip) return; const e = pull.rise, r = (e < 1 ? 1 - (1 - e) ** 3 * (1 - 1.4 * e) : 1) * squash, k = 1 + pull.lift / TIP; tip.position.set(0, SLOT, 0); tip.scale.set((.45 + .55 * Math.max(r, squash < 1 ? .8 : 0)) * (1 - .25 * Math.min(1, pull.lift / FREE)), Math.max(.04, r * k), (.45 + .55 * Math.max(r, squash < 1 ? .8 : 0)) * (1 - .25 * Math.min(1, pull.lift / FREE)) * tuck); tip.rotation.set(0, 0, -pull.side * 3); }
  return api;
}
