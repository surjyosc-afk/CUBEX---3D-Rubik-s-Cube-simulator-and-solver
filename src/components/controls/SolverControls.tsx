import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
} from 'lucide-react';
import { estimateRemainingTimeMs } from '../../engine/solver/SolutionManager';
import { formatDurationPrecise } from '../../utils/helpers';
import { useSolver } from '../../hooks/useSolver';
import { SpeedSelector } from './SpeedSelector';

export const SolverControls: React.FC = () => {
  const {
    solverStatus,
    solverStageLabel,
    solverError,
    currentSolution,
    solutionIndex,
    completedSolutionMoves,
    remainingSolutionMoves,
    solveStartedAt,
    solveElapsedMs,
    lastSolveSummary,
    activeAnimation,
    isAnimating,
    isScrambling,
    isCubeSolved,
    isCubeValid,
    selectedSpeed,
    startAutoSolve,
    pauseSolver,
    resumeSolver,
    stopSolver,
    restartSolver,
    stepForward,
    stepBackward,
  } = useSolver();

  const [liveElapsedMs, setLiveElapsedMs] = useState(solveElapsedMs);

  useEffect(() => {
    if (solverStatus !== 'running' || solveStartedAt === null) {
      setLiveElapsedMs(solveElapsedMs);
      return;
    }
    const id = setInterval(() => {
      setLiveElapsedMs(Date.now() - solveStartedAt);
    }, 100);
    return () => clearInterval(id);
  }, [solverStatus, solveStartedAt, solveElapsedMs]);

  const totalMoves = currentSolution.length;
  const completedCount = completedSolutionMoves.length;
  const remainingCount = remainingSolutionMoves.length;
  const progressPct = totalMoves > 0 ? Math.round((completedCount / totalMoves) * 100) : 0;
  const estRemainingMs = estimateRemainingTimeMs(remainingSolutionMoves, selectedSpeed);

  const isRunning = solverStatus === 'running';
  const isPaused = solverStatus === 'paused';
  const isCalculating = solverStatus === 'calculating';
  const hasSolution = totalMoves > 0;

  const canAutoSolve =
    isCubeValid && !isCubeSolved && !isScrambling && !isCalculating && !isRunning && !isAnimating;
  const canStepForward =
    hasSolution &&
    solutionIndex < totalMoves &&
    !isAnimating &&
    (isPaused || solverStatus === 'stopped');
  const canStepBackward =
    hasSolution &&
    solutionIndex > 0 &&
    !isAnimating &&
    (isPaused || solverStatus === 'stopped' || solverStatus === 'completed');

  return (
    <div className="rounded-2xl bg-zinc-900/80 backdrop-blur-md border border-white/[0.08] p-3 lg:px-4 lg:py-3 shadow-xl space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Primary AUTO SOLVE + playback controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void startAutoSolve()}
            disabled={!canAutoSolve}
            className="h-10 px-5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 disabled:from-zinc-800 disabled:to-zinc-800 disabled:text-zinc-500 text-zinc-950 font-bold text-xs tracking-wide uppercase flex items-center gap-2 shadow-lg shadow-emerald-950/40 transition-all active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed"
          >
            {isCalculating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>
              {isCalculating
                ? solverStageLabel
                : isCubeSolved && solverStatus === 'completed'
                  ? 'SOLVED!'
                  : 'AUTO SOLVE'}
            </span>
          </button>

          {(isRunning || isPaused) && (
            <button
              type="button"
              onClick={isRunning ? pauseSolver : resumeSolver}
              title={isRunning ? 'Pause (Space)' : 'Resume (Space)'}
              className="h-10 px-3.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-xs font-semibold text-zinc-100 flex items-center gap-1.5 transition-all cursor-pointer"
            >
              {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isRunning ? 'Pause' : 'Resume'}</span>
            </button>
          )}

          {(isRunning || isPaused || isCalculating) && (
            <button
              type="button"
              onClick={stopSolver}
              title="Stop solver and keep current state"
              className="h-10 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-semibold text-rose-200 flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" />
              <span>Stop</span>
            </button>
          )}

          {hasSolution && (
            <>
              <button
                type="button"
                onClick={restartSolver}
                title="Restart from initial solve state"
                className="h-10 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-xs font-medium text-zinc-200 flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Restart</span>
              </button>

              <div className="flex items-center gap-1 bg-zinc-950/80 border border-white/[0.08] rounded-xl p-1">
                <button
                  type="button"
                  onClick={stepBackward}
                  disabled={!canStepBackward}
                  title="Step backward"
                  className="h-8 w-8 rounded-lg hover:bg-zinc-800 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center text-zinc-200 cursor-pointer"
                  aria-label="Step backward"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={stepForward}
                  disabled={!canStepForward}
                  title="Step forward"
                  className="h-8 w-8 rounded-lg hover:bg-zinc-800 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center text-zinc-200 cursor-pointer"
                  aria-label="Step forward"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          )}
        </div>

        {/* Speed Selector */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 hidden md:inline">
            Speed
          </span>
          <SpeedSelector />
        </div>
      </div>

      {/* Solver error banner */}
      {solverStatus === 'error' && solverError && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-200">
          {solverError}
        </div>
      )}

      {/* Progress bar and telemetry */}
      {(hasSolution || solverStatus === 'completed') && (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-zinc-400">
            <div className="flex items-center gap-3">
              <span>
                Moves:{' '}
                <strong className="text-zinc-100">
                  {completedCount}/{totalMoves}
                </strong>
              </span>
              <span>
                Remaining: <strong className="text-zinc-200">{remainingCount}</strong>
              </span>
              {activeAnimation && (activeAnimation.mode === 'solver' || activeAnimation.mode === 'step') && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  Active: {activeAnimation.move}
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              <span>
                Elapsed: <strong className="text-zinc-200">{formatDurationPrecise(liveElapsedMs)}</strong>
              </span>
              {remainingCount > 0 && (
                <span>
                  Est. left: <strong className="text-zinc-200">{formatDurationPrecise(estRemainingMs)}</strong>
                </span>
              )}
              <span>{selectedSpeed}x</span>
            </div>
          </div>

          <div className="h-2 rounded-full bg-zinc-950 border border-white/[0.06] overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                solverStatus === 'completed' ? 'bg-emerald-400' : 'bg-teal-400'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {solverStatus === 'completed' && lastSolveSummary && (
            <div className="flex items-center gap-2 text-xs text-emerald-300 pt-0.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                <strong>SOLVED!</strong> Verified solved state in{' '}
                <strong>{lastSolveSummary.moveCount}</strong> moves (
                {formatDurationPrecise(lastSolveSummary.durationMs)}).
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
