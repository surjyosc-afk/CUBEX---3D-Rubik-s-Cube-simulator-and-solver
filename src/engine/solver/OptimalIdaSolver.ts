import { ALL_FACES, OPPOSITE_FACE, type Face, type Move, type OuterFace } from '../../utils/constants';
import { applyMove, getMoveDefinition } from '../cube/CubeMoves';
import { isCubeStateSolved, type CubeState } from '../cube/CubeState';
import { verifySolution } from './SolutionManager';

const OUTER_FACES_6: readonly OuterFace[] = ['U', 'D', 'R', 'L', 'F', 'B'];
const TURNS_3 = ['', "'", '2'] as const;

export const OUTER_MOVES_18: readonly Move[] = (() => {
  const list: Move[] = [];
  for (const f of OUTER_FACES_6) {
    for (const t of TURNS_3) {
      list.push(`${f}${t}`);
    }
  }
  return list;
})();

const MOVE_DEFS_18 = OUTER_MOVES_18.map((mv) => getMoveDefinition(mv));
const MOVE_FACE_IDX_18 = OUTER_MOVES_18.map((_, idx) => Math.floor(idx / 3));

// Precompute inverse move permutation for tracking single pieces forward
// If newEp[newPos] = oldEp[def.ep[newPos]], then piece at oldPos moves to newPos where def.ep[newPos] === oldPos.
const EDGE_SINGLE_MOVE = new Uint8Array(24 * 18); // (pos * 2 + ori) * 18 + m -> next (pos * 2 + ori)
const CORNER_SINGLE_MOVE = new Uint8Array(24 * 18); // (pos * 3 + ori) * 18 + m -> next (pos * 3 + ori)

(() => {
  for (let m = 0; m < 18; m++) {
    const def = MOVE_DEFS_18[m];
    for (let oldPos = 0; oldPos < 12; oldPos++) {
      let newPos = 0;
      while (def.ep[newPos] !== oldPos) newPos++;
      const delta = def.eoDelta[newPos];
      for (let oldOri = 0; oldOri < 2; oldOri++) {
        const newOri = (oldOri + delta) % 2;
        EDGE_SINGLE_MOVE[(oldPos * 2 + oldOri) * 18 + m] = newPos * 2 + newOri;
      }
    }
    for (let oldPos = 0; oldPos < 8; oldPos++) {
      let newPos = 0;
      while (def.cp[newPos] !== oldPos) newPos++;
      const delta = def.coDelta[newPos];
      for (let oldOri = 0; oldOri < 3; oldOri++) {
        const newOri = (oldOri + delta) % 3;
        CORNER_SINGLE_MOVE[(oldPos * 3 + oldOri) * 18 + m] = newPos * 3 + newOri;
      }
    }
  }
})();

const FACTORIAL_8 = [1, 1, 2, 6, 24, 120, 720, 5040] as const;

function encodeCornerPerm(cp: Uint8Array | readonly number[]): number {
  let rank = 0;
  for (let i = 0; i < 8; i++) {
    let smaller = 0;
    for (let j = i + 1; j < 8; j++) {
      if (cp[j] < cp[i]) smaller++;
    }
    rank += smaller * FACTORIAL_8[7 - i];
  }
  return rank;
}

function decodeCornerPerm(rank: number, out: Uint8Array): void {
  const pool = [0, 1, 2, 3, 4, 5, 6, 7];
  let rem = rank;
  for (let i = 0; i < 8; i++) {
    const fact = FACTORIAL_8[7 - i];
    const idx = Math.floor(rem / fact);
    rem %= fact;
    out[i] = pool.splice(idx, 1)[0];
  }
}

function encodeCornerOri(co: Uint8Array | readonly number[]): number {
  let code = 0;
  for (let i = 0; i < 7; i++) {
    code = code * 3 + co[i];
  }
  return code;
}

function decodeCornerOri(code: number, out: Uint8Array): void {
  let rem = code;
  let sum = 0;
  for (let i = 6; i >= 0; i--) {
    const v = rem % 3;
    out[i] = v;
    sum += v;
    rem = Math.floor(rem / 3);
  }
  out[7] = (3 - (sum % 3)) % 3;
}

// Combinatorial rank of 4 positions (0..7) holding corners < 4 -> 0..69
const BINOMIAL: number[][] = Array.from({ length: 9 }, () => new Array<number>(6).fill(0));
for (let n = 0; n <= 8; n++) {
  BINOMIAL[n][0] = 1;
  for (let k = 1; k <= Math.min(n, 5); k++) {
    BINOMIAL[n][k] = BINOMIAL[n - 1][k - 1] + BINOMIAL[n - 1][k];
  }
}

function encodeTetrad(cp: Uint8Array | readonly number[]): number {
  let rank = 0;
  let k = 4;
  for (let pos = 7; pos >= 0 && k > 0; pos--) {
    if (cp[pos] < 4) {
      rank += BINOMIAL[pos][k];
      k--;
    }
  }
  return rank;
}

function encode3Edges(s0: number, s1: number, s2: number): number {
  const a = s0 >> 1;
  const b = s1 >> 1;
  const c = s2 >> 1;
  const bAdj = b - (b > a ? 1 : 0);
  const cAdj = c - (c > a ? 1 : 0) - (c > b ? 1 : 0);
  const ori = (s0 & 1) | ((s1 & 1) << 1) | ((s2 & 1) << 2);
  return (((a * 11 + bAdj) * 10 + cAdj) << 3) | ori;
}

function decode3Edges(idx: number): [number, number, number] {
  const ori = idx & 7;
  let rem = idx >> 3;
  const cAdj = rem % 10;
  rem = Math.floor(rem / 10);
  const bAdj = rem % 11;
  const a = Math.floor(rem / 11);

  const b = bAdj + (bAdj >= a ? 1 : 0);
  const minAB = a < b ? a : b;
  const maxAB = a > b ? a : b;
  let c = cAdj;
  if (c >= minAB) c++;
  if (c >= maxAB) c++;

  return [(a << 1) | (ori & 1), (b << 1) | ((ori >> 1) & 1), (c << 1) | ((ori >> 2) & 1)];
}

interface PatternDatabases {
  pdbCP: Uint8Array;         // 40,320 states
  pdbCOTetrad: Uint8Array;   // 2,187 * 70 = 153,090 states
  coMove: Uint16Array;       // 2,187 * 18
  tetMove: Uint8Array;       // 70 * 18
  edgePDBs: [Uint8Array, Uint8Array, Uint8Array, Uint8Array]; // 4 x 10,560 states
}

let cachedPDBs: PatternDatabases | null = null;

function buildCornerPermPDB(): Uint8Array {
  const N = 40320;
  const pdb = new Uint8Array(N).fill(255);
  const queue = new Int32Array(N);
  let head = 0;
  let tail = 0;

  pdb[0] = 0;
  queue[tail++] = 0;

  const cur = new Uint8Array(8);
  const nxt = new Uint8Array(8);

  while (head < tail) {
    const rank = queue[head++];
    const dist = pdb[rank];
    decodeCornerPerm(rank, cur);

    for (let m = 0; m < 18; m++) {
      const def = MOVE_DEFS_18[m];
      for (let i = 0; i < 8; i++) {
        nxt[i] = cur[def.cp[i]];
      }
      const nRank = encodeCornerPerm(nxt);
      if (pdb[nRank] === 255) {
        pdb[nRank] = dist + 1;
        queue[tail++] = nRank;
      }
    }
  }
  return pdb;
}

function buildCOTetradPDB(): {
  pdbCOTetrad: Uint8Array;
  coMove: Uint16Array;
  tetMove: Uint8Array;
} {
  const N_CO = 2187;
  const N_TET = 70;
  const coMove = new Uint16Array(N_CO * 18);
  const tetMove = new Uint8Array(N_TET * 18);

  const curCo = new Uint8Array(8);
  const nxtCo = new Uint8Array(8);
  for (let co = 0; co < N_CO; co++) {
    decodeCornerOri(co, curCo);
    for (let m = 0; m < 18; m++) {
      const def = MOVE_DEFS_18[m];
      for (let i = 0; i < 8; i++) {
        nxtCo[i] = (curCo[def.cp[i]] + def.coDelta[i]) % 3;
      }
      coMove[co * 18 + m] = encodeCornerOri(nxtCo);
    }
  }

  // Enumerate all 70 tetrad combinations
  const tetMask = new Uint8Array(8);
  const nxtTet = new Uint8Array(8);
  for (let a = 0; a < 8; a++) {
    for (let b = a + 1; b < 8; b++) {
      for (let c = b + 1; c < 8; c++) {
        for (let d = c + 1; d < 8; d++) {
          tetMask.fill(4);
          tetMask[a] = 0;
          tetMask[b] = 1;
          tetMask[c] = 2;
          tetMask[d] = 3;
          const tetId = encodeTetrad(tetMask);
          for (let m = 0; m < 18; m++) {
            const def = MOVE_DEFS_18[m];
            for (let i = 0; i < 8; i++) {
              nxtTet[i] = tetMask[def.cp[i]];
            }
            tetMove[tetId * 18 + m] = encodeTetrad(nxtTet);
          }
        }
      }
    }
  }

  const total = N_CO * N_TET;
  const pdbCOTetrad = new Uint8Array(total).fill(255);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  // Solved state: co = 0, corners {0,1,2,3} at positions {0,1,2,3} -> tet = 0
  const startIdx = 0;
  pdbCOTetrad[startIdx] = 0;
  queue[tail++] = startIdx;

  while (head < tail) {
    const idx = queue[head++];
    const dist = pdbCOTetrad[idx];
    const co = Math.floor(idx / N_TET);
    const tet = idx % N_TET;

    for (let m = 0; m < 18; m++) {
      const nCo = coMove[co * 18 + m];
      const nTet = tetMove[tet * 18 + m];
      const nIdx = nCo * N_TET + nTet;
      if (pdbCOTetrad[nIdx] === 255) {
        pdbCOTetrad[nIdx] = dist + 1;
        queue[tail++] = nIdx;
      }
    }
  }

  return { pdbCOTetrad, coMove, tetMove };
}

function build3EdgePDB(e0: number, e1: number, e2: number): Uint8Array {
  const N = 10560;
  const pdb = new Uint8Array(N).fill(255);
  const queue = new Int32Array(N);
  let head = 0;
  let tail = 0;

  const solvedIdx = encode3Edges(e0 << 1, e1 << 1, e2 << 1);
  pdb[solvedIdx] = 0;
  queue[tail++] = solvedIdx;

  while (head < tail) {
    const idx = queue[head++];
    const dist = pdb[idx];
    const [s0, s1, s2] = decode3Edges(idx);

    for (let m = 0; m < 18; m++) {
      const ns0 = EDGE_SINGLE_MOVE[s0 * 18 + m];
      const ns1 = EDGE_SINGLE_MOVE[s1 * 18 + m];
      const ns2 = EDGE_SINGLE_MOVE[s2 * 18 + m];
      const nIdx = encode3Edges(ns0, ns1, ns2);
      if (pdb[nIdx] === 255) {
        pdb[nIdx] = dist + 1;
        queue[tail++] = nIdx;
      }
    }
  }

  return pdb;
}

export function getPatternDatabases(): PatternDatabases {
  if (cachedPDBs) return cachedPDBs;
  const pdbCP = buildCornerPermPDB();
  const { pdbCOTetrad, coMove, tetMove } = buildCOTetradPDB();
  const edgePDBs: [Uint8Array, Uint8Array, Uint8Array, Uint8Array] = [
    build3EdgePDB(0, 1, 2),
    build3EdgePDB(3, 4, 5),
    build3EdgePDB(6, 7, 8),
    build3EdgePDB(9, 10, 11),
  ];
  cachedPDBs = { pdbCP, pdbCOTetrad, coMove, tetMove, edgePDBs };
  return cachedPDBs;
}

export function isPdbInitialized(): boolean {
  return cachedPDBs !== null;
}

export interface IdaSearchOptions {
  /** Maximum depth to search (inclusive). Stops early if exceeded. */
  maxDepth?: number;
  /** Time budget in ms before aborting search without proving optimality. */
  budgetMs?: number;
  /** Hard node expansion limit as a memory/CPU guard. */
  maxNodes?: number;
  /** Cooperative cancellation predicate. */
  shouldCancel?: () => boolean;
}

export interface IdaSearchResult {
  solved: boolean;
  moves: Move[];
  optimalityProven: boolean;
  abortedByBudget: boolean;
  nodesExplored: number;
  durationMs: number;
}

/**
 * Exact depth-limited DFS for 1-2 move states (supports both outer and M/E/S slice turns).
 */
function findShortMixedSolution(state: CubeState, maxDepth = 2): Move[] | null {
  if (isCubeStateSolved(state)) return [];
  const path: Move[] = [];

  const dfs = (
    cur: CubeState,
    depthLeft: number,
    lastFace: Face | null,
    secondLastFace: Face | null
  ): boolean => {
    if (depthLeft === 0) return isCubeStateSolved(cur);
    for (const face of ALL_FACES) {
      if (face === lastFace) continue;
      if (
        lastFace !== null &&
        secondLastFace === face &&
        OPPOSITE_FACE[face] === lastFace
      ) {
        continue;
      }
      for (const turn of TURNS_3) {
        const move: Move = `${face}${turn}`;
        path.push(move);
        if (dfs(applyMove(cur, move), depthLeft - 1, face, lastFace)) {
          return true;
        }
        path.pop();
      }
    }
    return false;
  };

  for (let d = 1; d <= maxDepth; d++) {
    if (dfs(state, d, null, null)) return [...path];
  }
  return null;
}

function hasUprightCenters(state: CubeState): boolean {
  const c = state.center ?? [0, 1, 2, 3, 4, 5];
  return c[0] === 0 && c[1] === 1 && c[2] === 2 && c[3] === 3 && c[4] === 4 && c[5] === 5;
}

/**
 * Runs admissible IDA* using Pattern Databases in Half-Turn Metric (HTM).
 * Never claims `optimalityProven: true` unless every depth `< solution.length`
 * was exhaustively proved infeasible within budget.
 */
export function solveOptimalIda(
  state: CubeState,
  options: IdaSearchOptions = {}
): IdaSearchResult {
  const start = performance.now();
  const maxDepth = options.maxDepth ?? 18;
  const budgetMs = options.budgetMs ?? 450;
  const maxNodes = options.maxNodes ?? 1_500_000;
  const shouldCancel = options.shouldCancel;

  if (isCubeStateSolved(state)) {
    return {
      solved: true,
      moves: [],
      optimalityProven: true,
      abortedByBudget: false,
      nodesExplored: 0,
      durationMs: 0,
    };
  }

  // Handle states created by M/E/S middle slices within 1-2 moves cleanly
  if (!hasUprightCenters(state)) {
    const shortSlice = findShortMixedSolution(state, 2);
    if (shortSlice !== null && verifySolution(state, shortSlice)) {
      return {
        solved: true,
        moves: shortSlice,
        optimalityProven: true,
        abortedByBudget: false,
        nodesExplored: 1,
        durationMs: Math.round(performance.now() - start),
      };
    }
    // Deep rotated-center states delegate to Kociemba upright() fallback
    return {
      solved: false,
      moves: [],
      optimalityProven: false,
      abortedByBudget: false,
      nodesExplored: 0,
      durationMs: Math.round(performance.now() - start),
    };
  }

  const pdbs = getPatternDatabases();
  const deadline = start + budgetMs;

  // Build initial edge position+orientation array indexed by edge ID (0..11)
  const initEdgeStates = new Uint8Array(12);
  for (let pos = 0; pos < 12; pos++) {
    const edgeId = state.ep[pos];
    initEdgeStates[edgeId] = (pos << 1) | state.eo[pos];
  }

  const cp = new Uint8Array(state.cp);
  const co = new Uint8Array(state.co);
  const edgeStates = new Uint8Array(initEdgeStates);

  // Admissible HTM lower bound: max across 6 relaxed Pattern Databases
  // (8! corner perm, 3^7 * C(8,4) corner twist + tetrad, and 4 disjoint 3-edge subproblems).
  const computeHeuristic = (
    cPerm: Uint8Array,
    cOri: Uint8Array,
    eStates: Uint8Array
  ): number => {
    const hCp = pdbs.pdbCP[encodeCornerPerm(cPerm)];
    const hCoTet =
      pdbs.pdbCOTetrad[encodeCornerOri(cOri) * 70 + encodeTetrad(cPerm)];
    const hE0 =
      pdbs.edgePDBs[0][encode3Edges(eStates[0], eStates[1], eStates[2])];
    const hE1 =
      pdbs.edgePDBs[1][encode3Edges(eStates[3], eStates[4], eStates[5])];
    const hE2 =
      pdbs.edgePDBs[2][encode3Edges(eStates[6], eStates[7], eStates[8])];
    const hE3 =
      pdbs.edgePDBs[3][encode3Edges(eStates[9], eStates[10], eStates[11])];

    let h = hCp;
    if (hCoTet > h) h = hCoTet;
    if (hE0 > h) h = hE0;
    if (hE1 > h) h = hE1;
    if (hE2 > h) h = hE2;
    if (hE3 > h) h = hE3;
    return h;
  };

  const initialH = computeHeuristic(cp, co, edgeStates);
  if (initialH > maxDepth) {
    return {
      solved: false,
      moves: [],
      optimalityProven: false,
      abortedByBudget: false,
      nodesExplored: 1,
      durationMs: Math.round(performance.now() - start),
    };
  }

  let nodesExplored = 0;
  let aborted = false;
  const movePath: number[] = [];

  // Stack buffers per depth to avoid GC allocations inside hot IDA* recursion
  const maxStack = Math.max(24, maxDepth + 2);
  const cpStack = Array.from({ length: maxStack }, () => new Uint8Array(8));
  const coStack = Array.from({ length: maxStack }, () => new Uint8Array(8));
  const edgeStack = Array.from({ length: maxStack }, () => new Uint8Array(12));
  cpStack[0].set(cp);
  coStack[0].set(co);
  edgeStack[0].set(edgeStates);

  const search = (
    depth: number,
    bound: number,
    lastFace: number
  ): boolean => {
    nodesExplored++;
    if ((nodesExplored & 2047) === 0) {
      if (
        nodesExplored >= maxNodes ||
        performance.now() >= deadline ||
        (shouldCancel && shouldCancel())
      ) {
        aborted = true;
        return false;
      }
    }

    const curCp = cpStack[depth];
    const curCo = coStack[depth];
    const curEdges = edgeStack[depth];

    const h = computeHeuristic(curCp, curCo, curEdges);
    if (depth + h > bound) {
      return false;
    }

    if (h === 0) {
      // Heuristic 0 across all 6 admissible PDBs means all 8 corners and all 12 edges are solved
      return true;
    }

    if (depth >= bound) {
      return false;
    }

    const nxtCp = cpStack[depth + 1];
    const nxtCo = coStack[depth + 1];
    const nxtEdges = edgeStack[depth + 1];

    for (let m = 0; m < 18; m++) {
      const faceIdx = MOVE_FACE_IDX_18[m];
      if (faceIdx === lastFace) continue;
      // Canonical opposite-face ordering: U(0)<D(1), R(2)<L(3), F(4)<B(5)
      if ((faceIdx >> 1) === (lastFace >> 1) && faceIdx < lastFace) {
        continue;
      }

      const def = MOVE_DEFS_18[m];
      for (let i = 0; i < 8; i++) {
        const src = def.cp[i];
        nxtCp[i] = curCp[src];
        nxtCo[i] = (curCo[src] + def.coDelta[i]) % 3;
      }
      for (let e = 0; e < 12; e++) {
        nxtEdges[e] = EDGE_SINGLE_MOVE[curEdges[e] * 18 + m];
      }

      movePath.push(m);
      if (search(depth + 1, bound, faceIdx)) {
        return true;
      }
      movePath.pop();

      if (aborted) return false;
    }

    return false;
  };

  for (let bound = Math.max(1, initialH); bound <= maxDepth; bound++) {
    if (performance.now() >= deadline || (shouldCancel && shouldCancel())) {
      aborted = true;
      break;
    }
    const found = search(0, bound, -10);
    if (found) {
      const moves = movePath.map((idx) => OUTER_MOVES_18[idx]);
      if (verifySolution(state, moves)) {
        return {
          solved: true,
          moves,
          optimalityProven: true,
          abortedByBudget: false,
          nodesExplored,
          durationMs: Math.round(performance.now() - start),
        };
      }
    }
    if (aborted) break;
  }

  return {
    solved: false,
    moves: [],
    optimalityProven: false,
    abortedByBudget: aborted,
    nodesExplored,
    durationMs: Math.round(performance.now() - start),
  };
}
