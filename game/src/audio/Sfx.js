// @ts-nocheck

/** Short tones unlocked on the first Play gesture. Missing audio never blocks the game. */
export class Sfx {
  constructor() {
    this.ctx = null;
  }

  unlock() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) this.ctx = new AudioCtx();
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  tone(freq, duration, type, gainValue) {
    if (!this.ctx) return;
    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    amp.gain.setValueAtTime(gainValue, time);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(amp);
    amp.connect(this.ctx.destination);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  fire() {
    this.tone(196, 0.04, "square", 0.028);
  }

  hit() {
    this.tone(128, 0.05, "triangle", 0.03);
  }

  destroy() {
    this.tone(72, 0.12, "sawtooth", 0.036);
  }

  pickup() {
    this.tone(540, 0.06, "sine", 0.04);
  }
}
