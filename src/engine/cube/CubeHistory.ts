import type { Move } from '../../utils/constants';
import { invertMove } from './CubeNotation';

export type HistoryEntrySource = 'manual' | 'scramble' | 'solver' | 'step';

export interface MoveHistoryEntry {
  id: string;
  move: Move;
  source: HistoryEntrySource;
  timestamp: number;
}

export interface HistoryStacks {
  past: MoveHistoryEntry[];
  future: MoveHistoryEntry[];
}

let entryCounter = 0;

export function createHistoryEntry(move: Move, source: HistoryEntrySource): MoveHistoryEntry {
  entryCounter += 1;
  return {
    id: `mv-${Date.now()}-${entryCounter}`,
    move,
    source,
    timestamp: Date.now(),
  };
}

export function pushHistoryMove(
  stacks: HistoryStacks,
  move: Move,
  source: HistoryEntrySource
): HistoryStacks {
  return {
    past: [...stacks.past, createHistoryEntry(move, source)],
    future: [],
  };
}

export function popUndoMove(stacks: HistoryStacks): {
  stacks: HistoryStacks;
  inverseMove: Move | null;
  undoneEntry: MoveHistoryEntry | null;
} {
  if (stacks.past.length === 0) {
    return { stacks, inverseMove: null, undoneEntry: null };
  }
  const undoneEntry = stacks.past[stacks.past.length - 1];
  return {
    stacks: {
      past: stacks.past.slice(0, -1),
      future: [undoneEntry, ...stacks.future],
    },
    inverseMove: invertMove(undoneEntry.move),
    undoneEntry,
  };
}

export function popRedoMove(stacks: HistoryStacks): {
  stacks: HistoryStacks;
  redoMove: Move | null;
  redoneEntry: MoveHistoryEntry | null;
} {
  if (stacks.future.length === 0) {
    return { stacks, redoMove: null, redoneEntry: null };
  }
  const [redoneEntry, ...remainingFuture] = stacks.future;
  return {
    stacks: {
      past: [...stacks.past, redoneEntry],
      future: remainingFuture,
    },
    redoMove: redoneEntry.move,
    redoneEntry,
  };
}

export function clearHistory(): HistoryStacks {
  return { past: [], future: [] };
}
