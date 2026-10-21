// @ts-nocheck
/**
 * Weapon definitions. Adding a weapon is a new entry here plus a player
 * `weaponId` change — combat code stays the same.
 */
export const weapons = {
  pistol: {
    id: "pistol",
    name: "Sidearm",
    speed: 680,
    damage: 16,
    cooldown: 0.2,
    lifetime: 0.85,
    radius: 3.2,
    spread: 0.03,
  },
};

export const defaultWeaponId = "pistol";

export function getWeapon(id) {
  return weapons[id] || weapons[defaultWeaponId];
}
