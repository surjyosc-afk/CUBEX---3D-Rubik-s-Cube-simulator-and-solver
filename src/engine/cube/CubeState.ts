/**
 * Authoritative cubie-level mathematical representation of a 3x3x3 Rubik's Cube.
 *
 * Uses Herbert Kociemba's canonical corner, edge, and center numbering:
 * Centers (0..5): U, R, F, D, L, B
 * Corners (0..7): URF, UFL, ULB, UBR, DFR, DLF, DBL, DRB
 * Edges   (0..11): UR, UF, UL, UB, DR, DF, DL, DB, FR, FL, BL, BR
 */

export const CORNER_NAMES = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'] as const;
export const EDGE_NAMES = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'] as const;

export interface CubeState {
  /** Center permutation: center[faceIdx] = center color ID (0..5 -> U,R,F,D,L,B) */
  readonly center: readonly number[];
  /** Corner permutation: cp[pos] = corner piece ID (0..7) currently at corner position `pos` */
  readonly cp: readonly number[];
  /** Corner orientation: co[pos] = twist (0, 1, 2) of the corner piece currently at `pos` */
  readonly co: readonly number[];
  /** Edge permutation: ep[pos] = edge piece ID (0..11) currently at edge position `pos` */
  readonly ep: readonly number[];
  /** Edge orientation: eo[pos] = flip (0, 1) of the edge piece currently at `pos` */
  readonly eo: readonly number[];
}

export function createSolvedCubeState(): CubeState {
  return {
    center: [0, 1, 2, 3, 4, 5],
    cp: [0, 1, 2, 3, 4, 5, 6, 7],
    co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  };
}

export function cloneCubeState(state: CubeState): CubeState {
  return {
    center: [...(state.center ?? [0, 1, 2, 3, 4, 5])],
    cp: [...state.cp],
    co: [...state.co],
    ep: [...state.ep],
    eo: [...state.eo],
  };
}

// Lookup mapping from center orientation to corner/edge solved state?
// A cube is solved iff its 6 centers form a valid rigid orientation and every face's
// 9 stickers match its center color. Checking upright or facelet uniformity is exact.
const CORNER_CHECK_FACES: readonly [number, number, number][] = [
  [0, 1, 2], // URF
  [0, 2, 4], // UFL
  [0, 4, 5], // ULB
  [0, 5, 1], // UBR
  [3, 2, 1], // DFR
  [3, 4, 2], // DLF
  [3, 5, 4], // DBL
  [3, 1, 5], // DRB
];

const CORNER_COLORS_IDX: readonly [number, number, number][] = [
  [0, 1, 2],
  [0, 2, 4],
  [0, 4, 5],
  [0, 5, 1],
  [3, 2, 1],
  [3, 4, 2],
  [3, 5, 4],
  [3, 1, 5],
];

const EDGE_CHECK_FACES: readonly [number, number][] = [
  [0, 1], [0, 2], [0, 4], [0, 5],
  [3, 1], [3, 2], [3, 4], [3, 5],
  [2, 1], [2, 4], [5, 4], [5, 1],
];

export function isCubeStateSolved(state: CubeState): boolean {
  const center = state.center ?? [0, 1, 2, 3, 4, 5];

  // Fast path for canonical upright centers [0,1,2,3,4,5]
  if (
    center[0] === 0 &&
    center[1] === 1 &&
    center[2] === 2 &&
    center[3] === 3 &&
    center[4] === 4 &&
    center[5] === 5
  ) {
    for (let i = 0; i < 8; i++) {
      if (state.cp[i] !== i || state.co[i] !== 0) return false;
    }
    for (let i = 0; i < 12; i++) {
      if (state.ep[i] !== i || state.eo[i] !== 0) return false;
    }
    return true;
  }

  // General check when centers were rotated via M / E / S slices:
  // every corner and edge sticker must match the center color of the face it sits on.
  for (let pos = 0; pos < 8; pos++) {
    const piece = state.cp[pos];
    const ori = state.co[pos];
    const expected = CORNER_CHECK_FACES[pos];
    const colors = CORNER_COLORS_IDX[piece];
    for (let slot = 0; slot < 3; slot++) {
      const faceAtPos = expected[(slot + ori) % 3];
      if (colors[slot] !== center[faceAtPos]) return false;
    }
  }

  for (let pos = 0; pos < 12; pos++) {
    const piece = state.ep[pos];
    const ori = state.eo[pos];
    const expected = EDGE_CHECK_FACES[pos];
    const colors = EDGE_CHECK_FACES[piece];
    for (let slot = 0; slot < 2; slot++) {
      const faceAtPos = expected[(slot + ori) % 2];
      if (colors[slot] !== center[faceAtPos]) return false;
    }
  }

  return true;
}

export function areCubeStatesEqual(a: CubeState, b: CubeState): boolean {
  const ca = a.center ?? [0, 1, 2, 3, 4, 5];
  const cb = b.center ?? [0, 1, 2, 3, 4, 5];
  for (let i = 0; i < 6; i++) {
    if (ca[i] !== cb[i]) return false;
  }
  for (let i = 0; i < 8; i++) {
    if (a.cp[i] !== b.cp[i] || a.co[i] !== b.co[i]) return false;
  }
  for (let i = 0; i < 12; i++) {
    if (a.ep[i] !== b.ep[i] || a.eo[i] !== b.eo[i]) return false;
  }
  return true;
}
