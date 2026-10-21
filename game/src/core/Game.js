// @ts-nocheck
import { gameConfig } from "../config/gameConfig.js";
import { getWeapon } from "../config/weaponConfig.js";
import { GameLoop } from "./GameLoop.js";
import { GameState, Phase } from "./GameState.js";
import { InputManager } from "./InputManager.js";
import { World } from "../world/World.js";
import { Camera } from "../world/Camera.js";
import { Renderer } from "../rendering/Renderer.js";
import { createHitBuffer, collectProjectileHits, resolveCircleAgainstBoxes } from "../systems/CollisionSystem.js";
import { updateCombat } from "../systems/CombatSystem.js";
import { applyHits, decayBuildingFlash } from "../systems/DestructionSystem.js";
import { updateResources } from "../systems/ResourceSystem.js";
import { clamp } from "../systems/math.js";
import { createHud } from "../ui/Hud.js";
import { Sfx } from "../audio/Sfx.js";

export class Game {
  constructor(root) {
    this.root = root;
    this.config = gameConfig;
    this.hud = createHud(root);
    this.canvas = this.hud.canvas;
    this.world = new World(gameConfig);
    this.camera = new Camera();
    this.state = new GameState();
    this.input = new InputManager(root, this.canvas);
    this.renderer = new Renderer(this.canvas);
    this.sfx = new Sfx();
    this.hitBuffer = createHitBuffer(gameConfig.pools.projectiles);
    this.loop = new GameLoop((dt) => this.update(dt), () => this.render(), gameConfig.fixedStep);
    this.viewW = 1;
    this.viewH = 1;
    this.shake = 0;
    this.hitStop = 0;
    this._onResize = () => this.resize();
    this.observer = new ResizeObserver(() => this.resize());

    this.hud.onPlay(() => this.play());
    this.hud.onTogglePause(() => this.togglePause());
    this.hud.onResume(() => this.resume());
    this.hud.onRestart(() => this.restart());
  }

  start() {
    this.input.attach();
    this.observer.observe(this.root);
    window.addEventListener("resize", this._onResize);
    this.resize();
    this.snapCamera();
    this.hud.setPhase(this.state.phase);
    this.hud.sync(this.world.player);
    this.installProbe();
    this.loop.start();
  }

  destroy() {
    this.loop.stop();
    this.observer.disconnect();
    window.removeEventListener("resize", this._onResize);
    this.input.detach();
    if (window.__controlsTest && window.__controlsTest._game === this) {
      delete window.__controlsTest;
    }
    this.hud.destroy();
  }

  installProbe() {
    const game = this;
    window.__controlsTest = {
      _game: game,
      getYaw: () => game.world.player.aim,
      getSpeed: () => game.world.player.speedAbs,
      getX: () => game.world.player.x,
      getY: () => game.world.player.y,
      getScrap: () => game.world.player.scrap,
      getPhase: () => game.state.phase,
      getProjectileCount: () => game.world.activeProjectileCount(),
      nearestSolid() {
        const player = game.world.player;
        let best = null;
        let bestDist = Infinity;
        const buildings = game.world.buildings;
        for (let i = 0; i < buildings.length; i++) {
          const building = buildings[i];
          if (!building.solid) continue;
          const cx = building.x + building.w / 2;
          const cy = building.y + building.h / 2;
          const dist = (cx - player.x) * (cx - player.x) + (cy - player.y) * (cy - player.y);
          if (dist < bestDist) {
            bestDist = dist;
            best = building;
          }
        }
        if (!best) return null;
        return {
          id: best.id,
          x: best.x + best.w / 2,
          y: best.y + best.h / 2,
          health: best.health,
          solid: best.solid,
          destroyed: best.destroyed,
        };
      },
      buildingById(id) {
        const buildings = game.world.buildings;
        for (let i = 0; i < buildings.length; i++) {
          const building = buildings[i];
          if (building.id !== id) continue;
          return {
            id: building.id,
            health: building.health,
            solid: building.solid,
            destroyed: building.destroyed,
          };
        }
        return null;
      },
      getBuildingHealth: (index) => {
        const building = game.world.buildings[index];
        return building ? building.health : -1;
      },
      solidCount: () => {
        let n = 0;
        const buildings = game.world.buildings;
        for (let i = 0; i < buildings.length; i++) if (buildings[i].solid) n++;
        return n;
      },
      totalHealth: () => {
        let health = 0;
        const buildings = game.world.buildings;
        for (let i = 0; i < buildings.length; i++) health += buildings[i].health;
        return health;
      },
      resourceCount: () => {
        let n = 0;
        const resources = game.world.resources;
        for (let i = 0; i < resources.length; i++) if (resources[i].active) n++;
        return n;
      },
      nearestResource: () => {
        const player = game.world.player;
        let best = null;
        let bestDist = Infinity;
        const resources = game.world.resources;
        for (let i = 0; i < resources.length; i++) {
          const resource = resources[i];
          if (!resource.active) continue;
          const dx = resource.x - player.x;
          const dy = resource.y - player.y;
          const dist = dx * dx + dy * dy;
          if (dist < bestDist) {
            bestDist = dist;
            best = resource;
          }
        }
        if (!best) return null;
        return { x: best.x, y: best.y };
      },
      setKeys: (codes) => game.input.setSyntheticKeys(codes),
      setAimWorld: (x, y) => game.input.setSyntheticAim(x, y),
      setFiring: (held) => game.input.setSyntheticFire(held),
    };
  }

  resize() {
    const size = this.renderer.resize(this.root);
    this.viewW = size.width;
    this.viewH = size.height;
    this.input.refreshRect();
    if (!this.state.isSimulating()) this.snapCamera();
  }

  snapCamera() {
    const player = this.world.player;
    const look = this.config.camera.lookahead;
    this.camera.snap(
      player.x + Math.cos(player.aim) * look,
      player.y + Math.sin(player.aim) * look,
      this.viewW,
      this.viewH,
      this.world.map.worldW,
      this.world.map.worldH,
    );
  }

  play() {
    this.sfx.unlock();
    this.state.play();
    this.hud.setPhase(this.state.phase);
    this.snapCamera();
    this.root.focus();
  }

  togglePause() {
    if (this.state.phase === Phase.Ready) return;
    this.state.togglePause();
    this.hud.setPhase(this.state.phase);
  }

  resume() {
    this.state.resume();
    this.hud.setPhase(this.state.phase);
    this.root.focus();
  }

  restart() {
    this.sfx.unlock();
    this.world.reset();
    this.shake = 0;
    this.hitStop = 0;
    this.input.clearTransient();
    this.input.setSyntheticKeys(null);
    this.input.setSyntheticAim(null, null);
    this.input.setSyntheticFire(null);
    this.state.play();
    this.snapCamera();
    this.hud.setPhase(this.state.phase);
    this.hud.sync(this.world.player);
    this.root.focus();
  }

  update(dt) {
    const actions = this.input.sample(this.camera);
    if (actions.pauseEdge && this.state.phase !== Phase.Ready) {
      this.state.togglePause();
      this.hud.setPhase(this.state.phase);
    }

    const player = this.world.player;
    if (!this.state.isSimulating()) {
      player.speedAbs = 0;
      return;
    }

    this.decayShake(dt);
    decayBuildingFlash(this.world.buildings, dt);

    if (this.hitStop > 0) {
      this.hitStop -= dt;
      return;
    }

    const speed = this.config.player.speed;
    const vx = actions.moveX * speed;
    const vy = actions.moveY * speed;
    player.speedAbs = Math.hypot(vx, vy);
    player.x += vx * dt;
    player.y += vy * dt;

    const resolved = resolveCircleAgainstBoxes(player.x, player.y, player.radius, this.world.buildings);
    const map = this.world.map;
    player.x = clamp(resolved.x, player.radius, map.worldW - player.radius);
    player.y = clamp(resolved.y, player.radius, map.worldH - player.radius);

    if (actions.aimMode === "dir") {
      player.aim = Math.atan2(actions.aimY, actions.aimX);
    } else if (actions.aimMode === "world") {
      const dx = actions.aimX - player.x;
      const dy = actions.aimY - player.y;
      if (dx * dx + dy * dy > 36) player.aim = Math.atan2(dy, dx);
    }

    const weapon = getWeapon(player.weaponId);
    if (updateCombat(dt, player, this.world, actions.fire, weapon)) this.sfx.fire();

    const projectiles = this.world.projectiles;
    for (let i = 0; i < projectiles.length; i++) {
      const shot = projectiles[i];
      if (!shot.active) continue;
      shot.update(dt);
      if (
        shot.x < -48 ||
        shot.y < -48 ||
        shot.x > map.worldW + 48 ||
        shot.y > map.worldH + 48
      ) {
        shot.active = false;
      }
    }

    collectProjectileHits(this.hitBuffer, projectiles, this.world.buildings);
    const result = applyHits(this.world, this.hitBuffer);
    if (result.destroyed) {
      this.shake = Math.min(14, this.shake + this.config.shake.destroy);
      this.hitStop = 0.028;
      this.sfx.destroy();
    } else if (result.hits) {
      this.shake = Math.min(10, this.shake + this.config.shake.hit);
      this.sfx.hit();
    }

    if (updateResources(player, this.world.resources, this.config.player.pickupReach)) {
      this.sfx.pickup();
    }

    const look = this.config.camera.lookahead;
    this.camera.follow(
      player.x + Math.cos(player.aim) * look,
      player.y + Math.sin(player.aim) * look,
      this.viewW,
      this.viewH,
      map.worldW,
      map.worldH,
      dt,
      this.config.camera.stiffness,
    );

    this.hud.sync(player);
  }

  decayShake(dt) {
    if (this.shake <= 0) return;
    this.shake *= Math.exp(-this.config.shake.decay * dt);
    if (this.shake < 0.05) this.shake = 0;
  }

  render() {
    this.renderer.render(this.world, this.camera, this.shake);
  }
}
