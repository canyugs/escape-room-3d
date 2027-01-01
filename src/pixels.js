// How many pixels the room is drawn with. A fast computer keeps every pixel; on a slow one with a big screen the 3D picture gets fewer, just enough to move smoothly. The buttons and the text are ordinary page elements and stay sharp.
// What counts is the time the graphics chip really needs for a frame. Where the browser does not tell that, nothing changes.
import { KEY, store } from './save.js';
const GOAL = 12, LATE = 21, LEAST = 1.4e6; // ms on the graphics chip per frame, leaving room for the rest of a 60 Hz frame; a frame slower than LATE ms was late; never fewer pixels than LEAST
export function createPixels(r, low, apply) {
  const Q = new URLSearchParams(location.search), gl = r.getContext(), X = !low && (!Q.has('debug') || Q.has('adapt')) && gl.getExtension('EXT_disjoint_timer_query_webgl2'); // tests and pictures always get the full size
  const free = [], wait = []; let full = 1, part = 1, last = 0, skip = 0, open = null, first = true, hold = 2500, grew = 0, since = 0, cost = [], gaps = [];
  const mid = (l, q = .5) => [...l].sort((a, b) => a - b)[Math.floor(q * l.length)];
  try { const s = JSON.parse(store.get(KEY + '-px')); if (X && s > 0 && s <= 1) part = s; } catch {}
  const set = (k, now) => { part = Math.min(1, Math.max(Math.min(1, LEAST / full), k)); if (part > .93) part = 1; cost = []; gaps = []; skip = 4; since = now; apply(); store.set(KEY + '-px', String(+part.toFixed(3))); };
  const judge = now => {
    // On the way in one slow frame says little (the room is still being made ready), so there every frame has to be late
    const need = first ? 5 : 20; if (cost.length < need || gaps.length < need) return;
    const c = mid(cost.slice(-need)), late = gaps.slice(-need).filter(g => g > LATE).length / need;
    if (late > (first ? .9 : .2) && c > GOAL && part * full > LEAST * 1.01) { if (grew && now - grew < 15000) hold = Math.min(60000, hold * 2); grew = 0; set(part * Math.min(.9, GOAL / c), now); return; } // it was too much: wait longer before the next try
    if (first && gaps.length > 30) first = false;
    if (part < 1 && now - since > hold && cost.length >= 60 && !late) { const k = Math.min(1.4, GOAL * .92 / mid(cost, .9)); if (k > 1.15) { grew = now; set(part * k, now); } }
    if (cost.length > 240) { cost = cost.slice(-120); gaps = gaps.slice(-120); }
  };
  return {
    get ratio() { return Math.sqrt(part); }, get part() { return part; }, get cost() { return cost.length ? mid(cost) : 0; }, on: !!X,
    size(w, h) { full = w * h; if (X) part = Math.max(Math.min(1, LEAST / full), part); }, // the whole size, before taking any away
    least: LEAST,
    fix(k) { part = k; apply(); },
    draw(go, busy) { // busy: something else than the room is on the screen
      if (!X || busy) { last = 0; return go(); }
      const now = performance.now(), gap = now - last; last = now;
      if (gl.getParameter(X.GPU_DISJOINT_EXT)) for (const w of wait) w.bad = true;
      while (wait.length && gl.getQueryParameter(wait[0].q, gl.QUERY_RESULT_AVAILABLE)) { const w = wait.shift(); if (!w.bad && w.part === part && !skip) cost.push(gl.getQueryParameter(w.q, gl.QUERY_RESULT) / 1e6); free.push(w.q); }
      if (skip) skip--; else if (gap < 600) gaps.push(gap);
      judge(now); const q = wait.length < 8 && (free.pop() || gl.createQuery()); if (q) { gl.beginQuery(X.TIME_ELAPSED_EXT, q); wait.push({ q, part }); } go(); if (q) gl.endQuery(X.TIME_ELAPSED_EXT);
    },
  };
}
