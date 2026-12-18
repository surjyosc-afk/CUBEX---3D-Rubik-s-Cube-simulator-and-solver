import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resolveDragToMove } from '../components/cube/FaceInteraction';
import { applyMove, applyMoves } from '../engine/cube/CubeMoves';
import { invertSequence, parseMoveSequence } from '../engine/cube/CubeNotation';
import {
  cubeStateToCubies,
  cubeStateToFaceletString,
  faceletStringToCubeState,
} from '../engine/cube/CubeSerializer';
import {
  areCubeStatesEqual,
  cloneCubeState,
  createSolvedCubeState,
  isCubeStateSolved,
  type CubeState,
} from '../engine/cube/CubeState';
import { validateCubeState } from '../engine/cube/CubeValidator';
import { solveCubeStateSync, verifySolution } from '../engine/solver/SolverAdapter';
import { useCubeStore } from '../store/cubeStore';
import { ALL_SUPPORTED_MOVES, FACE_NORMALS, type Move, type OuterFace } from '../utils/constants';

describe('Comprehensive Rubik\'s Cube Program Audit', () => {
  beforeEach(() => {
    useCubeStore.getState().resetCube();
  });

  afterEach(() => {
    useCubeStore.getState().disposeTimers();
  });

  it('recognizes all 24 SO(3) rigid whole-cube solved orientations and solves them in 0 moves', () => {
    // Generators of whole-cube 90-degree rotations using legal slice + outer turns:
    // rotX: R M' L' (looks like x rotation)
    // rotY: U E' D' (looks like y rotation)
    const rotX: Move[] = ['R', "M'", "L'"];
    const rotY: Move[] = ['U', "E'", "D'"];

    const visited = new Map<string, CubeState>();
    const queue: CubeState[] = [createSolvedCubeState()];

    while (queue.length > 0) {
      const cur = queue.shift()!;
      const key = cur.center.join(',');
      if (visited.has(key)) continue;
      visited.set(key, cur);

      expect(validateCubeState(cur).valid).toBe(true);
      expect(isCubeStateSolved(cur)).toBe(true);
      expect(isCubeStateSolved(applyMove(cur, 'R'))).toBe(false);

      const res = solveCubeStateSync(cur);
      expect(res.moves).toHaveLength(0);
      expect(res.analysis.optimalityProven).toBe(true);

      queue.push(applyMoves(cur, rotX));
      queue.push(applyMoves(cur, rotY));
    }

    // Exact rotational symmetry group of a cube has order 24
    expect(visited.size).toBe(24);
  });

  it('verifies classic Rubik\'s cube algorithms, Superflip, Checkerboard, and Cube-in-a-Cube', () => {
    const solved = createSolvedCubeState();

    // Sexy Move: (R U R' U')^6 = Identity
    let sexy = solved;
    for (let i = 0; i < 6; i++) {
      sexy = applyMoves(sexy, "R U R' U'");
    }
    expect(areCubeStatesEqual(sexy, solved)).toBe(true);

    // T-Perm squared = Identity
    const tPerm = "R U R' U' R' F R2 U' R' U' R U R' F'";
    expect(areCubeStatesEqual(applyMoves(solved, `${tPerm} ${tPerm}`), solved)).toBe(true);

    // Superflip (all 12 edges flipped, all corners solved)
    const superflipSeq = "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2";
    const superflip = applyMoves(solved, superflipSeq);
    expect(validateCubeState(superflip).valid).toBe(true);
    expect(isCubeStateSolved(superflip)).toBe(false);
    expect(superflip.cp).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(superflip.co).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(superflip.ep).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(superflip.eo).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);

    // Round-trip & solve Superflip
    const roundTripped = faceletStringToCubeState(cubeStateToFaceletString(superflip));
    expect(areCubeStatesEqual(roundTripped, superflip)).toBe(true);
    const sfSol = solveCubeStateSync(superflip, { mode: 'fast' });
    expect(verifySolution(superflip, sfSol.moves)).toBe(true);
    expect(isCubeStateSolved(applyMoves(cloneCubeState(superflip), sfSol.moves))).toBe(true);

    // Checkerboard U2 D2 R2 L2 F2 B2 solves cleanly
    const checker = applyMoves(solved, 'U2 D2 R2 L2 F2 B2');
    expect(isCubeStateSolved(checker)).toBe(false);
    const checkerSol = solveCubeStateSync(checker, { optimalBudgetMs: 400 });
    expect(checkerSol.moves.length).toBeLessThanOrEqual(6);
    expect(verifySolution(checker, checkerSol.moves)).toBe(true);

    // Cube-in-a-cube solves cleanly
    const cubeInCube = applyMoves(solved, "F L F U' R U F2 L2 U' L' B D' B' L2 U");
    const cicSol = solveCubeStateSync(cubeInCube, { mode: 'fast' });
    expect(verifySolution(cubeInCube, cicSol.moves)).toBe(true);
  });

  it('solves arbitrary deep mixed outer + middle-slice (M, E, S) scrambles accurately', () => {
    const sequences = [
      'M U R',
      "M E S R U F' L2",
      "S2 E' M R2 U D'",
      "M' U2 E F' S R L2 D",
    ];
    for (const seq of sequences) {
      const state = applyMoves(createSolvedCubeState(), seq);
      expect(validateCubeState(state).valid).toBe(true);
      const sol = solveCubeStateSync(state, { optimalBudgetMs: 150 });
      expect(verifySolution(state, sol.moves)).toBe(true);
      expect(isCubeStateSolved(applyMoves(cloneCubeState(state), sol.moves))).toBe(true);
    }
  });

  it('resolves 3D screen-space sticker drags into canonical outer and middle-slice moves and cancels short drags', () => {
    const camera = new THREE.PerspectiveCamera(38, 800 / 600, 0.1, 100);
    camera.position.set(5.5, 4.3, 6.0);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld(true);
    const viewport = { width: 800, height: 600 };

    const makeDragMove = (
      hitFace: OuterFace,
      cubiePos: [number, number, number],
      worldDir: THREE.Vector3,
      pxLen = 40
    ) => {
      const normal = new THREE.Vector3(...FACE_NORMALS[hitFace]);
      const hitPoint = new THREE.Vector3(...cubiePos).addScaledVector(normal, 0.5);
      const startNDC = hitPoint.clone().project(camera);
      const tipNDC = hitPoint.clone().add(worldDir).project(camera);
      const sx = ((tipNDC.x - startNDC.x) * viewport.width) / 2;
      const sy = -((tipNDC.y - startNDC.y) * viewport.height) / 2;
      const scale = pxLen / Math.hypot(sx, sy);

      return resolveDragToMove(
        { startX: 400, startY: 300, hitFace, cubiePos, hitPoint },
        400 + sx * scale,
        300 + sy * scale,
        camera,
        viewport
      );
    };

    // Short ambiguous drag (< 18px default) returns null
    expect(makeDragMove('F', [1, 1, 1], new THREE.Vector3(1, 0, 0), 8)).toBeNull();

    // Dragging top-front-right sticker right (+x) turns U'
    expect(makeDragMove('F', [1, 1, 1], new THREE.Vector3(1, 0, 0))).toBe("U'");
    // Dragging top-front-right sticker up (+y) turns R
    expect(makeDragMove('F', [1, 1, 1], new THREE.Vector3(0, 1, 0))).toBe('R');

    // Middle slice drags:
    // Center vertical column on F ([0, 1, 1]) dragged up (+y) -> M'
    expect(makeDragMove('F', [0, 1, 1], new THREE.Vector3(0, 1, 0))).toBe("M'");
    // Center horizontal row on F ([1, 0, 1]) dragged right (+x) -> E
    expect(makeDragMove('F', [1, 0, 1], new THREE.Vector3(1, 0, 0))).toBe('E');
    // Center vertical slice on U ([1, 1, 0]) dragged down toward R (+x) -> S
    expect(makeDragMove('U', [1, 1, 0], new THREE.Vector3(1, 0, 0))).toBe('S');
  });

  it('transitions cleanly to completed when stepForward finishes the final solution move', async () => {
    for (const mv of ['R', 'U', 'F'] as const) {
      useCubeStore.getState().executeManualMove(mv);
      useCubeStore.getState().commitAnimatedMove(useCubeStore.getState().activeAnimation!);
    }

    await useCubeStore.getState().startAutoSolve();
    useCubeStore.getState().pauseSolver();
    // Finish active move 0 -> now paused at index 1
    useCubeStore.getState().commitAnimatedMove(useCubeStore.getState().activeAnimation!);
    expect(useCubeStore.getState().solverStatus).toBe('paused');

    const total = useCubeStore.getState().solutionPlan!.totalMoves;
    while (useCubeStore.getState().solutionIndex < total) {
      useCubeStore.getState().stepForward();
      useCubeStore.getState().commitAnimatedMove(useCubeStore.getState().activeAnimation!);
    }

    const done = useCubeStore.getState();
    expect(done.isCubeSolved).toBe(true);
    expect(done.solverStatus).toBe('completed');
    expect(done.lastSolveSummary?.verified).toBe(true);
    expect(done.hintStatus).toBe('solved');
  });

  it('keeps 26 cubies & 54 stickers consistent across all 27 move cycles and inverses', () => {
    const solved = createSolvedCubeState();
    const cubies = cubeStateToCubies(solved);
    expect(cubies).toHaveLength(26);
    expect(cubies.reduce((acc, c) => acc + Object.keys(c.stickers).length, 0)).toBe(54);

    // Every supported move followed by its inverse yields exact identity
    const seq = parseMoveSequence(ALL_SUPPORTED_MOVES.join(' '));
    const scrambled = applyMoves(solved, seq);
    expect(validateCubeState(scrambled).valid).toBe(true);
    const restored = applyMoves(scrambled, invertSequence(seq));
    expect(areCubeStatesEqual(restored, solved)).toBe(true);
  });
});
