// @ts-nocheck
import { Entity } from "./Entity.js";

export class Player extends Entity {
  constructor(config) {
    super();
    this.radius = config.player.radius;
    this.aim = 0;
    this.scrap = 0;
    this.health = config.player.maxHealth;
    this.maxHealth = config.player.maxHealth;
    this.cooldown = 0;
    this.muzzle = 0;
    this.weaponId = config.player.weaponId;
    this.speedAbs = 0;
    this.w = this.radius * 2;
    this.h = this.radius * 2;
    this.reset({ x: 0, y: 0 }, config);
  }

  reset(spawn, config) {
    this.x = spawn.x;
    this.y = spawn.y;
    this.aim = 0;
    this.scrap = 0;
    this.health = config.player.maxHealth;
    this.maxHealth = config.player.maxHealth;
    this.cooldown = 0;
    this.muzzle = 0;
    this.speedAbs = 0;
    this.weaponId = config.player.weaponId;
    this.radius = config.player.radius;
    this.active = true;
  }
}
