import { type GameState, type Player, WORLD_H, WORLD_W } from "./types";

const LILY_PADS = [
  { x: 80, y: 70, r: 26, hue: 140 },
  { x: 870, y: 520, r: 30, hue: 150 },
  { x: 170, y: 545, r: 20, hue: 130 },
  { x: 810, y: 90, r: 22, hue: 160 },
];

function drawPond(ctx: CanvasRenderingContext2D): void {
  const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  grad.addColorStop(0, "#8fd0e8");
  grad.addColorStop(0.55, "#4d93b8");
  grad.addColorStop(1, "#2c6e96");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // soft light patches for depth
  const patches: Array<[number, number, number]> = [
    [240, 140, 180],
    [700, 420, 220],
    [520, 260, 160],
  ];
  for (const [px, py, pr] of patches) {
    const patch = ctx.createRadialGradient(px, py, 0, px, py, pr);
    patch.addColorStop(0, "rgba(255,255,255,0.10)");
    patch.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = patch;
    ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }
}

function drawLilyPads(ctx: CanvasRenderingContext2D): void {
  for (const pad of LILY_PADS) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.fillStyle = `hsl(${pad.hue}, 55%, 34%)`;
    ctx.beginPath();
    ctx.ellipse(0, 0, pad.r, pad.r * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();
    // wedge notch
    ctx.fillStyle = "#2c6e96";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(pad.r * 0.45, -pad.r * 0.5);
    ctx.lineTo(pad.r * 0.45, pad.r * 0.5);
    ctx.closePath();
    ctx.fill();
    // rim highlight
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, pad.r - 2, pad.r * 0.82 - 2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawHoles(ctx: CanvasRenderingContext2D, state: GameState): void {
  for (const h of state.holes) {
    const grad = ctx.createRadialGradient(h.x, h.y, 2, h.x, h.y, h.r);
    grad.addColorStop(0, "#071f33");
    grad.addColorStop(0.75, "#0d3a55");
    grad.addColorStop(1, "#15506e");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.30)";
    ctx.lineWidth = 2;
    ctx.stroke();
    // broken-surface flecks
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + h.r;
      const fx = h.x + Math.cos(a) * h.r * 0.82;
      const fy = h.y + Math.sin(a) * h.r * 0.82;
      ctx.beginPath();
      ctx.arc(fx, fy, 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawRipples(ctx: CanvasRenderingContext2D, state: GameState): void {
  for (const r of state.ripples) {
    const t = r.age / r.ttl;
    const radius = r.maxR * (1 - (1 - t) * (1 - t));
    ctx.strokeStyle = `rgba(255,255,255,${0.4 * (1 - t)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawMayflies(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  time: number,
): void {
  for (const m of state.mayflies) {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.angle + Math.PI / 2);
    // flapping wings
    const flap = Math.sin(time * 18 + m.phase) * 0.9;
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.rotate(dir * (0.5 + flap * 0.5));
      ctx.beginPath();
      ctx.ellipse(0, -8, 4.5, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // body
    ctx.fillStyle = "#e9dcc0";
    ctx.beginPath();
    ctx.ellipse(0, 0, 2.6, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawBubbles(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  time: number,
): void {
  for (const b of state.bubbles) {
    const wobble = 1 + 0.06 * Math.sin(time * 5 + b.phase);
    const r = b.r * wobble;
    ctx.fillStyle = "hsla(190, 90%, 85%, 0.28)";
    ctx.strokeStyle = "hsla(190, 90%, 92%, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // highlight
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.beginPath();
    ctx.ellipse(
      b.x - r * 0.35,
      b.y - r * 0.4,
      r * 0.22,
      r * 0.14,
      -0.6,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
}

function drawStrider(
  ctx: CanvasRenderingContext2D,
  player: Player,
  time: number,
): void {
  const { x, y } = player.pos;
  const speed = Math.hypot(player.vel.x, player.vel.y);
  const wiggle = Math.min(speed / 90, 1) * Math.sin(time * 14);
  // shadow
  ctx.fillStyle = "rgba(0,0,0,0.14)";
  ctx.beginPath();
  ctx.ellipse(x + 2, y + 3, 14, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // legs: three pairs radiating out
  ctx.strokeStyle = "#5a3628";
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  const legs: Array<[number, number]> = [
    [-0.45, 30],
    [0.45, 30],
    [-1.35, 34],
    [1.35, 34],
    [-2.2, 30],
    [2.2, 30],
  ];
  for (const [angle, len] of legs) {
    const a = angle + wiggle * 0.15 * (angle > 0 ? -1 : 1);
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  // body: small elongated ellipse
  ctx.fillStyle = "#4a2b1f";
  ctx.beginPath();
  ctx.ellipse(x, y, 8, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#6d4430";
  ctx.beginPath();
  ctx.ellipse(x - 1, y - 1, 5, 2, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  time: number,
): void {
  const p = state.player;
  const blinking = p.invuln > 0 && Math.floor(time * 12) % 2 === 0;
  ctx.save();
  if (blinking) {
    ctx.globalAlpha = 0.35;
  }
  drawStrider(ctx, p, time);
  ctx.restore();
}

function drawPopups(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.font = "700 18px system-ui, sans-serif";
  ctx.textAlign = "center";
  for (const pop of state.popups) {
    const t = pop.age / pop.ttl;
    ctx.fillStyle = `rgba(255,255,255,${1 - t})`;
    ctx.fillText(pop.text, pop.x, pop.y - t * 36);
  }
}

export function drawFrame(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  time: number,
): void {
  drawPond(ctx);
  drawLilyPads(ctx);
  drawHoles(ctx, state);
  drawRipples(ctx, state);
  drawMayflies(ctx, state, time);
  drawBubbles(ctx, state, time);
  drawPlayer(ctx, state, time);
  drawPopups(ctx, state);
}
