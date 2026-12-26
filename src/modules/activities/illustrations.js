// 簡單手繪風插圖。每個圖畫在以 (0,0) 為中心、約 380×300 的範圍內，再縮放到指定的框裡。
const TAU = Math.PI * 2;

export function drawArt(g, name, x, y, w, h, ink, accent, seed = 1) {
  const s = Math.min(w / 400, h / 320);
  let a = seed * 9301 + name.length * 49297;
  const r = () => { a = (a * 9301 + 49297) % 233280; return a / 233280; };
  const j = () => (r() - 0.5) * 3;
  g.save(); g.translate(x + w / 2, y + h / 2); g.scale(s, s);
  g.lineWidth = 5; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = ink; g.setLineDash([]);
  const paint = (p, fill) => {
    if (fill) { g.save(); g.fillStyle = fill; g.fill(p); g.restore(); }
    g.stroke(p);
  };
  const path = (pts, close, fill) => {
    const p = new Path2D();
    pts.forEach(([px, py], i) => i ? p.lineTo(px + j(), py + j()) : p.moveTo(px, py));
    if (close) p.closePath();
    paint(p, fill);
  };
  const line = (...pts) => path(pts);
  const oval = (cx, cy, rx, ry = rx, fill) => { const p = new Path2D(); p.ellipse(cx, cy, rx, ry, 0, 0, TAU); paint(p, fill); };
  const curve = (d, fill) => paint(new Path2D(d), fill);
  const star = (cx, cy, rr) => {
    const pts = [];
    for (let i = 0; i < 10; i++) { const q = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? rr * 0.45 : rr; pts.push([cx + Math.cos(q) * d, cy + Math.sin(q) * d]); }
    g.save(); g.lineWidth = 2.5; path(pts, true, accent); g.restore();
  };
  const dashed = (dash, ...pts) => { g.save(); g.setLineDash(dash); g.lineWidth = 3; line(...pts); g.restore(); };
  const chart = (stars, links) => { links.forEach(([p, q]) => dashed([8, 9], [stars[p][0], stars[p][1]], [stars[q][0], stars[q][1]])); stars.forEach(p => star(p[0], p[1], p[2] || 13)); };
  const label = (t, cx, cy) => { g.save(); g.fillStyle = ink; g.font = '600 26px "PingFang TC","Microsoft JhengHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, cx, cy); g.restore(); };
  const ground = (y0 = 120) => line([-180, y0], [-60, y0 - 4], [70, y0 + 3], [180, y0]);

  const ART = {
    rain() { curve('M-120-40 C-170-40-170-110-110-105 C-100-160-10-165 10-120 C40-160 130-140 120-90 C180-90 170-30 120-35 Z', accent); for (let i = 0; i < 14; i++) { const px = -120 + i * 18, py = 5 + (i % 3) * 34; line([px, py], [px - 10, py + 28]); } },
    umbrella() { curve('M-160 0 C-150-160 150-160 160 0 C130-30 90-30 55 0 C25-30-25-30-55 0 C-90-30-130-30-160 0 Z', accent); line([0, -120], [0, -140]); line([0, -20], [0, 105]); curve('M0 105 C0 145-45 145-45 110'); },
    house() { path([[-110, -10], [-110, 120], [110, 120], [110, -10]]); path([[-145, 0], [0, -125], [145, 0]], true, accent); path([[-25, 120], [-25, 45], [30, 45], [30, 120]]); path([[45, 15], [90, 15], [90, 60], [45, 60]], true); line([67, 15], [67, 60]); ground(); },
    sun() { oval(0, 0, 62, 62, accent); for (let i = 0; i < 12; i++) { const q = i * TAU / 12, d = i % 2 ? 112 : 138; line([Math.cos(q) * 85, Math.sin(q) * 85], [Math.cos(q) * d, Math.sin(q) * d]); } },
    moon() { curve('M30-120 C-110-130-150 90 0 120 C50 130 95 105 115 70 C0 100-50-60 30-120 Z', accent); star(95, -80, 22); star(140, 5, 13); star(-145, -60, 15); },
    stars() { for (let i = 0; i < 16; i++) star(-170 + r() * 340, -115 + r() * 230, 5 + r() * 15); },
    pot() { curve('M-110-30 L-95 85 Q-90 110-60 110 L60 110 Q90 110 95 85 L110-30 Z', accent); curve('M-125-32 L125-32 M-112-45 Q0-110 112-45'); oval(0, -84, 18, 9); curve('M-108 5 h-40 v28 h44 M108 5 h40 v28 h-44 M-35-105 q-18-20 0-40 M30-105 q18-20 0-40'); },
    bowl() { curve('M-140-10 C-130 130 130 130 140-10 Z', accent); oval(0, -10, 140, 26); curve('M-55 110 L55 110 M-40-45 q-20-30 0-55 M10-45 q20-30 0-55 M60-45 q-20-30 0-55'); },
    bread() { curve('M-120-30 C-160-110-60-130 0-112 C60-130 160-110 120-30 L110 100 L-110 100 Z', accent); curve('M-60-20 q20-18 45-6 M15 25 q22-16 45-2 M-55 55 q18-14 40-4'); },
    fish() { curve('M-140 0 C-70-90 60-80 100 0 C60 80-70 90-140 0 Z', accent); path([[100, 0], [160, -55], [150, 55]], true, accent); oval(-85, -15, 9, 9, ink); curve('M-40-30 q25 30 0 60'); },
    cup() { curve('M-90-55 L-75 90 Q-70 108-45 108 L45 108 Q70 108 75 90 L90-55 Z', accent); oval(0, -55, 90, 18); curve('M86-25 C160-30 140 60 76 50 M-25-90 q-18-22 0-42 M22-90 q18-22 0-42'); },
    teapot() { curve('M-100 5 C-150 0-140-55-175-65 M95-15 C175-30 175 85 90 70 M-55-42 Q0-75 55-42'); oval(0, 25, 105, 80, accent); oval(0, -74, 17, 13, accent); ground(108); },
    window() { path([[-125, -135], [125, -135], [125, 120], [-125, 120]], true, accent); line([0, -135], [0, 120]); line([-125, -10], [125, -10]); path([[-150, 120], [150, 120], [150, 138], [-150, 138]], true); oval(62, -72, 25); },
    watering() { path([[-60, -40], [70, -40], [60, 100], [-50, 100]], true, accent); curve('M70-10 C150-20 140 80 65 70 M-55 40 L-150-45 M-40-40 C-30-110 50-110 55-40'); line([-170, -30], [-130, -68]); for (let i = 0; i < 5; i++) line([-168 - i * 4, -5 + i * 16], [-174 - i * 4, 7 + i * 16]); },
    leaf() { curve('M-150 90 C-140-90 40-140 160-100 C150 50-10 140-150 90 Z', accent); curve('M-175 115 C-60 40 30-20 140-85 M-75 40 L-80-35 M-20 3 L-15-70 M-60 33 L30 55 M5-15 L90 5'); },
    plant() { for (const [dx, dy, q] of [[-55, -75, -0.6], [55, -90, 0.6], [-85, -20, -1.1], [85, -30, 1.1], [0, -105, 0]]) { line([0, 45], [dx * 0.8, dy + 35]); g.save(); g.translate(dx, dy); g.rotate(q); oval(0, 0, 28, 48, accent); g.restore(); } path([[-70, 45], [70, 45], [50, 135], [-50, 135]], true, accent); },
    cactus() { curve('M-35 60 L-35-90 C-35-140 35-140 35-90 L35 60 Z', accent); curve('M-35 0 C-110 5-105-20-105-60 C-105-85-75-85-72-60 L-70-35 L-35-35 M35 20 C105 25 105-5 105-40 C105-68 75-68 72-40 L70-12 L35-15'); path([[-65, 60], [65, 60], [50, 135], [-50, 135]], true, accent); for (let i = 0; i < 9; i++) line([-18 + (i % 3) * 18, -95 + i * 15], [-13 + (i % 3) * 18, -101 + i * 15]); },
    flower() { line([0, 0], [-8, 135]); curve('M-5 90 C-60 90-80 55-80 45 C-40 40-10 60-5 90 M-3 75 C45 70 70 40 70 30 C35 25 0 45-3 75'); for (let i = 0; i < 6; i++) { const q = i * TAU / 6; oval(Math.cos(q) * 55, -45 + Math.sin(q) * 55, 34, 34, accent); } oval(0, -45, 27, 27, '#f4d35e'); },
    mushroom() { curve('M-45 10 C-30 70-55 115-30 125 L35 125 C55 110 30 70 45 10'); curve('M-150 0 C-140-150 140-150 150 0 C80 25-80 25-150 0 Z', accent); oval(-60, -55, 20, 16, '#fff'); oval(45, -75, 16, 13, '#fff'); oval(80, -25, 13, 10, '#fff'); ground(128); },
    seed() { ground(60); for (const [px, hh] of [[-120, 0], [0, 45], [120, 95]]) { oval(px, 90, 18, 12, accent); if (hh) { line([px, 80], [px, 60 - hh]); curve(`M${px} ${60 - hh} c-40 5-50-25-48-35 c25-5 45 8 48 35 c3-27 23-40 48-35 c2 10-8 40-48 35`, accent); } } },
    telescope() { line([0, 0], [-75, 130]); line([0, 0], [75, 130]); line([0, 0], [5, 135]); g.save(); g.rotate(-0.45); path([[-130, -55], [95, -75], [95, 0], [-130, -15]], true, accent); path([[95, -80], [135, -83], [135, 7], [95, 4]], true, accent); path([[-130, -48], [-160, -46], [-160, -20], [-130, -22]], true); g.restore(); star(135, -125, 18); },
    dipper() { chart([[-175, 45], [-120, 30], [-75, 35], [-25, 55], [-15, 100], [55, 105], [70, 55], [145, -120, 22]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]]); dashed([3, 10], [58, 88], [142, -105]); label('北極星', 70, -122); label('北斗七星', -105, 100); },
    arc() { chart([[-170, -115], [-120, -95], [-80, -60], [-55, -20], [15, 45, 24], [110, 100, 20]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]]); label('大角星', 95, 35); label('角宿一', 110, 140); label('斗柄', -150, -65); },
    summer() { chart([[-80, -105, 24], [120, -35, 18], [-30, 105, 20]], [[0, 1], [1, 2], [2, 0]]); label('織女星', -145, -105); label('天津四', 130, 5); label('牛郎星', 45, 118); },
    square() { chart([[-100, -100, 16], [105, -90, 16], [110, 95, 16], [-95, 105, 16]], [[0, 1], [1, 2], [2, 3], [3, 0]]); },
    orion() { chart([[-55, -115, 21], [75, -105], [-20, -5], [10, -15], [40, -25], [-45, 100], [90, 90, 21], [-150, 100, 24]], [[0, 1], [0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6], [5, 6]]); dashed([3, 10], [-35, 5], [-135, 88]); label('天狼星', -135, 135); label('腰帶', 100, -18); },
    phases() { [[-130, 1], [0, 2], [130, 3]].forEach(([px, k]) => { g.save(); g.fillStyle = ink; g.globalAlpha = 0.75; g.beginPath(); g.arc(px, -10, 52, 0, TAU); g.fill(); g.restore(); g.save(); g.fillStyle = '#f2d675'; g.beginPath(); if (k === 2) g.arc(px, -10, 52, 0, TAU); else g.arc(px, -10, 52, -Math.PI / 2, Math.PI / 2, k === 3); g.fill(); g.restore(); oval(px, -10, 52); }); label('上弦', -130, 80); label('滿月', 0, 80); label('下弦', 130, 80); },
    train() { path([[-165, -75], [120, -75], [170, 0], [170, 65], [-165, 65]], true, accent); for (let i = 0; i < 3; i++) path([[-140 + i * 80, -48], [-80 + i * 80, -48], [-80 + i * 80, 2], [-140 + i * 80, 2]], true, '#fff'); oval(-100, 80, 26, 26, ink); oval(105, 80, 26, 26, ink); line([-185, 110], [185, 110]); },
    sea() { oval(70, -55, 45, 45, accent); line([-185, -5], [185, -5]); for (let i = 0; i < 4; i++) curve(`M${-170 + i * 12} ${30 + i * 30} q25-20 50 0 t50 0 t50 0 t50 0 t50 0 t50 0`); },
    boat() { curve('M-150 20 L150 20 L95 90 L-95 90 Z', accent); line([0, 20], [0, -130]); path([[8, -125], [115, 0], [8, 0]], true, accent); path([[-8, -90], [-90, 0], [-8, 0]], true); curve('M-180 115 q22-18 45 0 t45 0 t45 0 t45 0 t45 0 t45 0 t45 0 t45 0'); },
    lighthouse() { path([[-55, 125], [-35, -60], [35, -60], [55, 125]], true, '#fff'); path([[-45, 30], [45, 30], [49, 75], [-50, 75]], true, accent); path([[-30, -60], [-30, -100], [30, -100], [30, -60]], true, '#f4d35e'); path([[-45, -100], [0, -140], [45, -100]], true, accent); line([55, -90], [160, -115]); line([55, -75], [160, -50]); line([-55, -90], [-160, -115]); ground(128); },
    envelope() { path([[-160, -90], [160, -90], [160, 100], [-160, 100]], true, '#fff'); line([-160, -90], [0, 25], [160, -90]); path([[95, 25], [138, 25], [138, 75], [95, 75]], true, accent); },
    mountain() { path([[-185, 60], [-90, -80], [-35, -10], [40, -120], [185, 60]], true, accent); line([-185, 90], [185, 90]); for (let i = 0; i < 24; i++) line([-170 + (i % 8) * 46, 110 + Math.floor(i / 8) * 18], [-166 + (i % 8) * 46, 100 + Math.floor(i / 8) * 18]); },
    map() { path([[-160, -100], [-55, -125], [55, -90], [160, -115], [160, 100], [55, 125], [-55, 90], [-160, 115]], true, accent); line([-55, -125], [-55, 90]); line([55, -90], [55, 125]); g.save(); g.setLineDash([10, 12]); curve('M-125 65 C-70-20 20 80 100-30'); g.restore(); line([88, -48], [116, -18]); line([116, -48], [88, -18]); },
    snail() { curve('M-160 100 L110 100 C150 100 140 40 150 0 C160-35 115-40 105-5 L95 55 L-100 60 Z', '#f0c9a0'); oval(-25, -5, 92, 85, accent); curve('M-25-5 c25-5 28 35-3 35 c-42 0-45-65 3-68 c62-4 68 105-8 105'); line([125, -20], [115, -80]); line([140, -18], [165, -72]); oval(115, -86, 8, 8, ink); oval(167, -78, 8, 8, ink); curve('M122 22 q14 10 26-2'); },
    key() { oval(-90, 0, 62, 62, accent); oval(-105, 0, 17); line([-28, -12], [150, -12], [150, 12], [120, 12], [120, 45], [98, 45], [98, 12], [70, 12], [70, 35], [48, 35], [48, 12], [-28, 12]); },
    lamp() { line([5, -20], [5, 105]); path([[-95, -20], [-45, -120], [60, -120], [110, -20]], true, accent); oval(5, 118, 75, 16, accent); for (const px of [-70, 5, 85]) line([px, 0], [px * 1.3, 38]); },
    clock() { oval(-82, -90, 34, 25, accent); oval(82, -90, 34, 25, accent); line([-60, 105], [-80, 140]); line([60, 105], [80, 140]); oval(0, 10, 112, 112, '#fff'); for (let i = 0; i < 12; i++) { const q = i * TAU / 12; line([Math.cos(q) * 90, 10 + Math.sin(q) * 90], [Math.cos(q) * 101, 10 + Math.sin(q) * 101]); } line([0, 10], [-44, -16]); line([0, 10], [66, -28]); },
    clockquarter() { oval(0, 0, 130, 130, '#fff'); for (let i = 0; i < 12; i++) { const q = i * TAU / 12; line([Math.cos(q) * 108, Math.sin(q) * 108], [Math.cos(q) * 120, Math.sin(q) * 120]); } line([0, 0], [96, 0]); const h = 7.5 * TAU / 360; line([0, 0], [Math.cos(h) * 66, Math.sin(h) * 66]); oval(0, 0, 7, 7, ink); },
    kite() { path([[0, -135], [90, -40], [0, 75], [-90, -40]], true, accent); line([0, -135], [0, 75]); line([-90, -40], [90, -40]); curve('M0 75 C40 110-40 115 25 140'); for (const [px, py] of [[14, 98], [-6, 122]]) path([[px - 15, py - 10], [px + 15, py + 10], [px + 15, py - 10], [px - 15, py + 10]], true, accent); },
    plane() { path([[-170, -10], [170, -105], [40, 100], [-5, 30]], true, '#fff'); path([[-5, 30], [170, -105], [-25, 100]], true, accent); g.save(); g.setLineDash([9, 12]); curve('M-180 100 C-120 130-80 60-40 90'); g.restore(); },
    bird() { curve('M-85 0 L-175-35 L-170 20 L-75 40', accent); line([-20, 70], [-25, 115]); line([30, 68], [35, 115]); oval(-5, 10, 90, 68, accent); oval(72, -50, 46, 43, accent); path([[112, -62], [158, -45], [112, -35]], true, '#e8a33d'); oval(84, -60, 7, 7, ink); curve('M-55 0 C-10-20 40 10 25 45 C-10 55-45 35-55 0'); line([-160, 118], [160, 116]); },
    tree() { curve('M-20 120 L-12 20 L12 20 L22 120 Z', '#b08560'); curve('M-30 35 C-140 50-160-50-90-65 C-100-140 20-165 50-105 C130-125 175-20 100 0 C110 45 40 55 20 35 Z', accent); ground(122); },
    compass() { oval(0, 15, 118, 118, '#fff'); path([[0, -78], [26, 15], [-26, 15]], true, accent); path([[0, 108], [26, 15], [-26, 15]], true); oval(0, 15, 9, 9, ink); label('北', 0, -130); },
    scale() { line([0, -100], [0, 100]); path([[-60, 125], [60, 125], [0, 95]], true, accent); line([-135, -85], [135, -85]); for (const px of [-135, 135]) { line([px - 50, 10], [px, -85], [px + 50, 10]); curve(`M${px - 58} 10 Q${px} 60 ${px + 58} 10 Z`, accent); } },
    dots() { path([[-90, -60], [-30, -60], [-30, 0], [-90, 0]], true, accent); line([-30, -60], [30, -60], [30, 0]); line([90, 60], [90, 120], [30, 120]); for (let i = 0; i < 6; i++) for (let k = 0; k < 5; k++) oval(-150 + i * 60, -120 + k * 60, 5, 5, ink); },
    spinner() { for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(0, 10); g.arc(0, 10, 115, i * TAU / 6, (i + 1) * TAU / 6); g.closePath(); g.fillStyle = ['#e0685a', '#f0cc52', '#5a86c5'][i % 3]; g.fill(); g.stroke(); } line([0, 10], [55, -135]); },
    scissors() { path([[-70, 52], [95, -125], [15, 5]], true, '#fff'); path([[70, 52], [-95, -125], [-15, 5]], true, '#fff'); oval(-105, 75, 45, 36, accent); oval(105, 75, 45, 36, accent); oval(0, -22, 8, 8, ink); },
    pencil() { g.save(); g.rotate(-0.55); path([[-140, -28], [95, -28], [95, 28], [-140, 28]], true, accent); path([[95, -28], [160, 0], [95, 28]], true, '#f0d3a8'); path([[140, -9], [160, 0], [140, 9]], true, ink); path([[-175, -28], [-140, -28], [-140, 28], [-175, 28]], true, '#e58f8f'); g.restore(); },
    chair() { line([0, 38], [0, 95]); line([-90, 115], [0, 95], [90, 115]); line([-50, -20], [-55, 10]); line([45, -20], [50, 10]); path([[-70, -130], [60, -130], [50, -20], [-60, -20]], true, accent); path([[-85, 10], [85, 10], [80, 38], [-80, 38]], true, accent); for (const px of [-90, 0, 90]) oval(px, 128, 11, 11, ink); },
    stretch() { line([0, -50], [8, 50]); line([0, -30], [-70, -75], [-48, -142]); line([0, -30], [70, -70], [55, -140]); line([8, 50], [-40, 135]); line([8, 50], [55, 135]); oval(0, -82, 32, 32, accent); ground(140); },
  };
  (ART[name] || (() => { path([[-120, -90], [120, -90], [120, 90], [-120, 90]], true); label(`缺少插圖：${name}`, 0, 8); }))();
  g.restore();
}
