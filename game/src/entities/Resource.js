// @ts-nocheck
import { Entity } from "./Entity.js";

export class Resource extends Entity {
  constructor() {
    super();
    this.active = false;
    this.value = 1;
    this.size = 10;
  }

  activate(x, y, value, size) {
    this.x = x;
    this.y = y;
    this.value = value;
    this.size = size;
    this.w = size;
    this.h = size;
    this.active = true;
  }
}
