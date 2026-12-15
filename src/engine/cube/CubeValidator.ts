import type { CubeState } from './CubeState';

export interface CubeValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Computes permutation parity (0 = even, 1 = odd) by counting inversions.
 */
function permutationParity(perm: readonly number[]): number {
  let inversions = 0;
  for (let i = 0; i < perm.length; i++) {
    for (let j = i + 1; j < perm.length; j++) {
      if (perm[i] > perm[j]) {
        inversions++;
      }
    }
  }
  return inversions % 2;
}

// Unit vectors for [U, R, F, D, L, B] = [0, 1, 2, 3, 4, 5]
const FACE_VECS: readonly [number, number, number][] = [
  [0, 1, 0],  // 0: U
  [1, 0, 0],  // 1: R
  [0, 0, 1],  // 2: F
  [0, -1, 0], // 3: D
  [-1, 0, 0], // 4: L
  [0, 0, -1], // 5: B
];

function isValidRigidCenterOrientation(center: readonly number[]): boolean {
  if (center.length !== 6) return false;
  const seen = new Uint8Array(6);
  for (let i = 0; i < 6; i++) {
    const c = center[i];
    if (!Number.isInteger(c) || c < 0 || c > 5 || seen[c] > 0) return false;
    seen[c] = 1;
  }
  // Opposite faces in solved cube: (0,3), (1,4), (2,5) must remain opposite
  if (Math.abs(center[0] - center[3]) !== 3) return false;
  if (Math.abs(center[1] - center[4]) !== 3) return false;
  if (Math.abs(center[2] - center[5]) !== 3) return false;

  // Check right-handed chirality: vec(U_color) x vec(R_color) === vec(F_color)
  const u = FACE_VECS[center[0]];
  const r = FACE_VECS[center[1]];
  const f = FACE_VECS[center[2]];
  // Note: Looking at U(+y) and R(+x), R x U = F? Check: (+x) x (+y) = (+z), so R x U = F!
  const cx = r[1] * u[2] - r[2] * u[1];
  const cy = r[2] * u[0] - r[0] * u[2];
  const cz = r[0] * u[1] - r[1] * u[0];
  return cx === f[0] && cy === f[1] && cz === f[2];
}

/**
 * Validates all mathematical invariants required for a physically realizable 3x3x3 cube state:
 * 1. Valid rigid center orientation (one of the 24 SO(3) rotations of [U, R, F, D, L, B]).
 * 2. Exact array lengths (center=6, cp=8, co=8, ep=12, eo=12).
 * 3. Every corner ID 0..7 appears exactly once.
 * 4. Every edge ID 0..11 appears exactly once.
 * 5. Corner orientations are in {0,1,2} and sum % 3 === 0.
 * 6. Edge orientations are in {0,1} and sum % 2 === 0.
 * 7. (cornerParity + edgeParity + centerParity) % 2 === 0.
 */
export function validateCubeState(state: CubeState): CubeValidationResult {
  const errors: string[] = [];

  if (!state || !Array.isArray(state.cp) || !Array.isArray(state.co) || !Array.isArray(state.ep) || !Array.isArray(state.eo)) {
    return { valid: false, errors: ['Cube state structure is missing required arrays.'] };
  }

  const center = state.center ?? [0, 1, 2, 3, 4, 5];
  if (!isValidRigidCenterOrientation(center)) {
    errors.push('Invalid center orientation: centers do not form a valid rigid 3D frame.');
  }

  if (state.cp.length !== 8 || state.co.length !== 8) {
    errors.push(`Invalid corner array lengths: cp=${state.cp.length}, co=${state.co.length} (expected 8).`);
  }
  if (state.ep.length !== 12 || state.eo.length !== 12) {
    errors.push(`Invalid edge array lengths: ep=${state.ep.length}, eo=${state.eo.length} (expected 12).`);
  }
  if (errors.length > 0) {
    return { valid: false, errors };
  }

  // Validate corner permutation
  const seenCorners = new Uint8Array(8);
  let coSum = 0;
  for (let i = 0; i < 8; i++) {
    const c = state.cp[i];
    if (!Number.isInteger(c) || c < 0 || c > 7) {
      errors.push(`Invalid corner ID at position ${i}: ${c}`);
    } else if (seenCorners[c] > 0) {
      errors.push(`Duplicate corner piece ID ${c}.`);
    } else {
      seenCorners[c] = 1;
    }

    const twist = state.co[i];
    if (!Number.isInteger(twist) || twist < 0 || twist > 2) {
      errors.push(`Invalid corner orientation at position ${i}: ${twist}`);
    } else {
      coSum += twist;
    }
  }

  for (let c = 0; c < 8; c++) {
    if (seenCorners[c] === 0) {
      errors.push(`Missing corner piece ID ${c}.`);
    }
  }

  // Validate edge permutation
  const seenEdges = new Uint8Array(12);
  let eoSum = 0;
  for (let i = 0; i < 12; i++) {
    const e = state.ep[i];
    if (!Number.isInteger(e) || e < 0 || e > 11) {
      errors.push(`Invalid edge ID at position ${i}: ${e}`);
    } else if (seenEdges[e] > 0) {
      errors.push(`Duplicate edge piece ID ${e}.`);
    } else {
      seenEdges[e] = 1;
    }

    const flip = state.eo[i];
    if (!Number.isInteger(flip) || flip < 0 || flip > 1) {
      errors.push(`Invalid edge orientation at position ${i}: ${flip}`);
    } else {
      eoSum += flip;
    }
  }

  for (let e = 0; e < 12; e++) {
    if (seenEdges[e] === 0) {
      errors.push(`Missing edge piece ID ${e}.`);
    }
  }

  if (coSum % 3 !== 0) {
    errors.push(`Impossible corner twist invariant: sum(co) = ${coSum} (must be divisible by 3).`);
  }

  if (eoSum % 2 !== 0) {
    errors.push(`Impossible edge flip invariant: sum(eo) = ${eoSum} (must be divisible by 2).`);
  }

  if (errors.length === 0) {
    const cornerParity = permutationParity(state.cp);
    const edgeParity = permutationParity(state.ep);
    const centerParity = permutationParity(center);
    if ((cornerParity + edgeParity + centerParity) % 2 !== 0) {
      errors.push(
        `Impossible permutation parity: corner(${cornerParity}) + edge(${edgeParity}) + center(${centerParity}) must be even.`
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
