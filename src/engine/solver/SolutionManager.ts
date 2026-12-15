import {
  BASE_HALF_TURN_MS,
  BASE_QUARTER_TURN_MS,
  type Move,
  type SpeedMultiplier,
} from '../../utils/constants';
import { parseMove } from '../cube/CubeNotation';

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
