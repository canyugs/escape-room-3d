// 電腦與電視：把 src/modules/screens 的畫布貼到 <名稱>__screen 上。
import * as T from 'three';
export function create(ctx) {
  const { world, modules } = ctx, S = modules.screens, list = {}; if (!S) return null;
  for (const [name, make] of [['computer', S.createComputer], ['tv', S.createTV]]) {
    const mesh = world.get(name + '__screen'); if (!make || !mesh) continue; const opts = { onSound: n => ctx.sound(n, mesh, .5), onChange: () => ctx.save() }, unit = make(opts); unit.power(false); const tex = new T.CanvasTexture(unit.canvas); tex.colorSpace = T.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = T.LinearMipmapLinearFilter;
    mesh.material = new T.MeshStandardMaterial({ color: '#050607', roughness: .22, emissive: '#fff', emissiveMap: tex, emissiveIntensity: 1.15 }); mesh.castShadow = false; list[name] = { unit, tex, mesh, name, blank: unit.getState() };
  }
  let sound = null, vol = .5, flick = 0; const tv = list.tv, chan = () => { const s = tv.unit.getState(); return s.channel ?? s.ch ?? 0; };
  const sync = () => { if (tv) { sound?.stop(); const s = tv.unit.getState(); vol = s.volume ?? vol; sound = tv.unit.isOn() ? ctx.audio?.loop('tv_channel_' + (chan() + 1), { volume: vol * .6, position: tv.mesh.getWorldPosition(new T.Vector3()) }) : null; world.tv.intensity = tv.unit.isOn() ? 1.1 : 0; } fan?.stop(); fan = list.computer?.unit.isOn() ? ctx.audio?.loop('computer_fan', { volume: .12, position: [-1.6, .4, -1] }) : null; }; let fan = null;
  const power = (s, on) => { s.unit.power(on); if (s === tv) ctx.sound(on ? 'tv_on' : 'tv_off', s.mesh, .6); sync(); ctx.save(); };
  const frame = m => { const b = new T.Box3().setFromBufferAttribute(m.geometry.attributes.position).getSize(new T.Vector3()).multiply(m.getWorldScale(new T.Vector3())), w = Math.max(b.x, b.z), n = new T.Vector3().fromBufferAttribute(m.geometry.attributes.normal, 0).transformDirection(m.matrixWorld), c = new T.Box3().setFromObject(m).getCenter(new T.Vector3()), t = Math.tan(world.camera.fov * Math.PI / 360), d = Math.max(w * 9 / 16 * 1.22 / (2 * t), w * 1.05 / (2 * t * world.camera.aspect)); return ctx.viewFrom(c.clone().addScaledVector(n, d), c); };
  const api = { list, reach: 4.6, prompt: o => (o.userData.prop === 'tv' ? (tv?.unit.isOn() ? '操作電視' : '開電視') : '使用電腦'),
    use(o) { const s = list[o.userData.prop === 'tv' ? 'tv' : 'computer']; if (!s) return; if (!s.unit.isOn()) power(s, true);
      if (s === tv) { const act = fn => () => { fn(); sync(); ctx.save(); }; ctx.mode({ id: 'tv', bar: [['電源', () => { power(tv, !tv.unit.isOn()); }], ['上一台', act(() => tv.unit.prevChannel())], ['下一台', act(() => tv.unit.nextChannel())], ['小聲', act(() => tv.unit.setVolume(vol = Math.max(0, vol - .1)))], ['大聲', act(() => tv.unit.setVolume(vol = Math.min(1, vol + .1)))]] }); return; }
      let down = false; const uv = e => ctx.rayUV(e, s.mesh);
      ctx.mode({ id: 'computer', view: frame(s.mesh), reframe: () => frame(s.mesh), text: () => s.unit.acceptsText?.(), bar: [['關機', () => { power(s, false); ctx.leave(); }]], pointer(type, e) { const h = uv(e); if (type === 'down') down = !!h; if (h) s.unit.pointer(type, h.x, h.y, e); else if (down && type === 'up') s.unit.pointer('up', 0, 0, e); if (type === 'up') down = false; }, key: e => s.unit.key(e) }); },
    update(dt) { for (const s of Object.values(list)) if (s.unit.update(dt)) s.tex.needsUpdate = true; if (tv?.unit.isOn()) { flick += dt; world.tv.intensity = 1 + .18 * Math.sin(flick * 2.3) + .1 * Math.sin(flick * 7.1); } }, sync,
    getState: () => Object.fromEntries(Object.values(list).map(s => [s.name, s.unit.getState()])), setState(st) { for (const s of Object.values(list)) { const v = st?.[s.name] || s.blank; s.unit.setState(v); if (typeof v.on === 'boolean' && s.unit.isOn() !== v.on) s.unit.power(v.on); s.tex.needsUpdate = true; } sync(); } };
  for (const n of ['computer', 'tv']) if (list[n]) ctx.register(world.props[n], api); if (list.computer) for (const n of ['keyboard', 'mouse']) ctx.register(world.props[n], api); return api;
}
