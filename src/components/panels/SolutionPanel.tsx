import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ShieldCheck } from 'lucide-react';
import { useSolver } from '../../hooks/useSolver';

export const SolutionPanel: React.FC = () => {
  const { currentSolution, solutionIndex, solverStatus, solutionAnalysis } = useSolver();
  const [analysisOpen, setAnalysisOpen] = useState(false);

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
            ? 'Computing verified Optimal + Fast solution...'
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

      {/* Collapsible Solution Quality Analysis */}
      {solutionAnalysis && (
        <div className="pt-2 border-t border-white/[0.06]">
          <button
            type="button"
            onClick={() => setAnalysisOpen((v) => !v)}
            aria-expanded={analysisOpen}
            className="w-full flex items-center justify-between text-[11px] font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer"
          >
            <span>Solution Analysis</span>
            <span className="inline-flex items-center gap-1 text-[10px] font-mono text-zinc-400">
              {solutionAnalysis.optimalityProven ? 'Optimal Proven' : 'Fast Fallback'}
              {analysisOpen ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </span>
          </button>

          {analysisOpen && (
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-xl bg-zinc-900/70 border border-white/[0.06] p-2.5 text-[11px]">
              <div>
                <dt className="text-zinc-500 text-[10px]">Strategy</dt>
                <dd className="font-mono text-zinc-200">
                  {solutionAnalysis.strategy === 'optimal'
                    ? 'Optimal (IDA* + PDB)'
                    : 'Fast (Kociemba)'}
                </dd>
              </div>
              <div>
                <dt className="text-zinc-500 text-[10px]">Move Metric</dt>
                <dd className="font-mono text-zinc-200">{solutionAnalysis.metric}</dd>
              </div>
              <div>
                <dt className="text-zinc-500 text-[10px]">Original Length</dt>
                <dd className="font-mono text-zinc-200">
                  {solutionAnalysis.originalLength} moves
                </dd>
              </div>
              <div>
                <dt className="text-zinc-500 text-[10px]">Optimized Length</dt>
                <dd className="font-mono text-emerald-300 font-semibold">
                  {solutionAnalysis.optimizedLength} moves
                </dd>
              </div>
              <div>
                <dt className="text-zinc-500 text-[10px]">Search Duration</dt>
                <dd className="font-mono text-zinc-200">{solutionAnalysis.durationMs} ms</dd>
              </div>
              <div>
                <dt className="text-zinc-500 text-[10px]">Optimality Proven</dt>
                <dd
                  className={`font-mono font-semibold ${
                    solutionAnalysis.optimalityProven ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {solutionAnalysis.optimalityProven ? 'Yes' : 'No (Budget)'}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-zinc-500 text-[10px]">History Upper Bound</dt>
                <dd className="font-mono text-zinc-200">
                  {solutionAnalysis.hasUpperBound
                    ? `Available (${solutionAnalysis.upperBound} moves)`
                    : 'None'}
                </dd>
              </div>
            </dl>
          )}
        </div>
      )}
    </section>
  );
};
