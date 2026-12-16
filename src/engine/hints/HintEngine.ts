import { type Face, type Move } from '../../utils/constants';
import { describeMove, getMoveDirectionLabel, parseMove } from '../cube/CubeNotation';
import { cubeStateToFacelets } from '../cube/CubeSerializer';
import { isCubeStateSolved, type CubeState } from '../cube/CubeState';
import { solverWorkerClient } from '../solver/SolverWorker';
import type { SolutionAnalysis } from '../solver/SolverAdapter';

export interface CubeAnalysis {
  cornersSolved: number;
  edgesSolved: number;
  stickersMatching: number;
}

export interface HintRecommendation {
  move: Move;
  face: Face;
  direction: 'Clockwise' | 'Counterclockwise' | 'Half Turn (180°)';
  description: string;
  totalMovesToSolve: number;
  fullSolution: Move[];
  analysis: CubeAnalysis;
  solutionAnalysis?: SolutionAnalysis;
  generatedForVersion: number;
  generatedAt: number;
}

const CORNER_FACELET_TRIPLETS: readonly [number, number, number][] = [
  [8, 9, 20],
  [6, 18, 38],
  [0, 36, 47],
  [2, 45, 11],
  [29, 26, 15],
  [27, 44, 24],
  [33, 53, 42],
  [35, 17, 51],
];

const EDGE_FACELET_PAIRS: readonly [number, number][] = [
  [5, 10],
  [7, 19],
  [3, 37],
  [1, 46],
  [32, 16],
  [28, 25],
  [30, 43],
  [34, 52],
  [23, 12],
  [21, 41],
  [50, 39],
  [48, 14],
];

/**
 * Inspects the full mathematical cube state relative to each face's center color
 * (supports both standard orientation and M/E/S-rotated centers).
 */
export function analyzeCubeState(state: CubeState): CubeAnalysis {
  const facelets = cubeStateToFacelets(state);
  const centerAt = (idx: number) => facelets[Math.floor(idx / 9) * 9 + 4];

  let cornersSolved = 0;
  for (const [a, b, c] of CORNER_FACELET_TRIPLETS) {
    if (
      facelets[a] === centerAt(a) &&
      facelets[b] === centerAt(b) &&
      facelets[c] === centerAt(c)
    ) {
      cornersSolved++;
    }
  }

  let edgesSolved = 0;
  for (const [a, b] of EDGE_FACELET_PAIRS) {
    if (facelets[a] === centerAt(a) && facelets[b] === centerAt(b)) {
      edgesSolved++;
    }
  }

  let stickersMatching = 0;
  for (let faceIdx = 0; faceIdx < 6; faceIdx++) {
    const start = faceIdx * 9;
    const centerColor = facelets[start + 4];
    for (let i = 0; i < 9; i++) {
      if (facelets[start + i] === centerColor) stickersMatching++;
    }
  }

  return {
    cornersSolved,
    edgesSolved,
    stickersMatching,
  };
}

export function buildHintFromMove(
  move: Move,
  cubeVersion: number,
  fullSolution: Move[] = [move],
  analysis: CubeAnalysis = { cornersSolved: 0, edgesSolved: 0, stickersMatching: 6 },
  solutionAnalysis?: SolutionAnalysis
): HintRecommendation {
  const { face } = parseMove(move);
  return {
    move,
    face,
    direction: getMoveDirectionLabel(move),
    description: describeMove(move),
    totalMovesToSolve: fullSolution.length,
    fullSolution,
    analysis,
    solutionAnalysis,
    generatedForVersion: cubeVersion,
    generatedAt: Date.now(),
  };
}

/**
 * Analyzes the entire authoritative CubeState and computes the shortest verified
 * solution path via the hybrid Optimal (IDA* + PDB) + Fast (Kociemba) pipeline.
 */
export function requestHintForState(
  state: CubeState,
  cubeVersion: number,
  upperBound: number | null = null
): {
  promise: Promise<HintRecommendation | null>;
  cancel: () => void;
} {
  if (isCubeStateSolved(state)) {
    return {
      promise: Promise.resolve(null),
      cancel: () => {},
    };
  }

  const analysis = analyzeCubeState(state);

  const req = solverWorkerClient.solve({
    state,
    cubeVersion,
    purpose: 'hint',
    solverOptions: {
      mode: 'hybrid',
      optimalBudgetMs: 350,
      upperBound,
    },
  });

  const promise = req.promise.then((response) => {
    if (response.moves.length === 0) return null;
    return buildHintFromMove(
      response.moves[0],
      response.cubeVersion,
      response.moves,
      analysis,
      response.analysis
    );
  });

  return {
    promise,
    cancel: req.cancel,
  };
}
