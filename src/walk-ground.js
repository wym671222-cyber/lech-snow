// The initial walk and the complete scene use the same world coordinates, in metres.
(() => {
  const radius = .305, sole = .87; // Upright capsule in ski.js.
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

  window.walkGround = function walkGround(data) {
    if (data.version !== 1) throw Error('出生区数据版本不匹配');
    const {bounds, density, heights, cylinders, boxes, trail} = data;
    const {left, right, front, back} = bounds;
    const w = (right - left) * density + 1, h = (back - front) * density + 1;
    const grid = new Int16Array(w * h);
    let cursor = 0;
    for (let j = 0; j < h; j++) {
      let west = 0, northwest = 0;
      for (let i = 0; i < w; i++) {
        let v = 0, shift = 0, part;
        do {
          part = alphabet.indexOf(heights[cursor++]);
          if (part < 0 || shift > 15) throw Error('出生区高度数据不完整');
          v |= (part & 31) << shift;
          shift += 5;
        } while (part >= 32);
        const k = j * w + i, north = j ? grid[k - w] : 0;
        grid[k] = west = west + north - northwest + ((v >>> 1) ^ -(v & 1));
        northwest = north;
      }
    }
    if (cursor !== heights.length) throw Error('出生区高度数据长度不符');

    if (trail && trail.length !== h) throw Error('雪路中心线数据长度不符');
    function trailX(z) {
      const t = clamp((z - front) * density, 0, h - 1);
      const i = Math.min(h - 2, Math.floor(t));
      return (trail[i] + (trail[i + 1] - trail[i]) * (t - i)) / 1000;
    }

    function height(x, z) {
      const u = clamp((x - left) * density, 0, w - 1);
      const v = clamp((z - front) * density, 0, h - 1);
      const i = Math.min(w - 2, Math.floor(u)), j = Math.min(h - 2, Math.floor(v));
      const dx = u - i, dz = v - j, k = j * w + i;
      const a = grid[k] + dx * (grid[k + 1] - grid[k]);
      const b = grid[k + w] + dx * (grid[k + w + 1] - grid[k + w]);
      return (a + dz * (b - a)) / 100;
    }

    // Index expanded footprints once. A step only checks the cell containing the player.
    const cell = 4, nx = Math.floor((right - left) / cell) + 1;
    const column = x => Math.floor((x - left) / cell);
    const row = z => Math.floor((z - front) / cell);
    const bins = new Map();
    function insert(x, z, hx, hz, round, low, high, yaw) {
      const c = Math.cos(yaw), s = Math.sin(yaw), margin = radius + round;
      const obstacle = {x, z, hx, hz, margin, low, high, c, s};
      const ex = hx * Math.abs(c) + hz * Math.abs(s) + margin;
      const ez = hx * Math.abs(s) + hz * Math.abs(c) + margin;
      for (let j = row(Math.max(front, z - ez)); j <= row(Math.min(back, z + ez)); j++) {
        for (let i = column(Math.max(left, x - ex)); i <= column(Math.min(right, x + ex)); i++) {
          const key = j * nx + i;
          if (!bins.has(key)) bins.set(key, []);
          bins.get(key).push(obstacle);
        }
      }
    }
    for (const [x, z, r, low, high] of cylinders) {
      insert(x / 1000, z / 1000, 0, 0, r / 1000, low / 1000, high / 1000, 0);
    }
    for (const [x, z, hx, hz, r, low, high, yaw] of boxes) {
      insert(x / 1000, z / 1000, hx / 1000, hz / 1000, r / 1000, low / 1000, high / 1000, yaw / 10000);
    }
    const walkLimit=data.walkLimit??front;
    const boundX = x => clamp(x, left + radius, right - radius);
    const boundZ = z => clamp(z, walkLimit + radius, back - radius);
    function move(x, z, dx, dz) {
      x = boundX(x);
      z = boundZ(z);
      // Never cross a thin rail in one update. Project only the inward motion
      // onto the contact normal so the player can still walk along the fence.
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .10));
      for (let n = 0; n < steps; n++) {
        let px = boundX(x + dx / steps), pz = boundZ(z + dz / steps);
        for (let pass = 0; pass < 6; pass++) {
          const nearby = bins.get(row(pz) * nx + column(px));
          if (!nearby) break;
          const feet = height(px, pz);
          let hit = false;
          for (const b of nearby) {
            const gap = Math.max(0, b.low - (feet + 2 * sole - radius), feet + radius - b.high);
            if (gap >= b.margin) continue;
            const u = (px - b.x) * b.c - (pz - b.z) * b.s;
            const v = (px - b.x) * b.s + (pz - b.z) * b.c;
            const du = u - clamp(u, -b.hx, b.hx), dv = v - clamp(v, -b.hz, b.hz);
            const d2 = du * du + dv * dv, reach2 = b.margin * b.margin - gap * gap;
            if (d2 >= reach2) continue;
            // An invalid teleport or a pinch against the boundary must not move
            // the player through the object. Keep the last valid step instead.
            if (d2 < 1e-12 || pass === 5) return [x, z];
            const push = (Math.sqrt(reach2) + .0001) / Math.sqrt(d2) - 1;
            px = boundX(px + (du * b.c + dv * b.s) * push);
            pz = boundZ(pz + (dv * b.c - du * b.s) * push);
            hit = true;
          }
          if (!hit) break;
        }
        x = px;
        z = pz;
      }
      return [x, z];
    }
    return {height, move, trailX: trail ? trailX : null, radius, bounds, left, right, front, back,walkLimit,step: 1 / density};
  };
})();
