import type { Move } from '../../utils/constants';
import type { CubeState } from '../cube/CubeState';
import type { SolutionAnalysis } from './SolverAdapter';

/**
 * Explicit 9-state solver session lifecycle finite state machine.
 */
export type SolverStatus =
  | 'idle'
  | 'calculating'
  | 'verifying'
  | 'ready'
  | 'running'
  | 'paused'
  | 'stopped'
  | 'completed'
  | 'error';

/**
 * Immutable solution execution plan frozen once per Auto Solve session.
 * The move array and initial snapshot never mutate during playback, pause, stop, or restart.
 */
export interface SolutionPlan {
  readonly sessionId: string;
  readonly initialState: CubeState;
  readonly initialVersion: number;
  readonly moves: readonly Move[];
  readonly totalMoves: number;
  readonly currentIndex: number;
  readonly status: SolverStatus;
  readonly solverInvocationCount: number;
  readonly analysis: SolutionAnalysis;
}

const ALLOWED_SOLVER_TRANSITIONS: Record<SolverStatus, ReadonlySet<SolverStatus>> = {
  idle: new Set<SolverStatus>(['idle', 'calculating', 'completed', 'error']),
  calculating: new Set<SolverStatus>(['verifying', 'stopped', 'error', 'idle']),
  verifying: new Set<SolverStatus>(['ready', 'error', 'stopped', 'idle']),
  ready: new Set<SolverStatus>(['running', 'paused', 'stopped', 'completed', 'error', 'idle']),
  running: new Set<SolverStatus>(['running', 'paused', 'stopped', 'completed', 'error', 'idle']),
  paused: new Set<SolverStatus>(['paused', 'running', 'stopped', 'completed', 'error', 'idle']),
  stopped: new Set<SolverStatus>([
    'stopped',
    'paused',
    'ready',
    'calculating',
    'completed',
    'idle',
    'error',
  ]),
  completed: new Set<SolverStatus>(['completed', 'paused', 'ready', 'calculating', 'idle', 'error']),
  error: new Set<SolverStatus>(['error', 'calculating', 'idle']),
};

export function isValidSolverTransition(from: SolverStatus, to: SolverStatus): boolean {
  return ALLOWED_SOLVER_TRANSITIONS[from].has(to);
}

/**
 * True while an auto-solve session owns the cube (computing, verifying, ready, running, or paused).
 */
export function isActiveSolverStatus(status: SolverStatus): boolean {
  return (
    status === 'calculating' ||
    status === 'verifying' ||
    status === 'ready' ||
    status === 'running' ||
    status === 'paused'
  );
}

/**
 * True while solver computation or automatic queue playback is actively progressing.
 */
export function isBusySolverStatus(status: SolverStatus): boolean {
  return (
    status === 'calculating' ||
    status === 'verifying' ||
    status === 'ready' ||
    status === 'running'
  );
}

let solveSessionCounter = 0;

export function createSolveSessionId(): string {
  solveSessionCounter += 1;
  return `solve-${Date.now()}-${solveSessionCounter}`;
}

export function freezeCubeState(state: CubeState): CubeState {
  return Object.freeze({
    center: Object.freeze([...(state.center ?? [0, 1, 2, 3, 4, 5])]) as unknown as number[],
    cp: Object.freeze([...state.cp]) as unknown as number[],
    co: Object.freeze([...state.co]) as unknown as number[],
    ep: Object.freeze([...state.ep]) as unknown as number[],
    eo: Object.freeze([...state.eo]) as unknown as number[],
  });
}

export function createFrozenSolutionPlan(params: {
  sessionId: string;
  initialState: CubeState;
  initialVersion: number;
  moves: readonly Move[];
  status?: SolverStatus;
  solverInvocationCount: number;
  analysis: SolutionAnalysis;
}): SolutionPlan {
  const frozenMoves = Object.freeze([...params.moves]);
  return Object.freeze({
    sessionId: params.sessionId,
    initialState: freezeCubeState(params.initialState),
    initialVersion: params.initialVersion,
    moves: frozenMoves,
    totalMoves: frozenMoves.length,
    currentIndex: 0,
    status: params.status ?? 'ready',
    solverInvocationCount: params.solverInvocationCount,
    analysis: Object.freeze({ ...params.analysis }),
  });
}

/**
 * Returns a new immutable SolutionPlan sharing the exact frozen moves sequence,
 * updating only currentIndex and/or status.
 */
export function updateSolutionPlanProgress(
  plan: SolutionPlan,
  updates: { currentIndex?: number; status?: SolverStatus }
): SolutionPlan {
  const nextIndex = updates.currentIndex ?? plan.currentIndex;
  const clampedIndex = Math.max(0, Math.min(plan.totalMoves, nextIndex));
  return Object.freeze({
    ...plan,
    currentIndex: clampedIndex,
    status: updates.status ?? plan.status,
  });
}
