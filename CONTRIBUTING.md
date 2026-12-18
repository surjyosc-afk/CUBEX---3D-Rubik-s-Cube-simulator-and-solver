# Contributing to CUBEX

Thank you for your interest in contributing to **CUBEX**. This guide explains how to set up your environment, follow project engineering invariants, run the verification suite, and submit pull requests.

---

## 1. Local Setup

### Prerequisites
- **Node.js** `>= 20`
- **npm** `>= 10` (the repository uses `package-lock.json`)

```bash
git clone https://github.com/surjyosc-afk/CUBEX---3D-Rubik-s-Cube-simulator-and-solver.git
cd "CUBEX---3D-Rubik-s-Cube-simulator-and-solver"
npm install
npm run dev
```

---

## 2. Branching & Commit Conventions

- Create focused branches off `main`:
  - `feat/<short-name>` for new features
  - `fix/<short-name>` for bug fixes
  - `docs/<short-name>` for documentation updates
  - `test/<short-name>` for regression/unit tests
- Use clear imperative commit messages (e.g., `fix: prevent duplicate animation commits on solver resume`).

---

## 3. Non-Negotiable Architecture & Engine Rules

1. **Mathematical State Independence (Mandatory)**:
   - Modules under `src/engine/cube/*` and `src/engine/solver/*` **must never** import `three`, `@react-three/*`, React components, or read from Three.js scene objects.
   - All cube turns, validation, serialization, and solver verification must operate exclusively on `CubeState` (`center`, `cp`, `co`, `ep`, `eo`).
2. **Single Source of Truth**:
   - All mutations to cube state must go through centralized actions in `src/store/cubeStore.ts` (`executeManualMove`, `commitAnimatedMove`, `undo`, `redo`, `resetCube`, `startScramble`, `restartSolver`) and must increment `cubeVersion`.
   - Camera movements (`CubeCamera.tsx`, `resetCamera`) must never increment `cubeVersion` or alter `CubeState`.
3. **Immutable `SolutionPlan` & Single Solver Execution**:
   - Auto Solve computes and verifies one `SolutionPlan` before playback (`calculating -> verifying -> ready -> running`).
   - Do not modify `solutionPlan.moves` during playback, and never trigger solver recalculations on ordinary animation updates.
4. **Main-Thread Bundle Protection**:
   - Do not statically import `cubejs` inside main-thread UI modules; keep solver computation inside `src/workers/solver.worker.ts` / `SolverAdapter.ts` (dynamically imported only in worker-free test fallback).
5. **Preserve Documentation & Comments**:
   - Keep existing docstrings and inline mathematical explanations intact unless updating code behavior that invalidates them.

---

## 4. TypeScript & Code Style Conventions

`tsconfig.app.json` enforces:
- `"strict": true`
- `"noUnusedLocals": true`
- `"noUnusedParameters": true`
- `"noFallthroughCasesInSwitch": true`
- `"target": "ES2022"`

UI components follow Tailwind CSS v4 conventions and the dark theme tokens in `src/index.css` (`#0B0C0F` primary bg, `#111318` secondary surface, `#171A20` elevated panel, `#272B33` borders, `#F4F5F7` / `#A0A5AF` / `#848B98` text, `#27C997` accent).

---

## 5. Testing & PR Checklist

Before opening a pull request, verify:

1. `npm test` passes completely with zero skipped tests or relaxed assertions.
2. `npm run build` (`tsc -b && vite build`) compiles cleanly with zero TypeScript errors.
3. No generated build artifacts (`dist/`), secrets, or `.env*` files are staged.
4. Any new mathematical operation, move, or solver rule includes corresponding Vitest coverage (cross-checked against `cubejs` where applicable) and updates documentation if public behavior changed.

---

## 6. Reporting Bugs

When opening a GitHub issue, include:
- Browser, OS, and viewport dimensions (especially for 3D drag/layout reports).
- Experience mode (`Beginner` vs `Advanced`) and Solver Strategy (`Hybrid Optimal` vs `Fast`).
- Minimal scramble or move sequence / steps to reproduce.
- Any `[CUBEX:SolveSession]` or `[CUBEX Invariant Violation]` console output observed during `npm run dev`.
