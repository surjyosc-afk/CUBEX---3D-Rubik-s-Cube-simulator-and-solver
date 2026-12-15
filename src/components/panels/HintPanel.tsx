import React from 'react';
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
import { useCube } from '../../hooks/useCube';
import { useHints } from '../../hooks/useHints';

export const HintPanel: React.FC = () => {
  const { executeManualMove, isAnimating, isScrambling } = useCube();
  const {
    hintMove,
    hintCountdown,
    hintStatus,
    hintError,
    hintsEnabled,
    isCubeSolved,
    isCubeValid,
    requestHintNow,
    triggerHintPreview,
  } = useHints();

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
          <span>Calculating optimal next move via Kociemba...</span>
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
                Next Recommended Move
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

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={triggerHintPreview}
              className="h-8 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-medium text-zinc-200 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Highlight</span>
            </button>

            <button
              type="button"
              disabled={isAnimating || isScrambling}
              onClick={() => executeManualMove(hintMove.move)}
              className="h-8 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-zinc-950 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Apply Move</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-zinc-900/60 border border-white/[0.06] p-3 space-y-2.5">
          <p className="text-xs text-zinc-400 leading-relaxed">
            {hintStatus === 'paused'
              ? 'Hint timer paused while cube operation is active.'
              : 'Analyzing your position. A live solver-backed hint will appear automatically when the timer reaches 00:00.'}
          </p>
          <button
            type="button"
            disabled={isScrambling || hintStatus === 'paused'}
            onClick={requestHintNow}
            className="w-full h-8 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 border border-white/10 text-xs font-medium text-zinc-200 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Get Hint Now</span>
          </button>
        </div>
      )}
    </section>
  );
};
