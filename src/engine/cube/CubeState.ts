/**
 * Authoritative cubie-level mathematical representation of a 3x3x3 Rubik's Cube.
 *
 * Uses Herbert Kociemba's canonical corner and edge numbering:
 * Corners (0..7): URF, UFL, ULB, UBR, DFR, DLF, DBL, DRB
 * Edges   (0..11): UR, UF, UL, UB, DR, DF, DL, DB, FR, FL, BL, BR
 *
 * Centers are fixed relative to each other (U, D, F, B, R, L) and define
 * the cube's canonical spatial frame.
 */

export const CORNER_NAMES = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'] as const;
export const EDGE_NAMES = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'] as const;

export interface CubeState {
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
    cp: [0, 1, 2, 3, 4, 5, 6, 7],
    co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  };
}

export function cloneCubeState(state: CubeState): CubeState {
  return {
    cp: [...state.cp],
    co: [...state.co],
    ep: [...state.ep],
    eo: [...state.eo],
  };
}

export function isCubeStateSolved(state: CubeState): boolean {
  for (let i = 0; i < 8; i++) {
    if (state.cp[i] !== i || state.co[i] !== 0) return false;
  }
  for (let i = 0; i < 12; i++) {
    if (state.ep[i] !== i || state.eo[i] !== 0) return false;
  }
  return true;
}

export function areCubeStatesEqual(a: CubeState, b: CubeState): boolean {
  for (let i = 0; i < 8; i++) {
    if (a.cp[i] !== b.cp[i] || a.co[i] !== b.co[i]) return false;
  }
  for (let i = 0; i < 12; i++) {
    if (a.ep[i] !== b.ep[i] || a.eo[i] !== b.eo[i]) return false;
  }
  return true;
}
