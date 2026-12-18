import { create } from 'zustand';
import { HINT_INTERVAL_SECONDS, type Move } from '../utils/constants';
import { animationController } from '../engine/animation/AnimationController';
import { createQueuedMove, type QueuedMove } from '../engine/animation/AnimationQueue';
import { devAssert, logSolveEvent } from '../engine/animation/SolveSessionDebug';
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
import {
  createFrozenSolutionPlan,
  createSolveSessionId,
  isActiveSolverStatus,
  isBusySolverStatus,
  isValidSolverTransition,
  updateSolutionPlanProgress,
  type SolutionPlan,
  type SolverStatus,
} from '../engine/solver/SolutionPlan';
import type { SolutionAnalysis } from '../engine/solver/SolverAdapter';
import {
  SolverCancelledError,
  solverWorkerClient,
  type SolverStageLabel,
} from '../engine/solver/SolverWorker';
import { useSettingsStore } from './settingsStore';

export type { SolutionPlan, SolverStatus };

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

  // Animation queue & single active lock
  activeAnimation: ActiveQueuedMove | null;
  animationQueue: ActiveQueuedMove[];
  isAnimating: boolean;

  // Scramble state
  isScrambling: boolean;
  scrambleTotalMoves: number;
  scrambleCompletedMoves: number;

  // Auto-solver state & frozen immutable solution plan
  solverStatus: SolverStatus;
  solverStageLabel: SolverStageLabel;
  solverError: string | null;
  solutionPlan: SolutionPlan | null;
  activeSolveSessionId: string | null;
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

function assertTransition(from: SolverStatus, to: SolverStatus, sessionId?: string | null) {
  devAssert(
    isValidSolverTransition(from, to),
    `Invalid solver state transition: "${from}" -> "${to}".`,
    {
      sessionId: sessionId ?? undefined,
      fromState: from,
      toState: to,
    }
  );
  if (from !== to) {
    logSolveEvent({
      type: 'state_transition',
      sessionId: sessionId ?? undefined,
      fromState: from,
      toState: to,
    });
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

  /**
   * Starts a single move immediately if no active lock exists, acquiring the authoritative
   * CubeAnimationController lock. Never used to enqueue multiple solver moves at once.
   */
  const startSingleMove = (move: ActiveQueuedMove) => {
    animationController.acquireLock(move);
    logSolveEvent({
      type: 'animation_start',
      sessionId: move.sessionId,
      moveIndex: move.solutionIndex,
      move: move.move,
      moveId: move.id,
    });
    set({
      activeAnimation: move,
      animationQueue: [],
      isAnimating: true,
    });
  };

  const enqueueMoves = (moves: ActiveQueuedMove[], replaceQueue = false) => {
    const state = get();
    if (moves.length === 0) return;

    if (replaceQueue) {
      animationController.forceReset();
      const [first, ...rest] = moves;
      animationController.acquireLock(first);
      logSolveEvent({
        type: 'animation_start',
        sessionId: first.sessionId,
        moveIndex: first.solutionIndex,
        move: first.move,
        moveId: first.id,
      });
      set({
        activeAnimation: first,
        animationQueue: rest,
        isAnimating: true,
      });
      return;
    }

    if (!state.activeAnimation) {
      const [first, ...rest] = moves;
      animationController.acquireLock(first);
      logSolveEvent({
        type: 'animation_start',
        sessionId: first.sessionId,
        moveIndex: first.solutionIndex,
        move: first.move,
        moveId: first.id,
      });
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

  const buildSolverMoveFromPlan = (plan: SolutionPlan, index: number): ActiveQueuedMove => {
    devAssert(
      index >= 0 && index < plan.totalMoves,
      `Queue index ${index} out of range [0, ${plan.totalMoves}).`,
      { sessionId: plan.sessionId, moveIndex: index, solutionLength: plan.totalMoves }
    );
    return {
      ...createQueuedMove(plan.moves[index], 'solver', index, plan.sessionId),
      historyOp: 'normal',
    };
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
    solutionPlan: null,
    activeSolveSessionId: null,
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
      if (state.isScrambling || isBusySolverStatus(state.solverStatus)) {
        return;
      }

      // If paused mid-move, block conflicting manual turns until resumed or stopped
      if (state.solverStatus === 'paused' && state.activeAnimation) {
        return;
      }

      cancelActiveHintRequest();
      const shouldResetSolver =
        state.solverStatus === 'paused' ||
        state.solverStatus === 'stopped' ||
        state.solverStatus === 'completed' ||
        state.solverStatus === 'error';

      if (shouldResetSolver) {
        assertTransition(state.solverStatus, 'idle', state.activeSolveSessionId);
      }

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
              solutionPlan: null,
              activeSolveSessionId: null,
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

      // Reject duplicate move completion strictly
      if (animationController.hasCommitted(queuedMove.id)) {
        devAssert(false, `Duplicate move completion for "${queuedMove.id}" (${queuedMove.move}).`, {
          moveId: queuedMove.id,
          move: queuedMove.move,
          sessionId: queuedMove.sessionId,
          moveIndex: queuedMove.solutionIndex,
        });
        return;
      }

      // Validate active solving session invariants BEFORE mutating mathematical state
      if (queuedMove.mode === 'solver') {
        const plan = state.solutionPlan;
        devAssert(
          plan !== null && queuedMove.sessionId === plan.sessionId,
          `Invalid solver session ID on move commit: "${queuedMove.sessionId}" vs active "${plan?.sessionId}".`,
          {
            moveId: queuedMove.id,
            move: queuedMove.move,
            sessionId: queuedMove.sessionId,
          }
        );

        if (
          !plan ||
          queuedMove.sessionId !== plan.sessionId ||
          (state.solverStatus !== 'running' && state.solverStatus !== 'paused')
        ) {
          animationController.releaseLock(queuedMove.id);
          return;
        }

        devAssert(
          queuedMove.solutionIndex === plan.currentIndex &&
            queuedMove.solutionIndex >= 0 &&
            queuedMove.solutionIndex < plan.totalMoves,
          `Solver move index mismatch or out of range: move.solutionIndex=${queuedMove.solutionIndex}, plan.currentIndex=${plan.currentIndex}, total=${plan.totalMoves}.`,
          {
            sessionId: plan.sessionId,
            moveIndex: queuedMove.solutionIndex,
            move: queuedMove.move,
            solutionLength: plan.totalMoves,
          }
        );

        devAssert(
          queuedMove.move === plan.moves[plan.currentIndex],
          `Solver move mismatch at index ${plan.currentIndex}: executed "${queuedMove.move}", expected "${plan.moves[plan.currentIndex]}".`,
          {
            sessionId: plan.sessionId,
            moveIndex: plan.currentIndex,
            move: queuedMove.move,
          }
        );
      }

      if (queuedMove.mode === 'step') {
        const plan = state.solutionPlan;
        devAssert(
          plan !== null && queuedMove.sessionId === plan.sessionId,
          `Step move references invalid or stale session "${queuedMove.sessionId}".`,
          { moveId: queuedMove.id, move: queuedMove.move, sessionId: queuedMove.sessionId }
        );
        if (!plan || queuedMove.sessionId !== plan.sessionId) {
          animationController.releaseLock(queuedMove.id);
          return;
        }
      }

      // Acquire idempotent commit mark and release animation lock
      const committedFirstTime = animationController.markCommittedOnce(
        queuedMove.id,
        queuedMove.move,
        queuedMove.sessionId,
        queuedMove.solutionIndex
      );
      if (!committedFirstTime) return;

      logSolveEvent({
        type: 'animation_complete',
        sessionId: queuedMove.sessionId,
        moveIndex: queuedMove.solutionIndex,
        move: queuedMove.move,
        moveId: queuedMove.id,
      });

      const nextCubeState = applyMove(state.cubeState, queuedMove.move);
      const validation = validateCubeState(nextCubeState);
      const solved = validation.valid && isCubeStateSolved(nextCubeState);
      const nextVersion = state.cubeVersion + 1;

      logSolveEvent({
        type: 'move_committed',
        sessionId: queuedMove.sessionId,
        cubeVersion: nextVersion,
        moveIndex: queuedMove.solutionIndex,
        move: queuedMove.move,
        moveId: queuedMove.id,
      });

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

      // Update frozen solutionPlan progress WITHOUT ever mutating moves
      let nextSolverStatus = state.solverStatus;
      let nextSolverError = state.solverError;
      let nextPlan = state.solutionPlan;
      let nextSolutionIndex = state.solutionIndex;
      let nextCompletedSolution = state.completedSolutionMoves;
      let nextRemainingSolution = state.remainingSolutionMoves;
      let nextSolveElapsed = state.solveElapsedMs;
      let nextLastSummary = state.lastSolveSummary;

      let nextActive: ActiveQueuedMove | null = null;
      let nextQueue = state.animationQueue;

      if ((queuedMove.mode === 'solver' || queuedMove.mode === 'step') && state.solutionPlan) {
        const plan = state.solutionPlan;
        if (queuedMove.stepDirection === 'backward') {
          nextSolutionIndex = Math.max(0, plan.currentIndex - 1);
        } else {
          nextSolutionIndex = Math.min(plan.totalMoves, plan.currentIndex + 1);
        }

        nextPlan = updateSolutionPlanProgress(plan, { currentIndex: nextSolutionIndex });
        nextCompletedSolution = [...plan.moves.slice(0, nextSolutionIndex)];
        nextRemainingSolution = [...plan.moves.slice(nextSolutionIndex)];

        if (state.solveStartedAt !== null) {
          nextSolveElapsed = Date.now() - state.solveStartedAt;
        }

        if (
          queuedMove.mode === 'solver' ||
          (queuedMove.mode === 'step' && queuedMove.stepDirection !== 'backward')
        ) {
          if (nextSolutionIndex >= plan.totalMoves) {
            if (solved && validation.valid) {
              assertTransition(state.solverStatus, 'completed', plan.sessionId);
              nextSolverStatus = 'completed';
              nextPlan = updateSolutionPlanProgress(nextPlan, { status: 'completed' });
              const durationMs =
                state.solveStartedAt !== null ? Date.now() - state.solveStartedAt : nextSolveElapsed;
              nextSolveElapsed = durationMs;
              nextLastSummary = {
                moveCount: plan.totalMoves,
                durationMs,
                verified: true,
              };
              if (queuedMove.mode === 'solver') {
                settings.recordCompletedSolve(durationMs);
              }
              logSolveEvent({
                type: 'session_complete',
                sessionId: plan.sessionId,
                cubeVersion: nextVersion,
                solutionLength: plan.totalMoves,
                detail: `Verified solved in ${plan.totalMoves} moves (${durationMs}ms).`,
              });
            } else {
              assertTransition(state.solverStatus, 'error', plan.sessionId);
              nextSolverStatus = 'error';
              nextPlan = updateSolutionPlanProgress(nextPlan, { status: 'error' });
              nextSolverError =
                'Post-solve mathematical verification failed: cube is not in the solved state.';
              logSolveEvent({
                type: 'session_error',
                sessionId: plan.sessionId,
                cubeVersion: nextVersion,
                detail: nextSolverError,
              });
            }
          } else if (queuedMove.mode === 'solver' && state.solverStatus === 'running') {
            // Strictly dispatch ONLY the single next move from the frozen solutionPlan
            nextActive = buildSolverMoveFromPlan(nextPlan, nextSolutionIndex);
            nextQueue = [];
          }
        }
      } else {
        // Non-solver queue progression (manual / scramble)
        if (nextQueue.length > 0 && !isActiveSolverStatus(nextSolverStatus)) {
          [nextActive, ...nextQueue] = nextQueue;
        }
      }

      if (nextActive) {
        animationController.acquireLock(nextActive);
        logSolveEvent({
          type: 'animation_start',
          sessionId: nextActive.sessionId,
          moveIndex: nextActive.solutionIndex,
          move: nextActive.move,
          moveId: nextActive.id,
        });
      }

      // Hint status update (strictly isolated from active solver sessions!)
      let nextHintStatus = state.hintStatus;
      let nextHintMove = state.hintMove;
      let nextHintCountdown = state.hintCountdown;

      if (solved) {
        nextHintStatus = 'solved';
        nextHintMove = null;
        nextHintCountdown = HINT_INTERVAL_SECONDS;
      } else if (nextIsScrambling || isActiveSolverStatus(nextSolverStatus)) {
        nextHintStatus = 'paused';
        if (nextIsScrambling) {
          nextHintMove = null;
        }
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
        solutionPlan: nextPlan,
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

      if (
        queuedMove.autoFollowHint &&
        !solved &&
        validation.valid &&
        !isActiveSolverStatus(nextSolverStatus)
      ) {
        get().requestHintNow();
      }
    },

    undo: () => {
      const state = get();
      if (
        state.isAnimating ||
        state.isScrambling ||
        isBusySolverStatus(state.solverStatus) ||
        state.moveHistory.length === 0
      ) {
        return;
      }

      const lastEntry = state.moveHistory[state.moveHistory.length - 1];
      const inverse = invertMove(lastEntry.move);
      cancelActiveHintRequest();
      if (state.solverStatus !== 'idle') {
        assertTransition(state.solverStatus, 'idle', state.activeSolveSessionId);
      }

      set({
        hintMove: null,
        hintCountdown: HINT_INTERVAL_SECONDS,
        hintPreviewPlaying: false,
        solverStatus: 'idle',
        solverStageLabel: 'Idle',
        solverError: null,
        solutionPlan: null,
        activeSolveSessionId: null,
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
        isBusySolverStatus(state.solverStatus) ||
        state.redoHistory.length === 0
      ) {
        return;
      }

      const nextEntry = state.redoHistory[0];
      cancelActiveHintRequest();
      if (state.solverStatus !== 'idle') {
        assertTransition(state.solverStatus, 'idle', state.activeSolveSessionId);
      }

      set({
        hintMove: null,
        hintCountdown: HINT_INTERVAL_SECONDS,
        hintPreviewPlaying: false,
        solverStatus: 'idle',
        solverStageLabel: 'Idle',
        solverError: null,
        solutionPlan: null,
        activeSolveSessionId: null,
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
      animationController.forceReset();

      const prev = get();
      if (prev.solverStatus !== 'idle') {
        assertTransition(prev.solverStatus, 'idle', prev.activeSolveSessionId);
      }

      const nextVersion = prev.cubeVersion + 1;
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
        solutionPlan: null,
        activeSolveSessionId: null,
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
      animationController.forceReset();

      const prev = get();
      if (prev.solverStatus !== 'idle') {
        assertTransition(prev.solverStatus, 'idle', prev.activeSolveSessionId);
      }

      const sequence = generateScrambleSequence(clampedLength);
      useSettingsStore.getState().recordScramble();

      const nextVersion = prev.cubeVersion + 1;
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
        solutionPlan: null,
        activeSolveSessionId: null,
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
      // Reject duplicate/concurrent Auto Solve calls strictly without corrupting active session
      if (
        state.isScrambling ||
        state.isAnimating ||
        state.activeAnimation !== null ||
        isActiveSolverStatus(state.solverStatus)
      ) {
        return;
      }

      if (!state.isCubeValid) {
        assertTransition(state.solverStatus, 'error', null);
        set({
          solverStatus: 'error',
          solverStageLabel: 'Error',
          solverError: `Invalid cube state: ${state.validationErrors.join('; ')}`,
        });
        return;
      }

      if (state.isCubeSolved) {
        assertTransition(state.solverStatus, 'completed', null);
        set({
          solverStatus: 'completed',
          solverStageLabel: 'Ready to solve',
          solutionPlan: null,
          activeSolveSessionId: null,
          currentSolution: [],
          completedSolutionMoves: [],
          remainingSolutionMoves: [],
          lastSolveSummary: { moveCount: 0, durationMs: 0, verified: true },
        });
        return;
      }

      // Isolate solver session completely from Hint Engine
      cancelActiveSolveRequest();
      cancelActiveHintRequest();
      getHintScheduler().pause();

      const sessionId = createSolveSessionId();
      const targetVersion = state.cubeVersion;
      const snapshotState = cloneCubeState(state.cubeState);
      const historyUpperBound = computeHistoryUpperBound(snapshotState, state.moveHistory);
      const solverStrategy = useSettingsStore.getState().solverStrategy;

      assertTransition(state.solverStatus, 'calculating', sessionId);
      logSolveEvent({
        type: 'session_start',
        sessionId,
        cubeVersion: targetVersion,
      });

      const req = solverWorkerClient.solve({
        state: snapshotState,
        cubeVersion: targetVersion,
        purpose: 'autosolve',
        sessionId,
        solverOptions: {
          mode: solverStrategy,
          optimalBudgetMs: 500,
          upperBound: historyUpperBound,
        },
        onStatus: (label) => {
          const cur = get();
          if (
            cur.activeSolveSessionId === sessionId &&
            cur.cubeVersion === targetVersion &&
            cur.solverStatus === 'calculating'
          ) {
            set({ solverStageLabel: label });
          }
        },
      });

      logSolveEvent({
        type: 'solver_invoked',
        sessionId,
        cubeVersion: targetVersion,
        solverInvocationCount: solverWorkerClient.getInvocationStats().bySession[sessionId] ?? 1,
      });

      activeSolveCancel = req.cancel;

      set({
        solverStatus: 'calculating',
        solverStageLabel: 'Preparing cube',
        solverError: null,
        activeSolveSessionId: sessionId,
        solutionPlan: null,
        currentSolution: [],
        solutionInitialState: null,
        solutionIndex: 0,
        completedSolutionMoves: [],
        remainingSolutionMoves: [],
        solveRequestId: req.requestId,
        hintStatus: 'paused',
        hintPreviewPlaying: false,
        lastSolveSummary: null,
      });

      try {
        const response = await req.promise;
        activeSolveCancel = null;

        const latest = get();
        // Discard stale response if cube mutated, session changed, or cancelled
        if (
          latest.activeSolveSessionId !== sessionId ||
          latest.cubeVersion !== response.cubeVersion ||
          latest.solverStatus !== 'calculating' ||
          latest.solveRequestId !== req.requestId
        ) {
          return;
        }

        // STEP 3: Explicit VERIFYING state
        assertTransition('calculating', 'verifying', sessionId);
        set({
          solverStatus: 'verifying',
          solverStageLabel: 'Verifying solution',
        });

        logSolveEvent({
          type: 'solution_calculated',
          sessionId,
          cubeVersion: targetVersion,
          solutionLength: response.moves.length,
          solutionSequence: response.moves,
          solverInvocationCount: solverWorkerClient.getInvocationStats().bySession[sessionId] ?? 1,
        });

        const verified = verifySolution(snapshotState, response.moves);
        logSolveEvent({
          type: 'solution_verified',
          sessionId,
          cubeVersion: targetVersion,
          solutionLength: response.moves.length,
          detail: verified ? 'verified' : 'failed',
        });

        if (!verified) {
          assertTransition('verifying', 'error', sessionId);
          set({
            solverStatus: 'error',
            solverStageLabel: 'Error',
            solverError: 'Solver produced a solution that failed independent state verification.',
          });
          logSolveEvent({
            type: 'session_error',
            sessionId,
            cubeVersion: targetVersion,
            detail: 'Independent solution verification failed.',
          });
          return;
        }

        // Verify once more that session was not aborted during synchronous check
        const preFreeze = get();
        if (
          preFreeze.activeSolveSessionId !== sessionId ||
          preFreeze.cubeVersion !== targetVersion ||
          preFreeze.solverStatus !== 'verifying'
        ) {
          return;
        }

        // STEP 4: Freeze the immutable solutionPlan in READY state
        const invocationCount = solverWorkerClient.getInvocationStats().bySession[sessionId] ?? 1;
        devAssert(
          invocationCount === 1,
          `Expected exactly 1 solver invocation for session "${sessionId}", got ${invocationCount}.`,
          { sessionId, solverInvocationCount: invocationCount }
        );

        const frozenPlan = createFrozenSolutionPlan({
          sessionId,
          initialState: snapshotState,
          initialVersion: targetVersion,
          moves: response.moves,
          status: 'ready',
          solverInvocationCount: invocationCount,
          analysis: response.analysis,
        });

        assertTransition('verifying', 'ready', sessionId);

        if (frozenPlan.totalMoves === 0) {
          assertTransition('ready', 'completed', sessionId);
          const completedPlan = updateSolutionPlanProgress(frozenPlan, { status: 'completed' });
          set({
            solverStatus: 'completed',
            solverStageLabel: 'Ready to solve',
            solutionPlan: completedPlan,
            currentSolution: [],
            solutionInitialState: completedPlan.initialState,
            solutionIndex: 0,
            completedSolutionMoves: [],
            remainingSolutionMoves: [],
            solutionAnalysis: response.analysis,
            lastSolveSummary: { moveCount: 0, durationMs: 0, verified: true },
          });
          return;
        }

        // STEP 5: Transition READY -> RUNNING and start ONLY move index 0 from frozenPlan
        assertTransition('ready', 'running', sessionId);
        const runningPlan = updateSolutionPlanProgress(frozenPlan, { status: 'running' });
        const firstMove = buildSolverMoveFromPlan(runningPlan, 0);

        set({
          solverStatus: 'running',
          solverStageLabel: 'Ready to solve',
          solverError: null,
          solutionPlan: runningPlan,
          currentSolution: [...runningPlan.moves],
          solutionInitialState: runningPlan.initialState,
          solutionIndex: 0,
          completedSolutionMoves: [],
          remainingSolutionMoves: [...runningPlan.moves],
          solutionAnalysis: response.analysis,
          solveStartedAt: Date.now(),
          solveElapsedMs: 0,
        });

        startSingleMove(firstMove);
      } catch (err) {
        activeSolveCancel = null;
        if (err instanceof SolverCancelledError) {
          return;
        }
        const latest = get();
        if (latest.activeSolveSessionId !== sessionId || latest.cubeVersion !== targetVersion) {
          return;
        }
        assertTransition(latest.solverStatus, 'error', sessionId);
        set({
          solverStatus: 'error',
          solverStageLabel: 'Error',
          solverError: err instanceof Error ? err.message : 'Solver failed unexpectedly.',
        });
        logSolveEvent({
          type: 'session_error',
          sessionId,
          cubeVersion: targetVersion,
          detail: err instanceof Error ? err.message : 'Solver error',
        });
        get().syncHintScheduler();
      }
    },

    pauseSolver: () => {
      const state = get();
      if (state.solverStatus === 'calculating' || state.solverStatus === 'verifying') {
        cancelActiveSolveRequest();
        assertTransition(state.solverStatus, 'stopped', state.activeSolveSessionId);
        set({
          solverStatus: 'stopped',
          solverStageLabel: 'Cancelled',
        });
        get().syncHintScheduler();
        return;
      }

      if (state.solverStatus !== 'running' && state.solverStatus !== 'ready') return;

      assertTransition(state.solverStatus, 'paused', state.activeSolveSessionId);
      const nextPlan = state.solutionPlan
        ? updateSolutionPlanProgress(state.solutionPlan, { status: 'paused' })
        : null;

      set({
        solverStatus: 'paused',
        solutionPlan: nextPlan,
        solveElapsedMs:
          state.solveStartedAt !== null ? Date.now() - state.solveStartedAt : state.solveElapsedMs,
      });
    },

    resumeSolver: () => {
      const state = get();
      const plan = state.solutionPlan;
      if (state.solverStatus !== 'paused' || !plan) return;
      if (plan.currentIndex >= plan.totalMoves) return;

      assertTransition('paused', 'running', plan.sessionId);
      const runningPlan = updateSolutionPlanProgress(plan, { status: 'running' });

      set({
        solverStatus: 'running',
        solutionPlan: runningPlan,
        solveStartedAt: Date.now() - state.solveElapsedMs,
        hintStatus: 'paused',
      });
      getHintScheduler().pause();

      if (state.activeAnimation) {
        // Paused mid-move: resume the exact in-flight MoveAnimation without duplicating or enqueuing!
        devAssert(
          state.activeAnimation.mode === 'solver' &&
            state.activeAnimation.sessionId === runningPlan.sessionId &&
            state.activeAnimation.solutionIndex === runningPlan.currentIndex,
          `Active animation mismatch on resume: expected index ${runningPlan.currentIndex}, got ${state.activeAnimation.solutionIndex}.`,
          {
            sessionId: runningPlan.sessionId,
            moveIndex: runningPlan.currentIndex,
            moveId: state.activeAnimation.id,
          }
        );
        return;
      }

      // No move currently in flight -> dispatch ONLY the single next move from frozenPlan
      const nextMove = buildSolverMoveFromPlan(runningPlan, runningPlan.currentIndex);
      startSingleMove(nextMove);
    },

    stopSolver: () => {
      const state = get();
      cancelActiveSolveRequest();
      if (!isActiveSolverStatus(state.solverStatus)) {
        return;
      }

      assertTransition(state.solverStatus, 'stopped', state.activeSolveSessionId);
      animationController.forceReset();

      const stoppedPlan = state.solutionPlan
        ? updateSolutionPlanProgress(state.solutionPlan, { status: 'stopped' })
        : null;

      set({
        solverStatus: 'stopped',
        solverStageLabel: 'Cancelled',
        solutionPlan: stoppedPlan,
        activeAnimation: null,
        animationQueue: [],
        isAnimating: false,
        solveElapsedMs:
          state.solveStartedAt !== null ? Date.now() - state.solveStartedAt : state.solveElapsedMs,
      });
      get().syncHintScheduler();
    },

    restartSolver: () => {
      const state = get();
      const plan = state.solutionPlan;
      if (!plan || plan.totalMoves === 0) return;
      if (state.solverStatus === 'calculating' || state.solverStatus === 'verifying') return;

      cancelActiveSolveRequest();
      cancelActiveHintRequest();
      getHintScheduler().pause();
      animationController.forceReset();

      assertTransition(state.solverStatus, 'ready', plan.sessionId);
      assertTransition('ready', 'running', plan.sessionId);

      // Reuse EXACT frozen solutionPlan without recalculating!
      const restartedPlan = updateSolutionPlanProgress(plan, {
        currentIndex: 0,
        status: 'running',
      });
      const restored = cloneCubeState(restartedPlan.initialState);
      const nextVersion = state.cubeVersion + 1;
      const firstMove = buildSolverMoveFromPlan(restartedPlan, 0);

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
        solutionPlan: restartedPlan,
        solutionIndex: 0,
        completedSolutionMoves: [],
        remainingSolutionMoves: [...restartedPlan.moves],
        solveStartedAt: Date.now(),
        solveElapsedMs: 0,
        lastSolveSummary: null,
        hintMove: null,
        hintStatus: 'paused',
      });

      startSingleMove(firstMove);
    },

    stepForward: () => {
      const state = get();
      const plan = state.solutionPlan;
      if (state.isAnimating || state.activeAnimation !== null || !plan) return;
      if (state.solverStatus !== 'paused' && state.solverStatus !== 'stopped') return;
      if (plan.currentIndex >= plan.totalMoves) return;

      const move = plan.moves[plan.currentIndex];
      startSingleMove({
        ...createQueuedMove(move, 'step', plan.currentIndex, plan.sessionId),
        historyOp: 'normal',
        stepDirection: 'forward',
      });
    },

    stepBackward: () => {
      const state = get();
      const plan = state.solutionPlan;
      if (state.isAnimating || state.activeAnimation !== null || !plan) return;
      if (
        state.solverStatus !== 'paused' &&
        state.solverStatus !== 'stopped' &&
        state.solverStatus !== 'completed'
      ) {
        return;
      }
      if (plan.currentIndex <= 0) return;

      const targetIndex = plan.currentIndex - 1;
      const prevMove = plan.moves[targetIndex];
      const inverse = invertMove(prevMove);

      const nextStatus: SolverStatus =
        state.solverStatus === 'completed' ? 'paused' : state.solverStatus;
      if (state.solverStatus === 'completed') {
        assertTransition('completed', 'paused', plan.sessionId);
      }

      set({
        solverStatus: nextStatus,
        solutionPlan: updateSolutionPlanProgress(plan, { status: nextStatus }),
      });

      startSingleMove({
        ...createQueuedMove(inverse, 'step', targetIndex, plan.sessionId),
        historyOp: 'normal',
        stepDirection: 'backward',
      });
    },

    applyCurrentHint: () => {
      const state = get();
      if (!state.hintMove || !state.isCubeValid) return;
      if (state.isAnimating || state.isScrambling || isActiveSolverStatus(state.solverStatus)) {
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
        isActiveSolverStatus(state.solverStatus)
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
          // Strict staleness guard: discard if cube version changed or solver session active
          if (
            latest.cubeVersion !== targetVersion ||
            activeHintRequestVersion !== targetVersion ||
            latest.isCubeSolved ||
            isActiveSolverStatus(latest.solverStatus)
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
        !isActiveSolverStatus(state.solverStatus);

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
      animationController.forceReset();
    },

    resetCamera: () =>
      set((state) => ({ cameraResetCounter: state.cameraResetCounter + 1 })),

    setTutorialOpen: (tutorialOpen) => set({ tutorialOpen }),

    setInvalidCubeStateForTest: (invalidState) => {
      const validation = validateCubeState(invalidState);
      cancelActiveHintRequest();
      cancelActiveSolveRequest();
      getHintScheduler().stop();
      animationController.forceReset();
      set((state) => ({
        cubeState: invalidState,
        cubeVersion: state.cubeVersion + 1,
        isCubeSolved: false,
        isCubeValid: validation.valid,
        validationErrors: validation.errors,
        activeAnimation: null,
        animationQueue: [],
        isAnimating: false,
        solverStatus: 'idle',
        solutionPlan: null,
        activeSolveSessionId: null,
        hintMove: null,
        hintStatus: validation.valid ? state.hintStatus : 'error',
      }));
    },
  };
});
