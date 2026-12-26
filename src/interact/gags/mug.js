// 馬克杯：往杯裡看太久，杯底會有一隻眼睛睜開回看你；互相瞪久了它會先眨眼認輸。轉開或離開就不見了。
import * as T from 'three';
const WAIT = 8, STARE = 10, N = 512;
export function create(ctx, G) {
  const mug = ctx.world.props.mug; let eye = null, g = null, tex = null, look = 0, t = 0, open = 0, red = 0, gone = false;
  const make = () => {
    const c = document.createElement('canvas'); c.width = c.height = N; g = c.getContext('2d'); tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
    // 杯底微微鼓起的一塊；邊緣漸漸透明，跟釉面接起來
    const r = .027, ring = new T.RingGeometry(0, r, 64, 16), p = ring.attributes.position, uv = ring.attributes.uv;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), k = Math.hypot(x, y) / r; uv.setXY(i, x / r / 2 + .5, y / r / 2 + .5); p.setZ(i, .0085 * (1 - k * k)); } ring.computeVertexNormals(); ring.rotateX(-Math.PI / 2);
    eye = new T.Mesh(ring, new T.MeshStandardMaterial({ map: tex, roughness: .16, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); eye.position.y = .0078; eye.receiveShadow = true; eye.visible = false; mug.add(eye);
  };
  const almond = (o, up, down) => { g.beginPath(); g.moveTo(66, 262); g.bezierCurveTo(150, 262 - up * o, 362, 262 - up * o, 446, 256); g.bezierCurveTo(372, 262 + down * o, 150, 262 + down * o, 66, 262); g.closePath(); };
  const paint = () => {
    const o = open, x = 256 + Math.sin(t * .9) * Math.max(0, Math.sin(t * .37)) * 34, y = 250 + Math.sin(t * .7) * 5, iris = 86, pupil = 34 + 9 * Math.sin(t * 1.3) + 14 * Math.min(1, t / 3); g.clearRect(0, 0, N, N);
    const skin = g.createRadialGradient(256, 256, 60, 256, 256, 254); skin.addColorStop(0, '#c2ad98'); skin.addColorStop(.45, '#c8baa5'); skin.addColorStop(.7, '#ccc1ad88'); skin.addColorStop(.97, '#cfc6b400'); g.globalAlpha = Math.min(1, o * 3); g.fillStyle = skin; g.fillRect(0, 0, N, N);
    g.strokeStyle = '#7d614e88'; g.lineCap = 'round'; for (const [k, w] of [[1.28, 7], [1.42, 3]]) { g.lineWidth = w; g.beginPath(); g.moveTo(82, 246 - 14 * k); g.bezierCurveTo(158, 250 - 178 * o * k + 20 * (1 - o), 354, 250 - 178 * o * k + 20 * (1 - o), 432, 240 - 14 * k); g.stroke(); }   // 雙眼皮的摺痕
    g.save(); almond(o, 178, 132); g.clip(); const w = g.createRadialGradient(256, 256, 30, 256, 256, 210); w.addColorStop(0, '#f7f3ec'); w.addColorStop(.7, '#e9ddd2'); w.addColorStop(1, '#c79c8c'); g.fillStyle = w; g.fillRect(0, 0, N, N);
    g.strokeStyle = `rgba(178,38,30,${.16 + red * .62})`; for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283 + (i * 7 % 5) * .09, r0 = 205, r1 = 112 + (i * 13 % 7) * 9 - red * 16; g.lineWidth = 1.2 + red * 2.2; g.beginPath(); g.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0 * .72); g.quadraticCurveTo(256 + Math.cos(a + .14) * 165, 256 + Math.sin(a + .14) * 120, 256 + Math.cos(a - .05) * r1, 256 + Math.sin(a - .05) * r1 * .8); g.stroke(); }
    const q = g.createRadialGradient(x, y, pupil * .8, x, y, iris); q.addColorStop(0, '#b57a2e'); q.addColorStop(.45, '#5f7a3c'); q.addColorStop(.86, '#2f5241'); q.addColorStop(1, '#14211c'); g.fillStyle = q; g.beginPath(); g.arc(x, y, iris, 0, 7); g.fill();
    g.lineWidth = 1.6; for (let i = 0; i < 90; i++) { const a = i / 90 * 6.283; g.strokeStyle = i % 3 ? '#e9d79a2e' : '#0a140f4d'; g.beginPath(); g.moveTo(x + Math.cos(a) * pupil, y + Math.sin(a) * pupil); g.lineTo(x + Math.cos(a + .05) * (iris - 6 - i * 7 % 14), y + Math.sin(a + .05) * (iris - 6 - i * 7 % 14)); g.stroke(); }
    g.fillStyle = '#060504'; g.beginPath(); g.arc(x, y, pupil, 0, 7); g.fill(); g.fillStyle = '#fffffff0'; g.beginPath(); g.ellipse(x - 30, y - 34, 17, 13, -.5, 0, 7); g.fill(); g.fillStyle = '#ffffff66'; g.beginPath(); g.arc(x + 30, y + 30, 8, 0, 7); g.fill();
    const lid = g.createLinearGradient(0, 262 - 134 * o, 0, 262 - 134 * o + 70); lid.addColorStop(0, '#2a150dc0'); lid.addColorStop(1, '#2a150d00'); g.fillStyle = lid; g.fillRect(0, 0, N, N); g.restore();
    almond(o, 178, 132); g.strokeStyle = '#4a2a1e'; g.lineWidth = 6; g.stroke(); g.lineWidth = 5; g.strokeStyle = '#21130d'; for (let i = 0; i <= 15; i++) { const k = i / 15, u = 1 - k, X = u ** 3 * 66 + 3 * u * u * k * 150 + 3 * u * k * k * 362 + k ** 3 * 446, Y = u ** 3 * 262 + 3 * u * u * k * (262 - 178 * o) + 3 * u * k * k * (262 - 178 * o) + k ** 3 * 256, l = 30 + 16 * Math.sin(k * 3.14); g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + (k - .5) * 26, Y - l * (o * 1.2 - .5), X + (k - .5) * 62, Y - l * (o * 1.5 - .5)); g.stroke(); } // 睫毛：閉眼朝下、睜眼朝上
    g.globalAlpha = 1; tex.needsUpdate = true;
  };
  const hide = () => { if (eye) eye.visible = false; look = t = open = red = 0; gone = false; };
  return { hide, get open() { return eye?.visible ? open : 0; }, get wait() { return look; },
    update(dt) {
      if (ctx.pickup.out !== mug) return; const inside = !!ctx.interact.inspect.state?.inside;
      if (!inside) { if (!eye?.visible) { look = 0; gone = false; return; } open = Math.max(0, open - dt / .16); if (!open) return hide(); return paint(); }
      if (gone) return; look += dt; if (look < WAIT) return;
      if (!eye) make(); if (!eye.visible) { eye.visible = true; ctx.sound('eyelid', mug); ctx.ui.toast('杯底有東西在看你。'); }
      t += dt; red = Math.min(1, Math.max(0, (t - 4) / 5)); const tremble = red > .6 ? Math.sin(t * 38) * .03 : 0;
      // 睜開（先瞇一下再張大）→ 偶爾眨一下 → 撐到眼睛紅了，認輸閉上
      const blink = Math.abs(t - 3.4) < .13 ? Math.abs(t - 3.4) / .13 : 1, wake = t < .9 ? .32 * Math.sin(Math.min(1, t / .9) * Math.PI * .5) * (t > .6 ? .55 : 1) : Math.min(1, .18 + (t - .9) / .35);
      open = t < STARE ? Math.min(1, wake * blink + tremble) : Math.max(0, 1 - (t - STARE) / .3); if (t >= STARE && !open) { eye.visible = false; gone = true; look = t = red = 0; ctx.sound('eyelid', mug); ctx.ui.toast('它先眨眼了，這局你贏。'); return; } paint();
    } };
}
