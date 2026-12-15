import {
  ALL_SUPPORTED_MOVES,
  FACE_COLOR_NAMES,
  FACE_FULL_NAMES,
  type Face,
  type Move,
  type MoveTurn,
} from './constants';

const MOVE_SET = new Set<string>(ALL_SUPPORTED_MOVES);

export function isValidMove(token: string): token is Move {
  return MOVE_SET.has(token);
}

export function parseMove(move: Move): { face: Face; turn: MoveTurn; quarterTurns: 1 | 2 | 3 } {
  const face = move[0] as Face;
  const turn = (move.slice(1) as MoveTurn) || '';
  const quarterTurns = turn === '' ? 1 : turn === '2' ? 2 : 3;
  return { face, turn, quarterTurns };
}

export function invertMove(move: Move): Move {
  const { face, turn } = parseMove(move);
  if (turn === '') return `${face}'`;
  if (turn === "'") return face;
  return `${face}2`;
}

export function invertSequence(moves: readonly Move[]): Move[] {
  return [...moves].reverse().map(invertMove);
}

export function parseMoveSequence(input: string): Move[] {
  const trimmed = input.trim();
  if (!trimmed) return [];
  const tokens = trimmed.split(/\s+/);
  const result: Move[] = [];
  for (const token of tokens) {
    if (!isValidMove(token)) {
      throw new Error(`Invalid Rubik's Cube move notation: "${token}"`);
    }
    result.push(token);
  }
  return result;
}

export function formatMoveSequence(moves: readonly Move[]): string {
  return moves.join(' ');
}

export function describeMove(move: Move): string {
  const { face, turn } = parseMove(move);
  const faceName = FACE_FULL_NAMES[face].toLowerCase();
  const isSlice = face === 'M' || face === 'E' || face === 'S';
  const subject = isSlice
    ? `the ${faceName} row`
    : `the ${faceName} (${FACE_COLOR_NAMES[face]}) face`;
  if (turn === '') {
    return `Rotate ${subject} 90° clockwise.`;
  }
  if (turn === "'") {
    return `Rotate ${subject} 90° counterclockwise.`;
  }
  return `Rotate ${subject} 180°.`;
}

export function getMoveDirectionLabel(move: Move): 'Clockwise' | 'Counterclockwise' | 'Half Turn (180°)' {
  const { turn } = parseMove(move);
  if (turn === '') return 'Clockwise';
  if (turn === "'") return 'Counterclockwise';
  return 'Half Turn (180°)';
}
