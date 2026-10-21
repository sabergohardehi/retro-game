// @ts-nocheck
import { ShapeRenderer } from "./ShapeRenderer.js";

const COLORS = {
  ground: "#14161b",
  road: "#23272e",
  curb: "#2c3138",
  lane: "#3c424c",
  rubble: "#2a2724",
  rubbleMark: "#3a342f",
  player: "#efeae2",
  playerEdge: "#1a1c20",
  shot: "#f3efe6",
  scrap: "#8ea58a",
  scrapEdge: "#243026",
  flash: "#f7f4ee",
  scorch: "#241e1c",
  barBack: "#1a1c20",
  barFill: "#c4b8a4",
  fence: "#2a2e35",
};

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Canvas 2D is not available");
    this.ctx = ctx;
    this.shapes = new ShapeRenderer();
    this.cssWidth = 1;
    this.cssHeight = 1;
    this.dpr = 1;
    this.tri = [0, 0, 0, 0, 0, 0];
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  resize(container) {
    const rect = container.getBoundingClientRect();
    const cssWidth = Math.max(1, rect.width);
    const cssHeight = Math.max(1, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pxW = Math.round(cssWidth * dpr);
    const pxH = Math.round(cssHeight * dpr);
    if (this.canvas.width !== pxW || this.canvas.height !== pxH) {
      this.canvas.width = pxW;
      this.canvas.height = pxH;
    }
    this.cssWidth = cssWidth;
    this.cssHeight = cssHeight;
    this.dpr = dpr;
    return { width: cssWidth, height: cssHeight };
  }

  render(world, camera, shake) {
    const shapes = this.shapes;
    const shakeAmp = this.reducedMotion ? 0 : shake;
    const time = performance.now() / 1000;
    const shakeX = Math.sin(time * 42) * shakeAmp;
    const shakeY = Math.cos(time * 37) * shakeAmp;
    shapes.begin(this.ctx, this.cssWidth, this.cssHeight, this.dpr, camera, shakeX, shakeY);

    const map = world.map;
    shapes.setAlpha(1);
    shapes.setFill(COLORS.ground);
    shapes.fillRect(0, 0, map.worldW, map.worldH);

    shapes.setFill(COLORS.road);
    for (let i = 0; i < map.roads.length; i++) {
      const road = map.roads[i];
      shapes.fillRect(road.x, road.y, road.w, road.h);
    }

    shapes.setFill(COLORS.curb);
    for (let i = 0; i < map.roads.length; i++) {
      const road = map.roads[i];
      if (road.w < road.h) {
        shapes.fillRect(road.x, road.y, 3, road.h);
        shapes.fillRect(road.x + road.w - 3, road.y, 3, road.h);
      } else {
        shapes.fillRect(road.x, road.y, road.w, 3);
        shapes.fillRect(road.x, road.y + road.h - 3, road.w, 3);
      }
    }

    shapes.setFill(COLORS.lane);
    const stride = map.stride;
    for (let row = 0; row <= map.rows; row++) {
      const y = row * stride + map.street / 2 - 1.5;
      for (let x = 18; x < map.worldW - 18; x += 28) {
        shapes.fillRect(x, y, 14, 3);
      }
    }
    for (let col = 0; col <= map.cols; col++) {
      const x = col * stride + map.street / 2 - 1.5;
      for (let y = 18; y < map.worldH - 18; y += 28) {
        shapes.fillRect(x, y, 3, 14);
      }
    }

    shapes.setStroke(COLORS.fence);
    shapes.strokeRect(2, 2, map.worldW - 4, map.worldH - 4, 4);

    const buildings = world.buildings;
    for (let i = 0; i < buildings.length; i++) {
      const building = buildings[i];
      if (!building.destroyed) continue;
      shapes.setFill(COLORS.rubble);
      shapes.fillRect(building.x, building.y, building.w, building.h);
      shapes.setFill(COLORS.rubbleMark);
      shapes.fillRect(building.x + 8, building.y + 10, building.w * 0.35, 6);
      shapes.fillRect(building.x + building.w * 0.4, building.y + building.h * 0.45, building.w * 0.28, 6);
    }

    for (let i = 0; i < buildings.length; i++) {
      const building = buildings[i];
      if (building.destroyed) continue;
      shapes.setAlpha(1);
      shapes.setFill(building.color);
      shapes.fillRect(building.x, building.y, building.w, building.h);
      const ratio = building.maxHealth > 0 ? building.health / building.maxHealth : 1;
      if (ratio < 0.999) {
        shapes.setAlpha((1 - ratio) * 0.62);
        shapes.setFill(COLORS.scorch);
        shapes.fillRect(building.x, building.y, building.w, building.h);
        shapes.setAlpha(1);
      }
      if (building.hitFlash > 0) {
        shapes.setAlpha(0.5);
        shapes.setFill(COLORS.flash);
        shapes.fillRect(building.x, building.y, building.w, building.h);
        shapes.setAlpha(1);
      }
      shapes.setStroke("#121418");
      shapes.strokeRect(building.x, building.y, building.w, building.h, 2);
      if (ratio < 0.999) {
        const barW = building.w;
        const barH = 5;
        const barX = building.x;
        const barY = building.y - 9;
        shapes.setFill(COLORS.barBack);
        shapes.fillRect(barX, barY, barW, barH);
        shapes.setFill(COLORS.barFill);
        shapes.fillRect(barX, barY, Math.max(0, barW * ratio), barH);
      }
    }

    const resources = world.resources;
    for (let i = 0; i < resources.length; i++) {
      const resource = resources[i];
      if (!resource.active) continue;
      const half = resource.size / 2;
      shapes.setFill(COLORS.scrap);
      shapes.fillRect(resource.x - half, resource.y - half, resource.size, resource.size);
      shapes.setStroke(COLORS.scrapEdge);
      shapes.strokeRect(resource.x - half, resource.y - half, resource.size, resource.size, 1.5);
    }

    const projectiles = world.projectiles;
    shapes.setFill(COLORS.shot);
    for (let i = 0; i < projectiles.length; i++) {
      const shot = projectiles[i];
      if (!shot.active) continue;
      shapes.fillCircle(shot.x, shot.y, shot.radius);
    }

    const player = world.player;
    shapes.setFill("rgba(0,0,0,0.28)");
    shapes.fillCircle(player.x + 2, player.y + 4, player.radius * 0.85);

    const aim = player.aim;
    const nose = player.radius + 4;
    const back = player.radius * 0.95;
    const spread = 2.35;
    this.tri[0] = player.x + Math.cos(aim) * nose;
    this.tri[1] = player.y + Math.sin(aim) * nose;
    this.tri[2] = player.x + Math.cos(aim + spread) * back;
    this.tri[3] = player.y + Math.sin(aim + spread) * back;
    this.tri[4] = player.x + Math.cos(aim - spread) * back;
    this.tri[5] = player.y + Math.sin(aim - spread) * back;
    shapes.setFill(COLORS.player);
    shapes.fillPolygon(this.tri);
    shapes.setStroke(COLORS.playerEdge);
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.moveTo(this.tri[0], this.tri[1]);
    this.ctx.lineTo(this.tri[2], this.tri[3]);
    this.ctx.lineTo(this.tri[4], this.tri[5]);
    this.ctx.closePath();
    this.ctx.stroke();

    if (player.muzzle > 0) {
      shapes.setFill(COLORS.flash);
      shapes.setAlpha(Math.min(1, player.muzzle / 0.045));
      shapes.fillCircle(this.tri[0], this.tri[1], 5);
      shapes.setAlpha(1);
    }

    shapes.end();
  }
}
