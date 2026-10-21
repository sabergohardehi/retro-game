// @ts-nocheck

/** Fixed-step simulation with a display-rate render. Delta is capped so a hidden tab cannot teleport the player. */
export class GameLoop {
  constructor(update, render, step) {
    this.update = update;
    this.render = render;
    this.step = step;
    this.acc = 0;
    this.last = 0;
    this.raf = 0;
    this.running = false;
    this._onFrame = (time) => this.frame(time);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = 0;
    this.acc = 0;
    this.raf = requestAnimationFrame(this._onFrame);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  frame(time) {
    if (!this.running) return;
    if (!this.last) this.last = time;
    let dt = (time - this.last) / 1000;
    this.last = time;
    if (dt < 0) dt = 0;
    if (dt > 0.1) dt = 0.1;
    this.acc += dt;
    let steps = 0;
    while (this.acc >= this.step && steps < 5) {
      this.update(this.step);
      this.acc -= this.step;
      steps++;
    }
    if (steps === 5) this.acc = 0;
    this.render();
    this.raf = requestAnimationFrame(this._onFrame);
  }
}
