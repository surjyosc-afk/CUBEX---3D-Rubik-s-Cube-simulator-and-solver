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
import { isActiveSolverStatus } from '../../engine/solver/SolutionPlan';
import { formatDurationPrecise } from '../../utils/helpers';
import { useSolver } from '../../hooks/useSolver';
import { SpeedSelector } from './SpeedSelector';

export const SolverControls: React.FC = () => {
  const {
    solverStatus,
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

  const isRunning = solverStatus === 'running' || solverStatus === 'ready';
  const isPaused = solverStatus === 'paused';
  const isCalculating = solverStatus === 'calculating' || solverStatus === 'verifying';
  const hasSolution = totalMoves > 0;

  const canAutoSolve =
    isCubeValid && !isCubeSolved && !isScrambling && !isActiveSolverStatus(solverStatus) && !isAnimating;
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

  const dockStatus = (() => {
    if (solverStatus === 'error' || !isCubeValid) {
      return { label: 'ERROR', cls: 'bg-[#ED6666]/15 text-[#ED6666] border-[#ED6666]/35' };
    }
    if (solverStatus === 'calculating') {
      return { label: 'CALCULATING', cls: 'bg-[#E7B45C]/15 text-[#E7B45C] border-[#E7B45C]/35' };
    }
    if (solverStatus === 'verifying') {
      return { label: 'VERIFYING', cls: 'bg-[#E7B45C]/15 text-[#E7B45C] border-[#E7B45C]/35' };
    }
    if (solverStatus === 'running' || solverStatus === 'ready') {
      return { label: 'SOLVING', cls: 'bg-[#27C997]/15 text-[#27C997] border-[#27C997]/35' };
    }
    if (solverStatus === 'paused') {
      return { label: 'PAUSED', cls: 'bg-[#E7B45C]/15 text-[#E7B45C] border-[#E7B45C]/35' };
    }
    if (isCubeSolved) {
      return { label: 'SOLVED', cls: 'bg-[#22C98B]/15 text-[#22C98B] border-[#22C98B]/35' };
    }
    return { label: 'READY', cls: 'bg-[#111318] text-[#A0A5AF] border-[#272B33]' };
  })();

  const showProgressDetails = hasSolution || solverStatus === 'completed';

  return (
    <section
      aria-label="Automatic solver controls"
      className="rounded-2xl bg-[#171A20] border border-[#272B33] p-3 sm:px-4 sm:py-3 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Primary Auto Solve & Playback Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void startAutoSolve()}
            disabled={!canAutoSolve}
            className="h-10 px-4 sm:px-5 rounded-xl bg-[#27C997] hover:bg-[#2ED9A4] disabled:bg-[#111318] disabled:text-[#848B98] disabled:border disabled:border-[#272B33] text-[#0B0C0F] font-semibold text-sm flex items-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {isCalculating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>
              {isCalculating
                ? 'Calculating...'
                : isCubeSolved && solverStatus === 'completed'
                  ? 'Solved'
                  : 'Auto Solve'}
            </span>
          </button>

          {(isRunning || isPaused) && (
            <button
              type="button"
              onClick={isRunning ? pauseSolver : resumeSolver}
              title={isRunning ? 'Pause (Space)' : 'Resume (Space)'}
              className="h-10 px-3.5 rounded-xl bg-[#111318] hover:bg-[#1E222B] border border-[#272B33] text-xs font-semibold text-[#F4F5F7] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{isRunning ? 'Pause' : 'Resume'}</span>
            </button>
          )}

          {(isRunning || isPaused || isCalculating) && (
            <button
              type="button"
              onClick={stopSolver}
              title="Stop solver and keep current state"
              className="h-10 px-3 rounded-xl bg-[#ED6666]/15 hover:bg-[#ED6666]/25 border border-[#ED6666]/35 text-xs font-semibold text-[#ED6666] flex items-center gap-1.5 transition-colors cursor-pointer"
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
                className="h-10 px-3 rounded-xl bg-[#111318] hover:bg-[#1E222B] border border-[#272B33] text-xs font-medium text-[#F4F5F7] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Restart</span>
              </button>

              <div className="inline-flex items-center gap-1 bg-[#111318] border border-[#272B33] rounded-xl p-1">
                <button
                  type="button"
                  onClick={stepBackward}
                  disabled={!canStepBackward}
                  title="Step backward"
                  aria-label="Step backward"
                  className="h-8 w-8 rounded-lg hover:bg-[#171A20] disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center text-[#F4F5F7] cursor-pointer"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={stepForward}
                  disabled={!canStepForward}
                  title="Step forward"
                  aria-label="Step forward"
                  className="h-8 w-8 rounded-lg hover:bg-[#171A20] disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center text-[#F4F5F7] cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          )}
        </div>

        {/* Right: Unified Status Pill + Speed Selector */}
        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <span
            className={`px-2 py-1 rounded-md text-[11px] font-mono font-semibold border ${dockStatus.cls}`}
          >
            {dockStatus.label}
          </span>
          <SpeedSelector />
        </div>
      </div>

      {solverStatus === 'error' && solverError && (
        <div className="rounded-xl bg-[#ED6666]/10 border border-[#ED6666]/30 px-3 py-2 text-xs text-[#ED6666]">
          {solverError}
        </div>
      )}

      {/* Expanded progress telemetry when solving or solved */}
      {showProgressDetails && (
        <div className="space-y-2 pt-1 border-t border-[#272B33]">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#A0A5AF]">
            <div className="flex items-center gap-3">
              <span>
                Completed:{' '}
                <strong className="text-[#F4F5F7]">
                  {completedCount}/{totalMoves}
                </strong>
              </span>
              <span>
                Remaining: <strong className="text-[#F4F5F7]">{remainingCount}</strong>
              </span>
              {activeAnimation &&
                (activeAnimation.mode === 'solver' || activeAnimation.mode === 'step') && (
                  <span className="px-1.5 py-0.5 rounded bg-[#27C997]/15 text-[#27C997] border border-[#27C997]/30">
                    Active: {activeAnimation.move}
                  </span>
                )}
            </div>

            <div className="flex items-center gap-3">
              <span>
                Elapsed: <strong className="text-[#F4F5F7]">{formatDurationPrecise(liveElapsedMs)}</strong>
              </span>
              {remainingCount > 0 && (
                <span className="hidden sm:inline">
                  Est. left: <strong className="text-[#F4F5F7]">{formatDurationPrecise(estRemainingMs)}</strong>
                </span>
              )}
            </div>
          </div>

          <div className="h-2 rounded-full bg-[#111318] border border-[#272B33] overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                solverStatus === 'completed' ? 'bg-[#22C98B]' : 'bg-[#27C997]'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {solverStatus === 'completed' && lastSolveSummary && (
            <div className="flex items-center gap-2 text-xs text-[#22C98B]">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                <strong>SOLVED!</strong> Verified solved state in{' '}
                <strong>{lastSolveSummary.moveCount}</strong> moves (
                {formatDurationPrecise(lastSolveSummary.durationMs)}).
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
