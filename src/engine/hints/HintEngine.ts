import type { Face, Move } from '../../utils/constants';
import { describeMove, getMoveDirectionLabel, parseMove } from '../cube/CubeNotation';
import { isCubeStateSolved, type CubeState } from '../cube/CubeState';
import { solverWorkerClient } from '../solver/SolverWorker';

export interface HintRecommendation {
  move: Move;
  face: Face;
  direction: 'Clockwise' | 'Counterclockwise' | 'Half Turn (180°)';
  description: string;
  generatedForVersion: number;
  generatedAt: number;
}

export function buildHintFromMove(move: Move, cubeVersion: number): HintRecommendation {
  const { face } = parseMove(move);
  return {
    move,
    face,
    direction: getMoveDirectionLabel(move),
    description: describeMove(move),
    generatedForVersion: cubeVersion,
    generatedAt: Date.now(),
  };
}

/**
 * Computes a live intelligent hint by invoking the Kociemba solver on a snapshot
 * of the current authoritative CubeState. Never uses cached/stale solutions.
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

  const req = solverWorkerClient.solve({
    state,
    cubeVersion,
  });

  const promise = req.promise.then((response) => {
    if (response.moves.length === 0) return null;
    return buildHintFromMove(response.moves[0], response.cubeVersion);
  });

  return {
    promise,
    cancel: req.cancel,
  };
}
