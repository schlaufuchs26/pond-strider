export interface Vec {
  x: number;
  y: number;
}

export type Status = "menu" | "playing" | "gameover";

export interface Hole {
  x: number;
  y: number;
  r: number;
}

export interface Bubble {
  x: number;
  y: number;
  r: number;
  phase: number;
  vy: number;
}

export interface Mayfly {
  x: number;
  y: number;
  r: number;
  angle: number;
  speed: number;
  phase: number;
}

export interface Popup {
  x: number;
  y: number;
  text: string;
  age: number;
  ttl: number;
}

export interface Ripple {
  x: number;
  y: number;
  age: number;
  ttl: number;
  maxR: number;
}

export interface Player {
  pos: Vec;
  vel: Vec;
  r: number;
  invuln: number;
}

export interface GameState {
  status: Status;
  width: number;
  height: number;
  player: Player;
  holes: Hole[];
  bubbles: Bubble[];
  mayflies: Mayfly[];
  popups: Popup[];
  ripples: Ripple[];
  score: number;
  lives: number;
  time: number;
  level: number;
  best: number;
  bubbleTimer: number;
  mayflyTimer: number;
  rippleTimer: number;
  rng: () => number;
}

export interface Input {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

// World is a fixed logical coordinate space; CSS scales it to fit the viewport.
export const WORLD_W = 960;
export const WORLD_H = 600;

export const START_LIVES = 3;
export const PLAYER_ACCEL = 1600;
export const PLAYER_MAX_SPEED = 330;
export const PLAYER_FRICTION = 5;
export const PLAYER_R = 11;
export const BUBBLE_R = 15;
export const HOLE_R = 30;
export const MAYFLY_R = 7;
export const MAYFLY_SCORE = 10;
export const RESPAWN_INVULN = 2;
export const LEVEL_DURATION = 20;
export const MAX_MAYFLIES = 3;
