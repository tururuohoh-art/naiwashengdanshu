(() => {
  'use strict';

  const steps = 1024;
  const path = [];
  let length = 0;

  for (let step = 0; step <= steps; step++) {
    const t = 2 * Math.PI * step / steps;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    const previous = path.at(-1);
    if (previous) length += Math.hypot(x - previous.x, y - previous.y);
    path.push({ x, y, length });
  }

  window.mochiHeartPoint = (fraction) => {
    const target = (fraction - Math.floor(fraction)) * length;
    let low = 0;
    let high = steps;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (path[middle].length < target) low = middle;
      else high = middle;
    }
    const a = path[low];
    const b = path[high];
    const weight = (target - a.length) / (b.length - a.length);
    return { x: a.x + (b.x - a.x) * weight, y: a.y + (b.y - a.y) * weight };
  };
})();
