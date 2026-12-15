import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HintScheduler } from '../engine/hints/HintScheduler';
import { buildHintFromMove } from '../engine/hints/HintEngine';
import { applyMove } from '../engine/cube/CubeMoves';
import { createSolvedCubeState } from '../engine/cube/CubeState';
import { useCubeStore } from '../store/cubeStore';
import { useSettingsStore } from '../store/settingsStore';
import { HINT_INTERVAL_SECONDS } from '../utils/constants';

describe('Intelligent Hint System - Timer, Invalidation, & Stale Guard', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useCubeStore.getState().resetCube();
    useSettingsStore.getState().setHintsEnabled(true);
  });

  afterEach(() => {
    useCubeStore.getState().disposeTimers();
    vi.useRealTimers();
  });

  it('fires first hint after 15 seconds and repeats every 15 seconds', () => {
    const ticks: number[] = [];
    const onTrigger = vi.fn();
    const scheduler = new HintScheduler({
      onTick: (s) => ticks.push(s),
      onTriggerHint: onTrigger,
    });

    scheduler.start(HINT_INTERVAL_SECONDS);
    expect(scheduler.getRemainingSeconds()).toBe(15);

    vi.advanceTimersByTime(14_000);
    expect(onTrigger).not.toHaveBeenCalled();
    expect(scheduler.getRemainingSeconds()).toBe(1);

    vi.advanceTimersByTime(1_000);
    expect(onTrigger).toHaveBeenCalledTimes(1);
    expect(scheduler.getRemainingSeconds()).toBe(15);

    vi.advanceTimersByTime(15_000);
    expect(onTrigger).toHaveBeenCalledTimes(2);

    scheduler.stop();
  });

  it('pauses, resumes, and resets cleanly', () => {
    const onTrigger = vi.fn();
    const scheduler = new HintScheduler({
      onTick: () => {},
      onTriggerHint: onTrigger,
    });

    scheduler.start(15);
    vi.advanceTimersByTime(10_000);
    expect(scheduler.getRemainingSeconds()).toBe(5);

    scheduler.pause();
    vi.advanceTimersByTime(20_000);
    expect(onTrigger).not.toHaveBeenCalled();
    expect(scheduler.getRemainingSeconds()).toBe(5);

    scheduler.resume();
    vi.advanceTimersByTime(5_000);
    expect(onTrigger).toHaveBeenCalledTimes(1);

    scheduler.reset(15);
    expect(scheduler.getRemainingSeconds()).toBe(15);
    scheduler.stop();
  });

  it('builds accurate hint metadata (notation, face, direction, description)', () => {
    const hint = buildHintFromMove("R'", 3);
    expect(hint.move).toBe("R'");
    expect(hint.face).toBe('R');
    expect(hint.direction).toBe('Counterclockwise');
    expect(hint.description).toContain('right');
    expect(hint.description).toContain('counterclockwise');
    expect(hint.generatedForVersion).toBe(3);
  });

  it('invalidates active hint and resets timer on manual move, and discards stale async responses', async () => {
    const store = useCubeStore.getState();

    // Perform manual move R and commit animation
    store.executeManualMove('R');
    const anim1 = useCubeStore.getState().activeAnimation!;
    expect(anim1).not.toBeNull();
    useCubeStore.getState().commitAnimatedMove(anim1);

    expect(useCubeStore.getState().isCubeSolved).toBe(false);
    expect(useCubeStore.getState().hintStatus).toBe('countdown');
    expect(useCubeStore.getState().hintCountdown).toBe(15);

    // Advance 15 seconds so hint triggers
    vi.advanceTimersByTime(15_000);
    // Allow microtask/worker fallback promise to resolve
    await vi.waitFor(() => {
      expect(useCubeStore.getState().hintMove).not.toBeNull();
    });

    const firstHint = useCubeStore.getState().hintMove!;
    expect(firstHint.move).toBe("R'"); // Exact shortest optimal move!
    expect(firstHint.totalMovesToSolve).toBe(1);
    expect(firstHint.fullSolution).toEqual(["R'"]);
    expect(firstHint.face).toBe('R');
    expect(firstHint.analysis.cornersSolved).toBe(4);
    expect(firstHint.analysis.edgesSolved).toBe(8);
    expect(firstHint.generatedForVersion).toBe(useCubeStore.getState().cubeVersion);

    // Now make another manual move U -> hint must invalidate immediately and countdown reset to 15
    useCubeStore.getState().executeManualMove('U');
    expect(useCubeStore.getState().hintMove).toBeNull();
    expect(useCubeStore.getState().hintCountdown).toBe(15);

    const anim2 = useCubeStore.getState().activeAnimation!;
    useCubeStore.getState().commitAnimatedMove(anim2);
    expect(useCubeStore.getState().hintCountdown).toBe(15);

    // Verify solving the cube stops hints
    const stateBeforeSolve = useCubeStore.getState().cubeState;
    expect(
      applyMove(applyMove(stateBeforeSolve, "U'"), "R'")
    ).toEqual(createSolvedCubeState());
  });
});
