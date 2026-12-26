// 書頁排版：把 books.data.js 的文字排到 canvas 上。
import { drawArt } from './illustrations.js';

export const PAGE_W = 768, PAGE_H = 1024;
const M = { x: 72, top: 118, bottom: 112 };
const SERIF = '"Songti TC","Noto Serif CJK TC","Noto Serif TC","PMingLiU",serif';
const SANS = '"PingFang TC","Noto Sans CJK TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
const NO_START = '，。、；：？！」』）》〉…—,.;:?!)';
const NO_END = '「『（《〈(';

function canvas(w, h) {
  const c = typeof document !== 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(w, h);
  c.width = w; c.height = h;
  return c;
}

// 中文逐字換行（含避頭尾），英數字保持成詞
function wrap(g, text, width) {
  const tokens = text.match(/[A-Za-z0-9.]+|[\s\S]/gu) || [];
  const lines = [[]];
  for (const t of tokens) {
    const cur = lines[lines.length - 1];
    if (cur.length && g.measureText(cur.join('') + t).width > width) {
      const next = [t];
      // 行首不能是標點、行尾不能是引號開頭：把上一行最後的字一起帶下來
      while (cur.length > 1 && (NO_START.includes(next[0]) || NO_END.includes(cur[cur.length - 1]))) next.unshift(cur.pop());
      lines.push(next);
    } else cur.push(t);
  }
  // 避免最後一行只剩一兩個字：從上一行帶幾個字下來
  if (lines.length > 1) {
    const last = lines[lines.length - 1], prev = lines[lines.length - 2];
    while (prev.length > 6 && (last.length < 4 || NO_START.includes(last[0]) || NO_END.includes(prev[prev.length - 1]))) last.unshift(prev.pop());
  }
  return lines.map(l => l.join(''));
}

// 回傳排版後的底端 y；draw=false 時只量不畫
function layout(g, book, src, k, draw, pageNo) {
  const width = PAGE_W - M.x * 2, { ink, accent } = book.colours, picture = !!book.picture;
  const body = (picture ? 44 : 34) * k, lh = body * 1.62;
  let y = M.top, prev = false, table = [];
  const text = (str, size, weight, family, align, indent = 0) => {
    g.font = `${weight} ${size}px ${family}`; g.fillStyle = ink; g.textAlign = align; g.textBaseline = 'middle';
    for (const l of wrap(g, str, width - indent)) {
      if (draw) g.fillText(l, align === 'center' ? PAGE_W / 2 : M.x + indent, y + size * 0.81);
      y += size * 1.62;
    }
  };
  const flushTable = () => {
    if (!table.length) return;
    const cols = table[0].length, cell = Math.min(width / cols, 92 * k), x0 = (PAGE_W - cell * cols) / 2;
    y += 14 * k;
    if (draw) {
      g.strokeStyle = ink; g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${cell * 0.48}px ${SANS}`;
      table.forEach((row, ry) => row.forEach((v, cx) => { g.lineWidth = 2; g.strokeRect(x0 + cx * cell, y + ry * cell, cell, cell); g.fillText(v, x0 + (cx + 0.5) * cell, y + (ry + 0.5) * cell); }));
      if (cols === 4 && table.length === 4 && /\d/.test(table[0].join(''))) {   // 4×4 數獨的粗框
        g.lineWidth = 6;
        for (let i = 0; i < 4; i++) g.strokeRect(x0 + (i % 2) * cell * 2, y + Math.floor(i / 2) * cell * 2, cell * 2, cell * 2);
      }
    }
    y += cell * table.length + 14 * k; table = [];
  };
  for (const raw of src.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('|')) { table.push(line.split('|').slice(1, -1).map(s => s.trim())); continue; }
    flushTable();
    const art = /^\[圖:([a-z]+)(?::(\d+))?\]$/.exec(line);
    let para = false;
    if (art) {
      const h = Math.min(Number(art[2] || 250), 600) * k;
      y += 8 * k;
      if (draw) drawArt(g, art[1], M.x, y, width, h, ink, accent, pageNo + 1);
      y += h + 14 * k;
    } else if (!line) y += lh * 0.45;
    else if (line === '>') y += lh * 0.55;
    else if (line.startsWith('## ')) { y += 10 * k; text(line.slice(3), body * 1.04, 700, SANS, 'left'); }
    else if (line.startsWith('# ')) {
      text(line.slice(2), body * 1.42, 700, SERIF, 'left');
      if (draw) { g.fillStyle = accent; g.fillRect(M.x, y + 2 * k, 88 * k, 6 * k); }
      y += 32 * k;
    } else if (line.startsWith('- ')) {
      if (draw) { g.fillStyle = accent; g.beginPath(); g.arc(M.x + 10, y + body * 0.81, 6 * k, 0, 7); g.fill(); g.strokeStyle = ink; g.lineWidth = 1.5; g.stroke(); }
      text(line.slice(2), body, 500, SERIF, 'left', 34 * k);
    } else if (line.startsWith('> ')) text(line.slice(2), body, 500, SERIF, 'center');
    else if (line.startsWith('^ ')) text(line.slice(2), body * 0.78, 500, SANS, 'center');
    else {
      if (prev) y += lh * 0.12;
      text(line, body, 500, SERIF, 'left');
      para = true;
    }
    prev = para;
  }
  flushTable();
  return y;
}

function paper(g, colour, seed) {
  g.fillStyle = colour; g.fillRect(0, 0, PAGE_W, PAGE_H);
  let a = seed * 77 + 5;
  const r = () => { a = (a * 9301 + 49297) % 233280; return a / 233280; };
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(90,70,40,${r() * 0.07})`; g.fillRect(r() * PAGE_W, r() * PAGE_H, 1 + r() * 2, 1 + r()); }
}

export function createBook(book) {
  const pageCount = book.pages.length, number = Number(String(book.id).replace(/\D/g, '')) || 1;
  const fits = new Map();
  // 超出版面時自動縮小字級；overflow=true 表示縮到最小還是放不下
  function fit(n) {
    if (!fits.has(n)) {
      const g = canvas(4, 4).getContext('2d'), limit = PAGE_H - M.bottom;
      let k = 1, height = layout(g, book, book.pages[n], k, false, n);
      while (height > limit && k > 0.6) { k -= 0.03; height = layout(g, book, book.pages[n], k, false, n); }
      fits.set(n, { scale: Math.round(k * 100) / 100, height: Math.round(height), limit, overflow: height > limit });
    }
    return fits.get(n);
  }

  function renderPage(n) {
    n = Math.max(0, Math.min(pageCount - 1, n | 0));
    const c = canvas(PAGE_W, PAGE_H), g = c.getContext('2d'), { ink, accent } = book.colours;
    paper(g, book.colours.paper, n + number * 31);
    const left = n % 2 === 0;
    // 裝訂側的陰影（偶數索引是左頁）
    const sx = left ? PAGE_W : 0, shade = g.createLinearGradient(sx, 0, sx + (left ? -52 : 52), 0);
    shade.addColorStop(0, 'rgba(60,40,20,.2)'); shade.addColorStop(1, 'rgba(60,40,20,0)');
    g.fillStyle = shade; g.fillRect(left ? PAGE_W - 52 : 0, 0, 52, PAGE_H);
    g.fillStyle = ink; g.globalAlpha = 0.65; g.font = `500 22px ${SANS}`; g.textBaseline = 'middle';
    g.textAlign = left ? 'left' : 'right'; g.fillText(book.title, left ? M.x : PAGE_W - M.x, 62);
    g.globalAlpha = 1; g.strokeStyle = accent; g.lineWidth = 2; g.beginPath(); g.moveTo(M.x, 88); g.lineTo(PAGE_W - M.x, 88); g.stroke();
    g.fillStyle = ink; g.font = `600 28px ${SERIF}`; g.textAlign = 'center'; g.fillText(String(n + 1), PAGE_W / 2, PAGE_H - 56);
    layout(g, book, book.pages[n], fit(n).scale, true, n);
    return c;
  }

  // 置中多行文字，太寬時自動縮小
  function centred(g, str, y, size, maxW, weight = 700, family = SERIF) {
    let lines;
    for (;;) { g.font = `${weight} ${size}px ${family}`; lines = wrap(g, str, maxW); if (lines.length <= 1 || size <= 40) break; size -= 2; }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => g.fillText(l, PAGE_W / 2, y + i * size * 1.3));
  }

  function coverBase(g) {
    g.fillStyle = book.colours.cover; g.fillRect(0, 0, PAGE_W, PAGE_H);
    let a = number * 131;
    const r = () => { a = (a * 9301 + 49297) % 233280; return a / 233280; };
    for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.07)'; g.fillRect(r() * PAGE_W, r() * PAGE_H, 1 + r() * 3, 1); }   // 布紋
    const edge = g.createLinearGradient(0, 0, 40, 0);
    edge.addColorStop(0, 'rgba(0,0,0,.35)'); edge.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = edge; g.fillRect(0, 0, 40, PAGE_H);
    return r;
  }

  function renderCover() {
    const c = canvas(PAGE_W, PAGE_H), g = c.getContext('2d'), { accent, title, ink, cover } = book.colours;
    const r = coverBase(g), style = book.cover.style;
    let titleY = 190, titleColour = title;
    if (style === 'frame') { g.strokeStyle = accent; g.lineWidth = 8; g.strokeRect(46, 46, PAGE_W - 92, PAGE_H - 92); g.lineWidth = 2; g.strokeRect(64, 64, PAGE_W - 128, PAGE_H - 128); }
    if (style === 'band') { g.fillStyle = accent; g.fillRect(0, 112, PAGE_W, 210); titleColour = luminance(accent) > 0.5 ? ink : '#fff6e6'; }
    if (style === 'stripes') { g.fillStyle = accent; for (let i = 0; i < 4; i++) { g.fillRect(0, 36 + i * 17, PAGE_W, 7); g.fillRect(0, PAGE_H - 92 + i * 17, PAGE_W, 7); } }
    if (style === 'dots') { g.fillStyle = accent; g.globalAlpha = 0.3; for (let y = 0; y < 16; y++) for (let x = 0; x < 12; x++) { g.beginPath(); g.arc(x * 68 + (y % 2) * 34, y * 68, 9, 0, 7); g.fill(); } g.globalAlpha = 1; g.fillStyle = cover; g.fillRect(60, 110, PAGE_W - 120, 210); }
    if (style === 'night') { g.fillStyle = accent; for (let i = 0; i < 90; i++) { g.globalAlpha = 0.3 + r() * 0.7; g.beginPath(); g.arc(r() * PAGE_W, r() * PAGE_H, 1 + r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; }
    if (style === 'label') { g.fillStyle = book.colours.paper; g.fillRect(90, 110, PAGE_W - 180, 210); g.strokeStyle = accent; g.lineWidth = 6; g.strokeRect(104, 124, PAGE_W - 208, 182); titleColour = ink; titleY = 196; }
    g.fillStyle = titleColour; centred(g, book.title, titleY, 82, style === 'label' ? PAGE_W - 240 : PAGE_W - 160);
    g.globalAlpha = 0.85; centred(g, book.kind, titleY + 82, 28, 500, 500, SANS); g.globalAlpha = 1;
    g.fillStyle = book.colours.paper; g.beginPath(); g.ellipse(PAGE_W / 2, 615, 235, 220, 0, 0, 7); g.fill();
    g.strokeStyle = accent; g.lineWidth = 6; g.stroke();
    drawArt(g, book.cover.art, PAGE_W / 2 - 180, 480, 360, 270, ink, accent, 3);
    g.fillStyle = title; centred(g, `${book.author}　著`, PAGE_H - 132, 38, 500, 600);
    return c;
  }

  function renderBack() {
    const c = canvas(PAGE_W, PAGE_H), g = c.getContext('2d');
    coverBase(g);
    g.fillStyle = book.colours.paper; g.fillRect(100, 340, PAGE_W - 200, 260);
    g.fillStyle = book.colours.ink; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `500 34px ${SERIF}`;
    const lines = wrap(g, book.blurb, PAGE_W - 280);
    lines.forEach((l, i) => g.fillText(l, 140, 470 + (i - (lines.length - 1) / 2) * 56));
    g.fillStyle = book.colours.title; centred(g, book.title, PAGE_H - 130, 34, 500, 600);
    return c;
  }

  function renderSpine() {
    const W = 128, c = canvas(W, PAGE_H), g = c.getContext('2d'), { cover, accent, title, paper: cream, ink } = book.colours;
    g.fillStyle = cover; g.fillRect(0, 0, W, PAGE_H);
    let colour = title;
    const bar = (y, h) => { g.fillStyle = accent; g.fillRect(0, y, W, h); };
    if (book.spine === 'bands') { bar(48, 22); bar(84, 8); bar(PAGE_H - 92, 8); bar(PAGE_H - 70, 22); }
    if (book.spine === 'gilt') { for (const y of [40, 54, PAGE_H - 60, PAGE_H - 46]) bar(y, 5); g.strokeStyle = accent; g.lineWidth = 4; g.strokeRect(14, 92, W - 28, 590); }
    if (book.spine === 'label') { g.fillStyle = cream; g.fillRect(12, 80, W - 24, 620); colour = ink; }
    if (book.spine === 'split') bar(PAGE_H - 270, 270);
    const chars = [...book.title], step = Math.min(84, 560 / chars.length), size = step * 0.86;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = colour; g.font = `700 ${size}px ${SERIF}`;
    chars.forEach((ch, i) => g.fillText(ch, W / 2, 115 + step * (i + 0.5)));
    g.fillStyle = book.spine === 'split' ? (luminance(accent) > 0.5 ? ink : '#fff6e6') : title; g.font = `600 34px ${SERIF}`;
    [...book.author].forEach((ch, i) => g.fillText(ch, W / 2, PAGE_H - 210 + i * 40));
    const shade = g.createLinearGradient(0, 0, W, 0);
    shade.addColorStop(0, 'rgba(0,0,0,.38)'); shade.addColorStop(0.3, 'rgba(255,255,255,.08)'); shade.addColorStop(0.75, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,.4)');
    g.fillStyle = shade; g.fillRect(0, 0, W, PAGE_H);
    return c;
  }

  return { pageCount, renderPage, renderCover, renderBack, renderSpine, fit };
}

function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}
