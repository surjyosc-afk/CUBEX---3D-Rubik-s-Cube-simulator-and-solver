import Cube from 'cubejs';
import 'cubejs/lib/solve';
import type { Move } from '../../utils/constants';
import { parseMoveSequence } from '../cube/CubeNotation';
import { cubeStateToFaceletString } from '../cube/CubeSerializer';
import { isCubeStateSolved, type CubeState } from '../cube/CubeState';
import { validateCubeState } from '../cube/CubeValidator';
import { getPatternDatabases, solveOptimalIda } from './OptimalIdaSolver';
import { verifySolution } from './SolutionManager';
import { optimizeMoveSequence, type MoveMetric } from './SolutionOptimizer';

let solverInitialized = false;

export function isKociembaInitialized(): boolean {
  return solverInitialized;
}

export function initKociembaSolver(): void {
  if (!solverInitialized) {
    Cube.initSolver();
    solverInitialized = true;
  }
  // Pre-warm admissible PDBs inside worker alongside Kociemba tables
  getPatternDatabases();
}

export type SolverStrategy = 'optimal' | 'fast';
export type SolverMode = 'hybrid' | 'optimal' | 'fast';

export interface SolutionAnalysis {
  originalLength: number;
  optimizedLength: number;
  fastBaselineLength: number;
  metric: MoveMetric;
  durationMs: number;
  optimalityProven: boolean;
  hasUpperBound: boolean;
  upperBound: number | null;
  strategy: SolverStrategy;
  nodesExplored: number;
}

export interface SolveOptions {
  mode?: SolverMode;
  optimalBudgetMs?: number;
  upperBound?: number | null;
  shouldCancel?: () => boolean;
}

export interface SolveResult {
  moves: Move[];
  facelets: string;
  durationMs: number;
  analysis: SolutionAnalysis;
}

/**
 * Runs Kociemba Two-Phase (Fast Mode) followed by SolutionOptimizer algebraic simplification.
 */
function runFastKociemba(state: CubeState, facelets: string): {
  rawMoves: Move[];
  optimizedMoves: Move[];
} {
  initKociembaSolver();
  const cubeInstance = Cube.fromString(facelets);
  const rawSolution = cubeInstance.solve(22);
  const rawMoves = parseMoveSequence(rawSolution);

  if (!verifySolution(state, rawMoves)) {
    throw new Error(
      `Fast solver returned an unverified solution ("${rawSolution}") for facelets ${facelets}.`
    );
  }

  const opt = optimizeMoveSequence(rawMoves);
  const optimizedMoves = verifySolution(state, opt.optimizedMoves)
    ? opt.optimizedMoves
    : rawMoves;

  return { rawMoves, optimizedMoves };
}

/**
 * Synchronously solves an arbitrary valid CubeState using the hybrid Optimal (IDA* + PDB)
 * and Fast (Kociemba + SolutionOptimizer) pipeline.
 * Intended to run inside a Web Worker (or directly in unit tests).
 */
export function solveCubeStateSync(
  state: CubeState,
  options: SolveOptions = {}
): SolveResult {
  const start = performance.now();
  const mode: SolverMode = options.mode ?? 'hybrid';
  const optimalBudgetMs = options.optimalBudgetMs ?? 500;
  const upperBound =
    typeof options.upperBound === 'number' && options.upperBound >= 0
      ? options.upperBound
      : null;
  const hasUpperBound = upperBound !== null;

  const validation = validateCubeState(state);
  if (!validation.valid) {
    throw new Error(`Invalid cube state: ${validation.errors.join('; ')}`);
  }

  const facelets = cubeStateToFaceletString(state);

  if (isCubeStateSolved(state)) {
    const durationMs = Math.round(performance.now() - start);
    return {
      moves: [],
      facelets,
      durationMs,
      analysis: {
        originalLength: 0,
        optimizedLength: 0,
        fastBaselineLength: 0,
        metric: 'HTM',
        durationMs,
        optimalityProven: true,
        hasUpperBound,
        upperBound,
        strategy: 'optimal',
        nodesExplored: 0,
      },
    };
  }

  // Fast Mode only
  if (mode === 'fast') {
    const { rawMoves, optimizedMoves } = runFastKociemba(state, facelets);
    const durationMs = Math.round(performance.now() - start);
    return {
      moves: optimizedMoves,
      facelets,
      durationMs,
      analysis: {
        originalLength: rawMoves.length,
        optimizedLength: optimizedMoves.length,
        fastBaselineLength: rawMoves.length,
        metric: 'HTM',
        durationMs,
        optimalityProven: false,
        hasUpperBound,
        upperBound,
        strategy: 'fast',
        nodesExplored: 0,
      },
    };
  }

  // Run Fast Kociemba baseline first so we always have a verified fallback & upper bound
  const { rawMoves: kociembaRaw, optimizedMoves: kociembaOpt } = runFastKociemba(
    state,
    facelets
  );

  // Determine strict search depth target for Optimal IDA*
  const effectiveUpperBound =
    upperBound !== null ? Math.min(kociembaOpt.length, upperBound) : kociembaOpt.length;

  // In hybrid mode, search strictly shorter than kociembaOpt (up to effectiveUpperBound),
  // or up to kociembaOpt.length - 1 to prove whether kociembaOpt is already optimal.
  const searchMaxDepth = Math.max(1, kociembaOpt.length - 1);

  let idaResult = solveOptimalIda(state, {
    maxDepth: mode === 'optimal' ? Math.max(kociembaOpt.length, effectiveUpperBound) : searchMaxDepth,
    budgetMs: optimalBudgetMs,
    shouldCancel: options.shouldCancel,
  });

  // If IDA* found an optimal solution, verify and optimize it (usually already minimal)
  if (idaResult.solved && verifySolution(state, idaResult.moves)) {
    const opt = optimizeMoveSequence(idaResult.moves);
    const finalMoves = verifySolution(state, opt.optimizedMoves)
      ? opt.optimizedMoves
      : idaResult.moves;

    // Prefer whichever verified solution is strictly shorter (IDA* wins ties since optimality is proven)
    if (finalMoves.length <= kociembaOpt.length) {
      const durationMs = Math.round(performance.now() - start);
      return {
        moves: finalMoves,
        facelets,
        durationMs,
        analysis: {
          originalLength: kociembaRaw.length,
          optimizedLength: finalMoves.length,
          fastBaselineLength: kociembaRaw.length,
          metric: 'HTM',
          durationMs,
          optimalityProven: idaResult.optimalityProven,
          hasUpperBound,
          upperBound,
          strategy: 'optimal',
          nodesExplored: idaResult.nodesExplored,
        },
      };
    }
  }

  // Note: If IDA* searched all depths < kociembaOpt.length without timing out,
  // kociembaOpt is mathematically proven optimal in HTM (for upright-center states).
  const isUpright =
    !state.center ||
    (state.center[0] === 0 &&
      state.center[1] === 1 &&
      state.center[2] === 2 &&
      state.center[3] === 3 &&
      state.center[4] === 4 &&
      state.center[5] === 5);

  const provenViaExhaustiveCheck =
    isUpright && !idaResult.abortedByBudget && !idaResult.solved && searchMaxDepth === kociembaOpt.length - 1;

  const durationMs = Math.round(performance.now() - start);
  return {
    moves: kociembaOpt,
    facelets,
    durationMs,
    analysis: {
      originalLength: kociembaRaw.length,
      optimizedLength: kociembaOpt.length,
      fastBaselineLength: kociembaRaw.length,
      metric: 'HTM',
      durationMs,
      optimalityProven: provenViaExhaustiveCheck,
      hasUpperBound,
      upperBound,
      strategy: provenViaExhaustiveCheck ? 'optimal' : 'fast',
      nodesExplored: idaResult.nodesExplored,
    },
  };
}

export { verifySolution };
