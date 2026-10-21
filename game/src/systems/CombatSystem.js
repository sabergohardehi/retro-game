// @ts-nocheck

/**
 * Moves firing cooldown and launches one pooled projectile when allowed.
 * Returns true when a shot was actually created.
 */
export function updateCombat(dt, player, world, fireHeld, weapon) {
  if (player.cooldown > 0) player.cooldown -= dt;
  if (player.muzzle > 0) player.muzzle -= dt;
  if (!fireHeld || player.cooldown > 0) return false;

  const projectile = world.acquireProjectile();
  if (!projectile) return false;

  const spread = weapon.spread || 0;
  const aim = player.aim + (Math.random() - 0.5) * spread;
  const cos = Math.cos(aim);
  const sin = Math.sin(aim);
  const tip = player.radius + 6;
  projectile.launch(
    player.x + cos * tip,
    player.y + sin * tip,
    cos * weapon.speed,
    sin * weapon.speed,
    weapon.damage,
    weapon.lifetime,
    weapon.radius,
  );
  player.cooldown = weapon.cooldown;
  player.muzzle = 0.045;
  return true;
}
