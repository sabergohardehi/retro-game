// @ts-nocheck

let nextId = 1;

/** Shared identity, pose, and lifecycle. Subclasses add only what they need. */
export class Entity {
  constructor() {
    this.id = nextId++;
    this.x = 0;
    this.y = 0;
    this.w = 0;
    this.h = 0;
    this.active = true;
  }

  /** @param {number} _dt seconds */
  update(_dt) {}
}
