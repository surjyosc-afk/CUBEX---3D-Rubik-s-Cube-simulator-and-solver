import Cube from 'cubejs';
import 'cubejs/lib/solve';
import type { Move } from '../../utils/constants';
import { applyMoves } from '../cube/CubeMoves';
import { parseMoveSequence } from '../cube/CubeNotation';
import { cubeStateToFaceletString } from '../cube/CubeSerializer';
import { cloneCubeState, isCubeStateSolved, type CubeState } from '../cube/CubeState';
import { validateCubeState } from '../cube/CubeValidator';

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

/**
 * Verifies that applying `moves` to a clone of `state` produces the exact solved state.
 */
export function verifySolution(state: CubeState, moves: readonly Move[]): boolean {
  const validation = validateCubeState(state);
  if (!validation.valid) return false;
  const clone = cloneCubeState(state);
  const result = applyMoves(clone, moves);
  return isCubeStateSolved(result);
}

/**
 * Synchronously solves an arbitrary valid CubeState using Kociemba's Two-Phase Algorithm.
 * Intended to run inside a Web Worker (or directly in unit tests).
 */
export function solveCubeStateSync(state: CubeState): SolveResult {
  const start = performance.now();

  const validation = validateCubeState(state);
  if (!validation.valid) {
    throw new Error(`Invalid cube state: ${validation.errors.join('; ')}`);
  }

  if (isCubeStateSolved(state)) {
    return {
      moves: [],
      facelets: cubeStateToFaceletString(state),
      durationMs: Math.round(performance.now() - start),
    };
  }

  initKociembaSolver();

  const facelets = cubeStateToFaceletString(state);
  const cubeInstance = Cube.fromString(facelets);
  const rawSolution = cubeInstance.solve();
  const moves = parseMoveSequence(rawSolution);

  if (!verifySolution(state, moves)) {
    throw new Error(
      `Solver returned an unverified solution ("${rawSolution}") for facelets ${facelets}.`
    );
  }

  return {
    moves,
    facelets,
    durationMs: Math.round(performance.now() - start),
  };
}
