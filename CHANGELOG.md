# Changelog

All notable engineering changes to **CUBEX** are documented in this file based on verified repository history.

---

## [Unreleased]

### Added
- **Architectural Stability & Session Control (`e3b4549`)**:
  - Immutable `SolutionPlan` & 9-state solver session FSM (`idle`, `calculating`, `verifying`, `ready`, `running`, `paused`, `stopped`, `completed`, `error`) in `src/engine/solver/SolutionPlan.ts`.
  - Singleton runtime `CubeAnimationController` (`src/engine/animation/AnimationController.ts`) with single-move lock, mounted renderer uniqueness guard, and idempotent `committedMoveIds` ledger.
  - Development-mode structured session logging and invariant assertions in `src/engine/animation/SolveSessionDebug.ts`.
  - Solver invocation instrumentation (`getInvocationStats`, `resetInvocationStats`) per `purpose` (`autosolve`, `hint`, `direct`) and `sessionId` in `src/engine/solver/SolverWorker.ts`.
- **Beginner / Advanced UI & Onboarding (`98e5c62`)**:
  - First-visit 5-step dismissible onboarding modal (`src/components/panels/OnboardingModal.tsx`).
  - Persisted `experienceMode` (`'beginner' | 'advanced'`), `onboardingCompleted`, `solverStrategy` (`'hybrid' | 'fast'`), and OS-aware `reducedMotion` preferences in `src/store/settingsStore.ts`.
  - Responsive layout tiers in `src/components/layout/MainLayout.tsx` (`desktop >= 1200px`, `tablet-landscape 1024–1199px`, `compact < 1024px`, and mobile landscape CSS grid) plus WebGL fallback UI (`src/components/cube/CubeScene.tsx`).
- **Optimal IDA* + PDB Engine & Algebraic Optimizer (`adf5952`)**:
  - Admissible Pattern Database IDA* solver (`src/engine/solver/OptimalIdaSolver.ts`) with 6 PDBs (corner perm, corner twist × tetrad, and 4 disjoint 3-edge PDBs).
  - Fixed-point algebraic & opposite-face commuting simplifier (`src/engine/solver/SolutionOptimizer.ts`).
  - Collapsible **Solution Analysis** telemetry panel in `src/components/panels/SolutionPanel.tsx` and verified history upper-bound calculation in `src/store/cubeStore.ts`.
- **Middle Slice Turns & Full-Cube Hints (`9aa14a0`, `c455955`)**:
  - Full mathematical, serializer, raycasting (`FaceInteraction.tsx`), and 3D directional arrow support for middle-slice moves (`M`, `E`, `S` and inverses/half-turns).
  - Whole-cube corner/edge/sticker analysis (`analyzeCubeState`) and shortest-path next-move hint recommendations (`requestHintForState`) in `src/engine/hints/HintEngine.ts`.
- **Documentation & CI**:
  - Added `ARCHITECTURE.md`, `TECHNICAL_DOCUMENTATION.md`, `CONTRIBUTING.md`, `TESTING.md`, `DEPLOYMENT.md`, `CHANGELOG.md`, `.github/workflows/ci.yml`, and updated `README.md`.

### Changed
- `startAutoSolve` in `src/store/cubeStore.ts` now snapshots state once, verifies once, freezes one `SolutionPlan`, and dispatches moves strictly one-at-a-time from `solutionPlan.moves[currentIndex]` instead of queuing duplicates or replanning mid-solve.
- Hint scheduler (`syncHintScheduler`) strictly pauses during all active solver session states (`calculating`, `verifying`, `ready`, `running`, `paused`) and resumes cleanly on `stopped` / `idle`.
- `Header.tsx`, `ShuffleControls.tsx`, `ManualControls.tsx`, `HintPanel.tsx`, `SolverControls.tsx`, `SpeedSelector.tsx`, `CameraControls.tsx`, `StatisticsPanel.tsx`, `TutorialPanel.tsx`, `SettingsPanel.tsx`, and `Footer.tsx` redesigned for accessible contrast, `:focus-visible` outlines, and narrow mobile wrapping.

### Fixed
- **Step-Forward Completion & Modal Shortcut Isolation**: Fixed `commitAnimatedMove` so stepping forward through the final move of a `paused` or `stopped` solution cleanly transitions `solverStatus` to `'completed'` (`isCubeSolved: true`), locked sticker dragging/manual buttons during mid-move pauses, added `Esc` dismissal to `StatisticsPanel` and `SettingsPanel`, and prevented background cube hotkeys while a modal dialog is open.
- **Paused Solver Move Duplication & Mid-Move Progression (`e3b4549`)**: Stopped `MoveAnimation.tsx` (`useFrame`) from continuing rotation while `solverStatus === 'paused'`, and fixed `resumeSolver()` so it resumes an active paused turn without re-queuing the current move index.
- **Concurrent Auto-Solve & Stale Async Overwrites**: Blocked duplicate `startAutoSolve()` starts while active and discarded stale solver/hint async results via `sessionId`, `requestId`, and `cubeVersion`.
- **Mobile Header Overlap (`98e5c62`)**: Wrapped mobile `< 640px` header rows cleanly to prevent status pill and mode toggle overlap at `320px–375px`, and eliminated duplicate `<HintPanel />` mounting on compact drawers.
- **Production ESM Worker Crash (`561c26e`, `2a4b792`)**: Added `cubejsGlobalThisPlugin` in `vite.config.ts` so `cubejs@1.1.0` UMD `this.Cube` references execute safely in ES module strict mode, and configured `vercel.json` for Vite SPA security headers and worker CSP.

### Testing
- Expanded automated Vitest suite to **11 test files / 54 tests**, including deterministic short-scramble optimal tests (`solver.test.ts`), algebraic simplification tests (`solutionOptimizer.test.ts`), Auto-Solve stability & pause/resume/stop/restart tests (`solverStability.test.ts` Tests A–H), and whole-cube `SO(3)` / Superflip / raycasting audit coverage (`cubeFullAudit.test.ts`).
