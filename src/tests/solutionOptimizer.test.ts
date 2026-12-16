import { describe, expect, it } from 'vitest';
import { applyMoves } from '../engine/cube/CubeMoves';
import { areCubeStatesEqual, createSolvedCubeState } from '../engine/cube/CubeState';
import { optimizeMoveSequence } from '../engine/solver/SolutionOptimizer';
import type { Move } from '../utils/constants';

describe('SolutionOptimizer - Algebraic & Commuting Simplification', () => {
  it('simplifies consecutive same-face moves and inverses accurately', () => {
    expect(optimizeMoveSequence(['R', "R'"]).optimizedMoves).toEqual([]);
    expect(optimizeMoveSequence(['R', 'R']).optimizedMoves).toEqual(['R2']);
    expect(optimizeMoveSequence(['R', 'R2']).optimizedMoves).toEqual(["R'"]);
    expect(optimizeMoveSequence(['R', 'R', 'R']).optimizedMoves).toEqual(["R'"]);
    expect(optimizeMoveSequence(['R2', 'R2']).optimizedMoves).toEqual([]);
    expect(optimizeMoveSequence(['R', 'R', 'R', 'R']).optimizedMoves).toEqual([]);
  });

  it('does NOT simplify non-commuting moves such as R U R\'', () => {
    const res = optimizeMoveSequence(['R', 'U', "R'"]);
    expect(res.optimizedMoves).toEqual(['R', 'U', "R'"]);
    expect(res.removedCount).toBe(0);
  });

  it('simplifies valid opposite-face commuting sequences while preserving state', () => {
    const cases: { input: Move[]; expected: Move[] }[] = [
      { input: ['R', 'L', "R'"], expected: ['L'] },
      { input: ['U', 'D2', "U'"], expected: ['D2'] },
      { input: ['F', 'B', 'F', 'B'], expected: ['F2', 'B2'] },
      { input: ['R', 'L', 'U', "U'", "L'", "R'"], expected: [] },
      { input: ['D', 'U', "D'", 'U'], expected: ['U2'] },
    ];

    const solved = createSolvedCubeState();
    for (const { input, expected } of cases) {
      const res = optimizeMoveSequence(input);
      expect(res.optimizedMoves).toEqual(expected);
      expect(res.metric).toBe('HTM');
      expect(
        areCubeStatesEqual(
          applyMoves(solved, input),
          applyMoves(solved, res.optimizedMoves)
        )
      ).toBe(true);
    }
  });
});
