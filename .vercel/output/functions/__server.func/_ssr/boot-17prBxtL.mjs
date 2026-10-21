//#region node_modules/.nitro/vite/services/ssr/assets/boot-17prBxtL.js
/** Tunable simulation values. Gameplay code reads these; it does not hard-code them. */
var gameConfig = {
	player: {
		speed: 230,
		radius: 14,
		tip: 18,
		maxHealth: 100,
		weaponId: "pistol",
		pickupReach: 28
	},
	camera: {
		lookahead: 78,
		stiffness: 9
	},
	map: {
		street: 96,
		block: 248,
		cols: 7,
		rows: 5,
		/** "col,row" cells left open so the player has a plaza to spawn in. */
		plaza: [
			"2,2",
			"3,1",
			"3,2"
		]
	},
	pools: {
		projectiles: 40,
		resources: 96
	},
	shake: {
		hit: 2.4,
		destroy: 6,
		decay: 11
	},
	fixedStep: 1 / 60
};
/**
* Weapon definitions. Adding a weapon is a new entry here plus a player
* `weaponId` change — combat code stays the same.
*/
var weapons = { pistol: {
	id: "pistol",
	name: "Sidearm",
	speed: 680,
	damage: 16,
	cooldown: .2,
	lifetime: .85,
	radius: 3.2,
	spread: .03
} };
function getWeapon(id) {
	return weapons[id] || weapons["pistol"];
}
/** Fixed-step simulation with a display-rate render. Delta is capped so a hidden tab cannot teleport the player. */
var GameLoop = class {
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
		let dt = (time - this.last) / 1e3;
		this.last = time;
		if (dt < 0) dt = 0;
		if (dt > .1) dt = .1;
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
};
var Phase = {
	Ready: "ready",
	Playing: "playing",
	Paused: "paused"
};
var GameState = class {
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
};
function clamp(value, min, max) {
	if (value < min) return min;
	if (value > max) return max;
	return value;
}
/** Writes a move vector with length at most 1 into `out`. Diagonal speed stays fair. */
function clampMoveInto(out, x, y) {
	const mag = Math.hypot(x, y);
	if (mag > 1) {
		out.x = x / mag;
		out.y = y / mag;
	} else {
		out.x = x;
		out.y = y;
	}
	return out;
}
/**
* Radial deadzone with rescaling so a full tilt still reaches magnitude 1.
* Gamepad Y is passed through unchanged; callers flip signs if needed.
*/
function radialDeadzoneInto(out, x, y, deadzone) {
	const mag = Math.hypot(x, y);
	if (mag < deadzone || mag === 0) {
		out.x = 0;
		out.y = 0;
		return out;
	}
	const scale = (mag - deadzone) / (1 - deadzone) / mag;
	out.x = x * scale;
	out.y = y * scale;
	return out;
}
var GAME_KEYS = /* @__PURE__ */ new Set([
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
	"Escape"
]);
/**
* Screen axes match the world: +X right, +Y down.
* A / left is negative X. D / right is positive X.
* W / up is negative Y. S / down is positive Y.
* This is on-foot strafe, not vehicle steering. Aim stays independent.
*/
function keyboardAxes(isDown) {
	let x = 0;
	let y = 0;
	if (isDown("KeyD") || isDown("ArrowRight")) x += 1;
	if (isDown("KeyA") || isDown("ArrowLeft")) x -= 1;
	if (isDown("KeyS") || isDown("ArrowDown")) y += 1;
	if (isDown("KeyW") || isDown("ArrowUp")) y -= 1;
	return {
		x,
		y
	};
}
var InputManager = class {
	constructor(root, canvas) {
		this.root = root;
		this.canvas = canvas;
		this.keys = /* @__PURE__ */ new Set();
		this.syntheticKeys = null;
		this.mouseFire = false;
		this.hasPointer = false;
		this.pointerClient = {
			x: 0,
			y: 0
		};
		this.canvasRect = {
			left: 0,
			top: 0,
			width: 1,
			height: 1
		};
		this.prevPause = false;
		this.syntheticAim = null;
		this.syntheticFire = null;
		this.padVec = {
			x: 0,
			y: 0
		};
		this.aimPad = {
			x: 0,
			y: 0
		};
		this.moveStick = {
			x: 0,
			y: 0,
			active: false
		};
		this.aimStick = {
			x: 0,
			y: 0,
			active: false
		};
		this.moveOut = {
			x: 0,
			y: 0
		};
		this.actions = {
			moveX: 0,
			moveY: 0,
			aimMode: "none",
			aimX: 0,
			aimY: 0,
			fire: false,
			pauseEdge: false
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
		else this.syntheticAim = {
			x,
			y
		};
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
			if (pointer.id == null || event && event.pointerId !== pointer.id) return;
			pointer.id = null;
			state.active = false;
			state.x = 0;
			state.y = 0;
			placeKnob(0, 0);
			try {
				element.releasePointerCapture(event.pointerId);
			} catch {}
		};
		const move = (event) => {
			if (pointer.id !== event.pointerId) return;
			const rect = element.getBoundingClientRect();
			const cx = rect.left + rect.width / 2;
			const cy = rect.top + rect.height / 2;
			let dx = event.clientX - cx;
			let dy = event.clientY - cy;
			const max = Math.max(28, rect.width * .36);
			const mag = Math.hypot(dx, dy);
			if (mag > max) {
				dx = dx / mag * max;
				dy = dy / mag * max;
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
			radialDeadzoneInto(this.padVec, pad.axes[0] || 0, pad.axes[1] || 0, .18);
			radialDeadzoneInto(this.aimPad, pad.axes[2] || 0, pad.axes[3] || 0, .22);
			if (pad.buttons[7]?.pressed || pad.buttons[5]?.pressed) fire = true;
			if (this.aimPad.x !== 0 || this.aimPad.y !== 0) fire = true;
			if (pad.buttons[9]?.pressed) pause = true;
			break;
		}
		return {
			fire,
			pause
		};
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
		} else actions.aimMode = "none";
		const stickFire = this.aimStick.active;
		actions.fire = this.syntheticFire == null ? this.mouseFire || stickFire || pad.fire : this.syntheticFire;
		const pauseDown = this.isDown("KeyP") || this.isDown("Escape") || pad.pause;
		actions.pauseEdge = pauseDown && !this.prevPause;
		this.prevPause = pauseDown;
		return actions;
	}
};
var WAREHOUSE_SLOTS = /* @__PURE__ */ new Set([
	"0,0",
	"6,0",
	"0,4",
	"6,4",
	"1,3",
	"5,1"
]);
function typeFor(col, row, part) {
	const key = `${col},${row}`;
	if (part === 0 && WAREHOUSE_SLOTS.has(key)) return "warehouse";
	const kinds = [
		"shop",
		"tenement",
		"garage",
		"tenement",
		"shop",
		"garage"
	];
	return kinds[(col * 3 + row * 5 + part * 2) % kinds.length];
}
/**
* Builds a deterministic block district: streets, a plaza, and rectangular buildings.
* Visual roads and solid buildings are separate lists.
*/
function createMap(config) {
	const street = config.map.street;
	const block = config.map.block;
	const cols = config.map.cols;
	const rows = config.map.rows;
	const stride = street + block;
	const worldW = cols * stride + street;
	const worldH = rows * stride + street;
	const plaza = new Set(config.map.plaza);
	const buildings = [];
	for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
		if (plaza.has(`${col},${row}`)) continue;
		const x0 = street + col * stride;
		const y0 = street + row * stride;
		const margin = 18;
		const inner = block - 36;
		if (WAREHOUSE_SLOTS.has(`${col},${row}`)) {
			buildings.push({
				type: "warehouse",
				x: x0 + margin,
				y: y0 + margin,
				w: inner,
				h: inner - 8
			});
			continue;
		}
		const gap = 36;
		const leftW = Math.floor((inner - gap) * .52);
		const rightW = inner - gap - leftW;
		const tall = (col + row) % 2 === 0;
		const leftH = tall ? inner : Math.floor(inner * .72);
		const rightH = tall ? Math.floor(inner * .7) : inner - 6;
		buildings.push({
			type: typeFor(col, row, 0),
			x: x0 + margin,
			y: y0 + margin,
			w: leftW,
			h: leftH
		});
		buildings.push({
			type: typeFor(col, row, 1),
			x: x0 + margin + leftW + gap,
			y: y0 + margin + (tall ? 10 : 0),
			w: rightW,
			h: rightH
		});
	}
	const roads = [];
	for (let i = 0; i <= cols; i++) roads.push({
		x: i * stride,
		y: 0,
		w: street,
		h: worldH
	});
	for (let j = 0; j <= rows; j++) roads.push({
		x: 0,
		y: j * stride,
		w: worldW,
		h: street
	});
	return {
		worldW,
		worldH,
		street,
		block,
		stride,
		cols,
		rows,
		buildings,
		roads,
		spawn: {
			x: street + 3 * stride + block / 2,
			y: street + 2 * stride + block / 2
		}
	};
}
var nextId = 1;
/** Shared identity, pose, and lifecycle. Subclasses add only what they need. */
var Entity = class {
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
};
var Player = class extends Entity {
	constructor(config) {
		super();
		this.radius = config.player.radius;
		this.aim = 0;
		this.scrap = 0;
		this.health = config.player.maxHealth;
		this.maxHealth = config.player.maxHealth;
		this.cooldown = 0;
		this.muzzle = 0;
		this.weaponId = config.player.weaponId;
		this.speedAbs = 0;
		this.w = this.radius * 2;
		this.h = this.radius * 2;
		this.reset({
			x: 0,
			y: 0
		}, config);
	}
	reset(spawn, config) {
		this.x = spawn.x;
		this.y = spawn.y;
		this.aim = 0;
		this.scrap = 0;
		this.health = config.player.maxHealth;
		this.maxHealth = config.player.maxHealth;
		this.cooldown = 0;
		this.muzzle = 0;
		this.speedAbs = 0;
		this.weaponId = config.player.weaponId;
		this.radius = config.player.radius;
		this.active = true;
	}
};
/**
* Building types. Health, scrap drops, and color live here so a new type
* does not require a new class.
*/
var buildingTypes = {
	shop: {
		id: "shop",
		name: "Shop",
		health: 48,
		drops: 1,
		color: "#6e5a52"
	},
	tenement: {
		id: "tenement",
		name: "Tenement",
		health: 96,
		drops: 2,
		color: "#7a6a60"
	},
	garage: {
		id: "garage",
		name: "Garage",
		health: 72,
		drops: 2,
		color: "#4e5960"
	},
	warehouse: {
		id: "warehouse",
		name: "Warehouse",
		health: 144,
		drops: 3,
		color: "#5c646e"
	}
};
function getBuildingType(id) {
	return buildingTypes[id] || buildingTypes.shop;
}
var Building = class extends Entity {
	constructor(spawn, config) {
		super();
		this.typeId = "shop";
		this.maxHealth = 1;
		this.health = 1;
		this.solid = true;
		this.destroyed = false;
		this.dropCount = 1;
		this.color = "#6e5a52";
		this.hitFlash = 0;
		this.reset(spawn, config);
	}
	reset(spawn, config) {
		const type = getBuildingType(spawn.type);
		this.typeId = type.id;
		this.x = spawn.x;
		this.y = spawn.y;
		this.w = spawn.w;
		this.h = spawn.h;
		this.maxHealth = type.health;
		this.health = type.health;
		this.dropCount = type.drops;
		this.color = type.color;
		this.solid = true;
		this.destroyed = false;
		this.active = true;
		this.hitFlash = 0;
	}
};
var Projectile = class extends Entity {
	constructor() {
		super();
		this.active = false;
		this.vx = 0;
		this.vy = 0;
		this.damage = 0;
		this.life = 0;
		this.radius = 3;
	}
	launch(x, y, vx, vy, damage, life, radius) {
		this.x = x;
		this.y = y;
		this.vx = vx;
		this.vy = vy;
		this.damage = damage;
		this.life = life;
		this.radius = radius;
		this.active = true;
	}
	update(dt) {
		this.x += this.vx * dt;
		this.y += this.vy * dt;
		this.life -= dt;
		if (this.life <= 0) this.active = false;
	}
};
var Resource = class extends Entity {
	constructor() {
		super();
		this.active = false;
		this.value = 1;
		this.size = 10;
	}
	activate(x, y, value, size) {
		this.x = x;
		this.y = y;
		this.value = value;
		this.size = size;
		this.w = size;
		this.h = size;
		this.active = true;
	}
};
var World = class {
	constructor(config) {
		this.config = config;
		this.map = createMap(config);
		this.player = new Player(config);
		this.buildings = this.map.buildings.map((spawn) => new Building(spawn, config));
		this.projectiles = [];
		this.resources = [];
		for (let i = 0; i < config.pools.projectiles; i++) this.projectiles.push(new Projectile());
		for (let i = 0; i < config.pools.resources; i++) this.resources.push(new Resource());
		this.player.reset(this.map.spawn, config);
	}
	acquireProjectile() {
		for (let i = 0; i < this.projectiles.length; i++) if (!this.projectiles[i].active) return this.projectiles[i];
		return null;
	}
	acquireResource() {
		for (let i = 0; i < this.resources.length; i++) if (!this.resources[i].active) return this.resources[i];
		return null;
	}
	activeProjectileCount() {
		let n = 0;
		for (let i = 0; i < this.projectiles.length; i++) if (this.projectiles[i].active) n++;
		return n;
	}
	/** Restores the district without allocating a new entity set. */
	reset() {
		const spawns = this.map.buildings;
		for (let i = 0; i < this.buildings.length; i++) this.buildings[i].reset(spawns[i], this.config);
		for (let i = 0; i < this.projectiles.length; i++) this.projectiles[i].active = false;
		for (let i = 0; i < this.resources.length; i++) this.resources[i].active = false;
		this.player.reset(this.map.spawn, this.config);
	}
};
var Camera = class {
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
			y: (wy - this.y) * this.zoom
		};
	}
	screenToWorld(sx, sy) {
		return {
			x: sx / this.zoom + this.x,
			y: sy / this.zoom + this.y
		};
	}
};
/**
* Geometric drawing surface. Gameplay never calls this.
* A later sprite renderer can offer the same methods without touching entities.
*/
var ShapeRenderer = class {
	begin(ctx, cssWidth, cssHeight, dpr, camera, shakeX, shakeY) {
		this.ctx = ctx;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, cssWidth, cssHeight);
		ctx.save();
		ctx.translate(-camera.x + shakeX, -camera.y + shakeY);
	}
	end() {
		this.ctx.restore();
	}
	setFill(color) {
		this.ctx.fillStyle = color;
	}
	setStroke(color) {
		this.ctx.strokeStyle = color;
	}
	setAlpha(alpha) {
		this.ctx.globalAlpha = alpha;
	}
	fillRect(x, y, w, h) {
		this.ctx.fillRect(x, y, w, h);
	}
	strokeRect(x, y, w, h, width) {
		this.ctx.lineWidth = width;
		this.ctx.strokeRect(x + width / 2, y + width / 2, w - width, h - width);
	}
	fillCircle(x, y, radius) {
		this.ctx.beginPath();
		this.ctx.arc(x, y, radius, 0, Math.PI * 2);
		this.ctx.fill();
	}
	fillPolygon(points) {
		const ctx = this.ctx;
		ctx.beginPath();
		ctx.moveTo(points[0], points[1]);
		for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
		ctx.closePath();
		ctx.fill();
	}
};
var COLORS = {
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
	fence: "#2a2e35"
};
var Renderer = class {
	constructor(canvas) {
		this.canvas = canvas;
		const ctx = canvas.getContext("2d", { alpha: false });
		if (!ctx) throw new Error("Canvas 2D is not available");
		this.ctx = ctx;
		this.shapes = new ShapeRenderer();
		this.cssWidth = 1;
		this.cssHeight = 1;
		this.dpr = 1;
		this.tri = [
			0,
			0,
			0,
			0,
			0,
			0
		];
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
		return {
			width: cssWidth,
			height: cssHeight
		};
	}
	render(world, camera, shake) {
		const shapes = this.shapes;
		const shakeAmp = this.reducedMotion ? 0 : shake;
		const time = performance.now() / 1e3;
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
			for (let x = 18; x < map.worldW - 18; x += 28) shapes.fillRect(x, y, 14, 3);
		}
		for (let col = 0; col <= map.cols; col++) {
			const x = col * stride + map.street / 2 - 1.5;
			for (let y = 18; y < map.worldH - 18; y += 28) shapes.fillRect(x, y, 3, 14);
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
			shapes.fillRect(building.x + 8, building.y + 10, building.w * .35, 6);
			shapes.fillRect(building.x + building.w * .4, building.y + building.h * .45, building.w * .28, 6);
		}
		for (let i = 0; i < buildings.length; i++) {
			const building = buildings[i];
			if (building.destroyed) continue;
			shapes.setAlpha(1);
			shapes.setFill(building.color);
			shapes.fillRect(building.x, building.y, building.w, building.h);
			const ratio = building.maxHealth > 0 ? building.health / building.maxHealth : 1;
			if (ratio < .999) {
				shapes.setAlpha((1 - ratio) * .62);
				shapes.setFill(COLORS.scorch);
				shapes.fillRect(building.x, building.y, building.w, building.h);
				shapes.setAlpha(1);
			}
			if (building.hitFlash > 0) {
				shapes.setAlpha(.5);
				shapes.setFill(COLORS.flash);
				shapes.fillRect(building.x, building.y, building.w, building.h);
				shapes.setAlpha(1);
			}
			shapes.setStroke("#121418");
			shapes.strokeRect(building.x, building.y, building.w, building.h, 2);
			if (ratio < .999) {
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
		shapes.fillCircle(player.x + 2, player.y + 4, player.radius * .85);
		const aim = player.aim;
		const nose = player.radius + 4;
		const back = player.radius * .95;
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
			shapes.setAlpha(Math.min(1, player.muzzle / .045));
			shapes.fillCircle(this.tri[0], this.tri[1], 5);
			shapes.setAlpha(1);
		}
		shapes.end();
	}
};
function circleHitsAabb(cx, cy, radius, box) {
	const left = box.x;
	const top = box.y;
	const right = box.x + box.w;
	const bottom = box.y + box.h;
	const px = cx < left ? left : cx > right ? right : cx;
	const py = cy < top ? top : cy > bottom ? bottom : cy;
	const dx = cx - px;
	const dy = cy - py;
	return dx * dx + dy * dy <= radius * radius;
}
/**
* Pushes a circle out of an AABB along the shortest separation.
* Returns the same coordinates when there is no overlap.
*/
function pushCircleOut(cx, cy, radius, box) {
	const left = box.x;
	const top = box.y;
	const right = box.x + box.w;
	const bottom = box.y + box.h;
	const px = cx < left ? left : cx > right ? right : cx;
	const py = cy < top ? top : cy > bottom ? bottom : cy;
	let dx = cx - px;
	let dy = cy - py;
	const distSq = dx * dx + dy * dy;
	if (distSq > radius * radius) return {
		x: cx,
		y: cy,
		hit: false
	};
	if (distSq > 0) {
		const dist = Math.sqrt(distSq);
		const pen = radius - dist;
		return {
			x: cx + dx / dist * pen,
			y: cy + dy / dist * pen,
			hit: true
		};
	}
	const toLeft = cx - left;
	const toRight = right - cx;
	const toTop = cy - top;
	const toBottom = bottom - cy;
	const min = Math.min(toLeft, toRight, toTop, toBottom);
	if (min === toLeft) return {
		x: left - radius,
		y: cy,
		hit: true
	};
	if (min === toRight) return {
		x: right + radius,
		y: cy,
		hit: true
	};
	if (min === toTop) return {
		x: cx,
		y: top - radius,
		hit: true
	};
	return {
		x: cx,
		y: bottom + radius,
		hit: true
	};
}
function resolveCircleAgainstBoxes(x, y, radius, boxes) {
	let cx = x;
	let cy = y;
	for (let pass = 0; pass < 3; pass++) {
		let hit = false;
		for (let i = 0; i < boxes.length; i++) {
			const box = boxes[i];
			if (!box || box.solid === false || box.destroyed === true) continue;
			const next = pushCircleOut(cx, cy, radius, box);
			if (next.hit) {
				cx = next.x;
				cy = next.y;
				hit = true;
			}
		}
		if (!hit) break;
	}
	return {
		x: cx,
		y: cy
	};
}
function createHitBuffer(max) {
	const items = [];
	for (let i = 0; i < max; i++) items.push({
		projectile: null,
		building: null
	});
	return {
		items,
		count: 0
	};
}
/** Fills a preallocated buffer. Does not change health or active flags. */
function collectProjectileHits(buffer, projectiles, buildings) {
	let count = 0;
	const limit = buffer.items.length;
	for (let i = 0; i < projectiles.length; i++) {
		const projectile = projectiles[i];
		if (!projectile.active) continue;
		for (let j = 0; j < buildings.length; j++) {
			const building = buildings[j];
			if (!building.solid || building.destroyed) continue;
			if (!circleHitsAabb(projectile.x, projectile.y, projectile.radius, building)) continue;
			if (count < limit) {
				const slot = buffer.items[count];
				slot.projectile = projectile;
				slot.building = building;
				count++;
			}
			break;
		}
	}
	buffer.count = count;
	return buffer;
}
/**
* Moves firing cooldown and launches one pooled projectile when allowed.
* Returns true when a shot was actually created.
*/
function updateCombat(dt, player, world, fireHeld, weapon) {
	if (player.cooldown > 0) player.cooldown -= dt;
	if (player.muzzle > 0) player.muzzle -= dt;
	if (!fireHeld || player.cooldown > 0) return false;
	const projectile = world.acquireProjectile();
	if (!projectile) return false;
	const spread = weapon.spread || 0;
	const aim = player.aim + (Math.random() - .5) * spread;
	const cos = Math.cos(aim);
	const sin = Math.sin(aim);
	const tip = player.radius + 6;
	projectile.launch(player.x + cos * tip, player.y + sin * tip, cos * weapon.speed, sin * weapon.speed, weapon.damage, weapon.lifetime, weapon.radius);
	player.cooldown = weapon.cooldown;
	player.muzzle = .045;
	return true;
}
function hash01(n) {
	let x = Math.imul(n ^ 2654435769, 2246822507);
	x = Math.imul(x ^ x >>> 13, 3266489909);
	return (x >>> 0) % 1e3 / 1e3;
}
/** Applies damage. Does not spawn drops or touch rendering. */
function damageBuilding(building, amount) {
	if (!building || building.destroyed) return {
		destroyed: false,
		drops: 0
	};
	building.health = Math.max(0, building.health - amount);
	building.hitFlash = .08;
	if (building.health <= 0) {
		building.health = 0;
		building.destroyed = true;
		building.solid = false;
		return {
			destroyed: true,
			drops: building.dropCount || 0
		};
	}
	return {
		destroyed: false,
		drops: 0
	};
}
function spawnDrops(world, building, count) {
	const size = 10;
	let spawned = 0;
	const pad = size;
	for (let i = 0; i < count; i++) {
		const resource = world.acquireResource();
		if (!resource) break;
		const u = hash01(building.id * 17 + i * 13 + 3);
		const v = hash01(building.id * 29 + i * 7 + 11);
		const spanW = Math.max(1, building.w - 20);
		const spanH = Math.max(1, building.h - 20);
		resource.activate(building.x + pad + u * spanW, building.y + pad + v * spanH, 1, size);
		spawned++;
	}
	return spawned;
}
/**
* Consumes a hit buffer from the collision system.
* Returns how many hits and how many buildings were destroyed this step.
*/
function applyHits(world, buffer) {
	let hits = 0;
	let destroyed = 0;
	for (let i = 0; i < buffer.count; i++) {
		const slot = buffer.items[i];
		const projectile = slot.projectile;
		const building = slot.building;
		if (!projectile || !projectile.active || !building || building.destroyed) continue;
		projectile.active = false;
		const result = damageBuilding(building, projectile.damage);
		hits++;
		if (result.destroyed) {
			spawnDrops(world, building, result.drops);
			destroyed++;
		}
	}
	return {
		hits,
		destroyed
	};
}
function decayBuildingFlash(buildings, dt) {
	for (let i = 0; i < buildings.length; i++) {
		const building = buildings[i];
		if (building.hitFlash > 0) building.hitFlash = Math.max(0, building.hitFlash - dt);
	}
}
/** Collects active resources within reach. Returns scrap gained. Does not draw. */
function collectNear(px, py, resources, reach) {
	const reachSq = reach * reach;
	let gained = 0;
	for (let i = 0; i < resources.length; i++) {
		const resource = resources[i];
		if (!resource.active) continue;
		const dx = resource.x - px;
		const dy = resource.y - py;
		if (dx * dx + dy * dy <= reachSq) {
			resource.active = false;
			gained += resource.value;
		}
	}
	return gained;
}
function updateResources(player, resources, reach) {
	const gained = collectNear(player.x, player.y, resources, reach);
	if (gained) player.scrap += gained;
	return gained;
}
var HINT_FINE = "WASD or arrows move · mouse aims · click fires · P pauses";
var HINT_COARSE = "Left stick moves · right stick aims and fires";
function createHud(root) {
	const coarse = window.matchMedia("(pointer: coarse)").matches;
	root.replaceChildren();
	root.classList.add("lt-root");
	root.tabIndex = 0;
	root.setAttribute("role", "application");
	root.setAttribute("aria-label", "Lowtown district");
	root.innerHTML = `
    <canvas aria-label="Lowtown streets"></canvas>
    <header class="lt-hud">
      <div class="lt-brand">
        <p class="lt-kicker">District sandbox</p>
        <p class="lt-name">Lowtown</p>
      </div>
      <div class="lt-stats">
        <p class="lt-stat">
          <span class="lt-label">Scrap</span>
          <span class="lt-value" data-scrap>0</span>
        </p>
        <p class="lt-stat">
          <span class="lt-label">Condition</span>
          <span class="lt-meter" role="meter" aria-label="Condition" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100">
            <span data-health></span>
          </span>
        </p>
      </div>
      <div class="lt-actions">
        <button type="button" data-pause>Pause</button>
        <button type="button" data-restart>Restart</button>
      </div>
    </header>
    <p class="lt-hint" data-hint>${coarse ? HINT_COARSE : HINT_FINE}</p>
    <div class="lt-overlay" data-ready>
      <section class="lt-panel">
        <p class="lt-kicker">Top-down block district · v0.1</p>
        <h1>Lowtown</h1>
        <p class="lt-lead">Walk the streets, aim with the pointer, and bring the blocks down. Scrap falls where a building fails.</p>
        <button type="button" class="lt-primary" data-play>Play</button>
        <ul class="lt-help">
          <li><span>Move</span><span>WASD or arrows</span></li>
          <li><span>Aim</span><span>Mouse or right stick</span></li>
          <li><span>Fire</span><span>Click or hold the aim stick</span></li>
          <li><span>Pause</span><span>P or Esc</span></li>
        </ul>
      </section>
    </div>
    <div class="lt-overlay" data-paused hidden>
      <section class="lt-panel lt-panel-pause">
        <p class="lt-kicker">Holding</p>
        <h2>Paused</h2>
        <button type="button" class="lt-primary" data-resume>Resume</button>
        <button type="button" class="lt-secondary" data-restart-paused>Restart</button>
      </section>
    </div>
    <div class="lt-sticks" aria-hidden="true">
      <div class="lt-stick" data-move-stick>
        <span class="lt-stick-label">Move</span>
        <span class="lt-knob"></span>
      </div>
      <div class="lt-stick" data-aim-stick>
        <span class="lt-stick-label">Aim</span>
        <span class="lt-knob"></span>
      </div>
    </div>
  `;
	const canvas = root.querySelector("canvas");
	const scrapEl = root.querySelector("[data-scrap]");
	const healthEl = root.querySelector("[data-health]");
	const meterEl = root.querySelector(".lt-meter");
	const pauseBtn = root.querySelector("[data-pause]");
	const restartBtn = root.querySelector("[data-restart]");
	const readyOverlay = root.querySelector("[data-ready]");
	const pauseOverlay = root.querySelector("[data-paused]");
	let scrapShown = "0";
	let healthShown = -1;
	const api = {
		canvas,
		root,
		setPhase(phase) {
			root.dataset.phase = phase;
			readyOverlay.hidden = phase !== "ready";
			pauseOverlay.hidden = phase !== "paused";
			pauseBtn.disabled = phase === "ready";
			restartBtn.disabled = phase === "ready";
			pauseBtn.textContent = phase === "paused" ? "Resume" : "Pause";
		},
		sync(player) {
			const nextScrap = String(player.scrap);
			if (nextScrap !== scrapShown) {
				scrapShown = nextScrap;
				scrapEl.textContent = nextScrap;
			}
			const ratio = player.maxHealth > 0 ? player.health / player.maxHealth : 0;
			const pct = Math.round(ratio * 100);
			if (pct !== healthShown) {
				healthShown = pct;
				healthEl.style.width = `${pct}%`;
				meterEl.setAttribute("aria-valuenow", String(pct));
			}
		},
		onPlay(fn) {
			root.querySelector("[data-play]").addEventListener("click", (event) => {
				event.preventDefault();
				fn();
			});
		},
		onTogglePause(fn) {
			pauseBtn.addEventListener("click", (event) => {
				event.preventDefault();
				fn();
			});
		},
		onResume(fn) {
			root.querySelector("[data-resume]").addEventListener("click", (event) => {
				event.preventDefault();
				fn();
			});
		},
		onRestart(fn) {
			const go = (event) => {
				event.preventDefault();
				fn();
			};
			restartBtn.addEventListener("click", go);
			root.querySelector("[data-restart-paused]").addEventListener("click", go);
		},
		destroy() {
			root.replaceChildren();
			root.removeAttribute("data-phase");
		}
	};
	api.setPhase("ready");
	return api;
}
/** Short tones unlocked on the first Play gesture. Missing audio never blocks the game. */
var Sfx = class {
	constructor() {
		this.ctx = null;
	}
	unlock() {
		const AudioCtx = window.AudioContext || window.webkitAudioContext;
		if (!AudioCtx) return;
		if (!this.ctx) this.ctx = new AudioCtx();
		if (this.ctx.state === "suspended") this.ctx.resume();
	}
	tone(freq, duration, type, gainValue) {
		if (!this.ctx) return;
		const time = this.ctx.currentTime;
		const osc = this.ctx.createOscillator();
		const amp = this.ctx.createGain();
		osc.type = type;
		osc.frequency.setValueAtTime(freq, time);
		amp.gain.setValueAtTime(gainValue, time);
		amp.gain.exponentialRampToValueAtTime(1e-4, time + duration);
		osc.connect(amp);
		amp.connect(this.ctx.destination);
		osc.start(time);
		osc.stop(time + duration + .02);
	}
	fire() {
		this.tone(196, .04, "square", .028);
	}
	hit() {
		this.tone(128, .05, "triangle", .03);
	}
	destroy() {
		this.tone(72, .12, "sawtooth", .036);
	}
	pickup() {
		this.tone(540, .06, "sine", .04);
	}
};
var Game = class {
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
		if (window.__controlsTest && window.__controlsTest._game === this) delete window.__controlsTest;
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
					destroyed: best.destroyed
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
						destroyed: building.destroyed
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
				return {
					x: best.x,
					y: best.y
				};
			},
			setKeys: (codes) => game.input.setSyntheticKeys(codes),
			setAimWorld: (x, y) => game.input.setSyntheticAim(x, y),
			setFiring: (held) => game.input.setSyntheticFire(held)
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
		this.camera.snap(player.x + Math.cos(player.aim) * look, player.y + Math.sin(player.aim) * look, this.viewW, this.viewH, this.world.map.worldW, this.world.map.worldH);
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
		if (actions.aimMode === "dir") player.aim = Math.atan2(actions.aimY, actions.aimX);
		else if (actions.aimMode === "world") {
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
			if (shot.x < -48 || shot.y < -48 || shot.x > map.worldW + 48 || shot.y > map.worldH + 48) shot.active = false;
		}
		collectProjectileHits(this.hitBuffer, projectiles, this.world.buildings);
		const result = applyHits(this.world, this.hitBuffer);
		if (result.destroyed) {
			this.shake = Math.min(14, this.shake + this.config.shake.destroy);
			this.hitStop = .028;
			this.sfx.destroy();
		} else if (result.hits) {
			this.shake = Math.min(10, this.shake + this.config.shake.hit);
			this.sfx.hit();
		}
		if (updateResources(player, this.world.resources, this.config.player.pickupReach)) this.sfx.pickup();
		const look = this.config.camera.lookahead;
		this.camera.follow(player.x + Math.cos(player.aim) * look, player.y + Math.sin(player.aim) * look, this.viewW, this.viewH, map.worldW, map.worldH, dt, this.config.camera.stiffness);
		this.hud.sync(player);
	}
	decayShake(dt) {
		if (this.shake <= 0) return;
		this.shake *= Math.exp(-this.config.shake.decay * dt);
		if (this.shake < .05) this.shake = 0;
	}
	render() {
		this.renderer.render(this.world, this.camera, this.shake);
	}
};
/** Mounts the district into `root` and returns a cleanup function. Safe to import without touching the DOM. */
function mountLowtown(root) {
	const game = new Game(root);
	game.start();
	return () => game.destroy();
}
//#endregion
export { mountLowtown };
