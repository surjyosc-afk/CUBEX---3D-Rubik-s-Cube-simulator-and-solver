import { ALL_FACES, type Face, type Move } from '../../utils/constants';
import { parseMove, parseMoveSequence } from './CubeNotation';
import { createSolvedCubeState, type CubeState } from './CubeState';

export interface MoveDefinition {
  readonly center: readonly number[];
  readonly cp: readonly number[];
  readonly coDelta: readonly number[];
  readonly ep: readonly number[];
  readonly eoDelta: readonly number[];
}

const IDENTITY_CENTER = [0, 1, 2, 3, 4, 5] as const;
const IDENTITY_CP = [0, 1, 2, 3, 4, 5, 6, 7] as const;
const ZERO_CO = [0, 0, 0, 0, 0, 0, 0, 0] as const;

/**
 * Pull-permutation definitions for each clockwise quarter-turn.
 * Supports all 6 outer faces (U, D, R, L, F, B) and 3 middle slices (M, E, S).
 */
const QUARTER_TURN_DEFS: Record<Face, MoveDefinition> = {
  U: {
    center: IDENTITY_CENTER,
    cp: [3, 0, 1, 2, 4, 5, 6, 7],
    coDelta: ZERO_CO,
    ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11],
    eoDelta: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  D: {
    center: IDENTITY_CENTER,
    cp: [0, 1, 2, 3, 5, 6, 7, 4],
    coDelta: ZERO_CO,
    ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11],
    eoDelta: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  R: {
    center: IDENTITY_CENTER,
    cp: [4, 1, 2, 0, 7, 5, 6, 3],
    coDelta: [2, 0, 0, 1, 1, 0, 0, 2],
    ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0],
    eoDelta: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  L: {
    center: IDENTITY_CENTER,
    cp: [0, 2, 6, 3, 4, 1, 5, 7],
    coDelta: [0, 1, 2, 0, 0, 2, 1, 0],
    ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11],
    eoDelta: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  F: {
    center: IDENTITY_CENTER,
    cp: [1, 5, 2, 3, 0, 4, 6, 7],
    coDelta: [1, 2, 0, 0, 2, 1, 0, 0],
    ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11],
    eoDelta: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0],
  },
  B: {
    center: IDENTITY_CENTER,
    cp: [0, 1, 3, 7, 4, 5, 2, 6],
    coDelta: [0, 0, 1, 2, 0, 0, 2, 1],
    ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7],
    eoDelta: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1],
  },
  // Middle slices matching Herbert Kociemba / cubejs exact convention
  E: {
    center: [0, 2, 4, 3, 5, 1], // U, F, L, D, B, R
    cp: IDENTITY_CP,
    coDelta: ZERO_CO,
    ep: [0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 8],
    eoDelta: [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1],
  },
  M: {
    center: [5, 1, 0, 2, 4, 3], // B, R, U, F, L, D
    cp: IDENTITY_CP,
    coDelta: ZERO_CO,
    ep: [0, 3, 2, 7, 4, 1, 6, 5, 8, 9, 10, 11],
    eoDelta: [0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0],
  },
  S: {
    center: [4, 0, 2, 1, 3, 5], // L, U, F, R, D, B
    cp: IDENTITY_CP,
    coDelta: ZERO_CO,
    ep: [2, 1, 6, 3, 0, 5, 4, 7, 8, 9, 10, 11],
    eoDelta: [1, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0],
  },
};

function applyQuarterTurn(state: CubeState, face: Face): CubeState {
  const def = QUARTER_TURN_DEFS[face];
  const srcCenter = state.center ?? IDENTITY_CENTER;
  const center = new Array<number>(6);
  const cp = new Array<number>(8);
  const co = new Array<number>(8);
  const ep = new Array<number>(12);
  const eo = new Array<number>(12);

  for (let i = 0; i < 6; i++) {
    center[i] = srcCenter[def.center[i]];
  }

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

  return { center, cp, co, ep, eo };
}

/**
 * Composes two MoveDefinitions (first apply `a`, then apply `b`) into one precomputed table.
 */
function composeMoveDef(a: MoveDefinition, b: MoveDefinition): MoveDefinition {
  const center = new Array<number>(6);
  const cp = new Array<number>(8);
  const coDelta = new Array<number>(8);
  const ep = new Array<number>(12);
  const eoDelta = new Array<number>(12);

  for (let i = 0; i < 6; i++) {
    center[i] = a.center[b.center[i]];
  }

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

  return { center, cp, coDelta, ep, eoDelta };
}

const MOVE_TABLE: Record<Move, MoveDefinition> = (() => {
  const table = {} as Record<Move, MoveDefinition>;
  for (const face of ALL_FACES) {
    const cw = QUARTER_TURN_DEFS[face];
    const half = composeMoveDef(cw, cw);
    const ccw = composeMoveDef(half, cw);
    table[face] = cw;
    table[`${face}2`] = half;
    table[`${face}'`] = ccw;
  }
  return table;
})();

export function getMoveDefinition(move: Move): MoveDefinition {
  return MOVE_TABLE[move];
}

/**
 * Applies a single canonical move to a CubeState and returns a new immutable CubeState.
 */
export function applyMove(state: CubeState, move: Move): CubeState {
  const def = MOVE_TABLE[move];
  if (!def) {
    const { face, quarterTurns } = parseMove(move);
    let next = state;
    for (let i = 0; i < quarterTurns; i++) {
      next = applyQuarterTurn(next, face);
    }
    return next;
  }

  const srcCenter = state.center ?? IDENTITY_CENTER;
  const center = new Array<number>(6);
  const cp = new Array<number>(8);
  const co = new Array<number>(8);
  const ep = new Array<number>(12);
  const eo = new Array<number>(12);

  for (let i = 0; i < 6; i++) {
    center[i] = srcCenter[def.center[i]];
  }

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

  return { center, cp, co, ep, eo };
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
