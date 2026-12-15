import type { Face, Move } from '../../utils/constants';
import { parseMove, parseMoveSequence } from './CubeNotation';
import { createSolvedCubeState, type CubeState } from './CubeState';

interface MoveDefinition {
  readonly cp: readonly number[];
  readonly coDelta: readonly number[];
  readonly ep: readonly number[];
  readonly eoDelta: readonly number[];
}

/**
 * Pull-permutation definitions for each clockwise quarter-turn (looking directly at the face).
 * newCp[i] = oldCp[def.cp[i]]
 * newCo[i] = (oldCo[def.cp[i]] + def.coDelta[i]) % 3
 * newEp[i] = oldEp[def.ep[i]]
 * newEo[i] = (oldEo[def.ep[i]] + def.eoDelta[i]) % 2
 */
const QUARTER_TURN_DEFS: Record<Face, MoveDefinition> = {
  U: {
    cp: [3, 0, 1, 2, 4, 5, 6, 7],
    coDelta: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11],
    eoDelta: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  D: {
    cp: [0, 1, 2, 3, 5, 6, 7, 4],
    coDelta: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11],
    eoDelta: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  R: {
    cp: [4, 1, 2, 0, 7, 5, 6, 3],
    coDelta: [2, 0, 0, 1, 1, 0, 0, 2],
    ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0],
    eoDelta: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  L: {
    cp: [0, 2, 6, 3, 4, 1, 5, 7],
    coDelta: [0, 1, 2, 0, 0, 2, 1, 0],
    ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11],
    eoDelta: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  F: {
    cp: [1, 5, 2, 3, 0, 4, 6, 7],
    coDelta: [1, 2, 0, 0, 2, 1, 0, 0],
    ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11],
    eoDelta: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0],
  },
  B: {
    cp: [0, 1, 3, 7, 4, 5, 2, 6],
    coDelta: [0, 0, 1, 2, 0, 0, 2, 1],
    ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7],
    eoDelta: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1],
  },
};

function applyQuarterTurn(state: CubeState, face: Face): CubeState {
  const def = QUARTER_TURN_DEFS[face];
  const cp = new Array<number>(8);
  const co = new Array<number>(8);
  const ep = new Array<number>(12);
  const eo = new Array<number>(12);

  for (let i = 0; i < 8; i++) {
    const src = def.cp[i];
    cp[i] = state.cp[src];
    co[i] = (state.co[src] + def.coDelta[i]) % 3;
  }

  for (let i = 0; i < 12; i++) {
    const src = def.ep[i];
    ep[i] = state.ep[src];
    eo[i] = (state.eo[src] + def.eoDelta[i]) % 2;
  }

  return { cp, co, ep, eo };
}

/**
 * Composes two MoveDefinitions (first apply `a`, then apply `b`) into one precomputed table.
 */
function composeMoveDef(a: MoveDefinition, b: MoveDefinition): MoveDefinition {
  const cp = new Array<number>(8);
  const coDelta = new Array<number>(8);
  const ep = new Array<number>(12);
  const eoDelta = new Array<number>(12);

  for (let i = 0; i < 8; i++) {
    const mid = b.cp[i];
    cp[i] = a.cp[mid];
    coDelta[i] = (a.coDelta[mid] + b.coDelta[i]) % 3;
  }

  for (let i = 0; i < 12; i++) {
    const mid = b.ep[i];
    ep[i] = a.ep[mid];
    eoDelta[i] = (a.eoDelta[mid] + b.eoDelta[i]) % 2;
  }

  return { cp, coDelta, ep, eoDelta };
}

const MOVE_TABLE: Record<Move, MoveDefinition> = (() => {
  const table = {} as Record<Move, MoveDefinition>;
  const faces: Face[] = ['U', 'D', 'F', 'B', 'R', 'L'];
  for (const face of faces) {
    const cw = QUARTER_TURN_DEFS[face];
    const half = composeMoveDef(cw, cw);
    const ccw = composeMoveDef(half, cw);
    table[face] = cw;
    table[`${face}2`] = half;
    table[`${face}'`] = ccw;
  }
  return table;
})();

/**
 * Applies a single canonical move to a CubeState and returns a new immutable CubeState.
 */
export function applyMove(state: CubeState, move: Move): CubeState {
  const def = MOVE_TABLE[move];
  if (!def) {
    // Fallback check via parser if move came from untyped source
    const { face, quarterTurns } = parseMove(move);
    let next = state;
    for (let i = 0; i < quarterTurns; i++) {
      next = applyQuarterTurn(next, face);
    }
    return next;
  }

  const cp = new Array<number>(8);
  const co = new Array<number>(8);
  const ep = new Array<number>(12);
  const eo = new Array<number>(12);

  for (let i = 0; i < 8; i++) {
    const src = def.cp[i];
    cp[i] = state.cp[src];
    co[i] = (state.co[src] + def.coDelta[i]) % 3;
  }

  for (let i = 0; i < 12; i++) {
    const src = def.ep[i];
    ep[i] = state.ep[src];
    eo[i] = (state.eo[src] + def.eoDelta[i]) % 2;
  }

  return { cp, co, ep, eo };
}

/**
 * Applies an array of moves or a whitespace-separated move notation string.
 */
export function applyMoves(state: CubeState, moves: readonly Move[] | string): CubeState {
  const list = typeof moves === 'string' ? parseMoveSequence(moves) : moves;
  let current = state;
  for (const move of list) {
    current = applyMove(current, move);
  }
  return current;
}

export function createCubeFromMoves(moves: readonly Move[] | string): CubeState {
  return applyMoves(createSolvedCubeState(), moves);
}
