// @ts-nocheck

/** Collects active resources within reach. Returns scrap gained. Does not draw. */
export function collectNear(px, py, resources, reach) {
  const reachSq = reach * reach;
  let gained = 0;
  for (let i = 0; i < resources.length; i++) {
    const resource = resources[i];
    if (!resource.active) continue;
    const dx = resource.x - px;
    const dy = resource.y - py;
    if (dx * dx + dy * dy <= reachSq) {
      resource.active = false;
      gained += resource.value;
    }
  }
  return gained;
}

export function updateResources(player, resources, reach) {
  const gained = collectNear(player.x, player.y, resources, reach);
  if (gained) player.scrap += gained;
  return gained;
}
