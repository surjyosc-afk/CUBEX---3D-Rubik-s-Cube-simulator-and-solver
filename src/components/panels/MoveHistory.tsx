import React from 'react';
import { History } from 'lucide-react';
import { useCube } from '../../hooks/useCube';

export const MoveHistory: React.FC = () => {
  const { moveHistory, redoHistory } = useCube();

  return (
    <section
      className="rounded-2xl bg-zinc-950/75 border border-white/[0.08] p-3.5 space-y-2.5"
      aria-label="Move history"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <History className="w-3.5 h-3.5 text-zinc-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
            Move History
          </h3>
        </div>
        <span className="text-[11px] font-mono text-zinc-500">
          {moveHistory.length} {moveHistory.length === 1 ? 'move' : 'moves'}
          {redoHistory.length > 0 ? ` · ${redoHistory.length} redo` : ''}
        </span>
      </div>

      {moveHistory.length === 0 ? (
        <p className="text-xs text-zinc-500">No moves recorded yet.</p>
      ) : (
        <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto pr-1">
          {moveHistory.map((entry) => (
            <span
              key={entry.id}
              title={`${entry.move} (${entry.source})`}
              className={`px-1.5 py-0.5 rounded text-[11px] font-mono border ${
                entry.source === 'scramble'
                  ? 'bg-zinc-900/90 text-zinc-400 border-white/[0.06]'
                  : entry.source === 'solver' || entry.source === 'step'
                    ? 'bg-teal-500/10 text-teal-300 border-teal-500/20'
                    : 'bg-zinc-800/80 text-zinc-100 border-white/10'
              }`}
            >
              {entry.move}
            </span>
          ))}
        </div>
      )}
    </section>
  );
};
