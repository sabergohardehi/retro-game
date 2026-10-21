// @ts-nocheck
import { clamp } from "../systems/math.js";

export class Camera {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.zoom = 1;
  }

  /** Places the camera immediately. Used on start and restart. */
  snap(focusX, focusY, viewW, viewH, worldW, worldH) {
    this.x = clamp(focusX - viewW / 2, 0, Math.max(0, worldW - viewW));
    this.y = clamp(focusY - viewH / 2, 0, Math.max(0, worldH - viewH));
  }

  follow(focusX, focusY, viewW, viewH, worldW, worldH, dt, stiffness) {
    const desiredX = clamp(focusX - viewW / 2, 0, Math.max(0, worldW - viewW));
    const desiredY = clamp(focusY - viewH / 2, 0, Math.max(0, worldH - viewH));
    const t = 1 - Math.exp(-stiffness * dt);
    this.x += (desiredX - this.x) * t;
    this.y += (desiredY - this.y) * t;
  }

  worldToScreen(wx, wy) {
    return {
      x: (wx - this.x) * this.zoom,
      y: (wy - this.y) * this.zoom,
    };
  }

  screenToWorld(sx, sy) {
    return {
      x: sx / this.zoom + this.x,
      y: sy / this.zoom + this.y,
    };
  }
}
