// @ts-nocheck
/** Tunable simulation values. Gameplay code reads these; it does not hard-code them. */

export const gameConfig = {
  player: {
    speed: 230,
    radius: 14,
    tip: 18,
    maxHealth: 100,
    weaponId: "pistol",
    pickupReach: 28,
  },
  camera: {
    lookahead: 78,
    stiffness: 9,
  },
  map: {
    street: 96,
    block: 248,
    cols: 7,
    rows: 5,
    /** "col,row" cells left open so the player has a plaza to spawn in. */
    plaza: ["2,2", "3,1", "3,2"],
  },
  pools: {
    projectiles: 40,
    resources: 96,
  },
  shake: {
    hit: 2.4,
    destroy: 6,
    decay: 11,
  },
  fixedStep: 1 / 60,
};
