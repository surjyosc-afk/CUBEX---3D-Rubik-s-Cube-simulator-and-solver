import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SpeedMultiplier } from '../utils/constants';

export type ExperienceMode = 'beginner' | 'advanced';
export type SolverStrategyMode = 'hybrid' | 'fast';

export interface SessionStatistics {
  totalScrambles: number;
  totalManualMoves: number;
  totalSolverMoves: number;
  completedSolves: number;
  totalSolvingTimeMs: number;
  bestSolvingTimeMs: number | null;
}

interface SettingsState {
  experienceMode: ExperienceMode;
  onboardingCompleted: boolean;
  solverStrategy: SolverStrategyMode;
  selectedSpeed: SpeedMultiplier;
  hintsEnabled: boolean;
  showHintPreviewAnimation: boolean;
  showFaceLabels: boolean;
  reducedMotion: boolean;
  statistics: SessionStatistics;
  sessionStartedAt: number;

  setExperienceMode: (mode: ExperienceMode) => void;
  setOnboardingCompleted: (completed: boolean) => void;
  setSolverStrategy: (strategy: SolverStrategyMode) => void;
  setSpeed: (speed: SpeedMultiplier) => void;
  setHintsEnabled: (enabled: boolean) => void;
  setShowHintPreviewAnimation: (show: boolean) => void;
  setShowFaceLabels: (show: boolean) => void;
  setReducedMotion: (reduced: boolean) => void;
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

function detectSystemReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      experienceMode: 'beginner',
      onboardingCompleted: false,
      solverStrategy: 'hybrid',
      selectedSpeed: 1,
      hintsEnabled: true,
      showHintPreviewAnimation: true,
      showFaceLabels: false,
      reducedMotion: detectSystemReducedMotion(),
      statistics: { ...DEFAULT_STATS },
      sessionStartedAt: Date.now(),

      setExperienceMode: (experienceMode) => set({ experienceMode }),
      setOnboardingCompleted: (onboardingCompleted) => set({ onboardingCompleted }),
      setSolverStrategy: (solverStrategy) => set({ solverStrategy }),
      setSpeed: (selectedSpeed) => set({ selectedSpeed }),
      setHintsEnabled: (hintsEnabled) => set({ hintsEnabled }),
      setShowHintPreviewAnimation: (showHintPreviewAnimation) =>
        set({ showHintPreviewAnimation }),
      setShowFaceLabels: (showFaceLabels) => set({ showFaceLabels }),
      setReducedMotion: (reducedMotion) => set({ reducedMotion }),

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
        experienceMode: state.experienceMode,
        onboardingCompleted: state.onboardingCompleted,
        solverStrategy: state.solverStrategy,
        selectedSpeed: state.selectedSpeed,
        hintsEnabled: state.hintsEnabled,
        showHintPreviewAnimation: state.showHintPreviewAnimation,
        showFaceLabels: state.showFaceLabels,
        reducedMotion: state.reducedMotion,
        statistics: state.statistics,
      }),
    }
  )
);
