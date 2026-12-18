import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Redo2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Undo2,
} from 'lucide-react';
import {
  FACE_COLOR_NAMES,
  FACE_COLORS,
  type Face,
  type Move,
} from '../../utils/constants';
import { isBusySolverStatus } from '../../engine/solver/SolutionPlan';
import { useCube } from '../../hooks/useCube';
import { useSolver } from '../../hooks/useSolver';
import { useSettingsStore } from '../../store/settingsStore';

const BEGINNER_FACE_NAMES: Record<Face, string> = {
  U: 'Top',
  D: 'Bottom',
  L: 'Left',
  R: 'Right',
  F: 'Front',
  B: 'Back',
  M: 'Vert',
  E: 'Horiz',
  S: 'Ring',
};

const MOVE_ROWS: readonly { face: Face; moves: readonly [Move, Move, Move] }[] = [
  { face: 'U', moves: ['U', "U'", 'U2'] },
  { face: 'D', moves: ['D', "D'", 'D2'] },
  { face: 'L', moves: ['L', "L'", 'L2'] },
  { face: 'R', moves: ['R', "R'", 'R2'] },
  { face: 'F', moves: ['F', "F'", 'F2'] },
  { face: 'B', moves: ['B', "B'", 'B2'] },
];

const SLICE_ROWS: readonly { face: Face; moves: readonly [Move, Move, Move] }[] = [
  { face: 'M', moves: ['M', "M'", 'M2'] },
  { face: 'E', moves: ['E', "E'", 'E2'] },
  { face: 'S', moves: ['S', "S'", 'S2'] },
];

export const ManualControls: React.FC = () => {
  const {
    isCubeValid,
    isAnimating,
    isScrambling,
    moveHistory,
    redoHistory,
    executeManualMove,
    undo,
    redo,
    resetCube,
  } = useCube();
  const { solverStatus } = useSolver();
  const experienceMode = useSettingsStore((s) => s.experienceMode);

  const [manualOpen, setManualOpen] = useState(true);
  const [confirmingReset, setConfirmingReset] = useState(false);

  const locked =
    !isCubeValid ||
    isScrambling ||
    isBusySolverStatus(solverStatus) ||
    (solverStatus === 'paused' && isAnimating);

  const canUndo = !locked && !isAnimating && moveHistory.length > 0;
  const canRedo = !locked && !isAnimating && redoHistory.length > 0;

  const handleResetClick = () => {
    // Require lightweight confirmation only when user has significant progress (>= 6 moves)
    if (moveHistory.length >= 6 && !confirmingReset) {
      setConfirmingReset(true);
      return;
    }
    setConfirmingReset(false);
    resetCube();
  };

  return (
    <div className="space-y-3">
      {/* Section B: Manual Controls */}
      <section
        className="rounded-xl bg-[#171A20] border border-[#272B33] overflow-hidden"
        aria-label="Manual move controls"
      >
        <button
          type="button"
          onClick={() => setManualOpen((v) => !v)}
          aria-expanded={manualOpen}
          className="w-full px-3.5 py-3 flex items-center justify-between gap-2 hover:bg-[#1E222B]/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-[#F4F5F7]">
              {experienceMode === 'beginner' ? 'Turn Faces' : 'Manual Controls'}
            </h3>
            <span className="text-xs text-[#848B98]">
              {locked ? 'Locked' : 'Or drag 3D stickers'}
            </span>
          </div>
          {manualOpen ? (
            <ChevronUp className="w-4 h-4 text-[#A0A5AF]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#A0A5AF]" />
          )}
        </button>

        {manualOpen && (
          <div className="px-3.5 pb-3.5 pt-2 space-y-3 border-t border-[#272B33]">
            {experienceMode === 'beginner' ? (
              <>
                <p className="text-xs text-[#A0A5AF] leading-relaxed">
                  Tap clockwise (↻) or counter-clockwise (↺) to turn any side of the cube.
                </p>

                <div className="grid grid-cols-[minmax(68px,1fr)_1fr_1fr] items-center gap-1.5 text-[11px] font-medium text-[#848B98] px-0.5">
                  <span>Side</span>
                  <span className="text-center">Clockwise</span>
                  <span className="text-center">Counter-CW</span>
                </div>

                <div className="space-y-1.5">
                  {MOVE_ROWS.map((row) => {
                    const faceLabel = BEGINNER_FACE_NAMES[row.face];
                    const colorName = FACE_COLOR_NAMES[row.face];
                    const [cwMove, ccwMove] = row.moves;
                    return (
                      <div
                        key={row.face}
                        className="grid grid-cols-[minmax(68px,1fr)_1fr_1fr] items-center gap-1.5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full ring-1 ring-white/25 shrink-0"
                            style={{ backgroundColor: FACE_COLORS[row.face] }}
                            aria-hidden="true"
                          />
                          <span className="text-xs font-medium text-[#F4F5F7] truncate">
                            {faceLabel}
                          </span>
                        </div>

                        <button
                          type="button"
                          disabled={locked}
                          title={`Turn ${faceLabel} (${colorName}) 90° clockwise · Key: ${row.face}`}
                          onClick={() => executeManualMove(cwMove)}
                          aria-label={`Execute move ${cwMove}`}
                          className="h-9 rounded-lg bg-[#111318] hover:bg-[#1E222B] disabled:opacity-40 disabled:pointer-events-none border border-[#272B33] hover:border-[#3A404D] text-xs font-medium text-[#F4F5F7] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <RotateCw className="w-3.5 h-3.5 text-[#A0A5AF]" />
                          <span className="font-mono">{cwMove}</span>
                        </button>

                        <button
                          type="button"
                          disabled={locked}
                          title={`Turn ${faceLabel} (${colorName}) 90° counter-clockwise · Key: Shift+${row.face}`}
                          onClick={() => executeManualMove(ccwMove)}
                          aria-label={`Execute move ${ccwMove}`}
                          className="h-9 rounded-lg bg-[#111318] hover:bg-[#1E222B] disabled:opacity-40 disabled:pointer-events-none border border-[#272B33] hover:border-[#3A404D] text-xs font-medium text-[#F4F5F7] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-[#A0A5AF]" />
                          <span className="font-mono">{ccwMove}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-[minmax(60px,0.9fr)_1fr_1fr_1fr] items-center gap-1.5 text-[11px] font-medium text-[#848B98] px-0.5">
                  <span>Face</span>
                  <span className="text-center">CW</span>
                  <span className="text-center">CCW</span>
                  <span className="text-center">180°</span>
                </div>

                <div className="space-y-1.5">
                  {MOVE_ROWS.map((row) => {
                    const faceLabel = BEGINNER_FACE_NAMES[row.face];
                    const colorName = FACE_COLOR_NAMES[row.face];
                    return (
                      <div
                        key={row.face}
                        className="grid grid-cols-[minmax(60px,0.9fr)_1fr_1fr_1fr] items-center gap-1.5"
                      >
                        <div
                          className="flex items-center gap-1.5 min-w-0"
                          title={`${faceLabel} (${colorName}) — Notation: ${row.face}`}
                        >
                          <span
                            className="w-3 h-3 rounded-full ring-1 ring-white/25 shrink-0"
                            style={{ backgroundColor: FACE_COLORS[row.face] }}
                            aria-hidden="true"
                          />
                          <span className="text-xs font-medium text-[#F4F5F7] truncate">
                            {faceLabel}
                          </span>
                        </div>

                        {row.moves.map((move, colIdx) => (
                          <button
                            key={move}
                            type="button"
                            disabled={locked}
                            title={`Turn ${faceLabel} (${colorName}) ${colIdx === 0 ? '90° clockwise' : colIdx === 1 ? '90° counter-clockwise' : '180°'}`}
                            onClick={() => executeManualMove(move)}
                            aria-label={`Execute move ${move}`}
                            className="h-8 rounded-lg bg-[#111318] hover:bg-[#1E222B] disabled:opacity-40 disabled:pointer-events-none border border-[#272B33] hover:border-[#3A404D] text-xs font-mono font-semibold text-[#F4F5F7] flex items-center justify-center gap-1 transition-colors cursor-pointer"
                          >
                            {colIdx === 0 ? (
                              <RotateCw className="w-3 h-3 text-[#848B98]" />
                            ) : colIdx === 1 ? (
                              <RotateCcw className="w-3 h-3 text-[#848B98]" />
                            ) : (
                              <RefreshCw className="w-3 h-3 text-[#848B98]" />
                            )}
                            <span>{move}</span>
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </div>

                {/* Middle Slices */}
                <div className="pt-2 border-t border-[#272B33] space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#848B98]">
                    Middle Slices
                  </div>
                  {SLICE_ROWS.map((row) => {
                    const faceLabel = BEGINNER_FACE_NAMES[row.face];
                    const colorName = FACE_COLOR_NAMES[row.face];
                    return (
                      <div
                        key={row.face}
                        className="grid grid-cols-[minmax(60px,0.9fr)_1fr_1fr_1fr] items-center gap-1.5"
                      >
                        <div className="flex items-center gap-1.5 min-w-0" title={colorName}>
                          <span
                            className="w-3 h-3 rounded-sm ring-1 ring-white/25 shrink-0"
                            style={{ backgroundColor: FACE_COLORS[row.face] }}
                            aria-hidden="true"
                          />
                          <span className="text-xs font-medium text-[#A0A5AF] truncate">
                            {faceLabel}
                          </span>
                        </div>

                        {row.moves.map((move, colIdx) => (
                          <button
                            key={move}
                            type="button"
                            disabled={locked}
                            title={`${colorName} · ${colIdx === 0 ? '90° CW' : colIdx === 1 ? '90° CCW' : '180°'}`}
                            onClick={() => executeManualMove(move)}
                            aria-label={`Execute move ${move}`}
                            className="h-8 rounded-lg bg-[#111318] hover:bg-[#1E222B] disabled:opacity-40 disabled:pointer-events-none border border-[#272B33] hover:border-[#3A404D] text-xs font-mono font-semibold text-[#F4F5F7] flex items-center justify-center gap-1 transition-colors cursor-pointer"
                          >
                            <span>{move}</span>
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </section>

      {/* Section C: History (Undo, Redo, Reset) */}
      <section
        className="rounded-xl bg-[#171A20] border border-[#272B33] p-3.5 space-y-2.5"
        aria-label="History controls"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#F4F5F7]">History</h3>
          <span className="text-xs font-mono text-[#848B98]">{moveHistory.length} moves</span>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            className="h-9 rounded-lg bg-[#111318] hover:bg-[#1E222B] disabled:opacity-35 disabled:pointer-events-none border border-[#272B33] text-xs font-medium text-[#F4F5F7] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Undo</span>
          </button>

          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            title="Redo (Ctrl+Y)"
            className="h-9 rounded-lg bg-[#111318] hover:bg-[#1E222B] disabled:opacity-35 disabled:pointer-events-none border border-[#272B33] text-xs font-medium text-[#F4F5F7] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
            <span>Redo</span>
          </button>

          <button
            type="button"
            onClick={handleResetClick}
            title="Reset to solved cube"
            className={`h-9 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              confirmingReset
                ? 'bg-[#ED6666] text-[#0B0C0F] border-[#ED6666] font-semibold'
                : 'bg-[#111318] hover:bg-[#ED6666]/15 hover:border-[#ED6666]/40 hover:text-[#ED6666] border-[#272B33] text-[#A0A5AF]'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{confirmingReset ? 'Confirm?' : 'Reset'}</span>
          </button>
        </div>

        {confirmingReset && (
          <div className="flex items-center justify-between text-xs text-[#A0A5AF] pt-0.5">
            <span>Return cube to solved state?</span>
            <button
              type="button"
              onClick={() => setConfirmingReset(false)}
              className="text-xs text-[#F4F5F7] underline cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
