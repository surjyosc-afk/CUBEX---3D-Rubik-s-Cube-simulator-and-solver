import React from 'react';
import { SPEED_OPTIONS } from '../../utils/constants';
import { useSettingsStore } from '../../store/settingsStore';

export const SpeedSelector: React.FC = () => {
  const selectedSpeed = useSettingsStore((s) => s.selectedSpeed);
  const setSpeed = useSettingsStore((s) => s.setSpeed);

  return (
    <div
      className="inline-flex items-center gap-1 bg-[#111318] border border-[#272B33] rounded-xl p-1"
      role="group"
      aria-label="Solving speed"
    >
      {SPEED_OPTIONS.map((opt) => {
        const active = selectedSpeed === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => setSpeed(opt.value)}
            title={`${opt.label} — ${opt.description}`}
            aria-pressed={active}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer ${
              active
                ? 'bg-[#F4F5F7] text-[#0B0C0F]'
                : 'text-[#A0A5AF] hover:text-[#F4F5F7] hover:bg-[#171A20]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
};
