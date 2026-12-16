import { describe, expect, it } from 'vitest';
import { applyMoves } from '../engine/cube/CubeMoves';
import { generateScrambleSequence } from '../engine/cube/CubeNotation';
import { cloneCubeState, createSolvedCubeState, isCubeStateSolved } from '../engine/cube/CubeState';
import { solveOptimalIda } from '../engine/solver/OptimalIdaSolver';
import { solveCubeStateSync, verifySolution } from '../engine/solver/SolverAdapter';
import type { Move } from '../utils/constants';

describe('SolverAdapter & OptimalIdaSolver - Hybrid Optimal + Fast Engine', () => {
  it('returns empty solution with optimality proven for an already solved cube', () => {
    const solved = createSolvedCubeState();
    const result = solveCubeStateSync(solved);
    expect(result.moves).toHaveLength(0);
    expect(result.analysis.optimalityProven).toBe(true);
    expect(result.analysis.metric).toBe('HTM');
    expect(verifySolution(solved, result.moves)).toBe(true);
  });

  it('passes all 5 deterministic short-scramble optimal tests independently (no scramble history)', () => {
    const cases: { name: string; scramble: Move[]; expectedOptimalLen: number }[] = [
      { name: 'Test A: R', scramble: ['R'], expectedOptimalLen: 1 },
      { name: 'Test B: R U', scramble: ['R', 'U'], expectedOptimalLen: 2 },
      { name: 'Test C: R U F', scramble: ['R', 'U', 'F'], expectedOptimalLen: 3 },
      { name: 'Test D: R U F L', scramble: ['R', 'U', 'F', 'L'], expectedOptimalLen: 4 },
      { name: "Test E: R U R' U'", scramble: ['R', 'U', "R'", "U'"], expectedOptimalLen: 4 },
    ];

    for (const tc of cases) {
      // Generate scrambled state; pass NO scramble history to solver
      const scrambled = applyMoves(createSolvedCubeState(), tc.scramble);
      const result = solveCubeStateSync(scrambled, {
        mode: 'hybrid',
        optimalBudgetMs: 600,
        upperBound: null,
      });

      expect(result.moves, tc.name).toHaveLength(tc.expectedOptimalLen);
      expect(result.analysis.optimizedLength, tc.name).toBe(tc.expectedOptimalLen);
      expect(result.analysis.optimalityProven, tc.name).toBe(true);
      expect(result.analysis.hasUpperBound, tc.name).toBe(false);
      expect(result.analysis.metric, tc.name).toBe('HTM');

      const after = applyMoves(cloneCubeState(scrambled), result.moves);
      expect(isCubeStateSolved(after), tc.name).toBe(true);
    }
  });

  it('uses optional upper bound metadata without depending on scramble history', () => {
    const state = applyMoves(createSolvedCubeState(), ['R', 'U', 'F', 'L']);
    const result = solveCubeStateSync(state, {
      mode: 'hybrid',
      optimalBudgetMs: 500,
      upperBound: 4,
    });

    expect(result.moves).toHaveLength(4);
    expect(result.analysis.optimalityProven).toBe(true);
    expect(result.analysis.hasUpperBound).toBe(true);
    expect(result.analysis.upperBound).toBe(4);
    expect(isCubeStateSolved(applyMoves(cloneCubeState(state), result.moves))).toBe(true);
  });

  it('supports Fast Mode and falls back cleanly when Optimal search budget expires', () => {
    const scramble = generateScrambleSequence(20);
    const state = applyMoves(createSolvedCubeState(), scramble);

    const fastRes = solveCubeStateSync(state, { mode: 'fast' });
    expect(fastRes.moves.length).toBeGreaterThan(0);
    expect(fastRes.analysis.strategy).toBe('fast');
    expect(fastRes.analysis.optimalityProven).toBe(false);
    expect(isCubeStateSolved(applyMoves(cloneCubeState(state), fastRes.moves))).toBe(true);

    // Budget = 0ms forces immediate Fast Mode fallback while remaining valid
    const budgetExpired = solveCubeStateSync(state, {
      mode: 'hybrid',
      optimalBudgetMs: 0,
    });
    expect(budgetExpired.moves.length).toBeLessThanOrEqual(22);
    expect(budgetExpired.analysis.optimalityProven).toBe(false);
    expect(budgetExpired.analysis.strategy).toBe('fast');
    expect(isCubeStateSolved(applyMoves(cloneCubeState(state), budgetExpired.moves))).toBe(true);
  });

  it('solves 20-move and 30-move random scrambles independently and verifies each', () => {
    for (const length of [20, 30]) {
      for (let trial = 0; trial < 3; trial++) {
        const scramble = generateScrambleSequence(length);
        const state = applyMoves(createSolvedCubeState(), scramble);
        const result = solveCubeStateSync(state, { optimalBudgetMs: 120 });
        expect(result.moves.length).toBeLessThanOrEqual(22);
        const solved = applyMoves(cloneCubeState(state), result.moves);
        expect(isCubeStateSolved(solved)).toBe(true);
      }
    }
  });

  it('solves mixed outer + middle slice scrambles (M, E, S) independently', () => {
    const sliced = applyMoves(createSolvedCubeState(), "M E' R U S F'");
    const result = solveCubeStateSync(sliced);
    expect(result.moves.length).toBeGreaterThan(0);
    const solved = applyMoves(cloneCubeState(sliced), result.moves);
    expect(isCubeStateSolved(solved)).toBe(true);
  });

  it('respects cooperative cancellation inside OptimalIdaSolver', () => {
    const state = applyMoves(
      createSolvedCubeState(),
      ['R', 'U', 'F', 'L', 'D', 'B', 'R2', 'U2', 'F2', 'L2', 'D2', 'B2']
    );
    const res = solveOptimalIda(state, {
      maxDepth: 12,
      budgetMs: 2000,
      shouldCancel: () => true,
    });
    expect(res.solved).toBe(false);
    expect(res.optimalityProven).toBe(false);
  });

  it('rejects impossible cube states before solving', () => {
    const invalid = cloneCubeState(createSolvedCubeState());
    (invalid.co as number[])[0] = 2;
    expect(() => solveCubeStateSync(invalid)).toThrow(/Invalid cube state/);
  });
});
