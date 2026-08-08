# Pond Strider 🦟

A water-strider arcade game built with Bun + TypeScript + React.

Skate across the pond surface as a water strider. Catch mayflies for points,
but watch out: soap bubbles drift down from the sky and burn permanent holes
into the surface tension. Fall into a hole and you lose a life.

- **Move:** WASD / arrow keys
- **Mayfly:** +10 points
- **Bubbles:** they pop on contact and leave holes behind
- **Levels:** every 20 seconds the bubble rain ramps up

Play it live: <https://schlaufuchs26.github.io/pond-strider/>

## Development

```bash
bun install
bun index.html        # dev server with HMR
bun run build         # static build into dist/
bun run checks        # format + typecheck + lint + knip + tests
```

## Architecture

- `frontend.tsx`; React shell: canvas mount, HUD, keyboard input, menus
- `game/engine.ts`; pure game logic (movement, spawning, collisions, scoring)
- `game/render.ts`; canvas rendering (pond, strider, bubbles, holes, mayflies)
- `game/types.ts`; shared types and tuning constants

The engine is fully unit-tested (see `tests/engine.test.ts`); rendering and the
DOM shell are excluded from coverage by design.

## CI

The usual four quality gates run on every push (typecheck, lint, dead code,
tests with 80% coverage threshold) plus a GitHub Pages deploy workflow. The
coverage badge is self-updating on the `badge` orphan branch.
