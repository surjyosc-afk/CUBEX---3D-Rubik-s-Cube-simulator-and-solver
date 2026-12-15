import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { useSolver } from '../../hooks/useSolver';

export const SolutionPanel: React.FC = () => {
  const { currentSolution, solutionIndex, solverStatus } = useSolver();

  return (
    <section
      className="rounded-2xl bg-zinc-950/75 border border-white/[0.08] p-3.5 space-y-2.5"
      aria-label="Solution sequence"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
          Solution Sequence
        </h3>
        {currentSolution.length > 0 && (
          <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{currentSolution.length} moves</span>
          </span>
        )}
      </div>

      {currentSolution.length === 0 ? (
        <p className="text-xs text-zinc-500 leading-relaxed">
          {solverStatus === 'calculating'
            ? 'Computing verified Two-Phase Kociemba solution...'
            : 'Press AUTO SOLVE to compute and animate a verified solution from the current cube state.'}
        </p>
      ) : (
        <div className="flex flex-wrap gap-1 max-h-36 overflow-y-auto pr-1">
          {currentSolution.map((move, idx) => {
            const isCompleted = idx < solutionIndex;
            const isCurrent = idx === solutionIndex && solverStatus === 'running';
            return (
              <span
                key={`${idx}-${move}`}
                className={`px-1.5 py-0.5 rounded text-[11px] font-mono font-semibold border transition-all ${
                  isCurrent
                    ? 'bg-emerald-400 text-zinc-950 border-emerald-300 scale-105 shadow-sm'
                    : isCompleted
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25'
                      : 'bg-zinc-900 text-zinc-300 border-white/[0.08]'
                }`}
              >
                {move}
              </span>
            );
          })}
        </div>
      )}
    </section>
  );
};
