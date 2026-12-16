import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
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
import { useSettingsStore } from '../../store/settingsStore';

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

  const experienceMode = useSettingsStore((s) => s.experienceMode);
  const [whyOpen, setWhyOpen] = useState(false);

  const liveAnalysis = useMemo(
    () => (isCubeValid ? analyzeCubeState(cubeState) : null),
    [cubeState, isCubeValid]
  );

  const renderDirectionIcon = () => {
    if (!hintMove) return null;
    if (hintMove.direction === 'Clockwise') {
      return <RotateCw className="w-5 h-5 text-[#E7B45C]" aria-hidden="true" />;
    }
    if (hintMove.direction === 'Counterclockwise') {
      return <RotateCcw className="w-5 h-5 text-[#E7B45C]" aria-hidden="true" />;
    }
    return <RefreshCw className="w-5 h-5 text-[#E7B45C]" aria-hidden="true" />;
  };

  const humanHeadline = useMemo(() => {
    if (!hintMove) return '';
    const faceLabel = FACE_FULL_NAMES[hintMove.face].toUpperCase();
    if (hintMove.direction === 'Clockwise') {
      return `Rotate the ${faceLabel} face clockwise.`;
    }
    if (hintMove.direction === 'Counterclockwise') {
      return `Rotate the ${faceLabel} face counterclockwise.`;
    }
    return `Rotate the ${faceLabel} face 180°.`;
  }, [hintMove]);

  return (
    <section
      className="rounded-xl bg-[#171A20] border border-[#272B33] p-4 space-y-3"
      aria-label="Intelligent hint engine"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Lightbulb className="w-4 h-4 text-[#E7B45C]" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-[#F4F5F7]">Intelligent Hint</h3>
        </div>

        {!isCubeSolved && hintsEnabled && (
          <div className="px-2 py-0.5 rounded-md bg-[#111318] border border-[#272B33] text-xs font-mono text-[#A0A5AF]">
            Next in <strong className="text-[#E7B45C]">{formatCountdown(hintCountdown)}</strong>
          </div>
        )}
      </div>

      {/* Advanced mode: full-cube progress counters */}
      {experienceMode === 'advanced' && isCubeValid && !isCubeSolved && liveAnalysis && (
        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="rounded-lg bg-[#111318] border border-[#272B33] py-1.5 px-1">
            <div className="text-[11px] text-[#848B98]">Corners</div>
            <div className="text-xs font-mono font-semibold text-[#F4F5F7]">
              {liveAnalysis.cornersSolved}/8
            </div>
          </div>
          <div className="rounded-lg bg-[#111318] border border-[#272B33] py-1.5 px-1">
            <div className="text-[11px] text-[#848B98]">Edges</div>
            <div className="text-xs font-mono font-semibold text-[#F4F5F7]">
              {liveAnalysis.edgesSolved}/12
            </div>
          </div>
          <div className="rounded-lg bg-[#111318] border border-[#272B33] py-1.5 px-1">
            <div className="text-[11px] text-[#848B98]">Stickers</div>
            <div className="text-xs font-mono font-semibold text-[#F4F5F7]">
              {liveAnalysis.stickersMatching}/54
            </div>
          </div>
        </div>
      )}

      {!isCubeValid ? (
        <div className="rounded-xl bg-[#ED6666]/10 border border-[#ED6666]/30 p-3 text-xs text-[#ED6666]">
          Cube state is mathematically invalid. Reset the cube to restore hints.
        </div>
      ) : isCubeSolved ? (
        <div className="rounded-xl bg-[#22C98B]/10 border border-[#22C98B]/25 p-3 flex items-center gap-2.5 text-xs text-[#F4F5F7]">
          <CheckCircle2 className="w-4 h-4 text-[#22C98B] shrink-0" aria-hidden="true" />
          <span>Cube is solved. Shuffle or turn a face to activate live hints.</span>
        </div>
      ) : !hintsEnabled ? (
        <div className="rounded-xl bg-[#111318] border border-[#272B33] p-3 text-xs text-[#A0A5AF]">
          Automatic hints are turned off in Settings.
        </div>
      ) : hintStatus === 'calculating' ? (
        <div className="rounded-xl bg-[#111318] border border-[#272B33] p-4 flex items-center gap-2.5 text-xs text-[#F4F5F7]">
          <Loader2 className="w-4 h-4 animate-spin text-[#E7B45C]" aria-hidden="true" />
          <span>Finding the shortest next move for your cube...</span>
        </div>
      ) : hintStatus === 'error' && hintError ? (
        <div className="rounded-xl bg-[#ED6666]/10 border border-[#ED6666]/30 p-3 text-xs text-[#ED6666]">
          {hintError}
        </div>
      ) : hintMove ? (
        <div className="rounded-xl bg-[#111318] border border-[#E7B45C]/35 p-3.5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#E7B45C]">
                NEXT MOVE
              </div>
              <p className="text-sm font-semibold text-[#F4F5F7] leading-snug">
                {humanHeadline}
              </p>
            </div>
            <span
              className="px-2 py-0.5 rounded-md text-[11px] font-semibold text-[#0B0C0F] shrink-0"
              style={{ backgroundColor: FACE_COLORS[hintMove.face] }}
            >
              {FACE_FULL_NAMES[hintMove.face]}
            </span>
          </div>

          <div className="flex items-center justify-between bg-[#171A20] border border-[#272B33] rounded-lg px-3 py-2">
            <div className="flex items-center gap-2.5">
              {renderDirectionIcon()}
              <span className="text-xl font-mono font-bold text-[#F4F5F7]">{hintMove.move}</span>
            </div>
            <span className="text-xs text-[#A0A5AF]">
              {hintMove.totalMovesToSolve}{' '}
              {hintMove.totalMovesToSolve === 1 ? 'move' : 'moves'} to solve
            </span>
          </div>

          {/* Beginner-friendly expandable explanation */}
          <div>
            <button
              type="button"
              onClick={() => setWhyOpen((v) => !v)}
              aria-expanded={whyOpen}
              className="w-full flex items-center justify-between text-xs font-medium text-[#A0A5AF] hover:text-[#F4F5F7] cursor-pointer"
            >
              <span>Why this move?</span>
              {whyOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            {whyOpen && (
              <p className="mt-1.5 text-xs text-[#A0A5AF] leading-relaxed">
                {hintMove.description} It is step 1 of a verified {hintMove.totalMovesToSolve}
                -move path from your exact current cube position
                {hintMove.solutionAnalysis?.optimalityProven ? ' (proven shortest path)' : ''}.
              </p>
            )}
          </div>

          {/* Advanced mode: full optimal path pills */}
          {experienceMode === 'advanced' && hintMove.fullSolution.length > 0 && (
            <div className="rounded-lg bg-[#0B0C0F] border border-[#272B33] p-2 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#A0A5AF]">
                <span className="font-semibold">Optimal Solve Path</span>
                <span className="font-mono text-[#E7B45C]">
                  {hintMove.totalMovesToSolve} moves
                  {hintMove.solutionAnalysis?.optimalityProven ? ' · Optimal' : ''}
                </span>
              </div>
              <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                {hintMove.fullSolution.map((mv, i) => (
                  <span
                    key={`${i}-${mv}`}
                    className={`px-1.5 py-0.5 rounded text-xs font-mono border ${
                      i === 0
                        ? 'bg-[#E7B45C] text-[#0B0C0F] border-[#E7B45C] font-bold'
                        : 'bg-[#171A20] text-[#F4F5F7] border-[#272B33]'
                    }`}
                  >
                    {mv}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-[auto_1fr] gap-2">
            <button
              type="button"
              onClick={triggerHintPreview}
              title="Highlight face & 3D arrow"
              className="h-9 px-3 rounded-lg bg-[#171A20] hover:bg-[#1E222B] border border-[#272B33] text-xs font-medium text-[#F4F5F7] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Highlight</span>
            </button>

            <button
              type="button"
              disabled={isAnimating || isScrambling}
              onClick={applyCurrentHint}
              className="h-9 px-3 rounded-lg bg-[#E7B45C] hover:bg-[#F0C26E] disabled:opacity-40 text-[#0B0C0F] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>
                {hintMove.totalMovesToSolve === 1 ? 'Apply Final Move' : 'Apply & Next'}
              </span>
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-[#111318] border border-[#272B33] p-3 space-y-2.5">
          <p className="text-xs text-[#A0A5AF] leading-relaxed">
            {hintStatus === 'paused'
              ? 'Hint timer paused while cube is animating or solving.'
              : 'See the next move that takes you closer to solving the cube.'}
          </p>
          <button
            type="button"
            disabled={isScrambling || hintStatus === 'paused'}
            onClick={requestHintNow}
            className="w-full h-9 rounded-lg bg-[#171A20] hover:bg-[#1E222B] disabled:opacity-40 border border-[#272B33] hover:border-[#3A404D] text-xs font-semibold text-[#F4F5F7] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#E7B45C]" />
            <span>Get a Hint</span>
          </button>
        </div>
      )}
    </section>
  );
};
