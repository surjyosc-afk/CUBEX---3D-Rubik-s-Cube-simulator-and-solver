# CUBEX System Architecture

This document describes the actual runtime architecture, subsystem boundaries, concurrency controls, and data flow implemented in **CUBEX**.

---

## 1. High-Level Architectural Principles

1. **Single Authoritative Cube State**: All 3D visuals, hint recommendations, move history, and solver inputs derive from `useCubeStore` (`src/store/cubeStore.ts`) and pure mathematical operations in `src/engine/cube/*`.
2. **Renderer Isolation**: Components in `src/components/cube/*` are strictly visualizers and input emitters. Rotating a layer or orbiting the camera in Three.js never directly mutates `CubeState`.
3. **Strict Solver vs. Animation Separation**: Solving happens once per Auto Solve session, produces a verified immutable `SolutionPlan`, and hands off sequential single-move execution to `CubeAnimationController`. The animation loop never triggers solver recalculations.
4. **Monotonic Versioning & Session Isolation**: Every mathematical mutation increments `cubeVersion`. Every solver session owns a unique `sessionId`, and every worker request owns an incrementing `requestId`.

```mermaid
flowchart TD
    UI["UI Controls, Keyboard & 3D Raycasting"] --> Store["Zustand Store (cubeStore.ts)"]
    Store --> Math["Pure Cube Engine (CubeState, CubeMoves, CubeValidator)"]
    Store --> Plan["Frozen SolutionPlan & Session FSM"]
    Store --> WorkerClient["SolverWorkerClient (SolverWorker.ts)"]
    WorkerClient --> WebWorker["Web Worker (solver.worker.ts)"]
    WebWorker --> Adapter["SolverAdapter (IDA* + PDB, Kociemba, SolutionOptimizer)"]
    Store --> HintSched["HintScheduler (15s timer) & HintEngine"]
    HintSched --> WorkerClient
    Store --> AnimCtrl["CubeAnimationController Lock"]
    AnimCtrl --> R3F["Three.js / R3F Renderer (RubiksCube, MoveAnimation, Cubie)"]
    Math --> Serializer["CubeSerializer (URFDLB & 26 Cubies)"]
    Serializer --> R3F
    Serializer --> Adapter
```

---

## 2. Separation Between Mathematical State & 3D Rendering

| Concern | Authoritative Source (`src/engine/cube/*`, `cubeStore.ts`) | Visual Representation (`src/components/cube/*`) |
|---|---|---|
| Piece positions & orientations | `CubeState` (`center[6]`, `cp[8]`, `co[8]`, `ep[12]`, `eo[12]`) | Derived via `useMemo(() => cubeStateToCubies(cubeState), [cubeState])` |
| Face turn rotation | `applyMove(state, move)` pull permutations | Temporary `<MoveAnimation>` `<group>` rotation around canonical axis |
| Layer completion | `commitAnimatedMove` commits new `CubeState` and resets `activeAnimation` | Unmounts completed `<MoveAnimation>` and re-renders snapped 26 `<Cubie>` nodes |
| Camera orbiting & zoom | `cameraResetCounter` (never increments `cubeVersion`) | `CubeCamera` (`OrbitControls`) |
| Hint visualization | `hintMove` (`HintRecommendation`) | Glowing face outline + 3D directional arrow (`MovePreview.tsx`) |

### Sticker Drag Raycasting (`FaceInteraction.tsx`)
`resolveDragToMove()` projects tangent unit vectors of the clicked face (`U/D/F/B/R/L`) into screen Normalized Device Coordinates (NDC), computes dot-product alignment (`MIN_ALIGNMENT = 0.52`, minimum drag `18px` mouse / `14px` touch), and resolves cross-product torque (`N × D`) into any outer face or middle slice (`M`, `E`, `S`). On recognition, it emits `executeManualMove(move)` to the store.

---

## 3. State Management (`src/store/*`)

- **`useCubeStore` (`src/store/cubeStore.ts`)**: Holds transient and authoritative runtime cube state:
  - Mathematical state: `cubeState`, `cubeVersion`, `isCubeSolved`, `isCubeValid`, `validationErrors`.
  - History: `moveHistory`, `redoHistory`, `scrambleSequence`.
  - Sequential animation queue: `activeAnimation`, `animationQueue` (used for manual/scramble queues), `isAnimating`.
  - Solver session state: `solverStatus`, `solverStageLabel`, `solverError`, `solutionPlan`, `activeSolveSessionId`, `currentSolution`, `solutionInitialState`, `solutionIndex`, `completedSolutionMoves`, `remainingSolutionMoves`, `solveStartedAt`, `solveElapsedMs`, `lastSolveSummary`, `solutionAnalysis`, `solveRequestId`.
  - Hint state: `hintMove`, `hintCountdown`, `hintStatus`, `hintError`, `hintPreviewPlaying`.
- **`useSettingsStore` (`src/store/settingsStore.ts`)**: Persisted via Zustand `persist` under key `cubex-settings-v1` (with `localStorage` fallback):
  - `experienceMode` (`'beginner' | 'advanced'`), `onboardingCompleted`, `solverStrategy` (`'hybrid' | 'fast'`), `selectedSpeed` (`0.5 | 0.75 | 1 | 2`), `hintsEnabled`, `showHintPreviewAnimation`, `showFaceLabels`, `reducedMotion`, and `statistics`.

---

## 4. Solver Pipeline & Web Worker Protocol

### Solver Execution Pipeline
1. Main thread clones and validates `CubeState` (`validateCubeState`).
2. `SolverWorkerClient.solve()` spawns (or reuses) the singleton ES Module Web Worker `src/workers/solver.worker.ts` (falling back to async dynamic import of `SolverAdapter.ts` in non-Worker environments such as Node/Vitest `jsdom`).
3. Inside the worker, `solveCubeStateSync()` executes:
   - `Fast` mode: Runs `cubejs` Kociemba solver + `optimizeMoveSequence`.
   - `Hybrid` mode (default): Runs Kociemba (`<= 22` HTM) as a verified baseline + upper bound, then searches strictly shorter depths via `solveOptimalIda` (`500 ms` budget for Auto Solve, `350 ms` for Hints) using precomputed PDBs.
4. Both worker and main thread independently run `verifySolution(snapshotState, moves)` on a cloned `CubeState` before returning a solution.

### Worker Message Protocol (`src/workers/solver.worker.ts`, `src/engine/solver/SolverWorker.ts`)

```mermaid
sequenceDiagram
    participant Store as useCubeStore
    participant Client as SolverWorkerClient
    participant Worker as solver.worker.ts

    Store->>Client: solve({ state, cubeVersion, purpose, sessionId })
    Client->>Client: validateCubeState(state)
    Client->>Worker: postMessage({ type: "SOLVE", requestId, cubeVersion, state, options })
    Worker-->>Client: PROGRESS ("preparing" / "initializing_tables" / "calculating" / "verifying")
    Worker-->>Client: SOLVE_DONE { requestId, cubeVersion, moves, durationMs, analysis }
    Client->>Client: verifySolution(state, moves)
    Client-->>Store: Resolve SolveResponse
```

### Cancellation & Concurrency Handling
- **Request-level cancellation**: `SolverWorkerClient.solve()` returns `{ requestId, promise, cancel }`. Calling `cancel()` marks `pending.get(requestId).cancelled = true`, deletes the entry, and rejects immediately with `SolverCancelledError`. Any late worker messages for deleted/cancelled `requestId`s are dropped.
- **Session & Version Staleness Guards**: Every `startAutoSolve()` checks `latest.activeSolveSessionId === sessionId`, `latest.cubeVersion === response.cubeVersion`, `latest.solverStatus === 'calculating' | 'verifying'`, and `latest.solveRequestId === req.requestId` before transitioning.
- **Invocation Telemetry**: `SolverWorkerClient` tracks invocation counts by `purpose` (`autosolve`, `hint`, `direct`) and `sessionId` (`getInvocationStats()`).

---

## 5. `SolutionPlan` Lifecycle & Session State Machine

Every Auto Solve session creates an immutable frozen `SolutionPlan` (`src/engine/solver/SolutionPlan.ts`):
- `moves`: Frozen via `Object.freeze([...verifiedMoves])`.
- `initialState`: Deep-frozen via `freezeCubeState(snapshotState)`.
- `totalMoves`, `currentIndex`, `sessionId`, `initialVersion`, `solverInvocationCount`, `status`, `analysis`.

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> calculating: startAutoSolve()
    idle --> completed: already solved
    idle --> error: invalid cube
    calculating --> verifying: worker result received
    calculating --> stopped: pauseSolver() / stopSolver()
    calculating --> error: worker failure
    verifying --> ready: verifySolution() passed
    verifying --> error: verifySolution() failed
    verifying --> stopped: stopSolver()
    ready --> running: dispatch move 0
    running --> paused: pauseSolver()
    paused --> running: resumeSolver()
    running --> stopped: stopSolver()
    paused --> stopped: stopSolver()
    stopped --> ready: restartSolver()
    completed --> ready: restartSolver()
    completed --> paused: stepBackward()
    running --> completed: index == totalMoves and solved
    running --> error: post-solve verification failed
```

Illegal transitions trigger `devAssert` in development/test builds (`src/engine/animation/SolveSessionDebug.ts`).

---

## 6. Animation Controller & Move Commit Lifecycle

All face rotations execute sequentially through a single active animation slot (`activeAnimation`) guarded by `animationController` (`src/engine/animation/AnimationController.ts`):

1. **Dispatch**: `startSingleMove()` (for solver/step) or `enqueueMoves()` (for manual/scramble) calls `animationController.acquireLock(move)` and sets `activeAnimation`. For Auto Solve, only **one move** (`plan.moves[plan.currentIndex]`) is dispatched at a time.
2. **Mount & Guard**: `<RubiksCube>` mounts `<MoveAnimation key={activeAnimation.id} activeMove={activeAnimation}>`, registering the renderer (`animationController.registerRenderer`). Development mode asserts at most one `<MoveAnimation>` is mounted.
3. **Frame Progression**: Inside `useFrame`, `MoveAnimation` verifies `store.activeAnimation?.id === activeMove.id`. If `activeMove.mode === 'solver' && store.solverStatus === 'paused'`, `useFrame` returns early without advancing `elapsedRef` or rotation—freezing the layer cleanly mid-turn.
4. **Snap & Idempotent Commit**: When `rawProgress >= 1`, `MoveAnimation` snaps `groupRef.current.rotation[spec.axis] = spec.targetAngleRad` (`±π/2` or `±π`) and calls `store.commitAnimatedMove(activeMove)`.
5. **Commit Verification (`cubeStore.commitAnimatedMove`)**:
   - Rejects stale IDs (`state.activeAnimation?.id !== queuedMove.id`) and rejects duplicate commits (`animationController.hasCommitted(queuedMove.id)`).
   - For `solver` moves, asserts `queuedMove.sessionId === plan.sessionId`, `queuedMove.solutionIndex === plan.currentIndex`, and `queuedMove.move === plan.moves[plan.currentIndex]`.
   - Calls `animationController.markCommittedOnce(...)` (releases the animation lock).
   - Computes immutable `applyMove(state.cubeState, queuedMove.move)`, increments `cubeVersion`, updates history/stats, advances `solutionPlan.currentIndex` by 1, and either verifies final completion (`nextIndex >= plan.totalMoves`) or acquires the lock for `plan.moves[nextIndex]` (`solverStatus === 'running'`).

---

## 7. Hint Engine Separation & Recovery

- **Independence**: `HintScheduler` ticks every 1 second cleanly until `00:00`, then calls `requestHintNow()`, which requests a fresh solution for the **current** `cubeState` snapshot (`purpose: 'hint'`).
- **Auto-Solve Isolation**: `syncHintScheduler()` pauses `HintScheduler` whenever `isActiveSolverStatus(solverStatus)` (`calculating | verifying | ready | running | paused`) or `isScrambling` is true. Ordinary solver move commits never trigger `requestHintNow()` and never reset or start hint timers while a solver session owns the cube.
- **Invalidation**: Any manual move, undo, redo, scramble, or reset immediately cancels any in-flight hint request (`cancelActiveHintRequest()`) and resets the countdown to 15 seconds. Stale async hint responses whose `targetVersion !== latest.cubeVersion` are discarded.
- **Error Recovery**: React error boundaries (`AppErrorBoundary` in `App.tsx`, `SceneErrorBoundary` in `MainLayout.tsx`), WebGL detection fallback (`CubeScene.tsx`), worker crash rejection, and invalid cube alerts (`Restore Solved Cube`) ensure every subsystem recovers without leaving stale locks or corrupted state.
