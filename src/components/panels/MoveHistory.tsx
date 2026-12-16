import React, { useState } from 'react';
import { ChevronDown, ChevronUp, History } from 'lucide-react';
import { useCube } from '../../hooks/useCube';

export const MoveHistory: React.FC = () => {
  const { moveHistory, redoHistory } = useCube();
  const [open, setOpen] = useState(false);

  return (
    <section
      className="rounded-xl bg-[#171A20] border border-[#272B33] overflow-hidden"
      aria-label="Move history"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full px-4 py-3 flex items-center justify-between gap-2 hover:bg-[#1E222B]/60 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[#A0A5AF]" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-[#F4F5F7]">Move History</h3>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-[#848B98]">
          <span>
            {moveHistory.length}
            {redoHistory.length > 0 ? ` · ${redoHistory.length} redo` : ''}
          </span>
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {open && (
        <div className="px-4 pb-4 pt-2 border-t border-[#272B33]">
          {moveHistory.length === 0 ? (
            <p className="text-xs text-[#848B98]">No moves recorded yet.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
              {moveHistory.map((entry) => (
                <span
                  key={entry.id}
                  title={`${entry.move} (${entry.source})`}
                  className={`px-2 py-0.5 rounded-md text-xs font-mono border ${
                    entry.source === 'scramble'
                      ? 'bg-[#111318] text-[#A0A5AF] border-[#272B33]'
                      : entry.source === 'solver' || entry.source === 'step'
                        ? 'bg-[#27C997]/15 text-[#27C997] border-[#27C997]/30'
                        : 'bg-[#111318] text-[#F4F5F7] border-[#3A404D]'
                  }`}
                >
                  {entry.move}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
