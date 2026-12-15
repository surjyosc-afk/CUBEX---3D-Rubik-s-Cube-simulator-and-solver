import React from 'react';
import { Keyboard, Settings, X } from 'lucide-react';
import { useSettingsStore } from '../../store/settingsStore';
import { SpeedSelector } from '../controls/SpeedSelector';

interface SettingsPanelProps {
  open: boolean;
  onClose: () => void;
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

export const SettingsPanel: React.FC<SettingsPanelProps> = ({ open, onClose }) => {
  const hintsEnabled = useSettingsStore((s) => s.hintsEnabled);
  const setHintsEnabled = useSettingsStore((s) => s.setHintsEnabled);
  const showHintPreviewAnimation = useSettingsStore((s) => s.showHintPreviewAnimation);
  const setShowHintPreviewAnimation = useSettingsStore((s) => s.setShowHintPreviewAnimation);
  const showFaceLabels = useSettingsStore((s) => s.showFaceLabels);
  const setShowFaceLabels = useSettingsStore((s) => s.setShowFaceLabels);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
    >
      <div className="w-full max-w-lg rounded-2xl bg-zinc-900 border border-white/10 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-zinc-300" />
            <h2 className="text-sm font-semibold text-white">Settings & Shortcuts</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-semibold text-zinc-100">Auto-Solve Speed</div>
                <div className="text-[11px] text-zinc-400">
                  Applies immediately to upcoming solver turns
                </div>
              </div>
              <SpeedSelector />
            </div>

            <label className="flex items-center justify-between gap-4 p-3 rounded-xl bg-zinc-950/70 border border-white/[0.06] cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-zinc-100">
                  15-Second Intelligent Hints
                </div>
                <div className="text-[11px] text-zinc-400">
                  Automatically compute Kociemba hints every 15 seconds while unsolved
                </div>
              </div>
              <input
                type="checkbox"
                checked={hintsEnabled}
                onChange={(e) => setHintsEnabled(e.target.checked)}
                className="w-4 h-4 accent-emerald-400 rounded cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 p-3 rounded-xl bg-zinc-950/70 border border-white/[0.06] cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-zinc-100">
                  3D Hint Arrow Pulse
                </div>
                <div className="text-[11px] text-zinc-400">
                  Animate the directional hint arrow overlay over the cube
                </div>
              </div>
              <input
                type="checkbox"
                checked={showHintPreviewAnimation}
                onChange={(e) => setShowHintPreviewAnimation(e.target.checked)}
                className="w-4 h-4 accent-emerald-400 rounded cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 p-3 rounded-xl bg-zinc-950/70 border border-white/[0.06] cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-zinc-100">
                  Show 3D Face Labels
                </div>
                <div className="text-[11px] text-zinc-400">
                  Display U, D, F, B, R, L markers around the cube
                </div>
              </div>
              <input
                type="checkbox"
                checked={showFaceLabels}
                onChange={(e) => setShowFaceLabels(e.target.checked)}
                className="w-4 h-4 accent-emerald-400 rounded cursor-pointer"
              />
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              <Keyboard className="w-3.5 h-3.5" />
              <span>Keyboard Shortcuts</span>
            </div>
            <div className="rounded-xl bg-zinc-950/70 border border-white/[0.06] divide-y divide-white/[0.05]">
              {SHORTCUTS.map((s) => (
                <div
                  key={s.key}
                  className="flex items-center justify-between px-3 py-2 text-xs gap-3"
                >
                  <span className="text-zinc-300">{s.desc}</span>
                  <kbd className="px-2 py-0.5 rounded bg-zinc-800 border border-white/10 font-mono text-[11px] text-zinc-100 shrink-0">
                    {s.key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end px-5 py-3.5 border-t border-white/[0.08] bg-zinc-950/40">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-4 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
