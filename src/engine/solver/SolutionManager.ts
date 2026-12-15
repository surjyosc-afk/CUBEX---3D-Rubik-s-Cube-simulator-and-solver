import {
  BASE_HALF_TURN_MS,
  BASE_QUARTER_TURN_MS,
  type Move,
  type SpeedMultiplier,
} from '../../utils/constants';
import { applyMoves } from '../cube/CubeMoves';
import { parseMove } from '../cube/CubeNotation';
import { cloneCubeState, isCubeStateSolved, type CubeState } from '../cube/CubeState';
import { validateCubeState } from '../cube/CubeValidator';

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

export function getMoveDurationMs(move: Move, speed: SpeedMultiplier): number {
  const { quarterTurns } = parseMove(move);
  const base = quarterTurns === 2 ? BASE_HALF_TURN_MS : BASE_QUARTER_TURN_MS;
  return Math.round(base / speed);
}

export function estimateRemainingTimeMs(
  remainingMoves: readonly Move[],
  speed: SpeedMultiplier,
  currentMoveRemainingMs = 0
): number {
  let total = currentMoveRemainingMs;
  for (const move of remainingMoves) {
    total += getMoveDurationMs(move, speed);
  }
  return Math.round(total);
}
