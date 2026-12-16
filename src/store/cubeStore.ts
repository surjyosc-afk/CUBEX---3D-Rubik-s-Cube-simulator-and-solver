import { create } from 'zustand';
import { HINT_INTERVAL_SECONDS, type Move } from '../utils/constants';
import { createQueuedMove, type QueuedMove } from '../engine/animation/AnimationQueue';
import {
  clearHistory,
  popRedoMove,
  popUndoMove,
  pushHistoryMove,
  type MoveHistoryEntry,
} from '../engine/cube/CubeHistory';
import { applyMove, applyMoves } from '../engine/cube/CubeMoves';
import { generateScrambleSequence, invertMove, invertSequence } from '../engine/cube/CubeNotation';
import {
  areCubeStatesEqual,
  cloneCubeState,
  createSolvedCubeState,
  isCubeStateSolved,
  type CubeState,
} from '../engine/cube/CubeState';
import { validateCubeState } from '../engine/cube/CubeValidator';
import { requestHintForState, type HintRecommendation } from '../engine/hints/HintEngine';
import { HintScheduler } from '../engine/hints/HintScheduler';
import { verifySolution } from '../engine/solver/SolutionManager';
import { optimizeMoveSequence } from '../engine/solver/SolutionOptimizer';
import type { SolutionAnalysis } from '../engine/solver/SolverAdapter';
import {
  SolverCancelledError,
  solverWorkerClient,
  type SolverStageLabel,
} from '../engine/solver/SolverWorker';
import { useSettingsStore } from './settingsStore';

export type SolverStatus =
  | 'idle'
  | 'calculating'
  | 'running'
  | 'paused'
  | 'stopped'
  | 'completed'
  | 'error';

export type HintStatus =
  | 'idle'
  | 'countdown'
  | 'calculating'
  | 'available'
  | 'paused'
  | 'solved'
  | 'error';

export interface ActiveQueuedMove extends QueuedMove {
  historyOp?: 'normal' | 'undo' | 'redo' | 'none';
  stepDirection?: 'forward' | 'backward';
  autoFollowHint?: boolean;
}

export interface SolveSummary {
  moveCount: number;
  durationMs: number;
  verified: boolean;
}

export interface CubeStoreState {
  // Authoritative mathematical cube state
  cubeState: CubeState;
  cubeVersion: number;
  isCubeSolved: boolean;
  isCubeValid: boolean;
  validationErrors: string[];

  // History
  moveHistory: MoveHistoryEntry[];
  redoHistory: MoveHistoryEntry[];
  scrambleSequence: Move[];

  // Animation queue (sole gatekeeper for sequential execution)
  activeAnimation: ActiveQueuedMove | null;
  animationQueue: ActiveQueuedMove[];
  isAnimating: boolean;

  // Scramble state
  isScrambling: boolean;
  scrambleTotalMoves: number;
  scrambleCompletedMoves: number;

  // Auto-solver state
  solverStatus: SolverStatus;
  solverStageLabel: SolverStageLabel;
  solverError: string | null;
  currentSolution: Move[];
  solutionInitialState: CubeState | null;
  solutionIndex: number;
  completedSolutionMoves: Move[];
  remainingSolutionMoves: Move[];
  solveStartedAt: number | null;
  solveElapsedMs: number;
  lastSolveSummary: SolveSummary | null;
  solutionAnalysis: SolutionAnalysis | null;
  solveRequestId: number | null;

  // Intelligent Hint state
  hintMove: HintRecommendation | null;
  hintCountdown: number;
  hintStatus: HintStatus;
  hintError: string | null;
  hintPreviewPlaying: boolean;

  // Camera & UI helpers (never mutate cubeVersion)
  cameraResetCounter: number;
  tutorialOpen: boolean;

  // Actions
  executeManualMove: (move: Move) => void;
  commitAnimatedMove: (queuedMove: ActiveQueuedMove) => void;
  undo: () => void;
  redo: () => void;
  resetCube: () => void;
  startScramble: (length: number) => void;
  cancelScramble: () => void;

  startAutoSolve: () => Promise<void>;
  pauseSolver: () => void;
  resumeSolver: () => void;
  stopSolver: () => void;
  restartSolver: () => void;
  stepForward: () => void;
  stepBackward: () => void;

  requestHintNow: () => void;
  applyCurrentHint: () => void;
  syncHintScheduler: () => void;
  triggerHintPreview: () => void;
  clearHintPreview: () => void;
  disposeTimers: () => void;

  resetCamera: () => void;
  setTutorialOpen: (open: boolean) => void;
  setInvalidCubeStateForTest: (state: CubeState) => void;
}

// Module-level async cancellation handles
let activeSolveCancel: (() => void) | null = null;
let activeHintCancel: (() => void) | null = null;
let activeHintRequestVersion: number | null = null;

let hintSchedulerInstance: HintScheduler | null = null;

function cancelActiveHintRequest() {
  if (activeHintCancel) {
    activeHintCancel();
    activeHintCancel = null;
  }
  activeHintRequestVersion = null;
}

function cancelActiveSolveRequest() {
  if (activeSolveCancel) {
    activeSolveCancel();
    activeSolveCancel = null;
  }
}

/**
 * Computes a mathematically verified upper-bound move count from move history
 * without ever supplying the history moves as a solution.
 * Returns null if moveHistory is empty or does not match the current state.
 */
function computeHistoryUpperBound(
  cubeState: CubeState,
  moveHistory: readonly MoveHistoryEntry[]
): number | null {
  if (moveHistory.length === 0) return null;
  const historyMoves = moveHistory.map((e) => e.move);
  const reconstructed = applyMoves(createSolvedCubeState(), historyMoves);
  if (!areCubeStatesEqual(reconstructed, cubeState)) {
    return null;
  }
  const simplifiedInverse = optimizeMoveSequence(invertSequence(historyMoves));
  return simplifiedInverse.optimizedLength;
}

export const useCubeStore = create<CubeStoreState>((set, get) => {
  const getHintScheduler = () => {
    if (!hintSchedulerInstance) {
      hintSchedulerInstance = new HintScheduler({
        onTick: (secondsRemaining) => {
          const state = get();
          if (state.hintStatus === 'countdown' || state.hintStatus === 'available') {
            set({ hintCountdown: secondsRemaining });
          }
        },
        onTriggerHint: () => {
          get().requestHintNow();
        },
      });
    }
    return hintSchedulerInstance;
  };

  const enqueueMoves = (moves: ActiveQueuedMove[], replaceQueue = false) => {
    const state = get();
    if (moves.length === 0) return;

    if (replaceQueue) {
      const [first, ...rest] = moves;
      set({
        activeAnimation: first,
        animationQueue: rest,
        isAnimating: true,
      });
      return;
    }

    if (!state.activeAnimation) {
      const [first, ...rest] = moves;
      set({
        activeAnimation: first,
        animationQueue: rest,
        isAnimating: true,
      });
    } else {
      set({
        animationQueue: [...state.animationQueue, ...moves],
      });
    }
  };

  return {
    cubeState: createSolvedCubeState(),
    cubeVersion: 0,
    isCubeSolved: true,
    isCubeValid: true,
    validationErrors: [],

    moveHistory: [],
    redoHistory: [],
    scrambleSequence: [],

    activeAnimation: null,
    animationQueue: [],
    isAnimating: false,

    isScrambling: false,
    scrambleTotalMoves: 0,
    scrambleCompletedMoves: 0,

    solverStatus: 'idle',
    solverStageLabel: 'Idle',
    solverError: null,
    currentSolution: [],
    solutionInitialState: null,
    solutionIndex: 0,
    completedSolutionMoves: [],
    remainingSolutionMoves: [],
    solveStartedAt: null,
    solveElapsedMs: 0,
    lastSolveSummary: null,
    solutionAnalysis: null,
    solveRequestId: null,

    hintMove: null,
    hintCountdown: HINT_INTERVAL_SECONDS,
    hintStatus: 'solved',
    hintError: null,
    hintPreviewPlaying: false,

    cameraResetCounter: 0,
    tutorialOpen: false,

    executeManualMove: (move) => {
      const state = get();
      if (!state.isCubeValid) return;
      if (
        state.isScrambling ||
        state.solverStatus === 'calculating' ||
        state.solverStatus === 'running'
      ) {
        return;
      }

      // Invalidate any stale solution & hint immediately
      cancelActiveHintRequest();
      const shouldResetSolver =
        state.solverStatus === 'paused' ||
        state.solverStatus === 'stopped' ||
        state.solverStatus === 'completed' ||
        state.solverStatus === 'error';

      const queued: ActiveQueuedMove = {
        ...createQueuedMove(move, 'manual'),
        historyOp: 'normal',
      };

      set({
        hintMove: null,
        hintCountdown: HINT_INTERVAL_SECONDS,
        hintPreviewPlaying: false,
        hintError: null,
        ...(shouldResetSolver
          ? {
              solverStatus: 'idle',
              solverStageLabel: 'Idle',
              solverError: null,
              currentSolution: [],
              solutionInitialState: null,
              solutionIndex: 0,
              completedSolutionMoves: [],
              remainingSolutionMoves: [],
              lastSolveSummary: null,
              solutionAnalysis: null,
            }
          : {}),
      });

      enqueueMoves([queued]);
    },

    commitAnimatedMove: (queuedMove) => {
      const state = get();
      if (!state.activeAnimation || state.activeAnimation.id !== queuedMove.id) {
        return;
      }

      const nextCubeState = applyMove(state.cubeState, queuedMove.move);
      const validation = validateCubeState(nextCubeState);
      const solved = validation.valid && isCubeStateSolved(nextCubeState);
      const nextVersion = state.cubeVersion + 1;

      // Update move history
      let nextPast = state.moveHistory;
      let nextFuture = state.redoHistory;

      if (queuedMove.historyOp === 'normal' || queuedMove.historyOp === undefined) {
        const source =
          queuedMove.mode === 'scramble'
            ? 'scramble'
            : queuedMove.mode === 'solver'
              ? 'solver'
              : queuedMove.mode === 'step'
                ? 'step'
                : 'manual';
        const updated = pushHistoryMove(
          { past: state.moveHistory, future: state.redoHistory },
          queuedMove.move,
          source
        );
        nextPast = updated.past;
        nextFuture = updated.future;
      } else if (queuedMove.historyOp === 'undo') {
        const res = popUndoMove({ past: state.moveHistory, future: state.redoHistory });
        nextPast = res.stacks.past;
        nextFuture = res.stacks.future;
      } else if (queuedMove.historyOp === 'redo') {
        const res = popRedoMove({ past: state.moveHistory, future: state.redoHistory });
        nextPast = res.stacks.past;
        nextFuture = res.stacks.future;
      }

      // Record statistics
      const settings = useSettingsStore.getState();
      if (queuedMove.mode === 'manual' && queuedMove.historyOp === 'normal') {
        settings.recordManualMove();
      } else if (queuedMove.mode === 'solver' || queuedMove.mode === 'step') {
        settings.recordSolverMove();
      }

      // Update scramble progress
      let nextIsScrambling = state.isScrambling;
      let nextScrambleCompleted = state.scrambleCompletedMoves;
      if (queuedMove.mode === 'scramble') {
        nextScrambleCompleted += 1;
        if (state.animationQueue.length === 0) {
          nextIsScrambling = false;
        }
      }

      // Update solver progress
      let nextSolverStatus = state.solverStatus;
      let nextSolverError = state.solverError;
      let nextSolutionIndex = state.solutionIndex;
      let nextCompletedSolution = state.completedSolutionMoves;
      let nextRemainingSolution = state.remainingSolutionMoves;
      let nextSolveElapsed = state.solveElapsedMs;
      let nextLastSummary = state.lastSolveSummary;

      if (queuedMove.mode === 'solver' || queuedMove.mode === 'step') {
        if (queuedMove.stepDirection === 'backward') {
          nextSolutionIndex = Math.max(0, state.solutionIndex - 1);
        } else {
          nextSolutionIndex = Math.min(state.currentSolution.length, state.solutionIndex + 1);
        }
        nextCompletedSolution = state.currentSolution.slice(0, nextSolutionIndex);
        nextRemainingSolution = state.currentSolution.slice(nextSolutionIndex);

        if (state.solveStartedAt !== null) {
          nextSolveElapsed = Date.now() - state.solveStartedAt;
        }

        // Check final completion on auto-solve
        if (
          queuedMove.mode === 'solver' &&
          nextSolutionIndex >= state.currentSolution.length &&
          state.animationQueue.length === 0
        ) {
          if (solved) {
            nextSolverStatus = 'completed';
            const durationMs =
              state.solveStartedAt !== null ? Date.now() - state.solveStartedAt : nextSolveElapsed;
            nextSolveElapsed = durationMs;
            nextLastSummary = {
              moveCount: state.currentSolution.length,
              durationMs,
              verified: true,
            };
            settings.recordCompletedSolve(durationMs);
          } else {
            nextSolverStatus = 'error';
            nextSolverError =
              'Post-solve mathematical verification failed: cube is not in the solved state.';
          }
        }
      }

      // Determine next active animation (respect solver pause!)
      let nextActive: ActiveQueuedMove | null = null;
      let nextQueue = state.animationQueue;
      if (
        nextQueue.length > 0 &&
        !(nextSolverStatus === 'paused' || nextSolverStatus === 'stopped')
      ) {
        [nextActive, ...nextQueue] = nextQueue;
      }

      // Hint status update
      let nextHintStatus = state.hintStatus;
      let nextHintMove = state.hintMove;
      let nextHintCountdown = state.hintCountdown;

      if (solved) {
        nextHintStatus = 'solved';
        nextHintMove = null;
        nextHintCountdown = HINT_INTERVAL_SECONDS;
      } else if (nextIsScrambling) {
        nextHintStatus = 'paused';
        nextHintMove = null;
      } else if (nextSolverStatus === 'running' || nextSolverStatus === 'calculating') {
        nextHintStatus = 'paused';
      } else if (queuedMove.mode === 'manual' || queuedMove.mode === 'step' || !nextIsScrambling) {
        nextHintMove = null;
        nextHintCountdown = HINT_INTERVAL_SECONDS;
        nextHintStatus = useSettingsStore.getState().hintsEnabled ? 'countdown' : 'paused';
      }

      set({
        cubeState: nextCubeState,
        cubeVersion: nextVersion,
        isCubeSolved: solved,
        isCubeValid: validation.valid,
        validationErrors: validation.errors,

        moveHistory: nextPast,
        redoHistory: nextFuture,

        activeAnimation: nextActive,
        animationQueue: nextQueue,
        isAnimating: nextActive !== null,

        isScrambling: nextIsScrambling,
        scrambleCompletedMoves: nextScrambleCompleted,

        solverStatus: nextSolverStatus,
        solverError: nextSolverError,
        solutionIndex: nextSolutionIndex,
        completedSolutionMoves: nextCompletedSolution,
        remainingSolutionMoves: nextRemainingSolution,
        solveElapsedMs: nextSolveElapsed,
        lastSolveSummary: nextLastSummary,

        hintStatus: nextHintStatus,
        hintMove: nextHintMove,
        hintCountdown: nextHintCountdown,
      });

      get().syncHintScheduler();

      if (queuedMove.autoFollowHint && !solved && validation.valid) {
        get().requestHintNow();
      }
    },

    undo: () => {
      const state = get();
      if (
        state.isAnimating ||
        state.isScrambling ||
        state.solverStatus === 'calculating' ||
        state.solverStatus === 'running' ||
        state.moveHistory.length === 0
      ) {
        return;
      }

      const lastEntry = state.moveHistory[state.moveHistory.length - 1];
      const inverse = invertMove(lastEntry.move);
      cancelActiveHintRequest();

      set({
        hintMove: null,
        hintCountdown: HINT_INTERVAL_SECONDS,
        hintPreviewPlaying: false,
        solverStatus: 'idle',
        solverError: null,
        currentSolution: [],
        solutionInitialState: null,
        solutionIndex: 0,
        completedSolutionMoves: [],
        remainingSolutionMoves: [],
        lastSolveSummary: null,
        solutionAnalysis: null,
      });

      enqueueMoves([
        {
          ...createQueuedMove(inverse, 'manual'),
          historyOp: 'undo',
        },
      ]);
    },

    redo: () => {
      const state = get();
      if (
        state.isAnimating ||
        state.isScrambling ||
        state.solverStatus === 'calculating' ||
        state.solverStatus === 'running' ||
        state.redoHistory.length === 0
      ) {
        return;
      }

      const nextEntry = state.redoHistory[0];
      cancelActiveHintRequest();

      set({
        hintMove: null,
        hintCountdown: HINT_INTERVAL_SECONDS,
        hintPreviewPlaying: false,
        solverStatus: 'idle',
        solverError: null,
        currentSolution: [],
        solutionInitialState: null,
        solutionIndex: 0,
        completedSolutionMoves: [],
        remainingSolutionMoves: [],
        lastSolveSummary: null,
        solutionAnalysis: null,
      });

      enqueueMoves([
        {
          ...createQueuedMove(nextEntry.move, 'manual'),
          historyOp: 'redo',
        },
      ]);
    },

    resetCube: () => {
      cancelActiveSolveRequest();
      cancelActiveHintRequest();
      getHintScheduler().stop();

      const nextVersion = get().cubeVersion + 1;
      set({
        cubeState: createSolvedCubeState(),
        cubeVersion: nextVersion,
        isCubeSolved: true,
        isCubeValid: true,
        validationErrors: [],
        ...(() => {
          const cleared = clearHistory();
          return { moveHistory: cleared.past, redoHistory: cleared.future };
        })(),
        scrambleSequence: [],
        activeAnimation: null,
        animationQueue: [],
        isAnimating: false,
        isScrambling: false,
        scrambleTotalMoves: 0,
        scrambleCompletedMoves: 0,
        solverStatus: 'idle',
        solverStageLabel: 'Idle',
        solverError: null,
        currentSolution: [],
        solutionInitialState: null,
        solutionIndex: 0,
        completedSolutionMoves: [],
        remainingSolutionMoves: [],
        solveStartedAt: null,
        solveElapsedMs: 0,
        lastSolveSummary: null,
        solutionAnalysis: null,
        solveRequestId: null,
        hintMove: null,
        hintCountdown: HINT_INTERVAL_SECONDS,
        hintStatus: 'solved',
        hintError: null,
        hintPreviewPlaying: false,
      });
    },

    startScramble: (length) => {
      const clampedLength = Math.max(1, Math.min(100, Math.floor(length)));
      cancelActiveSolveRequest();
      cancelActiveHintRequest();
      getHintScheduler().stop();

      const sequence = generateScrambleSequence(clampedLength);
      useSettingsStore.getState().recordScramble();

      const nextVersion = get().cubeVersion + 1;
      const queuedMoves: ActiveQueuedMove[] = sequence.map((mv) => ({
        ...createQueuedMove(mv, 'scramble'),
        historyOp: 'normal',
      }));

      set({
        cubeState: createSolvedCubeState(),
        cubeVersion: nextVersion,
        isCubeSolved: true,
        isCubeValid: true,
        validationErrors: [],
        moveHistory: [],
        redoHistory: [],
        scrambleSequence: sequence,
        isScrambling: true,
        scrambleTotalMoves: sequence.length,
        scrambleCompletedMoves: 0,
        solverStatus: 'idle',
        solverStageLabel: 'Idle',
        solverError: null,
        currentSolution: [],
        solutionInitialState: null,
        solutionIndex: 0,
        completedSolutionMoves: [],
        remainingSolutionMoves: [],
        solveStartedAt: null,
        solveElapsedMs: 0,
        lastSolveSummary: null,
        solutionAnalysis: null,
        solveRequestId: null,
        hintMove: null,
        hintCountdown: HINT_INTERVAL_SECONDS,
        hintStatus: 'paused',
        hintError: null,
        hintPreviewPlaying: false,
      });

      enqueueMoves(queuedMoves, true);
    },

    cancelScramble: () => {
      const state = get();
      if (!state.isScrambling) return;

      // Clear remaining queued scramble moves; keep active move finishing or keep current state cleanly
      set({
        animationQueue: [],
        isScrambling: false,
      });
      if (!state.activeAnimation) {
        get().syncHintScheduler();
      }
    },

    startAutoSolve: async () => {
      const state = get();
      if (state.isScrambling || state.isAnimating) return;

      if (!state.isCubeValid) {
        set({
          solverStatus: 'error',
          solverStageLabel: 'Error',
          solverError: `Invalid cube state: ${state.validationErrors.join('; ')}`,
        });
        return;
      }

      if (state.isCubeSolved) {
        set({
          solverStatus: 'completed',
          solverStageLabel: 'Ready to solve',
          currentSolution: [],
          completedSolutionMoves: [],
          remainingSolutionMoves: [],
          lastSolveSummary: { moveCount: 0, durationMs: 0, verified: true },
        });
        return;
      }

      cancelActiveSolveRequest();
      cancelActiveHintRequest();
      getHintScheduler().pause();

      const targetVersion = state.cubeVersion;
      const snapshotState = cloneCubeState(state.cubeState);
      const historyUpperBound = computeHistoryUpperBound(snapshotState, state.moveHistory);
      const solverStrategy = useSettingsStore.getState().solverStrategy;

      const req = solverWorkerClient.solve({
        state: snapshotState,
        cubeVersion: targetVersion,
        solverOptions: {
          mode: solverStrategy,
          optimalBudgetMs: 500,
          upperBound: historyUpperBound,
        },
        onStatus: (label) => {
          const cur = get();
          if (cur.cubeVersion === targetVersion && cur.solverStatus === 'calculating') {
            set({ solverStageLabel: label });
          }
        },
      });

      activeSolveCancel = req.cancel;

      set({
        solverStatus: 'calculating',
        solverStageLabel: 'Preparing cube',
        solverError: null,
        solveRequestId: req.requestId,
        hintStatus: 'paused',
        hintPreviewPlaying: false,
        lastSolveSummary: null,
      });

      try {
        const response = await req.promise;
        activeSolveCancel = null;

        const latest = get();
        // Discard stale response if cube mutated or user cancelled/changed mode
        if (
          latest.cubeVersion !== response.cubeVersion ||
          latest.solverStatus !== 'calculating' ||
          latest.solveRequestId !== req.requestId
        ) {
          return;
        }

        if (!verifySolution(snapshotState, response.moves)) {
          set({
            solverStatus: 'error',
            solverStageLabel: 'Error',
            solverError: 'Solver produced a solution that failed independent state verification.',
          });
          return;
        }

        if (response.moves.length === 0) {
          set({
            solverStatus: 'completed',
            solverStageLabel: 'Ready to solve',
            currentSolution: [],
            solutionInitialState: snapshotState,
            solutionIndex: 0,
            completedSolutionMoves: [],
            remainingSolutionMoves: [],
            solutionAnalysis: response.analysis,
            lastSolveSummary: { moveCount: 0, durationMs: 0, verified: true },
          });
          return;
        }

        const queuedMoves: ActiveQueuedMove[] = response.moves.map((mv, idx) => ({
          ...createQueuedMove(mv, 'solver', idx),
          historyOp: 'normal',
        }));

        set({
          solverStatus: 'running',
          solverStageLabel: 'Ready to solve',
          solverError: null,
          currentSolution: response.moves,
          solutionInitialState: snapshotState,
          solutionIndex: 0,
          completedSolutionMoves: [],
          remainingSolutionMoves: response.moves,
          solutionAnalysis: response.analysis,
          solveStartedAt: Date.now(),
          solveElapsedMs: 0,
        });

        enqueueMoves(queuedMoves, true);
      } catch (err) {
        activeSolveCancel = null;
        if (err instanceof SolverCancelledError) {
          return;
        }
        const latest = get();
        if (latest.cubeVersion !== targetVersion) return;
        set({
          solverStatus: 'error',
          solverStageLabel: 'Error',
          solverError: err instanceof Error ? err.message : 'Solver failed unexpectedly.',
        });
        get().syncHintScheduler();
      }
    },

    pauseSolver: () => {
      const state = get();
      if (state.solverStatus === 'calculating') {
        cancelActiveSolveRequest();
        set({
          solverStatus: 'stopped',
          solverStageLabel: 'Cancelled',
        });
        get().syncHintScheduler();
        return;
      }
      if (state.solverStatus !== 'running') return;
      set({
        solverStatus: 'paused',
        solveElapsedMs:
          state.solveStartedAt !== null ? Date.now() - state.solveStartedAt : state.solveElapsedMs,
      });
    },

    resumeSolver: () => {
      const state = get();
      if (state.solverStatus !== 'paused') return;
      const remaining = state.currentSolution.slice(state.solutionIndex);
      if (remaining.length === 0) return;

      const queuedMoves: ActiveQueuedMove[] = remaining.map((mv, offset) => ({
        ...createQueuedMove(mv, 'solver', state.solutionIndex + offset),
        historyOp: 'normal',
      }));

      set({
        solverStatus: 'running',
        solveStartedAt: Date.now() - state.solveElapsedMs,
        hintStatus: 'paused',
      });
      getHintScheduler().pause();

      if (!state.activeAnimation) {
        enqueueMoves(queuedMoves, true);
      } else {
        set({ animationQueue: queuedMoves });
      }
    },

    stopSolver: () => {
      const state = get();
      cancelActiveSolveRequest();
      if (
        state.solverStatus !== 'running' &&
        state.solverStatus !== 'paused' &&
        state.solverStatus !== 'calculating'
      ) {
        return;
      }

      set({
        solverStatus: 'stopped',
        solverStageLabel: 'Cancelled',
        animationQueue: [],
        solveElapsedMs:
          state.solveStartedAt !== null ? Date.now() - state.solveStartedAt : state.solveElapsedMs,
      });
      get().syncHintScheduler();
    },

    restartSolver: () => {
      const state = get();
      if (!state.solutionInitialState || state.currentSolution.length === 0) return;
      if (state.isAnimating && state.solverStatus === 'running') {
        // Clear pending queue first
      }
      cancelActiveSolveRequest();
      cancelActiveHintRequest();
      getHintScheduler().pause();

      const restored = cloneCubeState(state.solutionInitialState);
      const nextVersion = state.cubeVersion + 1;
      const queuedMoves: ActiveQueuedMove[] = state.currentSolution.map((mv, idx) => ({
        ...createQueuedMove(mv, 'solver', idx),
        historyOp: 'normal',
      }));

      set({
        cubeState: restored,
        cubeVersion: nextVersion,
        isCubeSolved: isCubeStateSolved(restored),
        isCubeValid: true,
        validationErrors: [],
        activeAnimation: null,
        animationQueue: [],
        isAnimating: false,
        solverStatus: 'running',
        solverError: null,
        solutionIndex: 0,
        completedSolutionMoves: [],
        remainingSolutionMoves: [...state.currentSolution],
        solveStartedAt: Date.now(),
        solveElapsedMs: 0,
        lastSolveSummary: null,
        hintMove: null,
        hintStatus: 'paused',
      });

      enqueueMoves(queuedMoves, true);
    },

    stepForward: () => {
      const state = get();
      if (state.isAnimating) return;
      if (state.solverStatus !== 'paused' && state.solverStatus !== 'stopped') return;
      if (state.solutionIndex >= state.currentSolution.length) return;

      const move = state.currentSolution[state.solutionIndex];
      enqueueMoves([
        {
          ...createQueuedMove(move, 'step', state.solutionIndex),
          historyOp: 'normal',
          stepDirection: 'forward',
        },
      ]);
    },

    stepBackward: () => {
      const state = get();
      if (state.isAnimating) return;
      if (
        state.solverStatus !== 'paused' &&
        state.solverStatus !== 'stopped' &&
        state.solverStatus !== 'completed'
      ) {
        return;
      }
      if (state.solutionIndex <= 0) return;

      const prevMove = state.currentSolution[state.solutionIndex - 1];
      const inverse = invertMove(prevMove);

      set({
        solverStatus: state.solverStatus === 'completed' ? 'paused' : state.solverStatus,
      });

      enqueueMoves([
        {
          ...createQueuedMove(inverse, 'step', state.solutionIndex - 1),
          historyOp: 'normal',
          stepDirection: 'backward',
        },
      ]);
    },

    applyCurrentHint: () => {
      const state = get();
      if (!state.hintMove || !state.isCubeValid) return;
      if (
        state.isAnimating ||
        state.isScrambling ||
        state.solverStatus === 'calculating' ||
        state.solverStatus === 'running'
      ) {
        return;
      }

      const moveToApply = state.hintMove.move;
      cancelActiveHintRequest();

      const queued: ActiveQueuedMove = {
        ...createQueuedMove(moveToApply, 'manual'),
        historyOp: 'normal',
        autoFollowHint: true,
      };

      set({
        hintMove: null,
        hintCountdown: HINT_INTERVAL_SECONDS,
        hintPreviewPlaying: false,
        hintError: null,
      });

      enqueueMoves([queued]);
    },

    requestHintNow: () => {
      const state = get();
      if (
        !state.isCubeValid ||
        state.isCubeSolved ||
        state.isScrambling ||
        state.solverStatus === 'calculating' ||
        state.solverStatus === 'running'
      ) {
        return;
      }

      if (!useSettingsStore.getState().hintsEnabled) {
        return;
      }

      cancelActiveHintRequest();
      const targetVersion = state.cubeVersion;
      const snapshot = cloneCubeState(state.cubeState);
      const historyUpperBound = computeHistoryUpperBound(snapshot, state.moveHistory);
      activeHintRequestVersion = targetVersion;

      set({
        hintStatus: 'calculating',
        hintError: null,
      });

      const req = requestHintForState(snapshot, targetVersion, historyUpperBound);
      activeHintCancel = req.cancel;

      req.promise
        .then((hint) => {
          activeHintCancel = null;
          const latest = get();
          // Strict staleness guard: discard if cube version changed or solver took over
          if (
            latest.cubeVersion !== targetVersion ||
            activeHintRequestVersion !== targetVersion ||
            latest.isCubeSolved ||
            latest.solverStatus === 'running' ||
            latest.solverStatus === 'calculating'
          ) {
            return;
          }

          if (!hint) {
            set({ hintStatus: 'solved', hintMove: null });
            return;
          }

          set({
            hintMove: hint,
            hintStatus: 'available',
            hintError: null,
            hintPreviewPlaying: useSettingsStore.getState().showHintPreviewAnimation,
          });
        })
        .catch((err) => {
          activeHintCancel = null;
          if (err instanceof SolverCancelledError) return;
          const latest = get();
          if (latest.cubeVersion !== targetVersion) return;
          set({
            hintStatus: 'error',
            hintError: err instanceof Error ? err.message : 'Unable to generate hint.',
          });
        });
    },

    syncHintScheduler: () => {
      const state = get();
      const scheduler = getHintScheduler();
      const hintsEnabled = useSettingsStore.getState().hintsEnabled;

      const shouldRun =
        hintsEnabled &&
        state.isCubeValid &&
        !state.isCubeSolved &&
        !state.isScrambling &&
        state.solverStatus !== 'calculating' &&
        state.solverStatus !== 'running';

      if (!shouldRun) {
        if (state.isCubeSolved) {
          scheduler.stop();
          if (state.hintStatus !== 'solved') {
            set({ hintStatus: 'solved', hintMove: null });
          }
        } else {
          scheduler.pause();
          if (state.hintStatus !== 'paused' && state.hintStatus !== 'solved') {
            set({ hintStatus: 'paused' });
          }
        }
        return;
      }

      if (!scheduler.isRunning()) {
        set({
          hintStatus: state.hintMove ? 'available' : 'countdown',
          hintCountdown: HINT_INTERVAL_SECONDS,
        });
        scheduler.start(HINT_INTERVAL_SECONDS);
      } else if (scheduler.isPaused()) {
        set({
          hintStatus: state.hintMove ? 'available' : 'countdown',
        });
        scheduler.resume();
      } else {
        // Already running: reset countdown to 15s when no hint is active after a manual move
        if (!state.hintMove) {
          scheduler.reset(HINT_INTERVAL_SECONDS);
          set({
            hintStatus: 'countdown',
            hintCountdown: HINT_INTERVAL_SECONDS,
          });
        }
      }
    },

    triggerHintPreview: () => set({ hintPreviewPlaying: true }),
    clearHintPreview: () => set({ hintPreviewPlaying: false }),

    disposeTimers: () => {
      cancelActiveHintRequest();
      cancelActiveSolveRequest();
      getHintScheduler().stop();
    },

    resetCamera: () =>
      set((state) => ({ cameraResetCounter: state.cameraResetCounter + 1 })),

    setTutorialOpen: (tutorialOpen) => set({ tutorialOpen }),

    setInvalidCubeStateForTest: (invalidState) => {
      const validation = validateCubeState(invalidState);
      cancelActiveHintRequest();
      cancelActiveSolveRequest();
      getHintScheduler().stop();
      set((state) => ({
        cubeState: invalidState,
        cubeVersion: state.cubeVersion + 1,
        isCubeSolved: false,
        isCubeValid: validation.valid,
        validationErrors: validation.errors,
        hintMove: null,
        hintStatus: validation.valid ? state.hintStatus : 'error',
      }));
    },
  };
});
