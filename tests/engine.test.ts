import { describe, expect, test } from "bun:test";
import {
  bubbleFallSpeed,
  bubbleInterval,
  clamp,
  createGame,
  distance,
  levelForTime,
  maxBubbles,
  randRange,
  startGame,
  update,
} from "../game/engine";
import {
  type GameState,
  type Input,
  LEVEL_DURATION,
  MAX_MAYFLIES,
  MAYFLY_SCORE,
  PLAYER_R,
  RESPAWN_INVULN,
  START_LIVES,
} from "../game/types";

const W = 960;
const H = 600;
const NO_INPUT: Input = { up: false, down: false, left: false, right: false };
const RIGHT: Input = { up: false, down: false, left: false, right: true };
const DT = 1 / 60;

const constRng = () => 0.5;

function playing(): GameState {
  return startGame(createGame(W, H, { rng: constRng }));
}

describe("helpers", () => {
  test("clamp keeps values within bounds", () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(11, 0, 10)).toBe(10);
  });

  test("distance uses euclidean distance", () => {
    expect(distance(0, 0, 3, 4)).toBe(5);
    expect(distance(1, 1, 1, 1)).toBe(0);
  });

  test("randRange returns min + rng * span", () => {
    expect(randRange(constRng, 10, 30)).toBe(20);
    expect(randRange(() => 0, 10, 30)).toBe(10);
    expect(randRange(() => 1, 10, 30)).toBe(30);
  });
});

describe("difficulty curve", () => {
  test("level advances every LEVEL_DURATION seconds", () => {
    expect(levelForTime(0)).toBe(1);
    expect(levelForTime(LEVEL_DURATION - 0.01)).toBe(1);
    expect(levelForTime(LEVEL_DURATION)).toBe(2);
    expect(levelForTime(LEVEL_DURATION * 3)).toBe(4);
  });

  test("bubble spawn interval shrinks but never below 0.7", () => {
    expect(bubbleInterval(1)).toBeCloseTo(2.4);
    expect(bubbleInterval(2)).toBeCloseTo(2.1);
    expect(bubbleInterval(6)).toBeCloseTo(0.9);
    expect(bubbleInterval(7)).toBe(0.7); // floor reached
    expect(bubbleInterval(99)).toBe(0.7);
  });

  test("max bubbles grows with level and caps at 9", () => {
    expect(maxBubbles(1)).toBe(4);
    expect(maxBubbles(5)).toBe(8);
    expect(maxBubbles(6)).toBe(9);
    expect(maxBubbles(20)).toBe(9);
  });

  test("bubble fall speed increases with level", () => {
    expect(bubbleFallSpeed(1)).toBe(29);
    expect(bubbleFallSpeed(3)).toBe(35);
  });
});

describe("createGame", () => {
  test("starts in menu with full lives and zero score", () => {
    const g = createGame(W, H);
    expect(g.status).toBe("menu");
    expect(g.lives).toBe(START_LIVES);
    expect(g.score).toBe(0);
    expect(g.level).toBe(1);
    expect(g.time).toBe(0);
    expect(g.best).toBe(0);
    expect(g.player.pos).toEqual({ x: W / 2, y: H / 2 });
    expect(g.holes).toHaveLength(0);
  });

  test("accepts injected rng and best score", () => {
    const g = createGame(W, H, { rng: constRng, best: 42 });
    expect(g.best).toBe(42);
    expect(g.rng()).toBe(0.5);
  });

  test("update is a no-op while in the menu", () => {
    const g = createGame(W, H, { rng: constRng });
    update(g, 10, RIGHT);
    expect(g.time).toBe(0);
    expect(g.player.pos.x).toBe(W / 2);
  });
});

describe("startGame", () => {
  test("resets a dirty game but keeps the best score", () => {
    const g = playing();
    g.best = 77;
    g.holes.push({ x: 100, y: 100, r: 30 });
    g.bubbles.push({ x: 0, y: 0, r: 15, phase: 0, vy: 30 });
    g.score = 50;
    g.lives = 1;
    g.time = 40;
    startGame(g);
    expect(g.status).toBe("playing");
    expect(g.score).toBe(0);
    expect(g.lives).toBe(START_LIVES);
    expect(g.time).toBe(0);
    expect(g.holes).toHaveLength(0);
    expect(g.bubbles).toHaveLength(0);
    expect(g.best).toBe(77);
    expect(g.player.pos).toEqual({ x: W / 2, y: H / 2 });
  });
});

describe("player movement", () => {
  test("moves right when holding right", () => {
    const g = playing();
    const startX = g.player.pos.x;
    for (let i = 0; i < 60; i++) {
      update(g, DT, RIGHT);
    }
    expect(g.player.pos.x).toBeGreaterThan(startX);
    expect(g.player.pos.y).toBe(H / 2);
  });

  test("clamps player inside world bounds", () => {
    const g = playing();
    g.player.pos = { x: W / 2, y: H / 2 };
    g.player.vel = { x: -9000, y: 0 };
    for (let i = 0; i < 240; i++) {
      update(g, DT, { ...NO_INPUT, left: true });
    }
    expect(g.player.pos.x).toBe(PLAYER_R);
  });

  test("diagonal input does not exceed max speed", () => {
    const g = playing();
    const diag: Input = { up: true, down: false, left: true, right: false };
    for (let i = 0; i < 300; i++) {
      update(g, DT, diag);
    }
    const speed = Math.hypot(g.player.vel.x, g.player.vel.y);
    expect(speed).toBeLessThanOrEqual(331);
  });
});

describe("bubbles and holes", () => {
  test("bubble spawns after the timer elapses", () => {
    const g = playing();
    g.bubbleTimer = 0;
    update(g, DT, NO_INPUT);
    expect(g.bubbles).toHaveLength(1);
    const b = g.bubbles[0];
    expect(b).toBeDefined();
    expect(b.y).toBeLessThan(0);
    expect(Math.abs(b.x - W / 2)).toBeLessThan(1); // const rng 0.5 => middle
  });

  test("bubble pops on player contact and creates a hole", () => {
    const g = playing();
    g.player.invuln = 5; // isolate the pop from the hole-fall check
    g.bubbleTimer = 0;
    update(g, DT, NO_INPUT);
    const b = g.bubbles[0];
    expect(b).toBeDefined();
    b.x = g.player.pos.x;
    b.y = g.player.pos.y;
    update(g, DT, NO_INPUT);
    expect(g.bubbles).toHaveLength(0);
    expect(g.holes).toHaveLength(1);
    const hole = g.holes[0];
    expect(hole).toBeDefined();
    expect(Math.abs(hole.x - g.player.pos.x)).toBeLessThan(2);
    expect(Math.abs(hole.y - g.player.pos.y)).toBeLessThan(2);
  });

  test("bubbles that drift off-screen are removed", () => {
    const g = playing();
    g.bubbleTimer = 0;
    update(g, DT, NO_INPUT);
    const b = g.bubbles[0];
    expect(b).toBeDefined();
    b.y = H + 31;
    update(g, DT, NO_INPUT);
    expect(g.bubbles).toHaveLength(0);
  });

  test("no more than maxBubbles spawn at once", () => {
    const g = playing();
    g.level = 6; // maxBubbles = 9
    for (let i = 0; i < 9; i++) {
      g.bubbles.push({ x: i * 20, y: -50, r: 15, phase: 0, vy: 30 });
    }
    g.bubbleTimer = 0;
    update(g, DT, NO_INPUT);
    expect(g.bubbles).toHaveLength(9);
  });

  test("falling into a hole costs a life and respawns at center", () => {
    const g = playing();
    g.holes.push({ x: W / 2, y: H / 2, r: 30 });
    update(g, DT, NO_INPUT);
    expect(g.lives).toBe(START_LIVES - 1);
    expect(g.player.pos).toEqual({ x: W / 2, y: H / 2 });
    expect(g.player.invuln).toBe(RESPAWN_INVULN);
  });

  test("invulnerability prevents hole damage", () => {
    const g = playing();
    g.player.invuln = 1;
    g.holes.push({ x: W / 2, y: H / 2, r: 30 });
    update(g, DT, NO_INPUT);
    expect(g.lives).toBe(START_LIVES);
  });

  test("losing the last life ends the game and records best", () => {
    const g = playing();
    g.lives = 1;
    g.score = 55;
    g.best = 30;
    g.holes.push({ x: W / 2, y: H / 2, r: 30 });
    update(g, DT, NO_INPUT);
    expect(g.status).toBe("gameover");
    expect(g.best).toBe(55);
  });

  test("game over keeps best at previous value when score is lower", () => {
    const g = playing();
    g.lives = 1;
    g.score = 10;
    g.best = 80;
    g.holes.push({ x: W / 2, y: H / 2, r: 30 });
    update(g, DT, NO_INPUT);
    expect(g.status).toBe("gameover");
    expect(g.best).toBe(80);
  });
});

describe("mayflies", () => {
  test("mayfly spawns after the timer elapses", () => {
    const g = playing();
    g.mayflyTimer = 0;
    update(g, DT, NO_INPUT);
    expect(g.mayflies).toHaveLength(1);
    const m = g.mayflies[0];
    expect(m).toBeDefined();
    expect(m.x).toBeLessThan(5); // const rng 0.5 => left edge
    expect(Math.abs(m.y - H / 2)).toBeLessThan(1);
  });

  test("catching a mayfly adds score and a popup", () => {
    const g = playing();
    g.mayflyTimer = 0;
    update(g, DT, NO_INPUT);
    const m = g.mayflies[0];
    expect(m).toBeDefined();
    m.x = g.player.pos.x;
    m.y = g.player.pos.y;
    update(g, DT, NO_INPUT);
    expect(g.score).toBe(MAYFLY_SCORE);
    expect(g.mayflies).toHaveLength(0);
    expect(g.popups.some((p) => p.text === `+${MAYFLY_SCORE}`)).toBe(true);
  });

  test("mayfly spawns from all four edges depending on rng", () => {
    const cases: Array<[number, number, number]> = [
      [0, 30, 0], // top edge
      [0.3, 300, H], // bottom edge
      [0.5, 0, H / 2], // left edge
      [0.9, W, 516], // right edge
    ];
    for (const [r, ex, ey] of cases) {
      const g = startGame(createGame(W, H, { rng: () => r }));
      g.mayflyTimer = 0;
      update(g, DT, NO_INPUT);
      const m = g.mayflies[0];
      expect(m).toBeDefined();
      expect(Math.abs(m.x - ex)).toBeLessThan(4);
      expect(Math.abs(m.y - ey)).toBeLessThan(4);
    }
  });

  test("mayfly bounces off vertical walls", () => {
    const g = playing();
    g.mayflies.push({
      x: W / 2,
      y: 10,
      r: 7,
      angle: -Math.PI / 2,
      speed: 80,
      phase: 0,
    });
    update(g, DT, NO_INPUT);
    const m = g.mayflies[0];
    expect(m).toBeDefined();
    expect(m.angle).toBeCloseTo(Math.PI / 2, 1);
  });

  test("mayfly spawns are capped at MAX_MAYFLIES", () => {
    const g = playing();
    for (let i = 0; i < MAX_MAYFLIES; i++) {
      g.mayflies.push({
        x: 100 + i * 30,
        y: 100,
        r: 7,
        angle: 0,
        speed: 80,
        phase: 0,
      });
    }
    g.mayflyTimer = 0;
    update(g, DT, NO_INPUT);
    expect(g.mayflies).toHaveLength(MAX_MAYFLIES);
  });
});

describe("effects", () => {
  test("popups expire after their ttl", () => {
    const g = playing();
    g.popups.push({ x: 0, y: 0, text: "+10", age: 0.85, ttl: 0.9 });
    update(g, 0.1, NO_INPUT);
    expect(g.popups).toHaveLength(0);
  });

  test("ripples expire after their ttl", () => {
    const g = playing();
    g.rippleTimer = 10; // prevent ambient spawns from polluting the assert
    g.ripples.push({ x: 0, y: 0, age: 2.3, ttl: 2.4, maxR: 12 });
    update(g, 0.2, NO_INPUT);
    expect(g.ripples).toHaveLength(0);
  });
});
