export const font = 'system-ui, -apple-system, "PingFang TC", "Microsoft JhengHei", sans-serif';

export function ink(c, value, x, y, size = 24, color = '#152c35', weight = 500) {
  c.font = weight + ' ' + size + 'px ' + font;
  c.fillStyle = color;
  c.fillText(value, x, y);
}

export function box(c, x, y, w, h, fill, r = 0) {
  c.fillStyle = fill;
  if (!r) return c.fillRect(x, y, w, h);
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}

export function path(c, points, fill) {
  c.beginPath();
  points.forEach(([x,y],i) => i ? c.lineTo(x,y) : c.moveTo(x,y));
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}

export function line(c, points, color, width = 1) {
  c.beginPath();
  points.forEach(([x,y],i) => i ? c.lineTo(x,y) : c.moveTo(x,y));
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

export function disk(c, x, y, r, fill) {
  c.beginPath();
  c.arc(x,y,r,0,Math.PI*2);
  c.fillStyle = fill;
  c.fill();
}

export function gradient(c, x, y, x2, y2, colors) {
  const g = c.createLinearGradient(x,y,x2,y2);
  colors.forEach((color,i) => g.addColorStop(i/(colors.length-1),color));
  return g;
}

export function canvas(w, h) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return el;
}

export function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function finite(n, min, max, fallback = min) {
  return Number.isFinite(n) ? Math.min(max,Math.max(min,n)) : fallback;
}

export function inputTypes(event) {
  if (event?.type === 'keydown' || event?.type === 'keyup' || event?.type === 'text' || event?.type === 'composition') return event.type;
  return event?.key ? 'keydown' : '';
}

export function surface(w, h, options) {
  const screen = canvas(w,h);
  const c = screen.getContext('2d',{alpha:false});
  let dirty = true;
  let dead = false;
  return {
    screen, c,
    dirty() { dirty = true; },
    paint(fn) {
      if (!dirty || dead) return false;
      fn();
      dirty = false;
      return true;
    },
    change() { if (!dead) options.onChange?.(); },
    sound(name) { if (!dead) options.onSound?.(name); },
    dispose() { dead = true; },
  };
}
