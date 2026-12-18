# CUBEX — 3D Rubik's Cube Simulator, Optimal Solver & Intelligent Hint Studio

![License: MIT](https://img.shields.io/badge/License-MIT-27C997.svg)
![React](https://img.shields.io/badge/React-19.3-149ECA.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6.svg)
![Three.js](https://img.shields.io/badge/Three.js-0.187-000000.svg)
![Vitest](https://img.shields.io/badge/Tests-54%20Passing-22C98B.svg)

**CUBEX** is a browser-based 3D Rubik's Cube simulator, optimal + Two-Phase solver, and real-time hint studio built with **React**, **TypeScript**, **Three.js / React Three Fiber**, **Zustand**, and a **non-blocking Web Worker solver** combining **IDA* + Pattern Databases** with **Herbert Kociemba's Two-Phase Algorithm** (`cubejs`).

Every user interaction—direct 3D sticker dragging, beginner CW/CCW controls, full 27-move advanced controls, keyboard shortcuts, random scrambles, undo/redo, live hints, and automatic solving—operates on a single authoritative cubie-level mathematical model (`center[6]`, `cp[8]`, `co[8]`, `ep[12]`, `eo[12]`).

- **Live Deployment**: [cubex-3d-rubiks-cube.vercel.app](https://cubex-3d-rubiks-cube.vercel.app)
- **GitHub Repository**: [surjyosc-afk/CUBEX---3D-Rubik-s-Cube-simulator-and-solver](https://github.com/surjyosc-afk/CUBEX---3D-Rubik-s-Cube-simulator-and-solver)

---

## Key Features & Capabilities

### Dual Experience Modes & Onboarding
- **Beginner & Advanced Modes**: Persisted `BEGINNER | ADVANCED` workspace toggle (`src/store/settingsStore.ts`) that adapts UI density without mutating cube state or version:
  - **Beginner Mode (default)**: Focuses on **Shuffle**, **Get a Hint** (plain-English `NEXT MOVE` instructions + expandable *Why this move?* guidance), **Auto Solve**, **Reset**, and simplified CW/CCW face buttons.
  - **Advanced Mode**: Exposes all **18 outer face moves** (`U, D, L, R, F, B` with CW, `'`, `2`), **9 middle-slice moves** (`M, E, S`), full scramble & solution notation, collapsible **Solution Analysis** telemetry, **Solver Strategy** toggle (`Hybrid Optimal` vs `Fast Kociemba`), and collapsible **Move History**.
- **First-Visit Onboarding & Interactive Tutorial**: 5-step dismissible quick tour (`OnboardingModal.tsx`) plus a standalone sandboxed 8-step **Interactive 3D Tutorial** (`TutorialPanel.tsx`) that never modifies the active session state.
- **Cross-Device Responsive UI**: Adaptive layouts for Desktop (`>= 1200px`), Tablet Landscape (`1024px–1199px`), Mobile/Tablet Portrait (`< 1024px`), and Mobile Landscape (`<= 500px` viewport height), plus a WebGL availability fallback and `prefers-reduced-motion` support.

### Authoritative Mathematical Cube Engine
- Tracks exact piece permutations, orientations, and rigid center frames (`src/engine/cube/CubeState.ts`, `CubeMoves.ts`).
- Supports all **27 canonical moves**: 18 outer quarter/half turns plus 9 middle-slice rotations (`M, E, S` and their inverses/double turns).
- Enforces physical solvability invariants (`CubeValidator.ts`) before any serialization or solver call: rigid center orientation (`SO(3)`), piece uniqueness, corner twist parity (`sum(co) % 3 === 0`), edge flip parity (`sum(eo) % 2 === 0`), and global permutation parity (`(cornerParity + edgeParity + centerParity) % 2 === 0`).
- Bidirectional serialization (`CubeSerializer.ts`) to 54-character `URFDLB` facelet strings and 26-cubie / 54-sticker 3D descriptors.

### Hybrid IDA* + Pattern Database & Kociemba Solver
- **Optimal Short-Path Solver (`OptimalIdaSolver.ts`)**: Computes 6 in-memory Pattern Databases (corner permutation `40,320`, corner orientation × tetrad `153,090`, and 4 disjoint 3-edge PDBs of `10,560` states each) and runs IDA* in Half-Turn Metric (`HTM`) within a configurable time/node budget (`500 ms` default for Auto Solve, `350 ms` for Hints).
- **Kociemba Two-Phase Fallback (`SolverAdapter.ts` + `cubejs`)**: Computes fast, valid solutions (`<= 22` moves HTM) whenever optimal IDA* exceeds its search budget or for deep `M/E/S` rotated-center configurations.
- **Algebraic Sequence Optimization (`SolutionOptimizer.ts`)**: Simplifies consecutive same-face turns and commuting opposite-face sequences (`R L R' -> L`, `R R -> R2`, `R R' -> Identity`) while verifying mathematical equivalence.
- **Frozen `SolutionPlan` & Strict Session State Machine (`SolutionPlan.ts`, `cubeStore.ts`)**: On Auto Solve, CUBEX snapshots the cube state, computes and independently verifies the solution **once**, freezes the sequence in an immutable `SolutionPlan`, and executes it strictly one move at a time via `CubeAnimationController` without replanning mid-solve.
- **Playback Controls & Speeds**: **Auto Solve**, **Pause / Resume** (mid-turn freeze without move duplication), **Stop**, **Restart** (replays frozen initial state without recalculating), **Step Forward / Backward**, and four mid-solve speeds (**0.5x**, **0.75x**, **1x**, **2x**).

### Intelligent 15-Second Hint System & Undo/Redo
- **Solver-Backed Hints (`HintEngine.ts`, `HintScheduler.ts`)**: Runs a deterministic 15-second countdown whenever the cube is valid and unsolved; requests the best next move from the hybrid solver, highlights the target face, draws a curved 3D directional arrow (`MovePreview.tsx`), and immediately invalidates stale async results via `cubeVersion` checks. Strictly paused during active Auto Solve sessions.
- **Undo / Redo & Scrambles (`CubeHistory.ts`, `CubeNotation.ts`)**: Applies exact mathematical inverses on undo, clears invalidated redo branches on new manual moves, and generates non-redundant scrambles using `crypto.getRandomValues` when available (**Quick 10**, **Standard 20**, **Expert 30**, **Custom 1–100**).

---

## Controls & Keyboard Shortcuts

| Input | Action |
|---|---|
| **Drag Sticker** | Rotate the clicked outer layer or middle slice (`N × D` screen-to-world projection) |
| **Drag Background / Scroll / Pinch** | Orbit camera / Zoom |
| **Right-Click Drag** | Pan camera |
| **Double-Click / Reset View** | Reset camera position without mutating `cubeVersion` |
| `R`, `L`, `U`, `D`, `F`, `B` | Turn Right, Left, Up, Down, Front, Back face 90° clockwise |
| `Shift` + Face Key | Turn face 90° counterclockwise |
| `S` | Random 20-move shuffle |
| `Enter` | Start Auto Solve (when idle/unsolved) |
| `Space` | Pause / Resume active Auto Solve |
| `Ctrl + Z` / `Ctrl + Y` | Undo / Redo (`Ctrl + Shift + Z` also triggers Redo) |
| `Esc` | Close modal / stop scramble / stop solver / clear hint preview |

---

## Technology Stack

| Layer | Technology | Version (from `package.json`) |
|---|---|---|
| UI Framework | React + React DOM | `^19.3.1` |
| Language | TypeScript (`strict: true`) | `^7.0.2` |
| Build & Dev Server | Vite + `@vitejs/plugin-react` | `^6.3.1` (Vite via Vitest `^5.1.2` toolchain) |
| Styling | Tailwind CSS + `@tailwindcss/vite` | `^4.3.5` |
| 3D Rendering | Three.js + `@react-three/fiber` + `@react-three/drei` | `^0.187.0` / `^9.8.2` / `^10.7.9` |
| State Management | Zustand (`useShallow` selectors + persist) | `^5.1.0` |
| Kociemba Solver | `cubejs` (Two-Phase in ES Web Worker) | `1.1.0` |
| Icons | `lucide-react` | `^1.0.0` |
| Testing | Vitest + Testing Library + `jsdom` | `^5.1.2` / `^16.3.0` / `^28.1.0` |

---

## System Architecture Summary

CUBEX enforces strict unidirectional data flow between mathematics, orchestration, solving, and rendering:

1. **Mathematical Core (`src/engine/cube/*`)**: Pure TypeScript modules (`CubeState`, `CubeMoves`, `CubeValidator`, `CubeSerializer`, `CubeNotation`, `CubeHistory`) with zero React or Three.js dependencies.
2. **Central Store (`src/store/cubeStore.ts`)**: Single authority owning `cubeState`, `cubeVersion`, `solutionPlan`, `activeAnimation`, `moveHistory`, and `hintMove`. Every state change increments `cubeVersion`.
3. **Web Worker Solver (`src/engine/solver/*`, `src/workers/solver.worker.ts`)**: Offloads Kociemba table initialization, IDA*+PDB search, and solution optimization to a module Web Worker (`vite.config.ts` applies `cubejsGlobalThisPlugin` so `cubejs@1.1.0` runs safely under ES strict mode).
4. **Animation Lock (`src/engine/animation/AnimationController.ts`, `MoveAnimation.tsx`)**: Enforces a single active rotation lock, unique `moveId` commit guard, and canonical angle snapping (`±π/2` or `±π`) before committing the state transition.

For deep architectural diagrams and specifications, see:
- [ARCHITECTURE.md](ARCHITECTURE.md) — Subsystem boundaries, Mermaid data flows, Web Worker protocol, `SolutionPlan` FSM, and lock lifecycle.
- [TECHNICAL_DOCUMENTATION.md](TECHNICAL_DOCUMENTATION.md) — Cubie math, parity/twist invariants, `URFDLB` serialization, IDA*+PDB heuristics, and solver optimality guarantees.
- [TESTING.md](TESTING.md) — Test matrix, stability tests, invariants, and build verification.
- [DEPLOYMENT.md](DEPLOYMENT.md) — Vercel build settings, security headers, worker bundling, and troubleshooting.
- [CONTRIBUTING.md](CONTRIBUTING.md) — Development setup, engineering invariants, and PR workflow.
- [CHANGELOG.md](CHANGELOG.md) — Chronological engineering log.

---

## Local Development, Build & Testing

### Prerequisites
- **Node.js** `>= 20`
- **npm** `>= 10`

### Installation
```bash
git clone https://github.com/surjyosc-afk/CUBEX---3D-Rubik-s-Cube-simulator-and-solver.git
cd "CUBEX---3D-Rubik-s-Cube-simulator-and-solver"
npm install
```

### Environment Configuration
CUBEX runs **100% client-side** in the browser with no backend API, database, or secret environment variables required in `.env`. All user preferences and statistics persist locally via `localStorage`.

### Available Scripts (from `package.json`)
```bash
npm run dev         # Start local Vite dev server (http://localhost:5173)
npm test            # Run all Vitest unit, math, solver, stability, and UI integration tests
npm run test:watch  # Run Vitest in interactive watch mode
npm run build       # Type-check with TypeScript (tsc -b) and bundle dist/ with Vite
npm run preview     # Serve the production dist/ build locally for verification
```

---

## Project Structure

```text
.github/
  workflows/
    ci.yml                  # Automated CI: npm ci, npm test, npm run build
src/
  App.tsx                   # Top-level AppErrorBoundary, keyboard hook, worker warmup
  main.tsx                  # React StrictMode entrypoint
  index.css                 # Tailwind v4 design tokens, focus styles, mobile landscape grid
  components/
    controls/               # CameraControls, ManualControls, ShuffleControls, SolverControls, SpeedSelector
    cube/                   # CubeCamera, CubeScene, Cubie, FaceInteraction, MoveAnimation, MovePreview, RubiksCube
    layout/                 # Header, MainLayout, Footer, LoadingScreen
    panels/                 # HintPanel, MoveHistory, OnboardingModal, SettingsPanel, SolutionPanel, StatisticsPanel, TutorialPanel
  engine/
    animation/              # AnimationController, AnimationQueue, AnimationTiming, SolveSessionDebug
    cube/                   # CubeHistory, CubeMoves, CubeNotation, CubeSerializer, CubeState, CubeValidator
    hints/                  # HintEngine, HintScheduler
    solver/                 # OptimalIdaSolver, SolutionManager, SolutionOptimizer, SolutionPlan, SolverAdapter, SolverWorker
  hooks/                    # useCube, useHints, useKeyboard, useSolver
  store/                    # cubeStore, settingsStore
  tests/                    # 11 Vitest suites covering math, serialization, optimizer, solver, stability, audit, hints, animation, UI
  types/                    # cubejs.d.ts
  utils/                    # constants, helpers, notation
  workers/                  # solver.worker.ts
```

---

## Known Limitations & Roadmap

### Known Limitations
- **Search Budget on Deep Scrambles**: Proven HTM optimality (`optimalityProven: true`) is guaranteed by `OptimalIdaSolver` for solved/short/low-depth states completed within the configured budget (`500 ms` Auto Solve / `350 ms` Hint, `1,500,000` node cap); deeper arbitrary 20-move scrambles fall back to Kociemba Two-Phase (`<= 22` moves HTM) and accurately report `optimalityProven: false`.
- **Deep Rotated-Center States**: States created by more than 2 moves involving middle slices (`M`, `E`, `S`) fall back to Kociemba (`Cube.upright()` normalization in `cubejs`) when 1–2 move center-aware DFS does not find a quick solution.
- **Browser Capabilities**: Interactive 3D rendering requires WebGL; environments without WebGL gracefully display a fallback card while keeping panel controls usable. Responsive QA was executed using Chromium viewport emulation across desktop, tablet, and mobile dimensions.

### Future Roadmap
- [ ] Optional larger corner/edge pruning tables cached in IndexedDB for deeper optimal IDA* searches.
- [ ] Interactive visual screenshots and short animated demos embedded directly in documentation.
- [ ] Timing splits and solve reconstruction export (WCA scramble / TPS inspection).

---

## Security & Dependencies

- Pure client-side SPA with zero runtime secrets or backend attack surface.
- Production HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy`) configured in [vercel.json](vercel.json).
- `npm audit` verified with **0 known vulnerabilities**.

---

## Author

**Surjyo**
- GitHub: [@surjyosc-afk](https://github.com/surjyosc-afk)
- Repository: [CUBEX---3D-Rubik-s-Cube-simulator-and-solver](https://github.com/surjyosc-afk/CUBEX---3D-Rubik-s-Cube-simulator-and-solver)
- Email: `surjyosc@gmail.com`

---

## License

Licensed under the **MIT License** — see [LICENSE](LICENSE).
