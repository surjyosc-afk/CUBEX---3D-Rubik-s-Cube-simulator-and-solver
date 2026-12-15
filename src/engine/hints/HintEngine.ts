import { KOCIEMBA_FACE_ORDER, type Face, type Move } from '../../utils/constants';
import { describeMove, getMoveDirectionLabel, parseMove } from '../cube/CubeNotation';
import { cubeStateToFacelets } from '../cube/CubeSerializer';
import { isCubeStateSolved, type CubeState } from '../cube/CubeState';
import { solverWorkerClient } from '../solver/SolverWorker';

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
  generatedForVersion: number;
  generatedAt: number;
}

/**
 * Inspects the full mathematical cube state (corners, edges, and all 54 stickers).
 */
export function analyzeCubeState(state: CubeState): CubeAnalysis {
  let cornersSolved = 0;
  for (let i = 0; i < 8; i++) {
    if (state.cp[i] === i && state.co[i] === 0) cornersSolved++;
  }

  let edgesSolved = 0;
  for (let i = 0; i < 12; i++) {
    if (state.ep[i] === i && state.eo[i] === 0) edgesSolved++;
  }

  const facelets = cubeStateToFacelets(state);
  let stickersMatching = 0;
  KOCIEMBA_FACE_ORDER.forEach((face, faceIdx) => {
    const start = faceIdx * 9;
    for (let i = 0; i < 9; i++) {
      if (facelets[start + i] === face) stickersMatching++;
    }
  });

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
  analysis: CubeAnalysis = { cornersSolved: 0, edgesSolved: 0, stickersMatching: 6 }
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
    generatedForVersion: cubeVersion,
    generatedAt: Date.now(),
  };
}

/**
 * Analyzes the entire authoritative CubeState and computes the shortest verified
 * Kociemba solution path in the background Web Worker, returning the most efficient
 * next move along with full-cube progress telemetry and lookahead steps.
 */
export function requestHintForState(
  state: CubeState,
  cubeVersion: number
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
  });

  const promise = req.promise.then((response) => {
    if (response.moves.length === 0) return null;
    return buildHintFromMove(
      response.moves[0],
      response.cubeVersion,
      response.moves,
      analysis
    );
  });

  return {
    promise,
    cancel: req.cancel,
  };
}
