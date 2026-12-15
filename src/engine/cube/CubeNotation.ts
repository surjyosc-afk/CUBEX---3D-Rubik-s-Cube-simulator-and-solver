import { OPPOSITE_FACE, FACES, type Face, type Move } from '../../utils/constants';
import {
  isValidMove,
  parseMove,
  invertMove,
  invertSequence,
  parseMoveSequence,
  formatMoveSequence,
  describeMove,
  getMoveDirectionLabel,
} from '../../utils/notation';

export {
  isValidMove,
  parseMove,
  invertMove,
  invertSequence,
  parseMoveSequence,
  formatMoveSequence,
  describeMove,
  getMoveDirectionLabel,
};

/**
 * Generates a cryptographically-fair (when available) random scramble sequence
 * with no consecutive same-face moves and no redundant A-B-A opposite-face triples.
 */
export function generateScrambleSequence(length: number): Move[] {
  if (!Number.isInteger(length) || length < 0) {
    throw new Error(`Scramble length must be a non-negative integer, got: ${length}`);
  }
  const turns = ['', "'", '2'] as const;
  const moves: Move[] = [];
  let lastFace: Face | null = null;
  let secondLastFace: Face | null = null;

  for (let i = 0; i < length; i++) {
    const candidates = FACES.filter((face) => {
      if (face === lastFace) return false;
      // Avoid A B A where A and B are opposite faces (commutative redundant axis)
      if (lastFace !== null && secondLastFace === face && OPPOSITE_FACE[face] === lastFace) {
        return false;
      }
      return true;
    });

    const face = candidates[randomInt(candidates.length)];
    const turn = turns[randomInt(turns.length)];
    moves.push(`${face}${turn}`);
    secondLastFace = lastFace;
    lastFace = face;
  }

  return moves;
}

function randomInt(maxExclusive: number): number {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
    let value: number;
    do {
      globalThis.crypto.getRandomValues(buf);
      value = buf[0];
    } while (value >= limit);
    return value % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}
