import {
  BASE_HALF_TURN_MS,
  BASE_QUARTER_TURN_MS,
  SHUFFLE_HALF_TURN_MS,
  SHUFFLE_QUARTER_TURN_MS,
  type Move,
  type SpeedMultiplier,
} from '../../utils/constants';
import { parseMove } from '../cube/CubeNotation';

export type AnimationMode = 'manual' | 'scramble' | 'solver' | 'step';

export function computeAnimationDurationMs(
  move: Move,
  mode: AnimationMode,
  speed: SpeedMultiplier
): number {
  const { quarterTurns } = parseMove(move);
  if (mode === 'scramble') {
    return quarterTurns === 2 ? SHUFFLE_HALF_TURN_MS : SHUFFLE_QUARTER_TURN_MS;
  }
  if (mode === 'manual' || mode === 'step') {
    return quarterTurns === 2 ? 320 : 220;
  }
  // Solver mode strictly uses the configurable speed multiplier against baseline 1x
  const base = quarterTurns === 2 ? BASE_HALF_TURN_MS : BASE_QUARTER_TURN_MS;
  return Math.round(base / speed);
}

/**
 * Smooth cubic ease-in-out curve for crisp, physical face turns.
 */
export function easeInOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped < 0.5
    ? 4 * clamped * clamped * clamped
    : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
}
