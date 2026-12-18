import React, { useEffect, useState } from 'react';
import { BarChart3, RotateCcw, X } from 'lucide-react';
import { formatDurationMs, formatDurationPrecise } from '../../utils/helpers';
import { useSettingsStore } from '../../store/settingsStore';

interface StatisticsPanelProps {
  open: boolean;
  onClose: () => void;
}

export const StatisticsPanel: React.FC<StatisticsPanelProps> = ({ open, onClose }) => {
  const statistics = useSettingsStore((s) => s.statistics);
  const sessionStartedAt = useSettingsStore((s) => s.sessionStartedAt);
  const resetStatistics = useSettingsStore((s) => s.resetStatistics);

  const [sessionDurationMs, setSessionDurationMs] = useState(
    () => Date.now() - sessionStartedAt
  );

  useEffect(() => {
    if (!open) return;
    setSessionDurationMs(Date.now() - sessionStartedAt);
    const id = setInterval(() => {
      setSessionDurationMs(Date.now() - sessionStartedAt);
    }, 1000);
    return () => clearInterval(id);
  }, [open, sessionStartedAt]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const avgSolveTimeMs =
    statistics.completedSolves > 0
      ? statistics.totalSolvingTimeMs / statistics.completedSolves
      : null;

  const items = [
    { label: 'Total Scrambles', value: String(statistics.totalScrambles) },
    { label: 'Total Manual Moves', value: String(statistics.totalManualMoves) },
    { label: 'Total Solver Moves', value: String(statistics.totalSolverMoves) },
    { label: 'Completed Solves', value: String(statistics.completedSolves) },
    {
      label: 'Average Solving Time',
      value: avgSolveTimeMs !== null ? formatDurationPrecise(avgSolveTimeMs) : '—',
    },
    {
      label: 'Best Solving Time',
      value:
        statistics.bestSolvingTimeMs !== null
          ? formatDurationPrecise(statistics.bestSolvingTimeMs)
          : '—',
    },
    { label: 'Current Session Duration', value: formatDurationMs(sessionDurationMs) },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Session Statistics"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#111318] border border-[#272B33] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#272B33]">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#27C997]" />
            <h2 className="text-sm font-semibold text-[#F4F5F7]">Session Statistics</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#171A20] text-[#A0A5AF] hover:text-[#F4F5F7] cursor-pointer"
            aria-label="Close statistics"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[65vh] overflow-y-auto">
          {items.map((item, idx) => (
            <div
              key={item.label}
              className={`rounded-xl bg-[#0B0C0F] border border-[#272B33] p-3 ${
                idx === items.length - 1 ? 'sm:col-span-2' : ''
              }`}
            >
              <div className="text-xs text-[#A0A5AF]">{item.label}</div>
              <div className="text-lg font-mono font-bold text-[#F4F5F7] mt-0.5">{item.value}</div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-t border-[#272B33] bg-[#0B0C0F]/60">
          <button
            type="button"
            onClick={resetStatistics}
            className="h-9 px-3 rounded-lg bg-[#ED6666]/10 hover:bg-[#ED6666]/20 border border-[#ED6666]/30 text-xs font-medium text-[#ED6666] flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Statistics</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg bg-[#27C997] hover:bg-[#2ED9A4] text-[#0B0C0F] text-xs font-semibold cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
