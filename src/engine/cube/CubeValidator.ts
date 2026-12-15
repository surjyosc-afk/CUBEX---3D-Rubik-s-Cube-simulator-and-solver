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

/**
 * Validates all mathematical invariants required for a physically realizable 3x3x3 cube state:
 * 1. Exact array lengths (cp=8, co=8, ep=12, eo=12).
 * 2. Every corner ID 0..7 appears exactly once.
 * 3. Every edge ID 0..11 appears exactly once.
 * 4. Corner orientations are in {0,1,2} and sum % 3 === 0.
 * 5. Edge orientations are in {0,1} and sum % 2 === 0.
 * 6. Corner permutation parity === edge permutation parity.
 */
export function validateCubeState(state: CubeState): CubeValidationResult {
  const errors: string[] = [];

  if (!state || !Array.isArray(state.cp) || !Array.isArray(state.co) || !Array.isArray(state.ep) || !Array.isArray(state.eo)) {
    return { valid: false, errors: ['Cube state structure is missing required arrays.'] };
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
    if (cornerParity !== edgeParity) {
      errors.push(
        `Impossible permutation parity: corner parity (${cornerParity}) != edge parity (${edgeParity}).`
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
