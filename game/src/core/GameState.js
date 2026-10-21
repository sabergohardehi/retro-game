// @ts-nocheck

export const Phase = {
  Ready: "ready",
  Playing: "playing",
  Paused: "paused",
};

export class GameState {
  constructor() {
    this.phase = Phase.Ready;
  }

  isSimulating() {
    return this.phase === Phase.Playing;
  }

  play() {
    this.phase = Phase.Playing;
  }

  togglePause() {
    if (this.phase === Phase.Playing) this.phase = Phase.Paused;
    else if (this.phase === Phase.Paused) this.phase = Phase.Playing;
  }

  resume() {
    if (this.phase === Phase.Paused) this.phase = Phase.Playing;
  }
}
