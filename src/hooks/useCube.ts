import { useShallow } from 'zustand/react/shallow';
import { useCubeStore } from '../store/cubeStore';

export function useCube() {
  return useCubeStore(
    useShallow((s) => ({
      cubeState: s.cubeState,
      cubeVersion: s.cubeVersion,
      isCubeSolved: s.isCubeSolved,
      isCubeValid: s.isCubeValid,
      validationErrors: s.validationErrors,
      moveHistory: s.moveHistory,
      redoHistory: s.redoHistory,
      scrambleSequence: s.scrambleSequence,
      isAnimating: s.isAnimating,
      isScrambling: s.isScrambling,
      scrambleTotalMoves: s.scrambleTotalMoves,
      scrambleCompletedMoves: s.scrambleCompletedMoves,
      executeManualMove: s.executeManualMove,
      undo: s.undo,
      redo: s.redo,
      resetCube: s.resetCube,
      startScramble: s.startScramble,
      cancelScramble: s.cancelScramble,
      resetCamera: s.resetCamera,
    }))
  );
}
