# CUBEX Technical & Mathematical Documentation

This document details the exact mathematical representation, invariants, serialization, move algebra, Pattern Database heuristics, and solver guarantees implemented in **CUBEX**.

---

## 1. Cubie-Level Mathematical Model (`src/engine/cube/CubeState.ts`)

CUBEX represents a 3×3×3 Rubik's Cube at the **cubie permutation and orientation level**, adopting Herbert Kociemba's canonical numbering:

- **6 Centers (`center[6]`)**: Face indices `[0..5]` mapped to `U (0), R (1), F (2), D (3), L (4), B (5)` (`KOCIEMBA_FACE_ORDER`). Tracking center permutations enables exact support for middle-slice turns (`M`, `E`, `S`) alongside outer face turns.
- **8 Corners (`cp[8]`, `co[8]`)**:
  - `0: URF`, `1: UFL`, `2: ULB`, `3: UBR`, `4: DFR`, `5: DLF`, `6: DBL`, `7: DRB`
  - `cp[pos]` stores which corner piece (`0..7`) currently occupies corner position `pos`.
  - `co[pos] ∈ {0, 1, 2}` stores the corner twist relative to the `U/D` reference sticker (`0` = untwisted, `1` = 120° clockwise twist, `2` = 240° clockwise twist).
- **12 Edges (`ep[12]`, `eo[12]`)**:
  - `0: UR`, `1: UF`, `2: UL`, `3: UB`, `4: DR`, `5: DF`, `6: DL`, `7: DB`, `8: FR`, `9: FL`, `10: BL`, `11: BR`
  - `ep[pos]` stores which edge piece (`0..11`) currently occupies edge position `pos`.
  - `eo[pos] ∈ {0, 1}` stores the edge flip bit (`0` = unflipped, `1` = flipped relative to `U/D` then `F/B` reference plane).

### Canonical Solved States (`isCubeStateSolved`)
- When centers are upright (`center = [0, 1, 2, 3, 4, 5]`): solved iff `cp[i] === i`, `co[i] === 0`, `ep[i] === i`, and `eo[i] === 0` for all pieces.
- When centers were rotated via `M`, `E`, or `S` turns: solved iff every corner and edge sticker matches the color of the center on the face it occupies (`isCubeStateSolved()` checks rotated-center sticker alignment directly).

---

## 2. Physical Solvability Invariants (`src/engine/cube/CubeValidator.ts`)

`validateCubeState(state)` enforces all necessary and sufficient conditions for a physically realizable 3×3×3 cube:

1. **Rigid 3D Center Frame (`SO(3)`)**:
   - `center` is a permutation of `0..5`.
   - Opposite faces remain opposite: `|center[0] - center[3]| === 3`, `|center[1] - center[4]| === 3`, `|center[2] - center[5]| === 3`.
   - Right-handed chirality preserved: $\vec{R}_{\text{center}} \times \vec{U}_{\text{center}} = \vec{F}_{\text{center}}$.
2. **Array Integrity**: `center.length === 6`, `cp.length === co.length === 8`, `ep.length === eo.length === 12`.
3. **Bijections**: Every corner `0..7` and every edge `0..11` appears exactly once.
4. **Corner Twist Invariant**:
   $$\left(\sum_{i=0}^{7} \text{co}[i]\right) \bmod 3 = 0$$
5. **Edge Flip Invariant**:
   $$\left(\sum_{i=0}^{11} \text{eo}[i]\right) \bmod 2 = 0$$
6. **Global Permutation Parity**:
   $$(\text{parity}(\text{cp}) + \text{parity}(\text{ep}) + \text{parity}(\text{center})) \bmod 2 = 0$$

Any state failing validation (such as single corner twist, single edge flip, odd 2-cycle parity swap, or duplicate cubie IDs) is rejected before serialization or solving.

---

## 3. Facelet & 3D Cubie Serialization (`src/engine/cube/CubeSerializer.ts`)

### Kociemba `URFDLB` Facelet Layout
CUBEX serializes to the 54-character string expected by `cubejs`:
- `U` (White): indices `0..8`
- `R` (Red): indices `9..17`
- `F` (Green): indices `18..26`
- `D` (Yellow): indices `27..35`
- `L` (Orange): indices `36..44`
- `B` (Blue): indices `45..53`

Facelet lookup encodes corners via `CORNER_FACELETS` and `co[pos]` (`slot -> (slot + ori) % 3`), edges via `EDGE_FACELETS` and `eo[pos]` (`slot -> (slot + ori) % 2`), and centers via `CENTER_INDICES = [4, 13, 22, 31, 40, 49]`. `faceletStringToCubeState()` performs exact inverse decoding and re-validates via `validateCubeState()`.

### 26-Cubie / 54-Sticker Mapping (`cubeStateToCubies`)
Maps the 54 facelets onto integer 3D grid coordinates $(x, y, z) \in \{-1, 0, 1\}^3 \setminus \{(0, 0, 0)\}$ (omitting the unseen internal core), assigning surface sticker keys `px (+x/R)`, `nx (-x/L)`, `py (+y/U)`, `ny (-y/D)`, `pz (+z/F)`, and `nz (-z/B)`.

---

## 4. Move Notation & Transformations (`src/engine/cube/CubeMoves.ts`, `AnimationController.ts`)

CUBEX supports **27 moves** in Half-Turn Metric (`HTM` for solver moves, extended with `M/E/S` middle slices):
- **Outer Faces**: `U, D, L, R, F, B` (90° clockwise looking directly at the face), `' ` (90° counterclockwise), `2` (180° half-turn).
- **Middle Slices** (matching `cubejs` canonical direction):
  - `M` follows `L` (between `L` and `R`, clockwise when looking at `L`, normal `[-1, 0, 0]`)
  - `E` follows `D` (between `U` and `D`, clockwise when looking at `D`, normal `[0, -1, 0]`)
  - `S` follows `F` (between `F` and `B`, clockwise when looking at `F`, normal `[0, 0, 1]`)

### Pull-Permutation Composition
Each move definition `MoveDefinition` defines `center[6]`, `cp[8]`, `coDelta[8]`, `ep[12]`, `eoDelta[12]` under pull semantics:
- `next.cp[i] = state.cp[def.cp[i]]`
- `next.co[i] = (state.co[def.cp[i]] + def.coDelta[i]) % 3`
- `next.ep[i] = state.ep[def.ep[i]]`
- `next.eo[i] = (state.eo[def.ep[i]] + def.eoDelta[i]) % 2`

At module initialization, `composeMoveDef()` precomputes exact tables for all 27 moves (`cw`, `half = cw * cw`, `ccw = half * cw`), matching `cubejs` reference outputs identically across single moves and mixed sequences.

### 3D Rotation Axis & Angle (`getLayerRotationSpec`)
In Three.js right-handed coordinates (`+x = R`, `+y = U`, `+z = F`), looking directly along outward normal $\vec{n}$ corresponds to rotating by:
- Clockwise (`""`): $-\text{dirSign} \cdot \frac{\pi}{2}$ radians
- Counterclockwise (`"'"`): $+\text{dirSign} \cdot \frac{\pi}{2}$ radians
- Half-turn (`"2"`): $-\text{dirSign} \cdot \pi$ radians

---

## 5. Solution Optimization (`src/engine/solver/SolutionOptimizer.ts`)

`optimizeMoveSequence()` applies fixed-point algebraic and commuting simplifications in HTM:
1. Combines consecutive identical faces modulo 4 (`R R' -> Identity`, `R R -> R2`, `R R2 -> R'`, `R R R -> R'`).
2. Commutes and merges contiguous opposite outer-face runs along the same axis (`U/D`, `R/L`, `F/B`) using deterministic canonical axis ordering (`R L R' -> L`, `U D2 U' -> D2`), while strictly preserving non-commuting patterns like `R U R'`.
3. Iterates until convergence (up to 16 passes) and **verifies algebraic equivalence** (`areCubeStatesEqual(applyMoves(solved, original), applyMoves(solved, optimized))`). If equivalence ever failed, it falls back safely to the unoptimized sequence.

---

## 6. Two-Phase Kociemba Solver & Admissible IDA* + PDB Engine

### A. Kociemba Two-Phase Solver (`SolverAdapter.ts` + `cubejs@1.1.0`)
- Reduces any solvable cube from the full group $G_0 = \langle U, D, L, R, F, B \rangle$ into the subgroup $G_1 = \langle U, D, R^2, L^2, F^2, B^2 \rangle$ (Phase 1: orient edges/corners and place UD-slice edges into the E-slice), then solves $G_1$ to identity (Phase 2).
- `cubeInstance.solve(22)` finds valid solutions typically in `<= 22` moves HTM. It does **not** guarantee the global minimum HTM distance (God's Number / optimal length).

### B. Pattern Database IDA* Solver (`src/engine/solver/OptimalIdaSolver.ts`)
To recover true shortest HTM paths when feasible without blocking the browser, `OptimalIdaSolver` lazily builds 6 admissible Pattern Databases inside the Web Worker using breadth-first search:

| PDB | State Space Size | Encoded Subproblem |
|---|---|---|
| `pdbCP` | `40,320` ($8!$) | Exact permutation of all 8 corners (Lehmer rank) |
| `pdbCOTetrad` | `153,090` ($3^7 \times \binom{8}{4}$) | Exact twists of all 8 corners × tetrad subset of corners `{0..3}` |
| `edgePDBs[0]` | `10,560` ($12 \times 11 \times 10 \times 2^3$) | Positions + flips of edges `{UR, UF, UL}` (`0, 1, 2`) |
| `edgePDBs[1]` | `10,560` | Positions + flips of edges `{UB, DR, DF}` (`3, 4, 5`) |
| `edgePDBs[2]` | `10,560` | Positions + flips of edges `{DL, DB, FR}` (`6, 7, 8`) |
| `edgePDBs[3]` | `10,560` | Positions + flips of edges `{FL, BL, BR}` (`9, 10, 11`) |

- **Admissible Heuristic**: $h(s) = \max(h_{\text{CP}}, h_{\text{CO+Tet}}, h_{E_0}, h_{E_1}, h_{E_2}, h_{E_3})$. Because each PDB solves a strict relaxation of the full cube under the 18-move HTM generator set, $h(s)$ never overestimates true shortest HTM distance.
- **Pruning**: Excludes redundant consecutive same-face moves and enforces canonical opposite-face ordering (`U < D`, `R < L`, `F < B`).
- **Bounds & Resource Guards**: Hybrid mode sets `maxDepth = kociembaOpt.length - 1` (searching strictly shorter than Kociemba, within `budgetMs` = `500 ms` Auto Solve / `350 ms` Hint and `maxNodes = 1,500,000`). Cooperative cancellation is checked every 2,048 nodes.
- **Middle-Slice States**: Non-upright center states run a depth-limited (`maxDepth = 2`) full-face (`ALL_FACES`) exact DFS first; deeper rotated-center states delegate to Kociemba's upright normalization.

### C. Solution Verification & Optimality Honesty
1. Every candidate solution is independently verified via `verifySolution(state, moves)` (cloning `CubeState` and checking `isCubeStateSolved(applyMoves(clone, moves))`).
2. `analysis.optimalityProven` is set to `true` **only** if:
   - The cube is already solved (`0` moves),
   - `OptimalIdaSolver` finds a verified solution during iterative deepening from `initialH`, OR
   - `OptimalIdaSolver` exhausts all depths `< kociembaOpt.length` for an upright-center cube **without** hitting `budgetMs`, `maxNodes`, or cancellation (mathematically proving no shorter HTM sequence exists).
3. Whenever `budgetMs` expires or `Fast` mode is chosen, CUBEX falls back to the verified Kociemba + `SolutionOptimizer` sequence and reports `optimalityProven: false`.
