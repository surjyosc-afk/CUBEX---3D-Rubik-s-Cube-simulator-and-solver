import { describe, expect, it } from 'vitest';
import { applyMoves } from '../engine/cube/CubeMoves';
import { generateScrambleSequence } from '../engine/cube/CubeNotation';
import { cloneCubeState, createSolvedCubeState, isCubeStateSolved } from '../engine/cube/CubeState';
import { solveCubeStateSync, verifySolution } from '../engine/solver/SolverAdapter';

describe('SolverAdapter - Kociemba Two-Phase Solver', () => {
  it('returns empty solution for an already solved cube', () => {
    const solved = createSolvedCubeState();
    const result = solveCubeStateSync(solved);
    expect(result.moves).toHaveLength(0);
    expect(verifySolution(solved, result.moves)).toBe(true);
  });

  it('solves 1-move, 2-move, and 3-move scrambles with exact shortest optimal paths', () => {
    const oneMove = applyMoves(createSolvedCubeState(), ['R']);
    const res1 = solveCubeStateSync(oneMove);
    expect(res1.moves).toEqual(["R'"]);

    const twoMove = applyMoves(createSolvedCubeState(), ['R', 'U']);
    const res2 = solveCubeStateSync(twoMove);
    expect(res2.moves).toEqual(["U'", "R'"]);

    const threeMove = applyMoves(createSolvedCubeState(), ['R', 'U', "F'"]);
    const res3 = solveCubeStateSync(threeMove);
    expect(res3.moves).toHaveLength(3);
    expect(isCubeStateSolved(applyMoves(cloneCubeState(threeMove), res3.moves))).toBe(true);
  });

  it('solves manually constructed multi-move states without scramble history', () => {
    const scrambled = applyMoves(
      createSolvedCubeState(),
      "F R U' R' U' R U R' F' R U R' U' R' F R F'"
    );
    const result = solveCubeStateSync(scrambled);
    expect(result.moves.length).toBeGreaterThan(0);
    expect(result.moves.length).toBeLessThanOrEqual(22);
    const after = applyMoves(cloneCubeState(scrambled), result.moves);
    expect(isCubeStateSolved(after)).toBe(true);
  });

  it('solves 20-move and 30-move random scrambles independently and verifies each', () => {
    for (const length of [20, 30]) {
      for (let trial = 0; trial < 3; trial++) {
        const scramble = generateScrambleSequence(length);
        const state = applyMoves(createSolvedCubeState(), scramble);
        const result = solveCubeStateSync(state);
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

  it('rejects impossible cube states before solving', () => {
    const invalid = cloneCubeState(createSolvedCubeState());
    (invalid.co as number[])[0] = 2;
    expect(() => solveCubeStateSync(invalid)).toThrow(/Invalid cube state/);
  });
});
