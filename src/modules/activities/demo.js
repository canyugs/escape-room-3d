import { books, createBook, createDrawing, TOOLS, COLOURS } from './index.js';
import { createAudio } from '../audio/index.js';

const $ = id => document.getElementById(id);
const audio = createAudio();
addEventListener('pointerdown', () => audio.unlock(), { capture: true });
addEventListener('keydown', () => audio.unlock(), { capture: true });

/* 書本：第 0 組是封面、書背、封底，之後每組兩頁 */
let data, book, spread = 0;
books.forEach(b => $('book').add(new Option(`${b.id}　${b.title}（${b.kind}）`, b.id)));
function show() {
  const list = spread === 0
    ? [book.renderBack(), book.renderSpine(), book.renderCover()]
    : [book.renderPage(spread * 2 - 2), ...(spread * 2 - 1 < book.pageCount ? [book.renderPage(spread * 2 - 1)] : [])];
  if (spread === 0) list[1].className = 'spine';
  $('spread').replaceChildren(...list);
  const pages = [spread * 2 - 2, spread * 2 - 1].filter(n => n >= 0 && n < book.pageCount);
  const notes = pages.map(n => ({ n, ...book.fit(n) })).filter(f => f.scale < 1).map(f => `第 ${f.n + 1} 頁字級縮為 ${Math.round(f.scale * 100)}%${f.overflow ? '，仍然放不下' : ''}`);
  $('info').textContent = `　${spread === 0 ? '封底／書背／封面' : `第 ${pages.map(n => n + 1).join('、')} 頁`}（共 ${book.pageCount} 頁）${notes.join('；')}`;
}
function open(id) { data = books.find(b => b.id === id); book = createBook(data); spread = 0; show(); }
function turn(d) {
  const max = Math.ceil(book.pageCount / 2), next = Math.max(0, Math.min(max, spread + d));
  if (next === spread) return;
  audio.play(spread === 0 ? 'book_open' : next === 0 ? 'book_close' : 'page_turn');
  spread = next; show();
}
$('book').onchange = e => open(e.target.value);
$('prev').onclick = () => turn(-1);
$('next').onclick = () => turn(1);
addEventListener('keydown', e => { if (e.target.tagName === 'SELECT') return; if (e.key === 'ArrowLeft') turn(-1); if (e.key === 'ArrowRight') turn(1); });
open(books[0].id);

/* 畫紙 */
const KEY = 'activities-demo-drawing';
const pad = $('pad'), view = pad.getContext('2d');
let dirty = true;
const drawing = createDrawing({
  onSound: name => audio.play(name, { volume: 0.7 }),
  onChange: () => { try { localStorage.setItem(KEY, JSON.stringify(drawing.getState())); } catch { $('bytes').textContent = '　無法存檔'; } dirty = true; bytes(); },
  onFull: () => { $('bytes').textContent = '　這張紙畫滿了'; },
});
pad.width = drawing.canvas.width; pad.height = drawing.canvas.height;
const bytes = () => { $('bytes').textContent = `　存檔大小 ${(drawing.stateSize() / 1024).toFixed(1)} KB`; };
function paint() { if (dirty) { view.drawImage(drawing.canvas, 0, 0); dirty = false; } requestAnimationFrame(paint); }
try { const saved = localStorage.getItem(KEY); if (saved) drawing.setState(saved); } catch { /* 沒有存檔也沒關係 */ }
bytes(); paint();

const send = (type, e) => { const r = pad.getBoundingClientRect(); if (drawing.pointer(type, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)) dirty = true; };
let active = null;
pad.addEventListener('pointerdown', e => { if (active !== null || e.button > 0) return; e.preventDefault(); active = e.pointerId; try { pad.setPointerCapture(active); } catch { /* 合成事件 */ } send('down', e); });
pad.addEventListener('pointermove', e => { if (e.pointerId !== active) return; const list = e.getCoalescedEvents?.() || []; (list.length ? list : [e]).forEach(c => send('move', c)); });
for (const t of ['pointerup', 'pointercancel']) pad.addEventListener(t, e => { if (e.pointerId !== active) return; active = null; send('up', e); });

function refresh() {
  const now = drawing.getTool();
  [...$('tools').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === now.tool));
  [...$('colours').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.color === now.color));
  $('colours').style.visibility = now.tool === 'eraser' ? 'hidden' : '';
  $('size').replaceChildren(...TOOLS[now.tool].sizes.map((s, i) => new Option(['細', '中', '粗'][i], s, false, s === now.size)));
}
for (const [name, t] of Object.entries(TOOLS)) {
  const b = document.createElement('button');
  b.textContent = t.label; b.dataset.tool = name;
  b.onclick = () => { drawing.setTool(name); refresh(); };
  $('tools').append(b);
}
for (const color of COLOURS) {
  const b = document.createElement('button');
  b.className = 'sw'; b.style.background = color; b.dataset.color = color; b.setAttribute('aria-label', `顏色 ${color}`);
  b.onclick = () => { drawing.setTool({ color }); refresh(); b.style.outline = ''; };
  $('colours').append(b);
}
$('size').onchange = e => drawing.setTool({ size: Number(e.target.value) });
$('undo').onclick = () => { drawing.undo(); dirty = true; };
$('clear').onclick = () => { drawing.clear(); dirty = true; };
refresh();
window.demo = { drawing, audio };   // 給自動測試用
