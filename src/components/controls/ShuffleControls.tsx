import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Shuffle, XCircle } from 'lucide-react';
import { useCube } from '../../hooks/useCube';
import { useSettingsStore } from '../../store/settingsStore';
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

  const experienceMode = useSettingsStore((s) => s.experienceMode);

  const [sectionOpen, setSectionOpen] = useState(true);
  const [notationOpen, setNotationOpen] = useState(false);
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
    <section
      className="rounded-xl bg-[#171A20] border border-[#272B33] overflow-hidden"
      aria-label="Random shuffle controls"
    >
      <button
        type="button"
        onClick={() => setSectionOpen((v) => !v)}
        aria-expanded={sectionOpen}
        className="w-full px-3.5 py-3 flex items-center justify-between gap-2 hover:bg-[#1E222B]/60 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-[#F4F5F7]">Shuffle</h3>
          <span className="text-xs font-mono text-[#848B98]">{resolvedLength} moves</span>
        </div>
        {sectionOpen ? (
          <ChevronUp className="w-4 h-4 text-[#A0A5AF]" />
        ) : (
          <ChevronDown className="w-4 h-4 text-[#A0A5AF]" />
        )}
      </button>

      {sectionOpen && (
        <div className="px-3.5 pb-3.5 pt-1 space-y-3 border-t border-[#272B33]">
          <p className="text-xs text-[#A0A5AF] leading-relaxed">
            Mix up your cube and start a new challenge.
          </p>

          {/* Difficulty presets */}
          <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Shuffle difficulty">
            {(
              [
                { id: 10 as const, label: 'Quick' },
                { id: 20 as const, label: 'Standard' },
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
                  aria-pressed={active}
                  className={`h-8 px-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F4F5F7] text-[#0B0C0F] border-[#F4F5F7]'
                      : 'bg-[#111318] text-[#A0A5AF] border-[#272B33] hover:text-[#F4F5F7] hover:border-[#3A404D]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {preset === 'custom' && (
            <div className="flex items-center justify-between gap-2 bg-[#111318] border border-[#272B33] rounded-lg px-3 py-2">
              <label htmlFor="custom-scramble-len" className="text-xs text-[#A0A5AF]">
                Length (1–100):
              </label>
              <input
                id="custom-scramble-len"
                type="number"
                min={1}
                max={100}
                value={customLength}
                onChange={(e) => setCustomLength(e.target.value)}
                className="w-20 h-8 px-2 rounded-md bg-[#0B0C0F] border border-[#272B33] text-xs font-mono text-[#F4F5F7]"
              />
            </div>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleShuffle}
              className="flex-1 h-10 rounded-xl bg-[#27C997] hover:bg-[#2ED9A4] text-[#0B0C0F] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Shuffle className="w-4 h-4" />
              <span>{isScrambling ? 'New Shuffle' : 'Random Shuffle'}</span>
            </button>

            {isScrambling && (
              <button
                type="button"
                onClick={cancelScramble}
                title="Cancel shuffle"
                className="px-3 h-10 rounded-xl bg-[#ED6666]/15 hover:bg-[#ED6666]/25 border border-[#ED6666]/35 text-[#ED6666] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <XCircle className="w-4 h-4" />
                <span>Stop</span>
              </button>
            )}
          </div>

          {isScrambling && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono text-[#A0A5AF]">
                <span>Shuffling...</span>
                <span>
                  {scrambleCompletedMoves}/{scrambleTotalMoves}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-[#0B0C0F] overflow-hidden">
                <div
                  className="h-full bg-[#27C997] transition-all duration-150"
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

          {experienceMode === 'advanced' && scrambleSequence.length > 0 && (
            <div className="pt-1 border-t border-[#272B33]">
              <button
                type="button"
                onClick={() => setNotationOpen((v) => !v)}
                aria-expanded={notationOpen}
                className="w-full flex items-center justify-between text-xs font-medium text-[#A0A5AF] hover:text-[#F4F5F7] py-1 cursor-pointer"
              >
                <span>Scramble Notation ({scrambleSequence.length})</span>
                {notationOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
              {notationOpen && (
                <p className="mt-1.5 p-2.5 rounded-lg bg-[#111318] border border-[#272B33] text-xs font-mono text-[#F4F5F7] leading-relaxed break-words">
                  {formatMoveSequence(scrambleSequence)}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
