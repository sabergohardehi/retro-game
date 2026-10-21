// @ts-nocheck

export function circleHitsAabb(cx, cy, radius, box) {
  const left = box.x;
  const top = box.y;
  const right = box.x + box.w;
  const bottom = box.y + box.h;
  const px = cx < left ? left : cx > right ? right : cx;
  const py = cy < top ? top : cy > bottom ? bottom : cy;
  const dx = cx - px;
  const dy = cy - py;
  return dx * dx + dy * dy <= radius * radius;
}

/**
 * Pushes a circle out of an AABB along the shortest separation.
 * Returns the same coordinates when there is no overlap.
 */
export function pushCircleOut(cx, cy, radius, box) {
  const left = box.x;
  const top = box.y;
  const right = box.x + box.w;
  const bottom = box.y + box.h;
  const px = cx < left ? left : cx > right ? right : cx;
  const py = cy < top ? top : cy > bottom ? bottom : cy;
  let dx = cx - px;
  let dy = cy - py;
  const distSq = dx * dx + dy * dy;

  if (distSq > radius * radius) {
    return { x: cx, y: cy, hit: false };
  }

  if (distSq > 0) {
    const dist = Math.sqrt(distSq);
    const pen = radius - dist;
    return { x: cx + (dx / dist) * pen, y: cy + (dy / dist) * pen, hit: true };
  }

  const toLeft = cx - left;
  const toRight = right - cx;
  const toTop = cy - top;
  const toBottom = bottom - cy;
  const min = Math.min(toLeft, toRight, toTop, toBottom);
  if (min === toLeft) return { x: left - radius, y: cy, hit: true };
  if (min === toRight) return { x: right + radius, y: cy, hit: true };
  if (min === toTop) return { x: cx, y: top - radius, hit: true };
  return { x: cx, y: bottom + radius, hit: true };
}

export function resolveCircleAgainstBoxes(x, y, radius, boxes) {
  let cx = x;
  let cy = y;
  for (let pass = 0; pass < 3; pass++) {
    let hit = false;
    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      if (!box || box.solid === false || box.destroyed === true) continue;
      const next = pushCircleOut(cx, cy, radius, box);
      if (next.hit) {
        cx = next.x;
        cy = next.y;
        hit = true;
      }
    }
    if (!hit) break;
  }
  return { x: cx, y: cy };
}

export function createHitBuffer(max) {
  const items = [];
  for (let i = 0; i < max; i++) {
    items.push({ projectile: null, building: null });
  }
  return { items, count: 0 };
}

/** Fills a preallocated buffer. Does not change health or active flags. */
export function collectProjectileHits(buffer, projectiles, buildings) {
  let count = 0;
  const limit = buffer.items.length;
  for (let i = 0; i < projectiles.length; i++) {
    const projectile = projectiles[i];
    if (!projectile.active) continue;
    for (let j = 0; j < buildings.length; j++) {
      const building = buildings[j];
      if (!building.solid || building.destroyed) continue;
      if (!circleHitsAabb(projectile.x, projectile.y, projectile.radius, building)) continue;
      if (count < limit) {
        const slot = buffer.items[count];
        slot.projectile = projectile;
        slot.building = building;
        count++;
      }
      break;
    }
  }
  buffer.count = count;
  return buffer;
}
