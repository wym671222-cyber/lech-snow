// Pass this function directly to Playwright page.evaluate after albumReady.
// All scene globals below are from the full build, including off-camera colliders.
module.exports = function exportWalkData() {
  if (!window.albumReady || !snowBody.still) throw Error('请先载入完整雪谷');
  const bounds = {left: -56, right: 56, front: -124, back: 56};
  const density = 3;
  const {left, right, front, back} = bounds;
  const width = (right - left) * density + 1;
  const rows = (back - front) * density + 1;
  const previous = new Int16Array(width);
  // Centimetres, predicted from the west, north and northwest neighbours.
  // Signed residuals use 5 bits per character plus one continuation flag.
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let heights = '';
  for (let j = 0; j < rows; j++) {
    let west = 0, northwest = 0;
    for (let i = 0; i < width; i++) {
      const y = Math.round(heightAt(left + i / density, front + j / density) * 100);
      if (!Number.isInteger(y) || Math.abs(y) > 32767) throw Error('地面高度越界');
      const delta = y - west - previous[i] + northwest;
      let value = (delta << 1) ^ (delta >> 31);
      while (value >= 32) {
        heights += alphabet[32 | (value & 31)];
        value >>>= 5;
      }
      heights += alphabet[value];
      northwest = previous[i];
      previous[i] = west = y;
    }
  }

  const cylinders = [], boxes = [];
  const mm = n => Math.round(1000 * n);
  // Sample the exact road centre at each terrain row, including the start plateau.
  const trail = Array.from({length: rows}, (_, j) => mm(roadX(front + j / density)));
  // Continue the visual surface through the first houses. Retain the
  // existing walking boundary until the district's full physics is ready.
  const walkLimit=-86;
  for (const {c, x, z, r} of snowBody.still) {
    if (x + r < left || x - r > right || z + r < walkLimit || z - r > back) continue;
    const p = c.translation(), rot = c.rotation(), shape = c.shape;
    // Convex hulls in this patch are the gables above the solid chalet walls.
    if (shape.type === RAPIER.ShapeType.ConvexPolyhedron) continue;
    if (Math.hypot(rot.x, rot.z) > 1e-5) throw Error('出生区含倾斜障碍物');
    if (shape.type === RAPIER.ShapeType.Cylinder) {
      cylinders.push([p.x, p.z, shape.radius, p.y - shape.halfHeight, p.y + shape.halfHeight].map(mm));
    } else if (shape.halfExtents) {
      const h = shape.halfExtents;
      const yaw = 2 * Math.atan2(rot.y, rot.w);
      boxes.push([... [p.x, p.z, h.x, h.z, shape.borderRadius || 0, p.y - h.y, p.y + h.y].map(mm),
        Math.round(yaw * 10000)]);
    } else {
      throw Error('未知出生区障碍物 ' + shape.type);
    }
  }
  return {version: 1, bounds, walkLimit, density, heights, cylinders, boxes, trail};
};
