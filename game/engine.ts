import {
  BUBBLE_R,
  type Bubble,
  type GameState,
  HOLE_R,
  type Input,
  LEVEL_DURATION,
  MAX_MAYFLIES,
  MAYFLY_R,
  MAYFLY_SCORE,
  type Mayfly,
  PLAYER_ACCEL,
  PLAYER_FRICTION,
  PLAYER_MAX_SPEED,
  PLAYER_R,
  RESPAWN_INVULN,
  START_LIVES,
} from "./types";

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function distance(
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  return Math.hypot(ax - bx, ay - by);
}

export function randRange(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min);
}

export function levelForTime(time: number): number {
  return Math.floor(time / LEVEL_DURATION) + 1;
}

export function bubbleInterval(level: number): number {
  return Math.max(0.7, 2.4 - (level - 1) * 0.3);
}

export function maxBubbles(level: number): number {
  return Math.min(3 + level, 9);
}

export function bubbleFallSpeed(level: number): number {
  return 26 + level * 3;
}

export function createGame(
  width: number,
  height: number,
  opts?: { rng?: () => number; best?: number },
): GameState {
  return {
    status: "menu",
    width,
    height,
    player: {
      pos: { x: width / 2, y: height / 2 },
      vel: { x: 0, y: 0 },
      r: PLAYER_R,
      invuln: 0,
    },
    holes: [],
    bubbles: [],
    mayflies: [],
    popups: [],
    ripples: [],
    score: 0,
    lives: START_LIVES,
    time: 0,
    level: 1,
    best: opts?.best ?? 0,
    bubbleTimer: 1,
    mayflyTimer: 2,
    rippleTimer: 0,
    rng: opts?.rng ?? Math.random,
  };
}

export function startGame(state: GameState): GameState {
  state.status = "playing";
  state.score = 0;
  state.lives = START_LIVES;
  state.time = 0;
  state.level = 1;
  state.holes = [];
  state.bubbles = [];
  state.mayflies = [];
  state.popups = [];
  state.ripples = [];
  state.player.pos = { x: state.width / 2, y: state.height / 2 };
  state.player.vel = { x: 0, y: 0 };
  state.player.invuln = 0;
  state.bubbleTimer = 1.2;
  state.mayflyTimer = 2.2;
  state.rippleTimer = 0;
  return state;
}

function spawnBubble(state: GameState): void {
  const bubble: Bubble = {
    x: randRange(state.rng, 40, state.width - 40),
    y: -BUBBLE_R - 4,
    r: BUBBLE_R,
    phase: state.rng() * Math.PI * 2,
    vy: bubbleFallSpeed(state.level),
  };
  state.bubbles.push(bubble);
}

function spawnMayfly(state: GameState): void {
  const side = Math.floor(state.rng() * 4);
  const midY = randRange(state.rng, 30, state.height - 30);
  const midX = randRange(state.rng, 30, state.width - 30);
  let x = 0;
  let y = 0;
  let angle = 0;
  if (side === 0) {
    // top
    x = midX;
    y = 0;
    angle = Math.PI / 2;
  } else if (side === 1) {
    // bottom
    x = midX;
    y = state.height;
    angle = -Math.PI / 2;
  } else if (side === 2) {
    // left
    x = 0;
    y = midY;
    angle = 0;
  } else {
    // right
    x = state.width;
    y = midY;
    angle = Math.PI;
  }
  const mayfly: Mayfly = {
    x,
    y,
    r: MAYFLY_R,
    angle,
    speed: randRange(state.rng, 60, 110),
    phase: state.rng() * Math.PI * 2,
  };
  state.mayflies.push(mayfly);
}

function addRipple(
  state: GameState,
  x: number,
  y: number,
  maxR: number,
  ttl: number,
): void {
  state.ripples.push({ x, y, age: 0, ttl, maxR });
}

function addPopup(state: GameState, x: number, y: number, text: string): void {
  state.popups.push({ x, y, text, age: 0, ttl: 0.9 });
}

function updatePlayer(state: GameState, dt: number, input: Input): void {
  const p = state.player;
  if (p.invuln > 0) {
    p.invuln -= dt;
  }
  const ax = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const ay = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(ax, ay);
  if (len > 0) {
    p.vel.x += (ax / len) * PLAYER_ACCEL * dt;
    p.vel.y += (ay / len) * PLAYER_ACCEL * dt;
  }
  const damp = Math.exp(-PLAYER_FRICTION * dt);
  p.vel.x *= damp;
  p.vel.y *= damp;
  const speed = Math.hypot(p.vel.x, p.vel.y);
  if (speed > PLAYER_MAX_SPEED) {
    p.vel.x = (p.vel.x / speed) * PLAYER_MAX_SPEED;
    p.vel.y = (p.vel.y / speed) * PLAYER_MAX_SPEED;
  }
  p.pos.x = clamp(p.pos.x + p.vel.x * dt, p.r, state.width - p.r);
  p.pos.y = clamp(p.pos.y + p.vel.y * dt, p.r, state.height - p.r);
}

function updateSpawns(state: GameState, dt: number): void {
  state.bubbleTimer -= dt;
  if (state.bubbleTimer <= 0) {
    if (state.bubbles.length < maxBubbles(state.level)) {
      spawnBubble(state);
      state.bubbleTimer =
        bubbleInterval(state.level) * (0.75 + state.rng() * 0.5);
    } else {
      state.bubbleTimer = 0.3;
    }
  }
  state.mayflyTimer -= dt;
  if (state.mayflyTimer <= 0) {
    if (state.mayflies.length < MAX_MAYFLIES) {
      spawnMayfly(state);
      state.mayflyTimer = 3.5 * (0.8 + state.rng() * 0.6);
    } else {
      state.mayflyTimer = 0.5;
    }
  }
  state.rippleTimer -= dt;
  if (state.rippleTimer <= 0) {
    addRipple(
      state,
      randRange(state.rng, 0, state.width),
      randRange(state.rng, 0, state.height),
      12,
      2.4,
    );
    state.rippleTimer = 1.1;
  }
}

function updateBubbles(state: GameState, dt: number): void {
  const p = state.player;
  const surviving: Bubble[] = [];
  for (const b of state.bubbles) {
    b.y += b.vy * dt;
    b.x += Math.sin(state.time * 2 + b.phase) * 24 * dt;
    const offScreen = b.y > state.height + 30;
    const hitPlayer = distance(b.x, b.y, p.pos.x, p.pos.y) < b.r + p.r;
    if (offScreen) {
      continue;
    }
    if (hitPlayer) {
      state.holes.push({ x: b.x, y: b.y, r: HOLE_R });
      addRipple(state, b.x, b.y, 34, 1);
      continue;
    }
    surviving.push(b);
  }
  state.bubbles = surviving;
}

function updateMayflies(state: GameState, dt: number): void {
  const p = state.player;
  const surviving: Mayfly[] = [];
  for (const m of state.mayflies) {
    m.angle += Math.sin(state.time * 3 + m.phase) * 2 * dt;
    m.x += Math.cos(m.angle) * m.speed * dt;
    m.y += Math.sin(m.angle) * m.speed * dt;
    if (m.x < 20 || m.x > state.width - 20) {
      m.angle = Math.PI - m.angle;
    }
    if (m.y < 20 || m.y > state.height - 20) {
      m.angle = -m.angle;
    }
    const caught = distance(m.x, m.y, p.pos.x, p.pos.y) < m.r + p.r;
    if (caught) {
      state.score += MAYFLY_SCORE;
      addPopup(state, m.x, m.y - 8, `+${MAYFLY_SCORE}`);
      addRipple(state, m.x, m.y, 22, 0.8);
      continue;
    }
    surviving.push(m);
  }
  state.mayflies = surviving;
}

function loseLife(state: GameState): void {
  const p = state.player;
  state.lives -= 1;
  addRipple(state, p.pos.x, p.pos.y, 46, 1.4);
  if (state.lives <= 0) {
    state.status = "gameover";
    state.best = Math.max(state.best, state.score);
    return;
  }
  p.pos = { x: state.width / 2, y: state.height / 2 };
  p.vel = { x: 0, y: 0 };
  p.invuln = RESPAWN_INVULN;
}

function updateHoles(state: GameState): void {
  const p = state.player;
  if (p.invuln > 0) {
    return;
  }
  for (const h of state.holes) {
    if (distance(h.x, h.y, p.pos.x, p.pos.y) < h.r - 6) {
      loseLife(state);
      return;
    }
  }
}

function updateEffects(state: GameState, dt: number): void {
  state.popups = state.popups.filter((p) => {
    p.age += dt;
    return p.age < p.ttl;
  });
  state.ripples = state.ripples.filter((r) => {
    r.age += dt;
    return r.age < r.ttl;
  });
}

export function update(state: GameState, dt: number, input: Input): void {
  if (state.status !== "playing") {
    return;
  }
  state.time += dt;
  state.level = levelForTime(state.time);
  updatePlayer(state, dt, input);
  updateSpawns(state, dt);
  updateBubbles(state, dt);
  updateMayflies(state, dt);
  updateHoles(state);
  updateEffects(state, dt);
}
