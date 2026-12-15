import React from 'react';
import { Redo2, RefreshCw, RotateCcw, RotateCw, Undo2 } from 'lucide-react';
import {
  FACE_COLOR_NAMES,
  FACE_COLORS,
  type Face,
  type Move,
} from '../../utils/constants';
import { useCube } from '../../hooks/useCube';
import { useSolver } from '../../hooks/useSolver';

const BEGINNER_FACE_NAMES: Record<Face, string> = {
  U: 'Top',
  D: 'Bottom',
  L: 'Left',
  R: 'Right',
  F: 'Front',
  B: 'Back',
  M: 'Mid Vert',
  E: 'Mid Horiz',
  S: 'Mid Ring',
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

  const locked =
    !isCubeValid ||
    isScrambling ||
    solverStatus === 'calculating' ||
    solverStatus === 'running';

  const canUndo = !locked && !isAnimating && moveHistory.length > 0;
  const canRedo = !locked && !isAnimating && redoHistory.length > 0;

  return (
    <section className="space-y-3" aria-label="Manual move controls">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
          Turn Cube Faces
        </h3>
        <span className="text-[11px] text-zinc-500">
          {locked ? 'Locked' : 'Or drag stickers'}
        </span>
      </div>

      {/* Beginner-friendly column legend */}
      <div className="grid grid-cols-[66px_1fr_1fr_1fr] sm:grid-cols-[74px_1fr_1fr_1fr] items-center gap-1.5 text-[10px] font-medium text-zinc-400 px-0.5">
        <span>Face</span>
        <span className="text-center" title="90° Clockwise">
          90° CW
        </span>
        <span className="text-center" title="90° Counter-clockwise (prime)">
          90° CCW
        </span>
        <span className="text-center" title="180° Half turn">
          180° Flip
        </span>
      </div>

      <div className="space-y-1.5">
        {MOVE_ROWS.map((row) => {
          const faceLabel = BEGINNER_FACE_NAMES[row.face];
          const colorName = FACE_COLOR_NAMES[row.face];
          return (
            <div
              key={row.face}
              className="grid grid-cols-[66px_1fr_1fr_1fr] sm:grid-cols-[74px_1fr_1fr_1fr] items-center gap-1.5"
            >
              <div
                className="flex items-center gap-1.5 min-w-0"
                title={`${faceLabel} face (${colorName}) — Notation: ${row.face}`}
              >
                <span
                  className="w-3 h-3 rounded-full ring-1 ring-white/25 shrink-0"
                  style={{ backgroundColor: FACE_COLORS[row.face] }}
                />
                <span className="text-xs font-medium text-zinc-200 truncate">
                  {faceLabel}
                </span>
              </div>

              {row.moves.map((move, colIdx) => {
                const tooltip =
                  colIdx === 0
                    ? `Turn ${faceLabel} (${colorName}) 90° clockwise · Key: ${row.face}`
                    : colIdx === 1
                      ? `Turn ${faceLabel} (${colorName}) 90° counter-clockwise · Key: Shift+${row.face}`
                      : `Turn ${faceLabel} (${colorName}) 180° half turn`;

                return (
                  <button
                    key={move}
                    type="button"
                    disabled={locked}
                    title={tooltip}
                    onClick={() => executeManualMove(move)}
                    className="h-8 rounded-lg bg-zinc-900/90 hover:bg-zinc-800 active:scale-[0.97] disabled:opacity-40 disabled:pointer-events-none border border-white/[0.08] hover:border-white/20 text-xs font-mono font-semibold text-zinc-100 flex items-center justify-center gap-1 transition-all cursor-pointer"
                    aria-label={`Execute move ${move}`}
                  >
                    {colIdx === 0 ? (
                      <RotateCw className="w-3 h-3 text-zinc-400 shrink-0" />
                    ) : colIdx === 1 ? (
                      <RotateCcw className="w-3 h-3 text-zinc-400 shrink-0" />
                    ) : (
                      <RefreshCw className="w-3 h-3 text-zinc-400 shrink-0" />
                    )}
                    <span>{move}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Middle Slice Rows (Vertical & Horizontal) */}
      <div className="pt-1.5 border-t border-white/[0.06] space-y-1.5">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
          Middle Rows (Slices)
        </div>
        {SLICE_ROWS.map((row) => {
          const faceLabel = BEGINNER_FACE_NAMES[row.face];
          const colorName = FACE_COLOR_NAMES[row.face];
          return (
            <div
              key={row.face}
              className="grid grid-cols-[66px_1fr_1fr_1fr] sm:grid-cols-[74px_1fr_1fr_1fr] items-center gap-1.5"
            >
              <div
                className="flex items-center gap-1.5 min-w-0"
                title={`${colorName} — Notation: ${row.face}`}
              >
                <span
                  className="w-3 h-3 rounded-sm ring-1 ring-white/25 shrink-0"
                  style={{ backgroundColor: FACE_COLORS[row.face] }}
                />
                <span className="text-[11px] font-medium text-zinc-300 truncate">
                  {faceLabel}
                </span>
              </div>

              {row.moves.map((move, colIdx) => (
                <button
                  key={move}
                  type="button"
                  disabled={locked}
                  title={`${colorName} — ${colIdx === 0 ? '90° CW' : colIdx === 1 ? '90° CCW' : '180° Flip'}`}
                  onClick={() => executeManualMove(move)}
                  className="h-7 rounded-lg bg-zinc-900/75 hover:bg-zinc-800 active:scale-[0.97] disabled:opacity-40 disabled:pointer-events-none border border-white/[0.08] hover:border-white/20 text-[11px] font-mono font-semibold text-zinc-100 flex items-center justify-center gap-1 transition-all cursor-pointer"
                  aria-label={`Execute move ${move}`}
                >
                  {colIdx === 0 ? (
                    <RotateCw className="w-2.5 h-2.5 text-zinc-400 shrink-0" />
                  ) : colIdx === 1 ? (
                    <RotateCcw className="w-2.5 h-2.5 text-zinc-400 shrink-0" />
                  ) : (
                    <RefreshCw className="w-2.5 h-2.5 text-zinc-400 shrink-0" />
                  )}
                  <span>{move}</span>
                </button>
              ))}
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-3 gap-1.5 pt-1">
        <button
          type="button"
          onClick={undo}
          disabled={!canUndo}
          title="Undo last move (Ctrl+Z)"
          className="flex items-center justify-center gap-1.5 h-8 rounded-lg bg-zinc-900/90 hover:bg-zinc-800 disabled:opacity-35 disabled:pointer-events-none border border-white/[0.08] text-xs font-medium text-zinc-200 transition-all cursor-pointer"
        >
          <Undo2 className="w-3.5 h-3.5" />
          <span>Undo</span>
        </button>

        <button
          type="button"
          onClick={redo}
          disabled={!canRedo}
          title="Redo undone move (Ctrl+Y)"
          className="flex items-center justify-center gap-1.5 h-8 rounded-lg bg-zinc-900/90 hover:bg-zinc-800 disabled:opacity-35 disabled:pointer-events-none border border-white/[0.08] text-xs font-medium text-zinc-200 transition-all cursor-pointer"
        >
          <Redo2 className="w-3.5 h-3.5" />
          <span>Redo</span>
        </button>

        <button
          type="button"
          onClick={resetCube}
          title="Reset to solved cube"
          className="flex items-center justify-center gap-1.5 h-8 rounded-lg bg-zinc-900/90 hover:bg-rose-950/50 hover:border-rose-500/30 hover:text-rose-200 border border-white/[0.08] text-xs font-medium text-zinc-300 transition-all cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset</span>
        </button>
      </div>
    </section>
  );
};
