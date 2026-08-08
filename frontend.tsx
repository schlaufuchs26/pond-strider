import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { createGame, startGame, update } from "./game/engine";
import { drawFrame } from "./game/render";
import { type GameState, type Status, WORLD_H, WORLD_W } from "./game/types";

const BEST_KEY = "pond-strider-best";

function readBest(): number {
  try {
    return Number(window.localStorage.getItem(BEST_KEY) ?? 0);
  } catch {
    return 0;
  }
}

function writeBest(value: number): void {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // storage unavailable; best just won't persist
  }
}

interface Hud {
  score: number;
  lives: number;
  level: number;
  time: number;
}

function keysToInput(keys: Set<string>) {
  return {
    up: keys.has("ArrowUp") || keys.has("w") || keys.has("W"),
    down: keys.has("ArrowDown") || keys.has("s") || keys.has("S"),
    left: keys.has("ArrowLeft") || keys.has("a") || keys.has("A"),
    right: keys.has("ArrowRight") || keys.has("d") || keys.has("D"),
  };
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<GameState | null>(null);
  if (gameRef.current === null) {
    gameRef.current = createGame(WORLD_W, WORLD_H, { best: readBest() });
  }
  const keysRef = useRef<Set<string>>(new Set());
  const statusRef = useRef<Status>("menu");
  const [status, setStatus] = useState<Status>("menu");
  const [hud, setHud] = useState<Hud>({
    score: 0,
    lives: 3,
    level: 1,
    time: 0,
  });
  const [best, setBest] = useState<number>(() => readBest());

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      // No canvas backend (e.g. happy-dom in tests); menus still work.
      return;
    }
    const fit = () => {
      const availW = window.innerWidth - 32;
      const availH = window.innerHeight - 32;
      const scale = Math.min(availW / WORLD_W, availH / WORLD_H);
      canvas.style.width = `${Math.floor(WORLD_W * scale)}px`;
      canvas.style.height = `${Math.floor(WORLD_H * scale)}px`;
    };
    fit();
    window.addEventListener("resize", fit);

    const dpr = window.devicePixelRatio || 1;
    canvas.width = WORLD_W * dpr;
    canvas.height = WORLD_H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const keys = keysRef.current;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)
      ) {
        e.preventDefault();
      }
      keys.add(e.key);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.key);
    };
    const onBlur = () => {
      keys.clear();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const game = gameRef.current;
      if (game) {
        if (game.status === "playing") {
          update(game, dt, keysToInput(keys));
          const secs = Math.floor(game.time);
          setHud((prev) =>
            prev.score === game.score &&
            prev.lives === game.lives &&
            prev.level === game.level &&
            prev.time === secs
              ? prev
              : {
                  score: game.score,
                  lives: game.lives,
                  level: game.level,
                  time: secs,
                },
          );
        }
        if (game.status !== statusRef.current) {
          statusRef.current = game.status;
          setStatus(game.status);
          if (game.status === "gameover") {
            const newBest = Math.max(game.best, game.score);
            game.best = newBest;
            writeBest(newBest);
            setBest(newBest);
          }
        }
        drawFrame(ctx, game, now / 1000);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", fit);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  const handleStart = () => {
    const game = gameRef.current;
    if (!game) {
      return;
    }
    startGame(game);
    statusRef.current = "playing";
    setStatus("playing");
    setHud({ score: 0, lives: game.lives, level: 1, time: 0 });
  };

  const livesDots = (
    <span className="lives-dots">
      <span className={hud.lives > 0 ? "dot on" : "dot"} aria-hidden="true" />
      <span className={hud.lives > 1 ? "dot on" : "dot"} aria-hidden="true" />
      <span className={hud.lives > 2 ? "dot on" : "dot"} aria-hidden="true" />
    </span>
  );

  return (
    <div className="game-shell">
      <div className="stage">
        <canvas ref={canvasRef} className="pond-canvas" />
        <div className="hud">
          <div className="hud-group">
            <span className="hud-item">
              Score <strong>{hud.score}</strong>
            </span>
            <span className="hud-item">
              Level <strong>{hud.level}</strong>
            </span>
          </div>
          <div className="hud-group">
            <span className="hud-item">
              Time <strong>{hud.time}s</strong>
            </span>
            <span className="hud-item lives">Lives {livesDots}</span>
          </div>
        </div>
        {status === "menu" && (
          <div className="overlay">
            <div className="card">
              <h1>Pond Strider</h1>
              <p className="tagline">
                Skate the pond surface, catch mayflies, dodge the soap!
              </p>
              <ul className="howto">
                <li>WASD / arrow keys to skate</li>
                <li>
                  Soap bubbles burn holes in the surface; don&apos;t fall in
                </li>
                <li>Catch mayflies for +10 points</li>
                <li>Every 20 seconds the level ramps up</li>
              </ul>
              <button type="button" className="primary" onClick={handleStart}>
                Start
              </button>
            </div>
          </div>
        )}
        {status === "gameover" && (
          <div className="overlay">
            <div className="card">
              <h2>You sank!</h2>
              <p className="tagline">
                Score <strong>{hud.score}</strong> · Best{" "}
                <strong>{best}</strong>
              </p>
              <button type="button" className="primary" onClick={handleStart}>
                Play again
              </button>
            </div>
          </div>
        )}
      </div>
      <p className="footnote">A water-strider arcade prototype 🦟</p>
    </div>
  );
}

const el = document.getElementById("root");
if (el) {
  const root = createRoot(el);
  root.render(<App />);
}
