import { describe, expect, it } from 'vitest';
import { applyMoves } from '../engine/cube/CubeMoves';
import { generateScrambleSequence } from '../engine/cube/CubeNotation';
import {
  cubeStateToCubies,
  cubeStateToFaceGrids,
  cubeStateToFaceletString,
  faceletStringToCubeState,
} from '../engine/cube/CubeSerializer';
import { areCubeStatesEqual, createSolvedCubeState } from '../engine/cube/CubeState';

describe('CubeSerializer - Facelets, round-trip, and cubies', () => {
  it('round-trips solved and scrambled states through URFDLB facelet strings', () => {
    const solved = createSolvedCubeState();
    const solvedStr = cubeStateToFaceletString(solved);
    expect(areCubeStatesEqual(faceletStringToCubeState(solvedStr), solved)).toBe(true);

    for (let i = 0; i < 10; i++) {
      const seq = generateScrambleSequence(25);
      const state = applyMoves(solved, seq);
      const str = cubeStateToFaceletString(state);
      expect(str).toHaveLength(54);
      const parsed = faceletStringToCubeState(str);
      expect(areCubeStatesEqual(parsed, state)).toBe(true);
    }
  });

  it('produces exactly 26 visible cubies and 54 stickers', () => {
    const state = applyMoves(createSolvedCubeState(), "R U F' L2 D B'");
    const cubies = cubeStateToCubies(state);
    expect(cubies).toHaveLength(26);

    let stickerCount = 0;
    for (const cubie of cubies) {
      stickerCount += Object.keys(cubie.stickers).length;
    }
    expect(stickerCount).toBe(54);

    const grids = cubeStateToFaceGrids(state);
    for (const face of ['U', 'D', 'F', 'B', 'R', 'L'] as const) {
      expect(grids[face].facelets).toHaveLength(9);
      expect(grids[face].colors).toHaveLength(9);
    }
  });

  it('rejects impossible facelet strings', () => {
    const invalid = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBF';
    expect(() => faceletStringToCubeState(invalid)).toThrow();
  });
});
