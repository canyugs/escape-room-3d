// 開場和選單的背景：真的房間畫面，縮小再放大就糊了，存成一張小圖。只在打開、視窗改大小、窗外天色變了一階時畫一次；蓋著的時候房間照走，但不再畫，按 ▶ 才接著畫。
// 房間還沒好之前，墊的是事先截好的小圖（src/back/，由 tests/backdrop.mjs 產生；樣式在 style.css 的 #back）。
export function createVeil(world, help) {
  const LOW = 96, box = document.querySelector('#back'), view = box.querySelector('canvas'), el = world.renderer.domElement; let up = false, stale = true, hue = '';
  const sheet = (src, w, h, c = document.createElement('canvas')) => { c.width = w; c.height = h; c.getContext('2d', { alpha: false, willReadFrequently: c === view }).drawImage(src, 0, 0, w, h); return c; };   // 留在畫面上的那張放一般記憶體，顯示卡重置也不會變空白
  const soft = c => { const o = sheet(c, c.width, c.height), g = o.getContext('2d'); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, y], i) => { g.globalAlpha = 1 / (i + 2); g.drawImage(c, x, y); }); return o; };   // 跟旁邊的點平均一次，放大才不會有格子
  const shoot = () => { let c = el, w = el.width, h = el.height; const W = Math.round(w / h * LOW); while (h > LOW * 2) c = sheet(c, w = Math.ceil(w / 2), h = Math.ceil(h / 2)); sheet(soft(sheet(soft(sheet(c, W, LOW)), W * 2, LOW * 2)), W * 4, LOW * 4, view); box.classList.add('real'); };
  addEventListener('resize', () => { stale = true; });
  return {
    render(dt) { const on = help.open; if (on !== up) { up = on; stale = true; box.classList.toggle('on', on); } if (on && hue !== world.L.hue) { world.instant(); stale = true; } hue = world.L.hue; if (on && !stale) { world.scene.updateMatrixWorld(); return; } /* 平常是畫的時候順便更新每樣東西的位置。不畫也要更新，不然還在掉的濕東西會被當成停在半空中，水一下就流光 */ stale = false; world.render(dt); if (on) shoot(); },   // 畫完要馬上抄走，下一格就拿不到了
    redo() { world.instant(); stale = true; },   // 還沒進房間就換了樣子（全部還原）：亮度直接到位，重拍一張
  };
}
