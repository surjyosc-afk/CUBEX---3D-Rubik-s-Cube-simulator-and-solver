import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { animationController } from '../engine/animation/AnimationController';
import { clearSolveDebugEvents, getSolveDebugEvents } from '../engine/animation/SolveSessionDebug';
import { applyMoves } from '../engine/cube/CubeMoves';
import { invertSequence, parseMoveSequence } from '../engine/cube/CubeNotation';
import { cubeStateToFaceGrids } from '../engine/cube/CubeSerializer';
import {
  areCubeStatesEqual,
  createSolvedCubeState,
  isCubeStateSolved,
} from '../engine/cube/CubeState';
import { validateCubeState } from '../engine/cube/CubeValidator';
import { solverWorkerClient } from '../engine/solver/SolverWorker';
import { useCubeStore } from '../store/cubeStore';
import { useSettingsStore } from '../store/settingsStore';
import type { Move } from '../utils/constants';

function applyManualSequence(moves: readonly Move[]) {
  for (const mv of moves) {
    useCubeStore.getState().executeManualMove(mv);
    const active = useCubeStore.getState().activeAnimation;
    if (active) {
      useCubeStore.getState().commitAnimatedMove(active);
    }
  }
}

describe('CUBEX Auto-Solver Stability, Single-Run Solution Lock, & Sequential Animation Tests', () => {
  beforeEach(() => {
    useCubeStore.getState().resetCube();
    useSettingsStore.getState().setSpeed(1);
    useSettingsStore.getState().setSolverStrategy('hybrid');
    useSettingsStore.getState().setHintsEnabled(true);
    solverWorkerClient.resetInvocationStats();
    animationController.forceReset();
    clearSolveDebugEvents();
  });

  afterEach(() => {
    useCubeStore.getState().disposeTimers();
    vi.useRealTimers();
  });

  it('Test A: executes every move cleanly once with sequential index progression and duplicate protection', async () => {
    // Scramble using the exact inverse of "R U R' U' F2 D L' B" (so known short solution exists)
    const targetSolution = parseMoveSequence("R U R' U' F2 D L' B");
    const scramble = invertSequence(targetSolution);
    applyManualSequence(scramble);
    expect(useCubeStore.getState().isCubeSolved).toBe(false);

    await useCubeStore.getState().startAutoSolve();
    const afterStart = useCubeStore.getState();
    const plan = afterStart.solutionPlan!;
    expect(afterStart.solverStatus).toBe('running');
    expect(plan).not.toBeNull();
    expect(plan.totalMoves).toBeLessThanOrEqual(targetSolution.length);

    const executedMoves: Move[] = [];
    const seenIds = new Set<string>();
    const seenIndices: number[] = [];

    // Try committing active move 0; ensure a duplicate callback for the same move throws dev assertion
    // and leaves cubeState / solutionIndex intact.
    const firstAnim = useCubeStore.getState().activeAnimation!;
    expect(firstAnim.solutionIndex).toBe(0);
    seenIds.add(firstAnim.id);
    seenIndices.push(firstAnim.solutionIndex!);
    executedMoves.push(firstAnim.move);
    useCubeStore.getState().commitAnimatedMove(firstAnim);

    const stateAfterFirst = useCubeStore.getState();
    const versionAfterFirst = stateAfterFirst.cubeVersion;
    expect(stateAfterFirst.solutionIndex).toBe(1);

    // Calling commitAnimatedMove again with stale `firstAnim` must NOT re-apply the move
    useCubeStore.getState().commitAnimatedMove(firstAnim);
    expect(useCubeStore.getState().cubeVersion).toBe(versionAfterFirst);
    expect(useCubeStore.getState().solutionIndex).toBe(1);

    // Direct controller completion guard throws dev assertion on duplicate moveId commit
    expect(() => animationController.markCommittedOnce(firstAnim.id, firstAnim.move)).toThrow(
      /Duplicate move completion prevented/
    );

    // Continue executing remaining moves strictly once each
    while (useCubeStore.getState().activeAnimation) {
      const cur = useCubeStore.getState().activeAnimation!;
      expect(seenIds.has(cur.id)).toBe(false);
      seenIds.add(cur.id);
      seenIndices.push(cur.solutionIndex!);
      executedMoves.push(cur.move);
      useCubeStore.getState().commitAnimatedMove(cur);
    }

    const finalState = useCubeStore.getState();
    expect(executedMoves).toEqual([...plan.moves]);
    expect(seenIndices).toEqual(Array.from({ length: plan.totalMoves }, (_, i) => i));
    expect(finalState.solverStatus).toBe('completed');
    expect(finalState.isCubeSolved).toBe(true);
    expect(finalState.activeAnimation).toBeNull();
    expect(animationController.isLocked()).toBe(false);
  });

  it('Test B: executes a long scramble and full solution without skipped, repeated, or stuck moves', async () => {
    // Use Fast Kociemba on a deep 25-move scramble so the returned sequence is multi-turn (~18-22 moves),
    // and also test a 30+ move sequential scramble execution beforehand
    useSettingsStore.getState().setSolverStrategy('fast');
    useCubeStore.getState().startScramble(30);
    expect(useCubeStore.getState().scrambleSequence).toHaveLength(30);

    let scrambleCount = 0;
    while (useCubeStore.getState().activeAnimation) {
      useCubeStore.getState().commitAnimatedMove(useCubeStore.getState().activeAnimation!);
      scrambleCount += 1;
    }
    expect(scrambleCount).toBe(30);
    expect(useCubeStore.getState().isScrambling).toBe(false);

    await useCubeStore.getState().startAutoSolve();
    const plan = useCubeStore.getState().solutionPlan!;
    expect(plan.totalMoves).toBeGreaterThan(0);

    const committedIndices: number[] = [];
    let guardSteps = 0;
    while (useCubeStore.getState().activeAnimation && guardSteps < 100) {
      const anim = useCubeStore.getState().activeAnimation!;
      expect(animationController.isLocked()).toBe(true);
      expect(animationController.getActiveLock()?.moveId).toBe(anim.id);
      committedIndices.push(anim.solutionIndex!);
      useCubeStore.getState().commitAnimatedMove(anim);
      guardSteps += 1;
    }

    expect(guardSteps).toBe(plan.totalMoves);
    expect(committedIndices).toEqual(Array.from({ length: plan.totalMoves }, (_, i) => i));
    expect(useCubeStore.getState().solverStatus).toBe('completed');
    expect(useCubeStore.getState().isCubeSolved).toBe(true);
    expect(animationController.isLocked()).toBe(false);
    expect(getSolveDebugEvents().filter((e) => e.type === 'invariant_violation')).toHaveLength(0);
  });

  it('Test C: invokes the solver exactly once per Auto Solve session regardless of animation updates or hint timers', async () => {
    vi.useFakeTimers();
    applyManualSequence(['R', 'U', "F'", 'L2']);

    solverWorkerClient.resetInvocationStats();
    await useCubeStore.getState().startAutoSolve();

    const sessionId = useCubeStore.getState().activeSolveSessionId!;
    expect(sessionId).toBeTruthy();
    expect(solverWorkerClient.getInvocationStats().autosolve).toBe(1);
    expect(solverWorkerClient.getInvocationStats().bySession[sessionId]).toBe(1);

    // Step through every move and advance timers past 15s hint window during solving
    while (useCubeStore.getState().activeAnimation) {
      vi.advanceTimersByTime(15_000);
      useCubeStore.getState().commitAnimatedMove(useCubeStore.getState().activeAnimation!);
    }

    const stats = solverWorkerClient.getInvocationStats();
    expect(stats.autosolve).toBe(1);
    expect(stats.hint).toBe(0);
    expect(stats.total).toBe(1);
    expect(stats.bySession[sessionId]).toBe(1);
    expect(useCubeStore.getState().solverStatus).toBe('completed');
  });

  it('Test D: keeps SolutionPlan moves frozen and immutable while advancing currentIndex sequentially', async () => {
    applyManualSequence(['R', 'U', 'F', 'D']);
    await useCubeStore.getState().startAutoSolve();

    const initialPlan = useCubeStore.getState().solutionPlan!;
    const originalMovesSnapshot = [...initialPlan.moves];
    const originalTotal = initialPlan.totalMoves;

    expect(Object.isFrozen(initialPlan)).toBe(true);
    expect(Object.isFrozen(initialPlan.moves)).toBe(true);

    for (let i = 0; i < originalTotal; i++) {
      const stateBefore = useCubeStore.getState();
      expect(stateBefore.solutionPlan?.currentIndex).toBe(i);
      expect(stateBefore.solutionPlan?.totalMoves).toBe(originalTotal);
      expect([...stateBefore.solutionPlan!.moves]).toEqual(originalMovesSnapshot);
      expect(stateBefore.activeAnimation?.move).toBe(originalMovesSnapshot[i]);

      stateBefore.commitAnimatedMove(stateBefore.activeAnimation!);
    }

    expect(useCubeStore.getState().solutionIndex).toBe(originalTotal);
    expect([...useCubeStore.getState().solutionPlan!.moves]).toEqual(originalMovesSnapshot);
  });

  it('Test E: pause and resume mid-move never duplicates moves or recalculates solution', async () => {
    applyManualSequence(['R', 'U', "F'"]);
    solverWorkerClient.resetInvocationStats();

    await useCubeStore.getState().startAutoSolve();
    const move0 = useCubeStore.getState().activeAnimation!;
    expect(move0.solutionIndex).toBe(0);

    // Pause while move 0 is still active (mid-animation freeze case)
    useCubeStore.getState().pauseSolver();
    expect(useCubeStore.getState().solverStatus).toBe('paused');
    expect(useCubeStore.getState().activeAnimation?.id).toBe(move0.id);

    // Resume BEFORE move 0 finished -> MUST keep the exact same move0 without duplicating it in queue!
    useCubeStore.getState().resumeSolver();
    expect(useCubeStore.getState().solverStatus).toBe('running');
    expect(useCubeStore.getState().activeAnimation?.id).toBe(move0.id);
    expect(useCubeStore.getState().animationQueue).toHaveLength(0);

    while (useCubeStore.getState().activeAnimation) {
      useCubeStore.getState().commitAnimatedMove(useCubeStore.getState().activeAnimation!);
    }

    expect(solverWorkerClient.getInvocationStats().autosolve).toBe(1);
    expect(useCubeStore.getState().solverStatus).toBe('completed');
    expect(useCubeStore.getState().isCubeSolved).toBe(true);
  });

  it('Test F: stop preserves intermediate state and restart replays exact frozen solution without recalculating', async () => {
    applyManualSequence(['R', 'U', 'F', 'L']);
    const scrambledSnapshot = useCubeStore.getState().cubeState;
    solverWorkerClient.resetInvocationStats();

    await useCubeStore.getState().startAutoSolve();
    const frozenMoves = [...useCubeStore.getState().solutionPlan!.moves];
    expect(frozenMoves.length).toBeGreaterThanOrEqual(2);

    // Commit first 2 moves, then stop during move 2
    useCubeStore.getState().commitAnimatedMove(useCubeStore.getState().activeAnimation!);
    useCubeStore.getState().commitAnimatedMove(useCubeStore.getState().activeAnimation!);
    const intermediateState = useCubeStore.getState().cubeState;

    useCubeStore.getState().stopSolver();
    const stopped = useCubeStore.getState();
    expect(stopped.solverStatus).toBe('stopped');
    expect(stopped.activeAnimation).toBeNull();
    expect(stopped.isAnimating).toBe(false);
    expect(animationController.isLocked()).toBe(false);
    expect(areCubeStatesEqual(stopped.cubeState, intermediateState)).toBe(true);
    expect(stopped.isCubeSolved).toBe(false);

    // Restart replays captured initial state + exact same frozen moves without invoking solver
    useCubeStore.getState().restartSolver();
    const restarted = useCubeStore.getState();
    expect(restarted.solverStatus).toBe('running');
    expect(restarted.solutionIndex).toBe(0);
    expect(areCubeStatesEqual(restarted.cubeState, scrambledSnapshot)).toBe(true);
    expect([...restarted.solutionPlan!.moves]).toEqual(frozenMoves);

    while (useCubeStore.getState().activeAnimation) {
      useCubeStore.getState().commitAnimatedMove(useCubeStore.getState().activeAnimation!);
    }

    expect(solverWorkerClient.getInvocationStats().autosolve).toBe(1);
    expect(useCubeStore.getState().solverStatus).toBe('completed');
    expect(useCubeStore.getState().isCubeSolved).toBe(true);
  });

  it('Test G: final post-solve state passes full mathematical & 54-sticker uniformity verification', async () => {
    const scramble = parseMoveSequence("R U2 F' L D' B2 R' U");
    const state = applyMoves(createSolvedCubeState(), scramble);
    expect(validateCubeState(state).valid).toBe(true);

    applyManualSequence(scramble);
    await useCubeStore.getState().startAutoSolve();

    while (useCubeStore.getState().activeAnimation) {
      useCubeStore.getState().commitAnimatedMove(useCubeStore.getState().activeAnimation!);
    }

    const done = useCubeStore.getState();
    expect(done.solverStatus).toBe('completed');
    expect(validateCubeState(done.cubeState).valid).toBe(true);
    expect(isCubeStateSolved(done.cubeState)).toBe(true);
    expect(done.cubeState.cp).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(done.cubeState.co).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(done.cubeState.ep).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(done.cubeState.eo).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);

    const grids = cubeStateToFaceGrids(done.cubeState);
    for (const face of ['U', 'R', 'F', 'D', 'L', 'B'] as const) {
      expect(grids[face].facelets).toEqual(Array(9).fill(face));
    }
  });

  it('Test H: rapid interactions safely reject invalid state transitions without corrupting cube state', async () => {
    applyManualSequence(['R', 'U']);

    // Invalid actions while idle are harmless no-ops
    useCubeStore.getState().pauseSolver();
    useCubeStore.getState().resumeSolver();
    useCubeStore.getState().stopSolver();
    useCubeStore.getState().restartSolver();
    expect(useCubeStore.getState().solverStatus).toBe('idle');

    // Rapid double startAutoSolve while animating/running -> second call must not trigger extra solver solve
    solverWorkerClient.resetInvocationStats();
    await useCubeStore.getState().startAutoSolve();
    expect(useCubeStore.getState().solverStatus).toBe('running');

    // Second startAutoSolve while running is safely ignored without corrupting state
    await useCubeStore.getState().startAutoSolve();
    expect(solverWorkerClient.getInvocationStats().autosolve).toBe(1);
    expect(useCubeStore.getState().solverStatus).toBe('running');

    // Rapid Pause -> Pause -> Resume -> Resume -> Stop -> Restart -> Complete
    useCubeStore.getState().pauseSolver();
    useCubeStore.getState().pauseSolver();
    expect(useCubeStore.getState().solverStatus).toBe('paused');

    useCubeStore.getState().resumeSolver();
    useCubeStore.getState().resumeSolver();
    expect(useCubeStore.getState().solverStatus).toBe('running');

    useCubeStore.getState().stopSolver();
    useCubeStore.getState().stopSolver();
    expect(useCubeStore.getState().solverStatus).toBe('stopped');

    useCubeStore.getState().restartSolver();
    expect(useCubeStore.getState().solverStatus).toBe('running');

    while (useCubeStore.getState().activeAnimation) {
      useCubeStore.getState().commitAnimatedMove(useCubeStore.getState().activeAnimation!);
    }

    expect(solverWorkerClient.getInvocationStats().autosolve).toBe(1);
    expect(useCubeStore.getState().solverStatus).toBe('completed');
    expect(useCubeStore.getState().isCubeSolved).toBe(true);
  });
});
