# CUBEX — 3D Rubik's Cube Simulator, Intelligent Hint Engine & Kociemba Solver

**CUBEX** is a browser-based 3D Rubik's Cube simulator built with **React**, **TypeScript**, **Three.js / React Three Fiber**, **Zustand**, and **Herbert Kociemba's Two-Phase Algorithm** running inside a non-blocking Web Worker.

Every interaction—mouse/touch sticker dragging, beginner-friendly face buttons, keyboard shortcuts, random scrambles, undo/redo, live hints, and automatic solving—operates on a single authoritative cubie-level mathematical engine (`cp[8]`, `co[8]`, `ep[12]`, `eo[12]`).

---

## Key Features

- **Authoritative Cubie-Level Mathematical Engine**:
  - Tracks exact corner permutation/orientation and edge permutation/orientation across all 18 canonical moves (`U, D, L, R, F, B` with clockwise, `'`, and `2`).
  - Validates physical solvability invariants (corner twist mod 3, edge flip mod 2, corner/edge permutation parity, and piece uniqueness).
  - Bidirectional serialization to Kociemba's 54-character `URFDLB` facelet representation and 26-cubie 3D descriptors.
- **Interactive 3D Viewport (Three.js + R3F)**:
  - 26 rounded dark-body cubies with 54 beveled stickers in canonical colors (`U` White, `D` Yellow, `F` Green, `B` Blue, `R` Red, `L` Orange).
  - Camera-aware sticker raycasting (`N × D` torque resolution) so dragging a sticker turns that layer without orbiting the camera.
  - Orbit, zoom, pan, touch gestures, double-click camera reset, and toggleable 3D face letter markers (`U/D/F/B/R/L`).
  - Atomic sequential layer animation with zero floating-point drift.
- **Beginner-Friendly Interface**:
  - Plain-English face labels (**Top**, **Bottom**, **Left**, **Right**, **Front**, **Back**) alongside directional rotation columns (**90° CW**, **90° CCW**, **180° Flip**).
  - Collapsible **How to Operate** quick-start guide and an **Interactive 8-Step 3D Tutorial** running in an isolated sandbox viewport.
- **Kociemba Two-Phase Web Worker Solver**:
  - Solves any arbitrary valid cube configuration independently from scramble or move history in `<= 22` moves.
  - Independently verifies every returned solution on a cloned `CubeState` before animating.
  - Supports **Auto Solve**, **Pause / Resume**, **Stop**, **Restart**, **Step Forward / Backward**, and four configurable solving speeds (**0.5x**, **0.75x**, **1x**, **2x**) changeable mid-solve.
- **Intelligent 15-Second Hint Engine**:
  - Runs a live 15-second countdown whenever the cube is unsolved, queries the Kociemba solver for the current state, highlights the target face, and renders a 3D curved directional arrow.
  - Immediately invalidates stale hints and resets the timer on any manual move using `cubeVersion` async guards.
- **Session Statistics & Undo/Redo**:
  - Full undo/redo history, scramble presets (**Quick 10**, **Standard 20**, **Expert 30**, **Custom 1–100**), and persistent session statistics via `localStorage`.

---

## Controls & Keyboard Shortcuts

| Input | Action |
|---|---|
| **Drag Sticker** | Rotate the corresponding cube layer |
| **Drag Background / Scroll** | Orbit camera / Zoom |
| **Double-Click / Reset View** | Reset camera position |
| `R`, `L`, `U`, `D`, `F`, `B` | Turn Right, Left, Up, Down, Front, Back face 90° clockwise |
| `Shift` + Face Key | Turn face 90° counter-clockwise |
| `S` | Random 20-move shuffle |
| `Enter` | Start Auto Solve |
| `Space` | Pause / Resume active Auto Solve |
| `Ctrl + Z` / `Ctrl + Y` | Undo / Redo |
| `Esc` | Cancel / stop active operation or close tutorial |

---

## Getting Started

### Prerequisites
- Node.js `>= 20` (tested on Node `v24.11.1`)
- npm `>= 10`

### Installation & Development

```bash
npm install
npm run dev
```

Open `http://localhost:5173/` in your browser.

### Scripts

- `npm run dev` — Start Vite development server
- `npm run build` — Run TypeScript type-check (`tsc -b`) and build production bundle (`dist/`)
- `npm run preview` — Preview production build locally
- `npm test` — Run the full Vitest test suite (31 tests across 8 suites)

---

## Project Structure

```text
src/
  components/
    cube/        # 3D RubiksCube, Cubie, MoveAnimation, MovePreview, FaceInteraction, CubeCamera, CubeScene
    controls/    # ManualControls, ShuffleControls, SolverControls, SpeedSelector, CameraControls
    panels/      # QuickGuidePanel, HintPanel, SolutionPanel, MoveHistory, StatisticsPanel, SettingsPanel, TutorialPanel
    layout/      # Header, MainLayout, Footer
  engine/
    cube/        # CubeState, CubeMoves, CubeValidator, CubeSerializer, CubeNotation, CubeHistory
    solver/      # SolverAdapter, SolverWorker, SolutionManager
    hints/       # HintEngine, HintScheduler
    animation/   # AnimationController, AnimationQueue, AnimationTiming
  store/         # cubeStore, settingsStore
  hooks/         # useCube, useSolver, useHints, useKeyboard
  workers/       # solver.worker.ts
  tests/         # Vitest unit & integration tests
```

---

## Security & Quality Notes

- **Dependency Audit**: `npm audit` passes with **0 vulnerabilities** (`cubejs@1.1.0` without legacy transitive `npm` CLI package).
- **Client-Side Hardening**: Pure client-side SPA with zero backend secrets or credentials, strict TypeScript (`strict: true`), Web Worker isolation, and security headers configured in `vercel.json` (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and `Content-Security-Policy`).

---

## Author

**Surjyo**
- GitHub: [@surjyosc-afk](https://github.com/surjyosc-afk)
- Repository: [CUBEX---3D-Rubik-s-Cube-simulator-and-solver](https://github.com/surjyosc-afk/CUBEX---3D-Rubik-s-Cube-simulator-and-solver)
- Email: `surjyosc@gmail.com`

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.
