// @ts-nocheck
import { createMap } from "./Map.js";
import { Player } from "../entities/Player.js";
import { Building } from "../entities/Building.js";
import { Projectile } from "../entities/Projectile.js";
import { Resource } from "../entities/Resource.js";

export class World {
  constructor(config) {
    this.config = config;
    this.map = createMap(config);
    this.player = new Player(config);
    this.buildings = this.map.buildings.map((spawn) => new Building(spawn, config));
    this.projectiles = [];
    this.resources = [];
    for (let i = 0; i < config.pools.projectiles; i++) this.projectiles.push(new Projectile());
    for (let i = 0; i < config.pools.resources; i++) this.resources.push(new Resource());
    this.player.reset(this.map.spawn, config);
  }

  acquireProjectile() {
    for (let i = 0; i < this.projectiles.length; i++) {
      if (!this.projectiles[i].active) return this.projectiles[i];
    }
    return null;
  }

  acquireResource() {
    for (let i = 0; i < this.resources.length; i++) {
      if (!this.resources[i].active) return this.resources[i];
    }
    return null;
  }

  activeProjectileCount() {
    let n = 0;
    for (let i = 0; i < this.projectiles.length; i++) if (this.projectiles[i].active) n++;
    return n;
  }

  /** Restores the district without allocating a new entity set. */
  reset() {
    const spawns = this.map.buildings;
    for (let i = 0; i < this.buildings.length; i++) {
      this.buildings[i].reset(spawns[i], this.config);
    }
    for (let i = 0; i < this.projectiles.length; i++) this.projectiles[i].active = false;
    for (let i = 0; i < this.resources.length; i++) this.resources[i].active = false;
    this.player.reset(this.map.spawn, this.config);
  }
}
