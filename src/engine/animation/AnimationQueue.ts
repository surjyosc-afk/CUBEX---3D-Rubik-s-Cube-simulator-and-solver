import type { Move } from '../../utils/constants';
import type { AnimationMode } from './AnimationTiming';

export interface QueuedMove {
  id: string;
  move: Move;
  mode: AnimationMode;
  solutionIndex?: number;
}

let queueIdCounter = 0;

export function createQueuedMove(
  move: Move,
  mode: AnimationMode,
  solutionIndex?: number
): QueuedMove {
  queueIdCounter += 1;
  return {
    id: `anim-${Date.now()}-${queueIdCounter}`,
    move,
    mode,
    solutionIndex,
  };
}
