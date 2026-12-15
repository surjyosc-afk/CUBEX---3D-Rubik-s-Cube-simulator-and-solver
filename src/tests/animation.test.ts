import { beforeEach, describe, expect, it } from 'vitest';
import { getLayerRotationSpec, isCubieInLayer } from '../engine/animation/AnimationController';
import { computeAnimationDurationMs } from '../engine/animation/AnimationTiming';
import { cubeStateToCubies } from '../engine/cube/CubeSerializer';
import { createSolvedCubeState } from '../engine/cube/CubeState';
import { useCubeStore } from '../store/cubeStore';
import { useSettingsStore } from '../store/settingsStore';

describe('AnimationController, Timing, & Solver Playback Queue', () => {
  beforeEach(() => {
    useCubeStore.getState().resetCube();
    useSettingsStore.getState().setSpeed(1);
  });

  it('computes exact durations for all 4 solving speeds (0.5x, 0.75x, 1x, 2x)', () => {
    expect(computeAnimationDurationMs('R', 'solver', 0.5)).toBe(800);
    expect(computeAnimationDurationMs('R', 'solver', 0.75)).toBe(533);
    expect(computeAnimationDurationMs('R', 'solver', 1)).toBe(400);
    expect(computeAnimationDurationMs('R', 'solver', 2)).toBe(200);

    // Half-turns scale proportionally and remain distinct from quarter-turns
    expect(computeAnimationDurationMs('R2', 'solver', 1)).toBe(560);
    expect(computeAnimationDurationMs('R2', 'solver', 2)).toBe(280);
  });

  it('selects 9 cubies per outer layer and 8 cubies per middle slice, with correct rotation directions', () => {
    const cubies = cubeStateToCubies(createSolvedCubeState());
    for (const move of ['U', "U'", 'D', 'R', 'L', 'F', 'B'] as const) {
      const spec = getLayerRotationSpec(move);
      const layerCubies = cubies.filter((c) => isCubieInLayer(c.position, spec.axis, spec.layerCoord));
      expect(layerCubies).toHaveLength(9);
    }

    for (const move of ['M', "M'", 'E', "E'", 'S', "S'"] as const) {
      const spec = getLayerRotationSpec(move);
      const sliceCubies = cubies.filter((c) => isCubieInLayer(c.position, spec.axis, spec.layerCoord));
      expect(sliceCubies).toHaveLength(8);
    }

    expect(getLayerRotationSpec('U').targetAngleRad).toBeCloseTo(-Math.PI / 2);
    expect(getLayerRotationSpec("U'").targetAngleRad).toBeCloseTo(Math.PI / 2);
    expect(getLayerRotationSpec('U2').targetAngleRad).toBeCloseTo(-Math.PI);
    expect(getLayerRotationSpec('D').targetAngleRad).toBeCloseTo(Math.PI / 2);
    expect(getLayerRotationSpec('R').targetAngleRad).toBeCloseTo(-Math.PI / 2);
    expect(getLayerRotationSpec('L').targetAngleRad).toBeCloseTo(Math.PI / 2);
    expect(getLayerRotationSpec('M').targetAngleRad).toBeCloseTo(Math.PI / 2);
    expect(getLayerRotationSpec("M'").targetAngleRad).toBeCloseTo(-Math.PI / 2);
    expect(getLayerRotationSpec('E').targetAngleRad).toBeCloseTo(Math.PI / 2);
    expect(getLayerRotationSpec('S').targetAngleRad).toBeCloseTo(-Math.PI / 2);
  });

  it('prevents simultaneous overlapping face animations and commits sequentially', () => {
    const v0 = useCubeStore.getState().cubeVersion;
    const store = useCubeStore.getState();
    store.executeManualMove('R');
    store.executeManualMove('U');
    store.executeManualMove("F'");

    const s1 = useCubeStore.getState();
    expect(s1.activeAnimation?.move).toBe('R');
    expect(s1.animationQueue.map((q) => q.move)).toEqual(['U', "F'"]);

    // Commit R -> advances to U
    s1.commitAnimatedMove(s1.activeAnimation!);
    const s2 = useCubeStore.getState();
    expect(s2.activeAnimation?.move).toBe('U');
    expect(s2.animationQueue.map((q) => q.move)).toEqual(["F'"]);

    // Commit U -> advances to F'
    s2.commitAnimatedMove(s2.activeAnimation!);
    const s3 = useCubeStore.getState();
    expect(s3.activeAnimation?.move).toBe("F'");
    expect(s3.animationQueue).toHaveLength(0);

    // Commit F' -> queue idle
    s3.commitAnimatedMove(s3.activeAnimation!);
    const s4 = useCubeStore.getState();
    expect(s4.activeAnimation).toBeNull();
    expect(s4.isAnimating).toBe(false);
    expect(s4.cubeVersion).toBe(v0 + 3);
  });

  it('supports auto-solve pause, resume, step forward/backward, stop, and restart', async () => {
    // Scramble with 3 moves
    for (const mv of ['R', 'U', 'F'] as const) {
      useCubeStore.getState().executeManualMove(mv);
      useCubeStore.getState().commitAnimatedMove(useCubeStore.getState().activeAnimation!);
    }
    expect(useCubeStore.getState().isCubeSolved).toBe(false);

    await useCubeStore.getState().startAutoSolve();
    const afterStart = useCubeStore.getState();
    expect(afterStart.solverStatus).toBe('running');
    expect(afterStart.currentSolution.length).toBeGreaterThan(0);

    // Pause while running -> finishes current move and pauses queue
    useCubeStore.getState().pauseSolver();
    expect(useCubeStore.getState().solverStatus).toBe('paused');
    const firstAnim = useCubeStore.getState().activeAnimation!;
    useCubeStore.getState().commitAnimatedMove(firstAnim);
    // Should stay paused with activeAnimation null!
    expect(useCubeStore.getState().activeAnimation).toBeNull();
    expect(useCubeStore.getState().solutionIndex).toBe(1);

    // Step backward reverses move 0
    useCubeStore.getState().stepBackward();
    useCubeStore.getState().commitAnimatedMove(useCubeStore.getState().activeAnimation!);
    expect(useCubeStore.getState().solutionIndex).toBe(0);

    // Step forward executes move 0
    useCubeStore.getState().stepForward();
    useCubeStore.getState().commitAnimatedMove(useCubeStore.getState().activeAnimation!);
    expect(useCubeStore.getState().solutionIndex).toBe(1);

    // Resume and complete remaining moves
    useCubeStore.getState().resumeSolver();
    expect(useCubeStore.getState().solverStatus).toBe('running');

    // Change speed mid-solve
    useSettingsStore.getState().setSpeed(2);
    expect(useSettingsStore.getState().selectedSpeed).toBe(2);

    while (useCubeStore.getState().activeAnimation) {
      useCubeStore.getState().commitAnimatedMove(useCubeStore.getState().activeAnimation!);
    }

    const done = useCubeStore.getState();
    expect(done.solverStatus).toBe('completed');
    expect(done.isCubeSolved).toBe(true);
    expect(done.lastSolveSummary?.verified).toBe(true);

    // Restart replays from captured initial solving state
    useCubeStore.getState().restartSolver();
    expect(useCubeStore.getState().solverStatus).toBe('running');
    expect(useCubeStore.getState().solutionIndex).toBe(0);

    // Stop preserves partially solved state
    useCubeStore.getState().commitAnimatedMove(useCubeStore.getState().activeAnimation!);
    useCubeStore.getState().stopSolver();
    expect(useCubeStore.getState().solverStatus).toBe('stopped');
    expect(useCubeStore.getState().isCubeSolved).toBe(false);
  });
});
