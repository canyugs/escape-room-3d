// 葉子壓到東西時的樣子：碰到的每一個面，都把越過去的葉子推回面上，再往旁邊攤開；離開後慢慢彈回。
// 只改畫面與影子（頂點著色器），力道在 physics.js 的 give()；壓在哪裡也是問它。沒壓到時一個頂點都不動。
import * as T from 'three';
const V = T.Vector3, Q = T.Quaternion, MOST = 6, BACK = .35, LAYER = .02, THIN = 2e-4;   // 最多同時六個面；彈回的快慢（秒）；壓扁的葉子疊成多厚（公尺）
const HEAD = `uniform vec4 uFace[${MOST}]; uniform vec4 uSpot[${MOST}]; uniform vec2 uSoft[${MOST}]; uniform vec3 uRoot;
vec3 bend(vec3 p, inout vec3 nrm) {
  for (int i = 0; i < ${MOST}; i++) { float D = uSoft[i].x; if (D <= 0.) continue; vec3 n = uFace[i].xyz; float d = dot(n, p) + uFace[i].w; if (d >= D) continue;
    vec3 c = p - uSpot[i].xyz; c -= n * dot(n, c); float a = 1. - smoothstep(uSpot[i].w, uSoft[i].y, length(c)); if (a <= 0.) continue;
    float s = exp((d - D) / D); vec3 r = p - uRoot; float h = dot(n, r), len = length(r); vec3 t = r - n * h; float w = length(t), h1 = h + (D * s - d) * a;
    p = uRoot + n * h1 + t * (w > 1e-4 ? clamp(sqrt(max(len * len - h1 * h1, 0.)) / w, 1., 1.5) : 1.); nrm = normalize(nrm + n * dot(nrm, n) * a * (1. / max(s, .12) - 1.)); }
  for (int i = 0; i < ${MOST}; i++) if (uSoft[i].x > 0. && uSpot[i].w > 5.) p += uFace[i].xyz * max(0., .0004 - dot(uFace[i].xyz, p) - uFace[i].w);
  return p; }
`;
// 面太多時只留壓得最多的，但牆和地板一定留：倒在牆邊又壓著幾樣小東西時，牆原本會被踢腳板和小東西擠掉，葉子就伸進牆裡好幾公分
const keep = l => { if (l.length <= MOST) return l; const some = new Set([...l.filter(g => g.who === 'wall'), ...l.filter(g => g.who !== 'wall')].slice(0, MOST)); return l.filter(g => some.has(g)); };
export function create(ctx) {
  const { physics: P, world } = ctx, list = [], v = new V(), m4 = new T.Matrix4();
  const patch = (mat, u, lit) => { const old = mat.onBeforeCompile, key = mat.customProgramCacheKey.call(mat); mat.onBeforeCompile = (s, r) => { old?.call(mat, s, r); Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD); s.vertexShader = lit ? s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 bent = bend(position, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = bent;') : s.vertexShader.replace('#include <begin_vertex>', 'vec3 none = vec3(0., 1., 0.); vec3 transformed = bend(position, none);'); }; mat.customProgramCacheKey = () => key + (lit ? 'bend' : 'bend-shadow'); mat.needsUpdate = true; };
  for (const i of P.live.values()) { const f = i.lax; if (!f) continue; i.o.updateWorldMatrix(true, true); const inv = i.o.matrixWorld.clone().invert(), skins = []; i.o.traverse(m => { if (!m.isMesh || m.layers.mask !== 1 || !f.skin.test(m.material.name)) return; const to = inv.clone().multiply(m.matrixWorld).invert(), a = () => Array.from({ length: MOST }, () => new T.Vector4()), u = { uFace: { value: a() }, uSpot: { value: a() }, uSoft: { value: Array.from({ length: MOST }, () => new T.Vector2()) }, uRoot: { value: f.root.clone().applyMatrix4(to) } };
      m.material = m.material.clone(); patch(m.material, u, true); m.customDepthMaterial = new T.MeshDepthMaterial(); m.customDistanceMaterial = new T.MeshDistanceMaterial(); patch(m.customDepthMaterial, u); patch(m.customDistanceMaterial, u); skins.push({ m, u, to, k: to.getMaxScaleOnAxis() }); }); if (skins.length) list.push({ i, f, skins, faces: [], was: new T.Matrix4() }); }
  // 碰到的點依「誰、朝哪個方向」併成幾個面（小東西只留壓得最多的那一面，不然幾面一起推會把葉子扯長），座標換到這樣東西自己身上。牆和地板是整面的，其他東西只在碰到的範圍附近有效
  const gather = e => { const { i, f } = e, q = new Q().copy(i.body.rotation()).invert(), t = new V().copy(i.body.translation()), got = []; for (const h of [...P.feel(i), ...P.around(i) /* 小東西擋在前面，或葉子往旁邊攤開時，沒有一根碰到牆，葉子還是可能過去 */]) { const n = h.n.clone().applyQuaternion(q), at = h.at.clone().sub(t).applyQuaternion(q), who = h.wall ? 'wall' : h.own?.body ? h.own : 'solid'; let g = got.find(g => g.who === who && g.n.dot(n) > .9); if (!g) got.push(g = { who, n, ats: [], far: 0, sum: new V() }); g.ats.push(at); g.sum.addScaledVector(n, h.far); g.far = Math.max(g.far, h.far); }
    got.sort((a, b) => b.sum.lengthSq() - a.sum.lengthSq()); return keep(got.filter((g, k) => typeof g.who === 'string' || g.who.chair || got.findIndex(x => x.who === g.who) === k)).map(g => { const n = g.sum.lengthSq() > 1e-12 ? g.sum.normalize() : g.n, at = new V(); for (const a of g.ats) at.addScaledVector(a, 1 / g.ats.length); return { who: g.who, n, w: -Math.max(...g.ats.map(a => a.dot(n))), at, r: g.who === 'wall' ? 9 : Math.max(...g.ats.map(a => a.distanceTo(at))) + .06 }; }); };
  const rest = (f, n) => -Math.min(...f.tips.map(p => p.dot(n)));   // 沒壓到時，這個方向最遠的葉尖在哪
  const update = (dt, now) => { for (const e of list) { const { i, f, skins } = e, on = i.body.isEnabled(), same = e.was.equals(i.o.matrixWorld) && !P.awake; if (same && !e.busy && !now) continue; e.was.copy(i.o.matrixWorld); const fresh = on ? gather(e) : [], k = 1 - Math.exp(-dt / BACK), used = new Set(); e.busy = false;
      for (const g of fresh) { const s = e.faces.filter(x => !used.has(x) && x.who === g.who && x.n.dot(g.n) > .6).sort((a, b) => b.n.dot(g.n) - a.n.dot(g.n))[0]; if (!s) { e.faces.push(g); used.add(g); continue; } used.add(s); const free = s.w >= rest(f, s.n); /* 本來沒壓到的，直接跟上 */ s.n.copy(g.n); s.at.copy(g.at); s.r = g.r; if (g.w < s.w || now || free) s.w = g.w; else if (g.w - s.w > 1e-5) { s.w += (g.w - s.w) * k; e.busy = true; } }
      e.faces = keep(e.faces.filter(s => { if (used.has(s)) return true; const w = rest(f, s.n); s.w += (w + .004 - s.w) * k; if (now || s.w > w) return false; return (e.busy = true); }).sort((a, b) => (rest(f, b.n) - b.w) - (rest(f, a.n) - a.w)));
      const deeps = e.faces.map(s => rest(f, s.n) - s.w), any = deeps.some(d => d > 1e-4);
      for (const { u, to, k: z } of skins) for (let j = 0; j < MOST; j++) { const s = e.faces[j], deep = deeps[j] ?? 0; u.uSoft.value[j].set(deep > 1e-4 ? Math.min(LAYER, deep * .5) * z : any && s?.who === 'wall' ? THIN * z /* 還沒壓到的牆：葉子被別的東西壓得攤開時，擋著就好 */ : 0, s ? (s.r + Math.max(s.r * .4, deep * 2)) * z : 0); if (!s) continue; const n = v.copy(s.n).transformDirection(to), F = u.uFace.value[j].set(n.x, n.y, n.z, 0), p = s.n.clone().multiplyScalar(-s.w).applyMatrix4(to); F.w = -(p.x * F.x + p.y * F.y + p.z * F.z); p.copy(s.at).applyMatrix4(to); u.uSpot.value[j].set(p.x, p.y, p.z, s.r * z); }
      world.shadows(skins.map(s => s.m)); } };
  return { list, update };
}
