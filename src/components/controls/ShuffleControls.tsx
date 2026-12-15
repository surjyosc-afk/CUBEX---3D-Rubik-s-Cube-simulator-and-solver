import React, { useState } from 'react';
import { Shuffle, XCircle } from 'lucide-react';
import { useCube } from '../../hooks/useCube';
import { formatMoveSequence } from '../../engine/cube/CubeNotation';

type Preset = 10 | 20 | 30 | 'custom';

export const ShuffleControls: React.FC = () => {
  const {
    isScrambling,
    scrambleTotalMoves,
    scrambleCompletedMoves,
    scrambleSequence,
    startScramble,
    cancelScramble,
  } = useCube();

  const [preset, setPreset] = useState<Preset>(20);
  const [customLength, setCustomLength] = useState<string>('25');

  const resolvedLength =
    preset === 'custom'
      ? Math.max(1, Math.min(100, parseInt(customLength, 10) || 20))
      : preset;

  const handleShuffle = () => {
    startScramble(resolvedLength);
  };

  return (
    <section className="space-y-3" aria-label="Random shuffle controls">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Random Shuffle
        </h3>
        <span className="text-[11px] text-zinc-500 font-mono">
          {resolvedLength} moves
        </span>
      </div>

      {/* Difficulty presets */}
      <div className="grid grid-cols-4 gap-1">
        {(
          [
            { id: 10 as const, label: 'Quick' },
            { id: 20 as const, label: 'Std' },
            { id: 30 as const, label: 'Expert' },
            { id: 'custom' as const, label: 'Custom' },
          ] as const
        ).map((item) => {
          const active = preset === item.id;
          return (
            <button
              key={String(item.id)}
              type="button"
              onClick={() => setPreset(item.id)}
              className={`h-7 rounded-lg text-[11px] font-medium border transition-all cursor-pointer ${
                active
                  ? 'bg-zinc-100 text-zinc-950 border-zinc-100 shadow-sm'
                  : 'bg-zinc-900/80 text-zinc-400 border-white/[0.08] hover:text-zinc-200 hover:border-white/20'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {preset === 'custom' && (
        <div className="flex items-center gap-2">
          <label htmlFor="custom-scramble-len" className="text-xs text-zinc-400">
            Length (1–100):
          </label>
          <input
            id="custom-scramble-len"
            type="number"
            min={1}
            max={100}
            value={customLength}
            onChange={(e) => setCustomLength(e.target.value)}
            className="w-20 h-7 px-2 rounded-lg bg-zinc-950 border border-white/15 text-xs font-mono text-zinc-100 focus:outline-none focus:border-zinc-400"
          />
        </div>
      )}

      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={handleShuffle}
          className="flex-1 flex items-center justify-center gap-2 h-9 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 font-semibold text-xs transition-all active:scale-[0.98] cursor-pointer shadow-sm"
        >
          <Shuffle className="w-3.5 h-3.5" />
          <span>{isScrambling ? 'New Shuffle' : 'Random Shuffle'}</span>
        </button>

        {isScrambling && (
          <button
            type="button"
            onClick={cancelScramble}
            title="Cancel shuffle"
            className="px-2.5 h-9 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-medium flex items-center gap-1 transition-all cursor-pointer"
          >
            <XCircle className="w-3.5 h-3.5" />
            <span>Stop</span>
          </button>
        )}
      </div>

      {isScrambling && (
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] font-mono text-zinc-400">
            <span>Scrambling...</span>
            <span>
              {scrambleCompletedMoves}/{scrambleTotalMoves}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden">
            <div
              className="h-full bg-emerald-400 transition-all duration-150"
              style={{
                width: `${
                  scrambleTotalMoves > 0
                    ? Math.round((scrambleCompletedMoves / scrambleTotalMoves) * 100)
                    : 0
                }%`,
              }}
            />
          </div>
        </div>
      )}

      {scrambleSequence.length > 0 && (
        <div className="rounded-xl bg-zinc-950/70 border border-white/[0.06] p-2.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 mb-1">
            Scramble Notation ({scrambleSequence.length})
          </div>
          <p className="text-[11px] font-mono text-zinc-300 leading-relaxed break-words">
            {formatMoveSequence(scrambleSequence)}
          </p>
        </div>
      )}
    </section>
  );
};
