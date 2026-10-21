// @ts-nocheck
import { Entity } from "./Entity.js";

export class Projectile extends Entity {
  constructor() {
    super();
    this.active = false;
    this.vx = 0;
    this.vy = 0;
    this.damage = 0;
    this.life = 0;
    this.radius = 3;
  }

  launch(x, y, vx, vy, damage, life, radius) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.damage = damage;
    this.life = life;
    this.radius = radius;
    this.active = true;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
    if (this.life <= 0) this.active = false;
  }
}
