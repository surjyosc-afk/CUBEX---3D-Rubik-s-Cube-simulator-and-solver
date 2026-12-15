import React from 'react';
import { SPEED_OPTIONS } from '../../utils/constants';
import { useSettingsStore } from '../../store/settingsStore';

export const SpeedSelector: React.FC = () => {
  const selectedSpeed = useSettingsStore((s) => s.selectedSpeed);
  const setSpeed = useSettingsStore((s) => s.setSpeed);

  return (
    <div className="flex items-center gap-1 bg-zinc-950/90 border border-white/[0.08] rounded-xl p-1" role="group" aria-label="Solving speed">
      {SPEED_OPTIONS.map((opt) => {
        const active = selectedSpeed === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => setSpeed(opt.value)}
            title={`${opt.label} — ${opt.description}`}
            aria-pressed={active}
            className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold transition-all cursor-pointer ${
              active
                ? 'bg-zinc-100 text-zinc-950 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
};
