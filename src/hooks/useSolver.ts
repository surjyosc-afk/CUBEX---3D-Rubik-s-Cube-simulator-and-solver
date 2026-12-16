import { useShallow } from 'zustand/react/shallow';
import { useCubeStore } from '../store/cubeStore';
import { useSettingsStore } from '../store/settingsStore';

export function useSolver() {
  const solver = useCubeStore(
    useShallow((s) => ({
      solverStatus: s.solverStatus,
      solverStageLabel: s.solverStageLabel,
      solverError: s.solverError,
      currentSolution: s.currentSolution,
      solutionIndex: s.solutionIndex,
      completedSolutionMoves: s.completedSolutionMoves,
      remainingSolutionMoves: s.remainingSolutionMoves,
      solveStartedAt: s.solveStartedAt,
      solveElapsedMs: s.solveElapsedMs,
      lastSolveSummary: s.lastSolveSummary,
      solutionAnalysis: s.solutionAnalysis,
      isAnimating: s.isAnimating,
      isScrambling: s.isScrambling,
      isCubeSolved: s.isCubeSolved,
      isCubeValid: s.isCubeValid,
      activeAnimation: s.activeAnimation,
      startAutoSolve: s.startAutoSolve,
      pauseSolver: s.pauseSolver,
      resumeSolver: s.resumeSolver,
      stopSolver: s.stopSolver,
      restartSolver: s.restartSolver,
      stepForward: s.stepForward,
      stepBackward: s.stepBackward,
    }))
  );

  const selectedSpeed = useSettingsStore((s) => s.selectedSpeed);
  const setSpeed = useSettingsStore((s) => s.setSpeed);

  return {
    ...solver,
    selectedSpeed,
    setSpeed,
  };
}
