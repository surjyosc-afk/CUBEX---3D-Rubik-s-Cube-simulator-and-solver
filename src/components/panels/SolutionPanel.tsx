import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ShieldCheck } from 'lucide-react';
import { useSolver } from '../../hooks/useSolver';

export const SolutionPanel: React.FC = () => {
  const { currentSolution, solutionIndex, solverStatus, solutionAnalysis } = useSolver();
  const [analysisOpen, setAnalysisOpen] = useState(false);

  return (
    <section
      className="rounded-xl bg-[#171A20] border border-[#272B33] p-4 space-y-3"
      aria-label="Solution sequence"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#F4F5F7]">Solution</h3>
        {currentSolution.length > 0 && (
          <span className="inline-flex items-center gap-1 text-xs font-mono text-[#22C98B]">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {solutionIndex}/{currentSolution.length} moves
            </span>
          </span>
        )}
      </div>

      {currentSolution.length === 0 ? (
        <p className="text-xs text-[#A0A5AF] leading-relaxed">
          {solverStatus === 'calculating' || solverStatus === 'verifying'
            ? 'Calculating and verifying optimal + fast solution...'
            : 'Press Auto Solve to compute and animate a verified solution.'}
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
          {currentSolution.map((move, idx) => {
            const isCompleted = idx < solutionIndex;
            const isCurrent = idx === solutionIndex && solverStatus === 'running';
            return (
              <span
                key={`${idx}-${move}`}
                className={`px-2 py-0.5 rounded-md text-xs font-mono font-semibold border transition-colors ${
                  isCurrent
                    ? 'bg-[#27C997] text-[#0B0C0F] border-[#27C997]'
                    : isCompleted
                      ? 'bg-[#22C98B]/15 text-[#22C98B] border-[#22C98B]/30'
                      : 'bg-[#111318] text-[#F4F5F7] border-[#272B33]'
                }`}
              >
                {move}
              </span>
            );
          })}
        </div>
      )}

      {solutionAnalysis && (
        <div className="pt-2.5 border-t border-[#272B33]">
          <button
            type="button"
            onClick={() => setAnalysisOpen((v) => !v)}
            aria-expanded={analysisOpen}
            className="w-full flex items-center justify-between text-xs font-medium text-[#A0A5AF] hover:text-[#F4F5F7] transition-colors cursor-pointer"
          >
            <span>Solution Analysis</span>
            <span className="inline-flex items-center gap-1 text-xs font-mono text-[#848B98]">
              {solutionAnalysis.optimalityProven ? 'Optimal Proven' : 'Fast Mode'}
              {analysisOpen ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </span>
          </button>

          {analysisOpen && (
            <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg bg-[#111318] border border-[#272B33] p-3 text-xs">
              <div>
                <dt className="text-[#848B98] text-[11px]">Strategy</dt>
                <dd className="font-mono text-[#F4F5F7]">
                  {solutionAnalysis.strategy === 'optimal'
                    ? 'Optimal (IDA* + PDB)'
                    : 'Fast (Kociemba)'}
                </dd>
              </div>
              <div>
                <dt className="text-[#848B98] text-[11px]">Move Metric</dt>
                <dd className="font-mono text-[#F4F5F7]">{solutionAnalysis.metric}</dd>
              </div>
              <div>
                <dt className="text-[#848B98] text-[11px]">Original Length</dt>
                <dd className="font-mono text-[#F4F5F7]">
                  {solutionAnalysis.originalLength} moves
                </dd>
              </div>
              <div>
                <dt className="text-[#848B98] text-[11px]">Optimized Length</dt>
                <dd className="font-mono text-[#22C98B] font-semibold">
                  {solutionAnalysis.optimizedLength} moves
                </dd>
              </div>
              <div>
                <dt className="text-[#848B98] text-[11px]">Search Duration</dt>
                <dd className="font-mono text-[#F4F5F7]">{solutionAnalysis.durationMs} ms</dd>
              </div>
              <div>
                <dt className="text-[#848B98] text-[11px]">Optimality Proven</dt>
                <dd
                  className={`font-mono font-semibold ${
                    solutionAnalysis.optimalityProven ? 'text-[#22C98B]' : 'text-[#E7B45C]'
                  }`}
                >
                  {solutionAnalysis.optimalityProven ? 'Yes' : 'No (Budget)'}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[#848B98] text-[11px]">History Upper Bound</dt>
                <dd className="font-mono text-[#F4F5F7]">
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
