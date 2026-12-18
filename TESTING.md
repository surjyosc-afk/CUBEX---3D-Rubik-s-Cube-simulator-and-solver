# Testing & Verification Guide

CUBEX uses **Vitest** (`^5.1.2`), **Testing Library (`@testing-library/react`, `@testing-library/jest-dom`)**, and **`jsdom`** for automated mathematical, algorithmic, state-machine, and UI verification, paired with `tsc -b && vite build` for production bundle checking.

---

## Commands (from `package.json`)

```bash
npm test            # Run all Vitest suites once (vitest run)
npm run test:watch  # Run Vitest in watch mode during development
npm run build       # Strict TypeScript check + Vite production build (tsc -b && vite build)
```

---

## Test Suite Breakdown

Currently verified suite: **11 test files, 54 passing tests**.

| File | Tests | Scope & Verified Invariants |
|---|---:|---|
| [cubeMoves.test.ts](src/tests/cubeMoves.test.ts) | 6 | Identity state; $M \cdot M^{-1} = I$ for all 18 outer moves; $M^4 = I$ & $M^2 = I$; exact facelet parity with `cubejs` across all **27 moves** (18 outer + 9 middle slices `M, E, S`) and complex sequences; non-redundant scramble lengths (`1, 10, 20, 30, 45`). |
| [cubeValidation.test.ts](src/tests/cubeValidation.test.ts) | 5 | Accepts valid solved/scrambled states; rejects single corner twist ($\sum \text{co} \not\equiv 0 \pmod 3$), single edge flip ($\sum \text{eo} \not\equiv 0 \pmod 2$), odd permutation parity swap, and duplicate/missing piece IDs. |
| [cubeSerialization.test.ts](src/tests/cubeSerialization.test.ts) | 3 | Exact round-trip `CubeState ↔ URFDLB` across solved and 10×25-move random scrambles; verifies 26 visible cubies and 54 stickers (9 per face); rejects impossible facelet strings. |
| [history.test.ts](src/tests/history.test.ts) | 1 | Undo/redo stack behavior, inverse execution, redo branch truncation on new move, and full rewind to solved state. |
| [solutionOptimizer.test.ts](src/tests/solutionOptimizer.test.ts) | 3 | Same-face merging (`R R' -> []`, `R R -> R2`, `R R2 -> R'`, `R R R -> R'`); preserves non-commuting `R U R'`; simplifies commuting opposite-face sequences while preserving resulting `CubeState`. |
| [solver.test.ts](src/tests/solver.test.ts) | 8 | Solved 0-move proof; 5 deterministic optimal short-scramble tests (`R`, `R U`, `R U F`, `R U F L`, `R U R' U'`) solved independently with `optimalityProven: true`; optional upper-bound metadata; Fast Mode & 0ms budget fallback; 20-move & 30-move random scrambles; mixed `M/E/S` scrambles; cooperative cancellation; invalid-state rejection. |
| [hints.test.ts](src/tests/hints.test.ts) | 4 | Deterministic `vi.useFakeTimers()` 15-second intervals; pause/resume/reset timing; hint metadata accuracy; immediate hint invalidation & timer reset on manual move; optimal short-path first hint calculation. |
| [animation.test.ts](src/tests/animation.test.ts) | 4 | All 4 speeds (`0.5x=800ms`, `0.75x=533ms`, `1x=400ms`, `2x=200ms`, half-turn scaling); layer cubie counts (9 outer / 8 middle slice) and signed rotation angles; sequential manual queue locking; Auto Solve pause, resume, step forward/backward, mid-solve speed change, restart, and stop. |
| [solverStability.test.ts](src/tests/solverStability.test.ts) | 8 | **Tests A–H**: Single execution per move & duplicate commit `devAssert` protection; 30-move scramble + full multi-move execution with 0 invariant violations; exact 1-invocation solver counter (`autosolve: 1`, `hint: 0`); frozen immutable `SolutionPlan`; mid-move Pause/Resume without move duplication or recalculation; Stop state preservation + solver-free Restart; post-solve 54-sticker uniformity verification; rapid double-invocation protection. |
| [cubeFullAudit.test.ts](src/tests/cubeFullAudit.test.ts) | 6 | All 24 `SO(3)` whole-cube solved orientations (`0` moves); Superflip, Checkerboard, Cube-in-a-Cube, Sexy Move & T-Perm identities; deep mixed `M/E/S` scrambles; 3D screen-space raycast drag resolution (`resolveDragToMove`) for outer & middle slices; `stepForward` final-move completion state transition; 26-cubie/54-sticker consistency across all 27 moves. |
| [integration.test.tsx](src/tests/integration.test.tsx) | 6 | Full `MainLayout` + `useKeyboard` integration (with mocked lightweight `CubeScene` & `TutorialPanel` in `jsdom`): manual moves, `Shift+Face` shortcuts, Undo/Redo, camera reset without `cubeVersion` mutation, input focus guard, speed selector, Statistics/Settings/Tutorial modals, 5-step onboarding tour & `Esc` skip, Beginner/Advanced toggle preserving cube state & version, and collapsible Solution Analysis telemetry. |

---

## Worker Environment Notes (`jsdom` vs Browser)

- `vitest.config` runs in `jsdom` where native Web `Worker` is undefined.
- `SolverWorkerClient` detects `typeof Worker === 'undefined'` (`src/engine/solver/SolverWorker.ts`) and uses an async dynamic `import('./SolverAdapter')` fallback so all solver, hint, verification, cancellation, and invocation-counter paths execute real solver mathematics during `npm test`.
- Live WebGL (`<MoveAnimation>`, `<CubeCamera>`, raycasting) and ES Module Web Worker execution are verified via `npm run build` + `npm run preview` in Chromium.

---

## Randomized & Property-Based Coverage

- Randomized 20-move, 25-move, 30-move, and 45-move scrambles in `cubeMoves.test.ts`, `cubeSerialization.test.ts`, `solver.test.ts`, and `solverStability.test.ts` assert mathematical invariants (`validateCubeState`, round-trip serialization, `isCubeStateSolved`) across freshly generated scrambles on every test run.

---

## Development-Mode Runtime Assertions

In `DEV` and `VITEST` environments, `devAssert()` (`src/engine/animation/SolveSessionDebug.ts`) throws immediately if any of the following occur:
- Invalid solver FSM transition (`isValidSolverTransition`).
- Multiple `<MoveAnimation>` controllers mounted concurrently.
- Duplicate commit for the same `QueuedMove.id`.
- Missing/mismatched `sessionId`, mismatched move notation, or out-of-range `solutionIndex`.
- More than 1 solver invocation for the same Auto Solve `sessionId`.
