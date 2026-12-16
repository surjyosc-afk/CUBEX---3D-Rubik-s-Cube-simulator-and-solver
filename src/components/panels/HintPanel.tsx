import React, { useMemo } from 'react';
import {
  CheckCircle2,
  Eye,
  Lightbulb,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Sparkles,
} from 'lucide-react';
import { FACE_COLORS, FACE_FULL_NAMES } from '../../utils/constants';
import { formatCountdown } from '../../utils/helpers';
import { analyzeCubeState } from '../../engine/hints/HintEngine';
import { useCube } from '../../hooks/useCube';
import { useHints } from '../../hooks/useHints';

export const HintPanel: React.FC = () => {
  const { cubeState, isAnimating, isScrambling } = useCube();
  const {
    hintMove,
    hintCountdown,
    hintStatus,
    hintError,
    hintsEnabled,
    isCubeSolved,
    isCubeValid,
    requestHintNow,
    applyCurrentHint,
    triggerHintPreview,
  } = useHints();

  const liveAnalysis = useMemo(
    () => (isCubeValid ? analyzeCubeState(cubeState) : null),
    [cubeState, isCubeValid]
  );

  const renderDirectionIcon = () => {
    if (!hintMove) return null;
    if (hintMove.direction === 'Clockwise') {
      return <RotateCw className="w-5 h-5 text-amber-300" />;
    }
    if (hintMove.direction === 'Counterclockwise') {
      return <RotateCcw className="w-5 h-5 text-amber-300" />;
    }
    return <RefreshCw className="w-5 h-5 text-amber-300" />;
  };

  return (
    <section
      className="rounded-2xl bg-zinc-950/75 border border-white/[0.08] p-3.5 space-y-3"
      aria-label="Intelligent hint engine"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Lightbulb className="w-4 h-4 text-amber-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
            Hint Engine
          </h3>
        </div>

        {!isCubeSolved && hintsEnabled && (
          <div className="px-2 py-0.5 rounded-md bg-zinc-900 border border-white/10 text-[11px] font-mono text-zinc-300">
            NEXT HINT IN: <strong className="text-amber-300">{formatCountdown(hintCountdown)}</strong>
          </div>
        )}
      </div>

      {/* Live Full-Cube Analysis Bar when Unsolved */}
      {isCubeValid && !isCubeSolved && liveAnalysis && (
        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="rounded-lg bg-zinc-900/80 border border-white/[0.06] py-1.5 px-1">
            <div className="text-[10px] text-zinc-500">Corners</div>
            <div className="text-xs font-mono font-semibold text-zinc-200">
              {liveAnalysis.cornersSolved}/8
            </div>
          </div>
          <div className="rounded-lg bg-zinc-900/80 border border-white/[0.06] py-1.5 px-1">
            <div className="text-[10px] text-zinc-500">Edges</div>
            <div className="text-xs font-mono font-semibold text-zinc-200">
              {liveAnalysis.edgesSolved}/12
            </div>
          </div>
          <div className="rounded-lg bg-zinc-900/80 border border-white/[0.06] py-1.5 px-1">
            <div className="text-[10px] text-zinc-500">Stickers</div>
            <div className="text-xs font-mono font-semibold text-zinc-200">
              {liveAnalysis.stickersMatching}/54
            </div>
          </div>
        </div>
      )}

      {!isCubeValid ? (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 p-3 text-xs text-rose-200">
          Cube state is mathematically invalid. Hints are disabled until a valid state is restored.
        </div>
      ) : isCubeSolved ? (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3 flex items-center gap-2.5 text-xs text-emerald-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Cube is solved. Scramble or make moves to activate live hints.</span>
        </div>
      ) : !hintsEnabled ? (
        <div className="rounded-xl bg-zinc-900/70 border border-white/[0.06] p-3 text-xs text-zinc-400">
          Automatic hints are disabled in Settings.
        </div>
      ) : hintStatus === 'calculating' ? (
        <div className="rounded-xl bg-zinc-900/80 border border-white/[0.08] p-4 flex items-center gap-2.5 text-xs text-zinc-300">
          <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
          <span>Analyzing entire cube for the shortest optimal path...</span>
        </div>
      ) : hintStatus === 'error' && hintError ? (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 p-3 text-xs text-rose-200">
          {hintError}
        </div>
      ) : hintMove ? (
        <div className="rounded-xl bg-gradient-to-br from-zinc-900 to-zinc-950 border border-amber-500/25 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-400/90">
                Step 1 of {hintMove.totalMovesToSolve} · Most Efficient Move
              </div>
              <div className="flex items-center gap-2.5 mt-1">
                <span className="text-2xl font-mono font-bold text-white tracking-tight">
                  {hintMove.move}
                </span>
                {renderDirectionIcon()}
              </div>
            </div>

            <div className="flex flex-col items-end gap-1">
              <span
                className="px-2 py-0.5 rounded-md text-[11px] font-semibold text-zinc-950 shadow-sm"
                style={{ backgroundColor: FACE_COLORS[hintMove.face] }}
              >
                {FACE_FULL_NAMES[hintMove.face]} ({hintMove.face})
              </span>
              <span className="text-[11px] text-zinc-400">{hintMove.direction}</span>
            </div>
          </div>

          <p className="text-xs text-zinc-300 leading-relaxed">{hintMove.description}</p>

          {/* Full Optimal Hint Path Lookahead */}
          {hintMove.fullSolution.length > 0 && (
            <div className="rounded-lg bg-zinc-950/80 border border-white/[0.06] p-2 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] text-zinc-400">
                <span className="uppercase tracking-wider font-semibold">
                  Optimal Solve Path
                </span>
                <span className="font-mono text-amber-300">
                  {hintMove.totalMovesToSolve}{' '}
                  {hintMove.totalMovesToSolve === 1 ? 'move' : 'moves'} left
                  {hintMove.solutionAnalysis?.optimalityProven ? ' · Optimal' : ''}
                </span>
              </div>
              <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                {hintMove.fullSolution.map((mv, i) => (
                  <span
                    key={`${i}-${mv}`}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                      i === 0
                        ? 'bg-amber-400 text-zinc-950 border-amber-300 font-bold'
                        : 'bg-zinc-900 text-zinc-300 border-white/[0.07]'
                    }`}
                  >
                    {mv}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-[auto_1fr] gap-1.5">
            <button
              type="button"
              onClick={triggerHintPreview}
              title="Highlight face & 3D arrow"
              className="h-8 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-medium text-zinc-200 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Highlight</span>
            </button>

            <button
              type="button"
              disabled={isAnimating || isScrambling}
              onClick={applyCurrentHint}
              className="h-8 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-zinc-950 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>
                {hintMove.totalMovesToSolve === 1 ? 'Apply Final Move' : 'Apply & Next Hint'}
              </span>
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-zinc-900/60 border border-white/[0.06] p-3 space-y-2.5">
          <p className="text-xs text-zinc-400 leading-relaxed">
            {hintStatus === 'paused'
              ? 'Hint timer paused while cube operation is active.'
              : 'Analyzing your cube position. A full-cube optimal hint will appear when the timer reaches 00:00.'}
          </p>
          <button
            type="button"
            disabled={isScrambling || hintStatus === 'paused'}
            onClick={requestHintNow}
            className="w-full h-8 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 border border-white/10 text-xs font-medium text-zinc-200 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Analyze Cube &amp; Get Hint</span>
          </button>
        </div>
      )}
    </section>
  );
};
