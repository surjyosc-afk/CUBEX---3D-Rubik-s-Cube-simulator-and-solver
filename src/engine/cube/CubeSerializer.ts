import { FACE_COLORS, KOCIEMBA_FACE_ORDER, type Face, type OuterFace } from '../../utils/constants';
import type { CubeState } from './CubeState';
import { validateCubeState } from './CubeValidator';

/**
 * Corner facelet definitions in clockwise order starting with the U/D sticker.
 * Matches Kociemba's URFDLB 54-char facelet indices (0..53):
 * U: 0..8, R: 9..17, F: 18..26, D: 27..35, L: 36..44, B: 45..53
 */
const CORNER_FACELETS: readonly [number, number, number][] = [
  [8, 9, 20],   // 0: URF -> U8, R0, F2
  [6, 18, 38],  // 1: UFL -> U6, F0, L2
  [0, 36, 47],  // 2: ULB -> U0, L0, B2
  [2, 45, 11],  // 3: UBR -> U2, B0, R2
  [29, 26, 15], // 4: DFR -> D2, F8, R6
  [27, 44, 24], // 5: DLF -> D0, L8, F6
  [33, 53, 42], // 6: DBL -> D6, B8, L6
  [35, 17, 51], // 7: DRB -> D8, R8, B6
];

const CORNER_COLORS: readonly [OuterFace, OuterFace, OuterFace][] = [
  ['U', 'R', 'F'], // 0: URF
  ['U', 'F', 'L'], // 1: UFL
  ['U', 'L', 'B'], // 2: ULB
  ['U', 'B', 'R'], // 3: UBR
  ['D', 'F', 'R'], // 4: DFR
  ['D', 'L', 'F'], // 5: DLF
  ['D', 'B', 'L'], // 6: DBL
  ['D', 'R', 'B'], // 7: DRB
];

const EDGE_FACELETS: readonly [number, number][] = [
  [5, 10],  // 0: UR -> U5, R1
  [7, 19],  // 1: UF -> U7, F1
  [3, 37],  // 2: UL -> U3, L1
  [1, 46],  // 3: UB -> U1, B1
  [32, 16], // 4: DR -> D5, R7
  [28, 25], // 5: DF -> D1, F7
  [30, 43], // 6: DL -> D3, L7
  [34, 52], // 7: DB -> D7, B7
  [23, 12], // 8: FR -> F5, R3
  [21, 41], // 9: FL -> F3, L5
  [50, 39], // 10: BL -> B5, L3
  [48, 14], // 11: BR -> B3, R5
];

const EDGE_COLORS: readonly [OuterFace, OuterFace][] = [
  ['U', 'R'], // 0: UR
  ['U', 'F'], // 1: UF
  ['U', 'L'], // 2: UL
  ['U', 'B'], // 3: UB
  ['D', 'R'], // 4: DR
  ['D', 'F'], // 5: DF
  ['D', 'L'], // 6: DL
  ['D', 'B'], // 7: DB
  ['F', 'R'], // 8: FR
  ['F', 'L'], // 9: FL
  ['B', 'L'], // 10: BL
  ['B', 'R'], // 11: BR
];

const CENTER_INDICES = [4, 13, 22, 31, 40, 49] as const;

/**
 * Converts a CubeState to an array of 54 Face characters in Kociemba order (U, R, F, D, L, B).
 */
export function cubeStateToFacelets(state: CubeState): OuterFace[] {
  const facelets = new Array<OuterFace>(54);
  const center = state.center ?? [0, 1, 2, 3, 4, 5];

  // Centers (supports rotated centers from M/E/S slice turns)
  for (let i = 0; i < 6; i++) {
    facelets[CENTER_INDICES[i]] = KOCIEMBA_FACE_ORDER[center[i]];
  }

  // Corners
  for (let pos = 0; pos < 8; pos++) {
    const piece = state.cp[pos];
    const ori = state.co[pos];
    const targetIndices = CORNER_FACELETS[pos];
    const pieceColors = CORNER_COLORS[piece];

    for (let slot = 0; slot < 3; slot++) {
      // Piece's sticker `k` ends up at slot `(k + ori) % 3`
      facelets[targetIndices[(slot + ori) % 3]] = pieceColors[slot];
    }
  }

  // Edges
  for (let pos = 0; pos < 12; pos++) {
    const piece = state.ep[pos];
    const ori = state.eo[pos];
    const targetIndices = EDGE_FACELETS[pos];
    const pieceColors = EDGE_COLORS[piece];

    for (let slot = 0; slot < 2; slot++) {
      facelets[targetIndices[(slot + ori) % 2]] = pieceColors[slot];
    }
  }

  return facelets;
}

/**
 * Converts a CubeState to the 54-character URFDLB facelet string expected by cubejs / Kociemba.
 */
export function cubeStateToFaceletString(state: CubeState): string {
  const validation = validateCubeState(state);
  if (!validation.valid) {
    throw new Error(`Cannot serialize invalid cube state: ${validation.errors.join('; ')}`);
  }
  return cubeStateToFacelets(state).join('');
}

/**
 * Parses a 54-character URFDLB facelet string back into a validated CubeState.
 */
export function faceletStringToCubeState(faceletStr: string): CubeState {
  if (typeof faceletStr !== 'string' || faceletStr.length !== 54) {
    throw new Error(`Facelet string must have length 54, got ${faceletStr?.length ?? 0}`);
  }

  const facelets = faceletStr.split('') as OuterFace[];

  // Decode center orientation (supports both upright and M/E/S-rotated centers)
  const center = new Array<number>(6);
  for (let i = 0; i < 6; i++) {
    const ch = facelets[CENTER_INDICES[i]];
    const idx = KOCIEMBA_FACE_ORDER.indexOf(ch);
    if (idx === -1) {
      throw new Error(`Invalid center facelet at index ${CENTER_INDICES[i]}: '${ch}'`);
    }
    center[i] = idx;
  }

  const cp = new Array<number>(8);
  const co = new Array<number>(8);
  const ep = new Array<number>(12);
  const eo = new Array<number>(12);

  // Decode corners
  for (let pos = 0; pos < 8; pos++) {
    const indices = CORNER_FACELETS[pos];
    const c0 = facelets[indices[0]];
    const c1 = facelets[indices[1]];
    const c2 = facelets[indices[2]];

    let ori = -1;
    for (let slot = 0; slot < 3; slot++) {
      const col = [c0, c1, c2][slot];
      if (col === 'U' || col === 'D') {
        ori = slot;
        break;
      }
    }
    if (ori === -1) {
      throw new Error(`Corner at position ${pos} is missing a U/D sticker.`);
    }

    const col0 = [c0, c1, c2][ori];
    const col1 = [c0, c1, c2][(ori + 1) % 3];
    const col2 = [c0, c1, c2][(ori + 2) % 3];

    let foundPiece = -1;
    for (let piece = 0; piece < 8; piece++) {
      const target = CORNER_COLORS[piece];
      if (target[0] === col0 && target[1] === col1 && target[2] === col2) {
        foundPiece = piece;
        break;
      }
    }
    if (foundPiece === -1) {
      throw new Error(`Invalid corner sticker combination at position ${pos}: ${c0}${c1}${c2}`);
    }

    cp[pos] = foundPiece;
    co[pos] = ori;
  }

  // Decode edges
  for (let pos = 0; pos < 12; pos++) {
    const indices = EDGE_FACELETS[pos];
    const e0 = facelets[indices[0]];
    const e1 = facelets[indices[1]];

    let foundPiece = -1;
    let foundOri = -1;

    for (let piece = 0; piece < 12; piece++) {
      const target = EDGE_COLORS[piece];
      if (target[0] === e0 && target[1] === e1) {
        foundPiece = piece;
        foundOri = 0;
        break;
      }
      if (target[0] === e1 && target[1] === e0) {
        foundPiece = piece;
        foundOri = 1;
        break;
      }
    }

    if (foundPiece === -1) {
      throw new Error(`Invalid edge sticker combination at position ${pos}: ${e0}${e1}`);
    }

    ep[pos] = foundPiece;
    eo[pos] = foundOri;
  }

  const state: CubeState = { center, cp, co, ep, eo };
  const validation = validateCubeState(state);
  if (!validation.valid) {
    throw new Error(`Invalid cube state from facelet string: ${validation.errors.join('; ')}`);
  }

  return state;
}

/**
 * Returns a 6-face grid mapping each Face to its 9 sticker Faces and hex colors.
 */
export function cubeStateToFaceGrids(
  state: CubeState
): Record<OuterFace, { facelets: OuterFace[]; colors: string[] }> {
  const all = cubeStateToFacelets(state);
  const result = {} as Record<OuterFace, { facelets: OuterFace[]; colors: string[] }>;
  KOCIEMBA_FACE_ORDER.forEach((face, idx) => {
    const slice = all.slice(idx * 9, idx * 9 + 9);
    result[face] = {
      facelets: slice,
      colors: slice.map((f) => FACE_COLORS[f]),
    };
  });
  return result;
}

export interface CubieStickerMap {
  px?: Face; // +x (R)
  nx?: Face; // -x (L)
  py?: Face; // +y (U)
  ny?: Face; // -y (D)
  pz?: Face; // +z (F)
  nz?: Face; // -z (B)
}

export interface CubieDescriptor {
  id: string;
  position: [number, number, number];
  stickers: CubieStickerMap;
}

/**
 * Computes the exact 26 visible cubies and their 6-face stickers from the authoritative CubeState.
 * Coordinates: x in {-1, 0, 1} (L -> R), y in {-1, 0, 1} (D -> U), z in {-1, 0, 1} (B -> F).
 */
export function cubeStateToCubies(state: CubeState): CubieDescriptor[] {
  const facelets = cubeStateToFacelets(state);

  // Map a facelet index (0..53) to its (x, y, z) cubie coordinate and surface normal key
  const cubies = new Map<string, CubieDescriptor>();

  const setSticker = (x: number, y: number, z: number, key: keyof CubieStickerMap, color: Face) => {
    const id = `${x},${y},${z}`;
    let cubie = cubies.get(id);
    if (!cubie) {
      cubie = { id, position: [x, y, z], stickers: {} };
      cubies.set(id, cubie);
    }
    cubie.stickers[key] = color;
  };

  // U face (y = +1): row-major from z = -1..+1, x = -1..+1
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      setSticker(c - 1, 1, r - 1, 'py', facelets[r * 3 + c]);
    }
  }
  // R face (x = +1): row-major from y = +1..-1, z = +1..-1
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      setSticker(1, 1 - r, 1 - c, 'px', facelets[9 + r * 3 + c]);
    }
  }
  // F face (z = +1): row-major from y = +1..-1, x = -1..+1
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      setSticker(c - 1, 1 - r, 1, 'pz', facelets[18 + r * 3 + c]);
    }
  }
  // D face (y = -1): row-major from z = +1..-1, x = -1..+1
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      setSticker(c - 1, -1, 1 - r, 'ny', facelets[27 + r * 3 + c]);
    }
  }
  // L face (x = -1): row-major from y = +1..-1, z = -1..+1
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      setSticker(-1, 1 - r, c - 1, 'nx', facelets[36 + r * 3 + c]);
    }
  }
  // B face (z = -1): row-major from y = +1..-1, x = +1..-1
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      setSticker(1 - c, 1 - r, -1, 'nz', facelets[45 + r * 3 + c]);
    }
  }

  return Array.from(cubies.values());
}
