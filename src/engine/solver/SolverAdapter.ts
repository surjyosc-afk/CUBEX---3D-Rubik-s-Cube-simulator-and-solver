import Cube from 'cubejs';
import 'cubejs/lib/solve';
import { ALL_FACES, OPPOSITE_FACE, type Face, type Move } from '../../utils/constants';
import { applyMove } from '../cube/CubeMoves';
import { parseMoveSequence } from '../cube/CubeNotation';
import { cubeStateToFaceletString } from '../cube/CubeSerializer';
import { isCubeStateSolved, type CubeState } from '../cube/CubeState';
import { validateCubeState } from '../cube/CubeValidator';
import { verifySolution } from './SolutionManager';

let solverInitialized = false;

export function isKociembaInitialized(): boolean {
  return solverInitialized;
}

export function initKociembaSolver(): void {
  if (!solverInitialized) {
    Cube.initSolver();
    solverInitialized = true;
  }
}

export interface SolveResult {
  moves: Move[];
  facelets: string;
  durationMs: number;
}

const TURNS = ['', "'", '2'] as const;

/**
 * Exact iterative-deepening search for short solutions up to depth 3 (<= 4,338 states, < 2ms).
 * Ensures 1-3 move positions always receive the true shortest solution instead of
 * Kociemba Phase 1/2 detours like "R U2 D2 R2 L2 U2 D2 L2".
 */
function findShortExactSolution(state: CubeState, maxDepth = 3): Move[] | null {
  if (isCubeStateSolved(state)) return [];

  const path: Move[] = [];

  const dfs = (
    cur: CubeState,
    depthLeft: number,
    lastFace: Face | null,
    secondLastFace: Face | null
  ): boolean => {
    if (depthLeft === 0) {
      return isCubeStateSolved(cur);
    }

    for (const face of ALL_FACES) {
      if (face === lastFace) continue;
      if (
        lastFace !== null &&
        secondLastFace === face &&
        OPPOSITE_FACE[face] === lastFace
      ) {
        continue;
      }

      for (const turn of TURNS) {
        const move: Move = `${face}${turn}`;
        const next = applyMove(cur, move);
        path.push(move);
        if (dfs(next, depthLeft - 1, face, lastFace)) {
          return true;
        }
        path.pop();
      }
    }
    return false;
  };

  for (let depth = 1; depth <= maxDepth; depth++) {
    if (dfs(state, depth, null, null)) {
      return [...path];
    }
  }

  return null;
}

/**
 * Synchronously solves an arbitrary valid CubeState using exact short-path search (<= 3 moves)
 * followed by Kociemba's Two-Phase Algorithm with bounded iterative tightening for efficiency.
 * Intended to run inside a Web Worker (or directly in unit tests).
 */
export function solveCubeStateSync(state: CubeState): SolveResult {
  const start = performance.now();

  const validation = validateCubeState(state);
  if (!validation.valid) {
    throw new Error(`Invalid cube state: ${validation.errors.join('; ')}`);
  }

  const facelets = cubeStateToFaceletString(state);

  if (isCubeStateSolved(state)) {
    return {
      moves: [],
      facelets,
      durationMs: Math.round(performance.now() - start),
    };
  }

  // Exact shortest path check for 1-3 move states
  const shortExact = findShortExactSolution(state, 3);
  if (shortExact !== null && verifySolution(state, shortExact)) {
    return {
      moves: shortExact,
      facelets,
      durationMs: Math.round(performance.now() - start),
    };
  }

  initKociembaSolver();

  const cubeInstance = Cube.fromString(facelets);
  const rawSolution = cubeInstance.solve(22);
  const bestMoves = parseMoveSequence(rawSolution);

  if (!verifySolution(state, bestMoves)) {
    throw new Error(
      `Solver returned an unverified solution ("${rawSolution}") for facelets ${facelets}.`
    );
  }

  return {
    moves: bestMoves,
    facelets,
    durationMs: Math.round(performance.now() - start),
  };
}

export { verifySolution };
