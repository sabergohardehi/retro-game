// @ts-nocheck
import { clampMoveInto, radialDeadzoneInto } from "../systems/math.js";

const GAME_KEYS = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Space",
  "KeyP",
  "Escape",
]);

/**
 * Screen axes match the world: +X right, +Y down.
 * A / left is negative X. D / right is positive X.
 * W / up is negative Y. S / down is positive Y.
 * This is on-foot strafe, not vehicle steering. Aim stays independent.
 */
export function keyboardAxes(isDown) {
  let x = 0;
  let y = 0;
  if (isDown("KeyD") || isDown("ArrowRight")) x += 1;
  if (isDown("KeyA") || isDown("ArrowLeft")) x -= 1;
  if (isDown("KeyS") || isDown("ArrowDown")) y += 1;
  if (isDown("KeyW") || isDown("ArrowUp")) y -= 1;
  return { x, y };
}

export class InputManager {
  constructor(root, canvas) {
    this.root = root;
    this.canvas = canvas;
    this.keys = new Set();
    this.syntheticKeys = null;
    this.mouseFire = false;
    this.hasPointer = false;
    this.pointerClient = { x: 0, y: 0 };
    this.canvasRect = { left: 0, top: 0, width: 1, height: 1 };
    this.prevPause = false;
    this.syntheticAim = null;
    this.syntheticFire = null;
    this.padVec = { x: 0, y: 0 };
    this.aimPad = { x: 0, y: 0 };
    this.moveStick = { x: 0, y: 0, active: false };
    this.aimStick = { x: 0, y: 0, active: false };
    this.moveOut = { x: 0, y: 0 };
    this.actions = {
      moveX: 0,
      moveY: 0,
      aimMode: "none",
      aimX: 0,
      aimY: 0,
      fire: false,
      pauseEdge: false,
    };
    this._stickCleanups = [];
    this._onKeyDown = (event) => this.onKeyDown(event);
    this._onKeyUp = (event) => this.onKeyUp(event);
    this._onBlur = () => this.clearTransient();
    this._onVisibility = () => {
      if (document.visibilityState !== "visible") this.clearTransient();
    };
    this._onPointerMove = (event) => this.onPointerMove(event);
    this._onPointerDown = (event) => this.onPointerDown(event);
    this._onPointerUp = (event) => this.onPointerUp(event);
    this._onContext = (event) => event.preventDefault();
  }

  attach() {
    window.addEventListener("keydown", this._onKeyDown);
    window.addEventListener("keyup", this._onKeyUp);
    window.addEventListener("blur", this._onBlur);
    document.addEventListener("visibilitychange", this._onVisibility);
    window.addEventListener("pointermove", this._onPointerMove);
    window.addEventListener("pointerup", this._onPointerUp);
    window.addEventListener("pointercancel", this._onPointerUp);
    this.canvas.addEventListener("pointerdown", this._onPointerDown);
    this.root.addEventListener("contextmenu", this._onContext);
    this.bindStick(this.root.querySelector("[data-move-stick]"), this.moveStick);
    this.bindStick(this.root.querySelector("[data-aim-stick]"), this.aimStick);
    this.refreshRect();
  }

  detach() {
    window.removeEventListener("keydown", this._onKeyDown);
    window.removeEventListener("keyup", this._onKeyUp);
    window.removeEventListener("blur", this._onBlur);
    document.removeEventListener("visibilitychange", this._onVisibility);
    window.removeEventListener("pointermove", this._onPointerMove);
    window.removeEventListener("pointerup", this._onPointerUp);
    window.removeEventListener("pointercancel", this._onPointerUp);
    this.canvas.removeEventListener("pointerdown", this._onPointerDown);
    this.root.removeEventListener("contextmenu", this._onContext);
    for (const stop of this._stickCleanups) stop();
    this._stickCleanups.length = 0;
  }

  /** Held codes replace the keyboard until the next call. Null or [] clears the override. */
  setSyntheticKeys(codes) {
    if (!codes || codes.length === 0) this.syntheticKeys = null;
    else this.syntheticKeys = codes.slice();
  }

  setSyntheticAim(x, y) {
    if (x == null || y == null) this.syntheticAim = null;
    else this.syntheticAim = { x, y };
  }

  setSyntheticFire(held) {
    this.syntheticFire = held;
  }

  refreshRect() {
    const rect = this.canvas.getBoundingClientRect();
    this.canvasRect.left = rect.left;
    this.canvasRect.top = rect.top;
    this.canvasRect.width = rect.width || 1;
    this.canvasRect.height = rect.height || 1;
  }

  isDown(code) {
    if (this.syntheticKeys) return this.syntheticKeys.includes(code);
    return this.keys.has(code);
  }

  clearTransient() {
    this.keys.clear();
    this.mouseFire = false;
    this.moveStick.active = false;
    this.moveStick.x = 0;
    this.moveStick.y = 0;
    this.aimStick.active = false;
    this.aimStick.x = 0;
    this.aimStick.y = 0;
  }

  focusedInGame() {
    const active = document.activeElement;
    return !active || active === document.body || this.root.contains(active);
  }

  onKeyDown(event) {
    if (!GAME_KEYS.has(event.code)) return;
    if (!this.focusedInGame()) return;
    this.keys.add(event.code);
    event.preventDefault();
  }

  onKeyUp(event) {
    this.keys.delete(event.code);
  }

  onPointerMove(event) {
    if (event.pointerType === "touch") return;
    this.pointerClient.x = event.clientX;
    this.pointerClient.y = event.clientY;
    this.hasPointer = true;
  }

  onPointerDown(event) {
    if (event.pointerType === "touch") return;
    if (event.button !== 0) return;
    this.pointerClient.x = event.clientX;
    this.pointerClient.y = event.clientY;
    this.hasPointer = true;
    this.mouseFire = true;
  }

  onPointerUp(event) {
    if (event.pointerType === "touch") return;
    if (event.button === 0) this.mouseFire = false;
  }

  bindStick(element, state) {
    if (!element) return;
    const knob = element.querySelector(".lt-knob");
    const pointer = { id: null };

    const placeKnob = (dx, dy) => {
      if (knob) knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    };

    const end = (event) => {
      if (pointer.id == null || (event && event.pointerId !== pointer.id)) return;
      pointer.id = null;
      state.active = false;
      state.x = 0;
      state.y = 0;
      placeKnob(0, 0);
      try {
        element.releasePointerCapture(event.pointerId);
      } catch {
        /* already released */
      }
    };

    const move = (event) => {
      if (pointer.id !== event.pointerId) return;
      const rect = element.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = event.clientX - cx;
      let dy = event.clientY - cy;
      const max = Math.max(28, rect.width * 0.36);
      const mag = Math.hypot(dx, dy);
      if (mag > max) {
        dx = (dx / mag) * max;
        dy = (dy / mag) * max;
      }
      state.x = dx / max;
      state.y = dy / max;
      state.active = true;
      placeKnob(dx, dy);
    };

    const down = (event) => {
      if (pointer.id != null) return;
      pointer.id = event.pointerId;
      element.setPointerCapture(event.pointerId);
      move(event);
      event.preventDefault();
      event.stopPropagation();
    };

    element.addEventListener("pointerdown", down);
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", end);
    element.addEventListener("pointercancel", end);
    this._stickCleanups.push(() => {
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", end);
      element.removeEventListener("pointercancel", end);
    });
  }

  sampleGamepad() {
    this.padVec.x = 0;
    this.padVec.y = 0;
    this.aimPad.x = 0;
    this.aimPad.y = 0;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let fire = false;
    let pause = false;
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      if (!pad || pad.mapping !== "standard") continue;
      radialDeadzoneInto(this.padVec, pad.axes[0] || 0, pad.axes[1] || 0, 0.18);
      radialDeadzoneInto(this.aimPad, pad.axes[2] || 0, pad.axes[3] || 0, 0.22);
      if (pad.buttons[7]?.pressed || pad.buttons[5]?.pressed) fire = true;
      if (this.aimPad.x !== 0 || this.aimPad.y !== 0) fire = true;
      if (pad.buttons[9]?.pressed) pause = true;
      break;
    }
    return { fire, pause };
  }

  /** Mutates and returns the shared actions object. */
  sample(camera) {
    const actions = this.actions;
    const keys = keyboardAxes((code) => this.isDown(code));
    let mx = keys.x;
    let my = keys.y;

    if (this.moveStick.active) {
      mx += this.moveStick.x;
      my += this.moveStick.y;
    }

    const pad = this.sampleGamepad();
    mx += this.padVec.x;
    my += this.padVec.y;
    clampMoveInto(this.moveOut, mx, my);
    actions.moveX = this.moveOut.x;
    actions.moveY = this.moveOut.y;

    if (this.syntheticAim) {
      actions.aimMode = "world";
      actions.aimX = this.syntheticAim.x;
      actions.aimY = this.syntheticAim.y;
    } else if (this.aimStick.active) {
      actions.aimMode = "dir";
      actions.aimX = this.aimStick.x;
      actions.aimY = this.aimStick.y;
    } else if (this.aimPad.x !== 0 || this.aimPad.y !== 0) {
      actions.aimMode = "dir";
      actions.aimX = this.aimPad.x;
      actions.aimY = this.aimPad.y;
    } else if (this.hasPointer) {
      const sx = this.pointerClient.x - this.canvasRect.left;
      const sy = this.pointerClient.y - this.canvasRect.top;
      const world = camera.screenToWorld(sx, sy);
      actions.aimMode = "world";
      actions.aimX = world.x;
      actions.aimY = world.y;
    } else {
      actions.aimMode = "none";
    }

    const stickFire = this.aimStick.active;
    actions.fire = this.syntheticFire == null ? this.mouseFire || stickFire || pad.fire : this.syntheticFire;

    const pauseDown = this.isDown("KeyP") || this.isDown("Escape") || pad.pause;
    actions.pauseEdge = pauseDown && !this.prevPause;
    this.prevPause = pauseDown;
    return actions;
  }
}
