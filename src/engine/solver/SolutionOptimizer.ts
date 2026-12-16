import { OPPOSITE_FACE, type Face, type Move, type OuterFace } from '../../utils/constants';
import { applyMoves } from '../cube/CubeMoves';
import { parseMove } from '../cube/CubeNotation';
import { areCubeStatesEqual, createSolvedCubeState } from '../cube/CubeState';

export type MoveMetric = 'HTM';

export interface OptimizationResult {
  originalMoves: Move[];
  optimizedMoves: Move[];
  originalLength: number;
  optimizedLength: number;
  removedCount: number;
  metric: MoveMetric;
}

const OUTER_FACE_SET = new Set<string>(['U', 'D', 'F', 'B', 'R', 'L']);

// Canonical ordering for opposite-face commuting pairs so runs converge deterministically
const AXIS_CANONICAL_ORDER: Record<OuterFace, number> = {
  U: 0,
  D: 1,
  R: 0,
  L: 1,
  F: 0,
  B: 1,
};

function isOuterFace(face: Face): face is OuterFace {
  return OUTER_FACE_SET.has(face);
}

function areOppositeOuterFaces(a: Face, b: Face): boolean {
  return isOuterFace(a) && isOuterFace(b) && OPPOSITE_FACE[a] === b;
}

function turnsToMove(face: Face, quarterTurnsMod4: number): Move | null {
  const norm = ((quarterTurnsMod4 % 4) + 4) % 4;
  if (norm === 0) return null;
  if (norm === 1) return face;
  if (norm === 2) return `${face}2`;
  return `${face}'`;
}

/**
 * Simplifies consecutive same-face moves and commutes/merges opposite-face runs
 * (e.g., R L R' -> L, U D U' -> D, R R' -> Identity, R R -> R2, R R2 -> R').
 * Non-commuting sequences such as R U R' are strictly preserved.
 */
function simplifySinglePass(moves: readonly Move[]): Move[] {
  const out: Move[] = [];
  let i = 0;

  while (i < moves.length) {
    const first = parseMove(moves[i]);

    // Check if this starts a commuting axis run of outer opposite faces (e.g. R/L, U/D, F/B)
    if (isOuterFace(first.face)) {
      const axisFaces: [OuterFace, OuterFace] =
        AXIS_CANONICAL_ORDER[first.face] === 0
          ? [first.face, OPPOSITE_FACE[first.face] as OuterFace]
          : [OPPOSITE_FACE[first.face] as OuterFace, first.face];

      let countA = 0;
      let countB = 0;
      let j = i;

      while (j < moves.length) {
        const cur = parseMove(moves[j]);
        if (cur.face === axisFaces[0]) {
          countA += cur.quarterTurns;
          j++;
        } else if (cur.face === axisFaces[1]) {
          countB += cur.quarterTurns;
          j++;
        } else {
          break;
        }
      }

      if (j > i + 1 || ((countA % 4 === 0 || countB % 4 === 0) && j > i)) {
        const moveA = turnsToMove(axisFaces[0], countA);
        const moveB = turnsToMove(axisFaces[1], countB);
        if (moveA) out.push(moveA);
        if (moveB) out.push(moveB);
        i = j;
        continue;
      }
    }

    // Standard same-face combination (handles both outer faces and M/E/S slices safely)
    let totalTurns = first.quarterTurns;
    let j = i + 1;
    while (j < moves.length) {
      const next = parseMove(moves[j]);
      if (next.face === first.face) {
        totalTurns += next.quarterTurns;
        j++;
      } else {
        break;
      }
    }

    const combined = turnsToMove(first.face, totalTurns);
    if (combined) {
      out.push(combined);
    }
    i = j;
  }

  // Merge adjacent commuting opposite-face cancellations across boundaries if any remain
  return mergeBoundarySameFaces(out);
}

function mergeBoundarySameFaces(moves: readonly Move[]): Move[] {
  const stack: { face: Face; turns: number }[] = [];
  for (const mv of moves) {
    const { face, quarterTurns } = parseMove(mv);
    const top = stack[stack.length - 1];
    if (top && top.face === face) {
      const sum = (top.turns + quarterTurns) % 4;
      if (sum === 0) {
        stack.pop();
      } else {
        top.turns = sum;
      }
    } else if (
      stack.length >= 2 &&
      areOppositeOuterFaces(stack[stack.length - 1].face, face) &&
      stack[stack.length - 2].face === face
    ) {
      // Commute over opposite face: [F1, Opp, F1'] -> [Opp, F1+F1']
      const opp = stack.pop()!;
      const prev = stack.pop()!;
      const sum = (prev.turns + quarterTurns) % 4;
      stack.push(opp);
      if (sum !== 0) {
        stack.push({ face, turns: sum });
      }
    } else {
      stack.push({ face, turns: quarterTurns });
    }
  }

  const result: Move[] = [];
  for (const item of stack) {
    const m = turnsToMove(item.face, item.turns);
    if (m) result.push(m);
  }
  return result;
}

/**
 * Runs iterative algebraic simplification until a fixed point is reached,
 * and verifies that the optimized sequence produces the exact same mathematical
 * transformation as the original sequence.
 */
export function optimizeMoveSequence(moves: readonly Move[]): OptimizationResult {
  const originalMoves = [...moves];
  if (originalMoves.length <= 1) {
    return {
      originalMoves,
      optimizedMoves: [...originalMoves],
      originalLength: originalMoves.length,
      optimizedLength: originalMoves.length,
      removedCount: 0,
      metric: 'HTM',
    };
  }

  let current = [...originalMoves];
  for (let pass = 0; pass < 16; pass++) {
    const next = simplifySinglePass(current);
    if (
      next.length === current.length &&
      next.every((mv, idx) => mv === current[idx])
    ) {
      break;
    }
    current = next;
  }

  // Safety verification: optimized sequence MUST yield identical cube state transformation
  const refSolved = createSolvedCubeState();
  const stateBefore = applyMoves(refSolved, originalMoves);
  const stateAfter = applyMoves(refSolved, current);

  const safeOptimized = areCubeStatesEqual(stateBefore, stateAfter)
    ? current
    : [...originalMoves];

  return {
    originalMoves,
    optimizedMoves: safeOptimized,
    originalLength: originalMoves.length,
    optimizedLength: safeOptimized.length,
    removedCount: originalMoves.length - safeOptimized.length,
    metric: 'HTM',
  };
}
