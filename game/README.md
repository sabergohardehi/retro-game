# Lowtown v0.1

Top-down urban sandbox. The player is a triangle, buildings are rectangles, shots are dots, and scrap is a small square. The district is larger than the view; the camera follows.

The simulation runs entirely in the browser. PHP only delivers the page so the same folder can sit on ordinary shared hosting.

## Layout

```text
game/
├── index.php                 Page entry. Relative asset URLs, no database.
├── .htaccess                 MIME types for modules. Does not block assets.
├── README.md
├── api/.gitkeep              Reserved for a future PHP API. Empty on purpose.
├── assets/css/game.css       HUD, start, pause, touch sticks.
└── src/
    ├── boot.js               mountLowtown(root) — the only public entry.
    ├── config/               Speeds, weapons, building types, map size.
    ├── core/                 Loop, input, phase, orchestration.
    ├── world/                Map data, camera, entity ownership.
    ├── entities/             Entity and the four concrete kinds.
    ├── systems/              Collision, combat, destruction, scrap.
    ├── rendering/            Shape drawing. No gameplay writes.
    ├── ui/Hud.js             DOM chrome. Reads state, does not simulate.
    └── audio/Sfx.js          Optional tones after the first gesture.
```

The preview shell loads `mountLowtown` into the site root. `index.php` loads the same function. One codebase.

## Module responsibilities

| Module | Owns | Must not |
| --- | --- | --- |
| `GameLoop` | `requestAnimationFrame`, fixed 1/60 step, capped delta | Know about entities |
| `InputManager` | Keys, pointer, sticks, gamepad → one actions object | Move the player or spawn shots |
| `GameState` | `ready`, `playing`, `paused` | Render |
| `Game` | Order of systems, pause, restart, shake | Draw shapes itself |
| `World` / `Map` | District data and pooled entities | Decide hit results |
| `Camera` | World ↔ screen, follow, clamp | Change entity positions |
| `CollisionSystem` | Overlap tests and hit buffer | Subtract health |
| `CombatSystem` | Cooldown and pooled projectile launch | Resolve building HP |
| `DestructionSystem` | Damage, rubble, scrap drops | Draw |
| `ResourceSystem` | Pickup radius and scrap total | Draw |
| `Renderer` / `ShapeRenderer` | Canvas frames | Mutate health, scrap, or collision |
| `Hud` | Scrap, condition, pause, restart, instructions | Change those values |

Rules live in systems and config. Drawing only reads.

## Run it

Shared hosting: upload this `game/` directory. PHP 8.1+ is enough. No Composer, no Node, no database, no cron. Open `index.php`. Paths are relative to the script, so a subdirectory install works.

Local PHP:

```bash
php -S 127.0.0.1:8000 -t game
```

Then open `http://127.0.0.1:8000/`. The host must serve `.js` as JavaScript (`.htaccess` sets that on Apache).

Logic tests, no browser:

```bash
node --test game/src/systems/logic.test.mjs
```

## Controls

On foot, not a vehicle. Facing follows the pointer. Movement is separate.

| Input | Result |
| --- | --- |
| W / ↑ | Up the map |
| S / ↓ | Down the map |
| A / ← | Left |
| D / → | Right |
| Mouse | Aim. The triangle tip is the muzzle. |
| Left click | Fire, hold to repeat at the weapon cooldown |
| P or Esc | Pause / resume |
| Left stick | Move (touch and narrow windows) |
| Right stick | Aim and fire while held |
| Gamepad | Left stick move, right stick or RT/RB fire, Start pauses |

Diagonals are normalized so they are not faster. A stick uses a radial deadzone.

## Add a weapon

1. Add an object to `src/config/weaponConfig.js` (`speed`, `damage`, `cooldown`, `lifetime`, `radius`, `spread`).
2. Point `gameConfig.player.weaponId` at that id, or set `player.weaponId` when you later add a swap action.

`CombatSystem` already reads the definition. The loop does not need a new branch.

## Add a building type

1. Add an object to `src/config/buildingConfig.js` (`health`, `drops`, `color`).
2. Use its id in `src/world/Map.js` (or any future map file) as `type`.

`Building.reset` copies health and scrap count from that record. Destruction and collision stay generic.

## What is in v0.1

- Triangle player, WASD and arrows, mouse aim, solid-building slide
- Fixed timestep, pooled projectiles, cooldown, lifetime, tip spawn
- Rectangular district, camera follow with aim lookahead, world and screen split
- Building health, hit flash, health bar, rubble that no longer blocks
- Scrap squares, pickup radius, on-screen count
- Condition meter (player damage is stored but not applied yet)
- Start, pause, resume, restart
- Resize and device pixel ratio (capped at 2)
- Touch sticks and a standard gamepad
- Keys do not scroll the page while the district is focused

## Known limitations

- No player damage, enemies, missions, economy, vehicles, or save games
- One weapon and one hand-built district
- Geometric drawing only
- No accounts, database, or leaderboard
- `api/` is intentionally empty
- Restart rebuilds the same district; it does not roll a new city

## Acceptance

Checked with `node --test game/src/systems/logic.test.mjs` and a browser pass of the running app.

| Check | Result |
| --- | --- |
| Loads and is playable | Pass — start screen, then the district |
| WASD and arrows move, frame-rate independent | Pass — fixed 1/60 step; A is left (−X), D is right (+X) |
| Triangle aims with the pointer | Pass |
| Click fires from the tip; shots expire or hit | Pass — pool size stays fixed |
| Shots reduce building health | Pass |
| Buildings break and stop blocking | Pass |
| Scrap appears and increments the counter | Pass |
| Camera follows through a map larger than the view | Pass |
| Pause, resume, restart | Pass |
| Resize does not break the canvas | Pass |
| No future-feature stubs in the loop | Pass — extension points are config and `api/` only |
