import { describe, expect, it } from 'vitest';
import {
  clearHistory,
  popRedoMove,
  popUndoMove,
  pushHistoryMove,
} from '../engine/cube/CubeHistory';
import { applyMove } from '../engine/cube/CubeMoves';
import { areCubeStatesEqual, createSolvedCubeState, isCubeStateSolved } from '../engine/cube/CubeState';

describe('CubeHistory - Undo / Redo consistency', () => {
  it('undoes and redoes moves accurately and discards invalidated redo branch on new move', () => {
    let state = createSolvedCubeState();
    let stacks = clearHistory();

    stacks = pushHistoryMove(stacks, 'R', 'manual');
    state = applyMove(state, 'R');
    stacks = pushHistoryMove(stacks, 'U', 'manual');
    state = applyMove(state, 'U');
    stacks = pushHistoryMove(stacks, "F'", 'manual');
    state = applyMove(state, "F'");

    expect(stacks.past).toHaveLength(3);
    expect(stacks.future).toHaveLength(0);

    // Undo F' -> applies F
    const u1 = popUndoMove(stacks);
    expect(u1.inverseMove).toBe('F');
    stacks = u1.stacks;
    state = applyMove(state, u1.inverseMove!);

    // Undo U -> applies U'
    const u2 = popUndoMove(stacks);
    expect(u2.inverseMove).toBe("U'");
    stacks = u2.stacks;
    state = applyMove(state, u2.inverseMove!);

    expect(stacks.past).toHaveLength(1);
    expect(stacks.future).toHaveLength(2);
    expect(areCubeStatesEqual(state, applyMove(createSolvedCubeState(), 'R'))).toBe(true);

    // Redo U
    const r1 = popRedoMove(stacks);
    expect(r1.redoMove).toBe('U');
    stacks = r1.stacks;
    state = applyMove(state, r1.redoMove!);
    expect(stacks.future).toHaveLength(1);

    // New move D2 invalidates future redo stack
    stacks = pushHistoryMove(stacks, 'D2', 'manual');
    state = applyMove(state, 'D2');
    expect(stacks.future).toHaveLength(0);
    expect(stacks.past).toHaveLength(3);

    // Undo all 3 remaining moves -> solved!
    for (let i = 0; i < 3; i++) {
      const undo = popUndoMove(stacks);
      stacks = undo.stacks;
      state = applyMove(state, undo.inverseMove!);
    }
    expect(isCubeStateSolved(state)).toBe(true);
  });
});
