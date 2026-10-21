// @ts-nocheck

function hash01(n) {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x >>> 0) % 1000) / 1000;
}

/** Applies damage. Does not spawn drops or touch rendering. */
export function damageBuilding(building, amount) {
  if (!building || building.destroyed) return { destroyed: false, drops: 0 };
  building.health = Math.max(0, building.health - amount);
  building.hitFlash = 0.08;
  if (building.health <= 0) {
    building.health = 0;
    building.destroyed = true;
    building.solid = false;
    return { destroyed: true, drops: building.dropCount || 0 };
  }
  return { destroyed: false, drops: 0 };
}

export function spawnDrops(world, building, count) {
  const size = 10;
  let spawned = 0;
  const pad = size;
  for (let i = 0; i < count; i++) {
    const resource = world.acquireResource();
    if (!resource) break;
    const u = hash01(building.id * 17 + i * 13 + 3);
    const v = hash01(building.id * 29 + i * 7 + 11);
    const spanW = Math.max(1, building.w - pad * 2);
    const spanH = Math.max(1, building.h - pad * 2);
    resource.activate(building.x + pad + u * spanW, building.y + pad + v * spanH, 1, size);
    spawned++;
  }
  return spawned;
}

/**
 * Consumes a hit buffer from the collision system.
 * Returns how many hits and how many buildings were destroyed this step.
 */
export function applyHits(world, buffer) {
  let hits = 0;
  let destroyed = 0;
  for (let i = 0; i < buffer.count; i++) {
    const slot = buffer.items[i];
    const projectile = slot.projectile;
    const building = slot.building;
    if (!projectile || !projectile.active || !building || building.destroyed) continue;
    projectile.active = false;
    const result = damageBuilding(building, projectile.damage);
    hits++;
    if (result.destroyed) {
      spawnDrops(world, building, result.drops);
      destroyed++;
    }
  }
  return { hits, destroyed };
}

export function decayBuildingFlash(buildings, dt) {
  for (let i = 0; i < buildings.length; i++) {
    const building = buildings[i];
    if (building.hitFlash > 0) building.hitFlash = Math.max(0, building.hitFlash - dt);
  }
}
