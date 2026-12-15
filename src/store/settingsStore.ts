import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SpeedMultiplier } from '../utils/constants';

export interface SessionStatistics {
  totalScrambles: number;
  totalManualMoves: number;
  totalSolverMoves: number;
  completedSolves: number;
  totalSolvingTimeMs: number;
  bestSolvingTimeMs: number | null;
}

interface SettingsState {
  selectedSpeed: SpeedMultiplier;
  hintsEnabled: boolean;
  showHintPreviewAnimation: boolean;
  showFaceLabels: boolean;
  statistics: SessionStatistics;
  sessionStartedAt: number;

  setSpeed: (speed: SpeedMultiplier) => void;
  setHintsEnabled: (enabled: boolean) => void;
  setShowHintPreviewAnimation: (show: boolean) => void;
  setShowFaceLabels: (show: boolean) => void;
  recordScramble: () => void;
  recordManualMove: () => void;
  recordSolverMove: () => void;
  recordCompletedSolve: (durationMs: number) => void;
  resetStatistics: () => void;
}

const DEFAULT_STATS: SessionStatistics = {
  totalScrambles: 0,
  totalManualMoves: 0,
  totalSolverMoves: 0,
  completedSolves: 0,
  totalSolvingTimeMs: 0,
  bestSolvingTimeMs: null,
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      selectedSpeed: 1,
      hintsEnabled: true,
      showHintPreviewAnimation: true,
      showFaceLabels: false,
      statistics: { ...DEFAULT_STATS },
      sessionStartedAt: Date.now(),

      setSpeed: (selectedSpeed) => set({ selectedSpeed }),
      setHintsEnabled: (hintsEnabled) => set({ hintsEnabled }),
      setShowHintPreviewAnimation: (showHintPreviewAnimation) =>
        set({ showHintPreviewAnimation }),
      setShowFaceLabels: (showFaceLabels) => set({ showFaceLabels }),

      recordScramble: () =>
        set((state) => ({
          statistics: {
            ...state.statistics,
            totalScrambles: state.statistics.totalScrambles + 1,
          },
        })),

      recordManualMove: () =>
        set((state) => ({
          statistics: {
            ...state.statistics,
            totalManualMoves: state.statistics.totalManualMoves + 1,
          },
        })),

      recordSolverMove: () =>
        set((state) => ({
          statistics: {
            ...state.statistics,
            totalSolverMoves: state.statistics.totalSolverMoves + 1,
          },
        })),

      recordCompletedSolve: (durationMs) =>
        set((state) => {
          const prevBest = state.statistics.bestSolvingTimeMs;
          const nextBest =
            prevBest === null ? durationMs : Math.min(prevBest, durationMs);
          return {
            statistics: {
              ...state.statistics,
              completedSolves: state.statistics.completedSolves + 1,
              totalSolvingTimeMs: state.statistics.totalSolvingTimeMs + durationMs,
              bestSolvingTimeMs: nextBest,
            },
          };
        }),

      resetStatistics: () =>
        set({
          statistics: { ...DEFAULT_STATS },
          sessionStartedAt: Date.now(),
        }),
    }),
    {
      name: 'cubex-settings-v1',
      partialize: (state) => ({
        selectedSpeed: state.selectedSpeed,
        hintsEnabled: state.hintsEnabled,
        showHintPreviewAnimation: state.showHintPreviewAnimation,
        showFaceLabels: state.showFaceLabels,
        statistics: state.statistics,
      }),
    }
  )
);
