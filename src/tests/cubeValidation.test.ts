import { describe, expect, it } from 'vitest';
import { applyMoves } from '../engine/cube/CubeMoves';
import { createSolvedCubeState, cloneCubeState } from '../engine/cube/CubeState';
import { validateCubeState } from '../engine/cube/CubeValidator';

describe('CubeValidator - Mathematical invariants', () => {
  it('accepts solved and scrambled states', () => {
    const solved = createSolvedCubeState();
    expect(validateCubeState(solved).valid).toBe(true);

    const scrambled = applyMoves(solved, "R U2 F' L D' B2 R' U F2 L2");
    expect(validateCubeState(scrambled).valid).toBe(true);
  });

  it('rejects single corner twist (co sum mod 3 != 0)', () => {
    const state = cloneCubeState(createSolvedCubeState());
    (state.co as number[])[0] = 1;
    const res = validateCubeState(state);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('corner twist'))).toBe(true);
  });

  it('rejects single edge flip (eo sum mod 2 != 0)', () => {
    const state = cloneCubeState(createSolvedCubeState());
    (state.eo as number[])[0] = 1;
    const res = validateCubeState(state);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('edge flip'))).toBe(true);
  });

  it('rejects parity mismatch (swapping two corners without swapping two edges)', () => {
    const state = cloneCubeState(createSolvedCubeState());
    (state.cp as number[])[0] = 1;
    (state.cp as number[])[1] = 0;
    const res = validateCubeState(state);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('parity'))).toBe(true);
  });

  it('rejects duplicate or missing cubies', () => {
    const state = cloneCubeState(createSolvedCubeState());
    (state.cp as number[])[2] = 0;
    const res = validateCubeState(state);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('Duplicate corner'))).toBe(true);
  });
});
