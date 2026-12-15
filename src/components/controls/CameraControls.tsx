import React from 'react';
import { Compass, Tag } from 'lucide-react';
import { useCube } from '../../hooks/useCube';
import { useSettingsStore } from '../../store/settingsStore';

export const CameraControls: React.FC = () => {
  const { resetCamera } = useCube();
  const showFaceLabels = useSettingsStore((s) => s.showFaceLabels);
  const setShowFaceLabels = useSettingsStore((s) => s.setShowFaceLabels);

  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
      <div className="pointer-events-auto hidden sm:flex items-center px-2.5 py-1.5 rounded-lg bg-zinc-950/80 backdrop-blur-md border border-white/[0.08] text-[11px] text-zinc-400 whitespace-nowrap truncate">
        <span>Drag sticker to turn · Drag background to orbit · Scroll to zoom</span>
      </div>

      <div className="pointer-events-auto flex items-center gap-1.5 ml-auto shrink-0">
        <button
          type="button"
          onClick={() => setShowFaceLabels(!showFaceLabels)}
          title="Show U/D/F/B/R/L labels on the 3D cube"
          aria-pressed={showFaceLabels}
          className={`h-8 px-2.5 rounded-lg backdrop-blur-md border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
            showFaceLabels
              ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
              : 'bg-zinc-950/80 hover:bg-zinc-900 text-zinc-200 border-white/10'
          }`}
        >
          <Tag className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden md:inline">Face Letters</span>
        </button>

        <button
          type="button"
          onClick={resetCamera}
          title="Reset camera view"
          className="h-8 px-2.5 rounded-lg bg-zinc-950/80 hover:bg-zinc-900 backdrop-blur-md border border-white/10 text-xs font-medium text-zinc-200 flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer"
        >
          <Compass className="w-3.5 h-3.5 shrink-0" />
          <span>Reset View</span>
        </button>
      </div>
    </div>
  );
};
