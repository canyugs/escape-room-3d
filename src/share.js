// Every model file brings its own copy of the paint, paper and steel that its neighbours use too, and three sends all of a material's settings again each time the next thing drawn has another one: on a slow computer that was most of the work of a frame.
// Surfaces that are the same in every respect get one material here, so they are drawn one after the other without sending it again
const own = /glass|bulb|diffuser|curtain|desk_lamp/; // these are changed in place later on (room-light.js, lights.js)
const SKIP = new Set(['uuid', 'id', 'version', '_listeners']), say = v => v?.isTexture ? 't' + v.id : v?.toArray ? v.toArray().join() : typeof v === 'function' ? String(v) : typeof v === 'object' ? JSON.stringify(v) : String(v);
export function shareMaterials(scene) {
  const known = new Map(), walk = (o, mine) => {
    mine ||= own.test(o.name) || own.test(o.userData.prop);
    if (o.isMesh && !mine && !Array.isArray(o.material)) {
      const m = o.material, key = [m.type, !!o.userData.lit, Object.keys(o.geometry.attributes), Object.keys(o.geometry.morphAttributes), ...Object.keys(m).filter(k => !SKIP.has(k)).sort().map(k => k + say(m[k]))].join('|'); // the shape's data has a say in the shader as well
      const same = known.get(key); if (same) o.material = same; else known.set(key, m);
    }
    for (const c of o.children) walk(c, mine);
  };
  walk(scene, false);
}
