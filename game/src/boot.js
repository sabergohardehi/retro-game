// @ts-nocheck
import { Game } from "./core/Game.js";

/** Mounts the district into `root` and returns a cleanup function. Safe to import without touching the DOM. */
export function mountLowtown(root) {
  const game = new Game(root);
  game.start();
  return () => game.destroy();
}
