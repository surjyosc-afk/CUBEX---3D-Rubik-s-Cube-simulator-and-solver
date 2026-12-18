import React, { useEffect } from 'react';
import { Keyboard, RotateCcw, Settings, X } from 'lucide-react';
import { useSettingsStore } from '../../store/settingsStore';
import { SpeedSelector } from '../controls/SpeedSelector';

interface SettingsPanelProps {
  open: boolean;
  onClose: () => void;
  onReopenTour?: () => void;
}

const SHORTCUTS = [
  { key: 'R / L / U / D / F / B', desc: 'Rotate face 90° clockwise' },
  { key: 'Shift + Face Key', desc: 'Rotate face 90° counterclockwise' },
  { key: 'Space', desc: 'Pause / Resume auto-solver' },
  { key: 'S', desc: 'Random 20-move shuffle' },
  { key: 'Enter', desc: 'Start Auto Solve' },
  { key: 'Ctrl + Z / Ctrl + Y', desc: 'Undo / Redo' },
  { key: 'Esc', desc: 'Cancel / stop active operation' },
];

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  open,
  onClose,
  onReopenTour,
}) => {
  const experienceMode = useSettingsStore((s) => s.experienceMode);
  const setExperienceMode = useSettingsStore((s) => s.setExperienceMode);
  const solverStrategy = useSettingsStore((s) => s.solverStrategy);
  const setSolverStrategy = useSettingsStore((s) => s.setSolverStrategy);
  const hintsEnabled = useSettingsStore((s) => s.hintsEnabled);
  const setHintsEnabled = useSettingsStore((s) => s.setHintsEnabled);
  const showHintPreviewAnimation = useSettingsStore((s) => s.showHintPreviewAnimation);
  const setShowHintPreviewAnimation = useSettingsStore((s) => s.setShowHintPreviewAnimation);
  const showFaceLabels = useSettingsStore((s) => s.showFaceLabels);
  const setShowFaceLabels = useSettingsStore((s) => s.setShowFaceLabels);
  const reducedMotion = useSettingsStore((s) => s.reducedMotion);
  const setReducedMotion = useSettingsStore((s) => s.setReducedMotion);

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[#111318] border border-[#272B33] shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#272B33]">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-[#A0A5AF]" />
            <h2 className="text-base font-semibold text-[#F4F5F7]">Settings &amp; Preferences</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#171A20] text-[#A0A5AF] hover:text-[#F4F5F7] cursor-pointer"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Experience Mode */}
          <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#171A20] border border-[#272B33]">
            <div>
              <div className="text-sm font-medium text-[#F4F5F7]">Experience Mode</div>
              <div className="text-xs text-[#A0A5AF]">
                Beginner simplifies controls; Advanced shows full notation &amp; analysis
              </div>
            </div>
            <div className="inline-flex rounded-lg bg-[#111318] border border-[#272B33] p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setExperienceMode('beginner')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  experienceMode === 'beginner'
                    ? 'bg-[#27C997] text-[#0B0C0F]'
                    : 'text-[#A0A5AF]'
                }`}
              >
                Beginner
              </button>
              <button
                type="button"
                onClick={() => setExperienceMode('advanced')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  experienceMode === 'advanced'
                    ? 'bg-[#F4F5F7] text-[#0B0C0F]'
                    : 'text-[#A0A5AF]'
                }`}
              >
                Advanced
              </button>
            </div>
          </div>

          {/* Solver Strategy */}
          <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#171A20] border border-[#272B33]">
            <div>
              <div className="text-sm font-medium text-[#F4F5F7]">Solver Strategy</div>
              <div className="text-xs text-[#A0A5AF]">
                Hybrid combines Optimal IDA* + Fast Kociemba fallback
              </div>
            </div>
            <div className="inline-flex rounded-lg bg-[#111318] border border-[#272B33] p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setSolverStrategy('hybrid')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  solverStrategy === 'hybrid'
                    ? 'bg-[#27C997] text-[#0B0C0F]'
                    : 'text-[#A0A5AF]'
                }`}
              >
                Optimal
              </button>
              <button
                type="button"
                onClick={() => setSolverStrategy('fast')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  solverStrategy === 'fast'
                    ? 'bg-[#F4F5F7] text-[#0B0C0F]'
                    : 'text-[#A0A5AF]'
                }`}
              >
                Fast
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 px-1">
            <div>
              <div className="text-sm font-medium text-[#F4F5F7]">Auto-Solve Speed</div>
              <div className="text-xs text-[#A0A5AF]">Applies immediately to upcoming moves</div>
            </div>
            <SpeedSelector />
          </div>

          <div className="space-y-2">
            <label className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#171A20] border border-[#272B33] cursor-pointer">
              <div>
                <div className="text-sm font-medium text-[#F4F5F7]">15-Second Intelligent Hints</div>
                <div className="text-xs text-[#A0A5AF]">
                  Compute optimal hints every 15 seconds while unsolved
                </div>
              </div>
              <input
                type="checkbox"
                checked={hintsEnabled}
                onChange={(e) => setHintsEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#27C997] rounded cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#171A20] border border-[#272B33] cursor-pointer">
              <div>
                <div className="text-sm font-medium text-[#F4F5F7]">3D Hint Arrow Pulse</div>
                <div className="text-xs text-[#A0A5AF]">
                  Animate the directional hint arrow over the cube
                </div>
              </div>
              <input
                type="checkbox"
                checked={showHintPreviewAnimation}
                onChange={(e) => setShowHintPreviewAnimation(e.target.checked)}
                className="w-4 h-4 accent-[#27C997] rounded cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#171A20] border border-[#272B33] cursor-pointer">
              <div>
                <div className="text-sm font-medium text-[#F4F5F7]">Show 3D Face Letters</div>
                <div className="text-xs text-[#A0A5AF]">
                  Display U, D, F, B, R, L markers around the cube
                </div>
              </div>
              <input
                type="checkbox"
                checked={showFaceLabels}
                onChange={(e) => setShowFaceLabels(e.target.checked)}
                className="w-4 h-4 accent-[#27C997] rounded cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#171A20] border border-[#272B33] cursor-pointer">
              <div>
                <div className="text-sm font-medium text-[#F4F5F7]">Reduce Motion</div>
                <div className="text-xs text-[#A0A5AF]">
                  Disable decorative floating &amp; pulse animations
                </div>
              </div>
              <input
                type="checkbox"
                checked={reducedMotion}
                onChange={(e) => setReducedMotion(e.target.checked)}
                className="w-4 h-4 accent-[#27C997] rounded cursor-pointer"
              />
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#A0A5AF]">
              <Keyboard className="w-3.5 h-3.5" />
              <span>Keyboard Shortcuts</span>
            </div>
            <div className="rounded-xl bg-[#171A20] border border-[#272B33] divide-y divide-[#272B33]">
              {SHORTCUTS.map((s) => (
                <div key={s.key} className="flex items-center justify-between px-3 py-2 text-xs gap-3">
                  <span className="text-[#A0A5AF]">{s.desc}</span>
                  <kbd className="px-2 py-0.5 rounded bg-[#111318] border border-[#272B33] font-mono text-xs text-[#F4F5F7] shrink-0">
                    {s.key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-t border-[#272B33] bg-[#0B0C0F]/60">
          {onReopenTour ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onReopenTour();
              }}
              className="h-9 px-3 rounded-lg bg-[#171A20] hover:bg-[#1E222B] border border-[#272B33] text-xs font-medium text-[#F4F5F7] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Replay Quick Tour</span>
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg bg-[#F4F5F7] hover:bg-white text-[#0B0C0F] text-xs font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
