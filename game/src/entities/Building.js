// @ts-nocheck
import { Entity } from "./Entity.js";
import { getBuildingType } from "../config/buildingConfig.js";

export class Building extends Entity {
  constructor(spawn, config) {
    super();
    this.typeId = "shop";
    this.maxHealth = 1;
    this.health = 1;
    this.solid = true;
    this.destroyed = false;
    this.dropCount = 1;
    this.color = "#6e5a52";
    this.hitFlash = 0;
    this.reset(spawn, config);
  }

  reset(spawn, config) {
    const type = getBuildingType(spawn.type);
    this.typeId = type.id;
    this.x = spawn.x;
    this.y = spawn.y;
    this.w = spawn.w;
    this.h = spawn.h;
    this.maxHealth = type.health;
    this.health = type.health;
    this.dropCount = type.drops;
    this.color = type.color;
    this.solid = true;
    this.destroyed = false;
    this.active = true;
    this.hitFlash = 0;
    void config;
  }
}
