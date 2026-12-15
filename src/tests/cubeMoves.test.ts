import { describe, expect, it } from 'vitest';
import Cube from 'cubejs';
import { ALL_MOVES, ALL_SUPPORTED_MOVES, FACES, SLICE_FACES } from '../utils/constants';
import { applyMove, applyMoves } from '../engine/cube/CubeMoves';
import { invertMove, generateScrambleSequence } from '../engine/cube/CubeNotation';
import { cubeStateToFaceletString } from '../engine/cube/CubeSerializer';
import { areCubeStatesEqual, createSolvedCubeState, isCubeStateSolved } from '../engine/cube/CubeState';
import { validateCubeState } from '../engine/cube/CubeValidator';

describe('CubeMoves - Mathematical correctness & identities', () => {
  it('starts in a solved, valid state', () => {
    const solved = createSolvedCubeState();
    expect(isCubeStateSolved(solved)).toBe(true);
    expect(validateCubeState(solved).valid).toBe(true);
    expect(cubeStateToFaceletString(solved)).toBe(
      'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB'
    );
  });

  it('satisfies M * M^-1 = Identity for all 18 moves', () => {
    const solved = createSolvedCubeState();
    for (const move of ALL_MOVES) {
      const moved = applyMove(solved, move);
      expect(isCubeStateSolved(moved)).toBe(false);
      const restored = applyMove(moved, invertMove(move));
      expect(areCubeStatesEqual(restored, solved)).toBe(true);
    }
  });

  it('satisfies M^4 = Identity for all quarter turns and M^2 = Identity for all half turns', () => {
    const solved = createSolvedCubeState();
    for (const face of FACES) {
      let state = solved;
      for (let i = 0; i < 4; i++) {
        state = applyMove(state, face);
      }
      expect(areCubeStatesEqual(state, solved)).toBe(true);

      let ccwState = solved;
      for (let i = 0; i < 4; i++) {
        ccwState = applyMove(ccwState, `${face}'`);
      }
      expect(areCubeStatesEqual(ccwState, solved)).toBe(true);

      const halfTwice = applyMoves(solved, [`${face}2`, `${face}2`]);
      expect(areCubeStatesEqual(halfTwice, solved)).toBe(true);
    }
  });

  it('matches cubejs reference engine for all 27 moves (18 outer + 9 middle slice moves)', () => {
    const solved = createSolvedCubeState();
    for (const move of ALL_SUPPORTED_MOVES) {
      const ourState = applyMove(solved, move);
      const ourFacelets = cubeStateToFaceletString(ourState);

      const refCube = new Cube();
      refCube.move(move);
      const refFacelets = refCube.asString();

      expect(ourFacelets, `Mismatch on move ${move}`).toBe(refFacelets);
      expect(validateCubeState(ourState).valid).toBe(true);

      const restored = applyMove(ourState, invertMove(move));
      expect(areCubeStatesEqual(restored, solved)).toBe(true);
    }

    for (const slice of SLICE_FACES) {
      let state = solved;
      for (let i = 0; i < 4; i++) {
        state = applyMove(state, slice);
      }
      expect(areCubeStatesEqual(state, solved)).toBe(true);
    }
  });

  it('matches cubejs reference engine on complex multi-move sequences including middle slices', () => {
    const sequences = [
      "R U R' U'",
      "F R U' R' U' R U R' F' R U R' U' R' F R F'",
      "U2 D2 L2 R2 F2 B2",
      "B' L D2 F R' U2 B2 L' F' D R2 U",
      "M E S M' E' S'",
      "M2 E2 S2 R U M' E2 F'",
    ];
    for (const seq of sequences) {
      const ourState = applyMoves(createSolvedCubeState(), seq);
      const refCube = new Cube();
      refCube.move(seq);
      expect(cubeStateToFaceletString(ourState)).toBe(refCube.asString());
      expect(validateCubeState(ourState).valid).toBe(true);
    }
  });

  it('generates valid scrambles of 10, 20, 30, and custom lengths without consecutive same-face moves', () => {
    for (const len of [1, 10, 20, 30, 45]) {
      const seq = generateScrambleSequence(len);
      expect(seq).toHaveLength(len);
      for (let i = 1; i < seq.length; i++) {
        expect(seq[i][0]).not.toBe(seq[i - 1][0]);
      }
      const state = applyMoves(createSolvedCubeState(), seq);
      expect(validateCubeState(state).valid).toBe(true);
    }
  });
});
