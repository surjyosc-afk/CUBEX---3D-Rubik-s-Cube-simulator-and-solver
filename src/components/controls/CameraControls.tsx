import React, { useEffect, useState } from 'react';
import { Compass, HelpCircle, Maximize2, Minimize2, Tag, X } from 'lucide-react';
import { useCube } from '../../hooks/useCube';
import { useSettingsStore } from '../../store/settingsStore';

interface CameraControlsProps {
  canvasContainerRef?: React.RefObject<HTMLDivElement | null>;
}

export const CameraControls: React.FC<CameraControlsProps> = ({ canvasContainerRef }) => {
  const { resetCamera } = useCube();
  const showFaceLabels = useSettingsStore((s) => s.showFaceLabels);
  const setShowFaceLabels = useSettingsStore((s) => s.setShowFaceLabels);

  const [helpOpen, setHelpOpen] = useState(false);
  const [isCanvasFullscreen, setIsCanvasFullscreen] = useState(false);

  const fullscreenSupported =
    typeof document !== 'undefined' &&
    typeof document.documentElement?.requestFullscreen === 'function';

  useEffect(() => {
    const onFs = () => {
      setIsCanvasFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleCanvasFullscreen = async () => {
    if (!fullscreenSupported) return;
    try {
      if (!document.fullscreenElement) {
        const target = canvasContainerRef?.current ?? document.documentElement;
        await target.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial
    }
  };

  return (
    <>
      {/* Accessible interactive help popover (click/tap, never hover-only) */}
      {helpOpen && (
        <div
          role="region"
          aria-label="Cube interaction guide"
          className="absolute top-3 right-3 z-20 w-64 rounded-xl bg-[#111318]/95 border border-[#272B33] p-3 text-xs text-[#A0A5AF] shadow-xl space-y-1.5"
        >
          <div className="flex items-center justify-between text-[#F4F5F7] font-semibold">
            <span>How to interact</span>
            <button
              type="button"
              onClick={() => setHelpOpen(false)}
              aria-label="Close interaction guide"
              className="p-1 rounded hover:bg-[#171A20] text-[#A0A5AF] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p>
            <strong className="text-[#F4F5F7]">Turn a layer:</strong> Drag any sticker on the cube.
          </p>
          <p>
            <strong className="text-[#F4F5F7]">Orbit / Zoom:</strong> Drag background or scroll / pinch.
          </p>
          <p>
            <strong className="text-[#F4F5F7]">Reset view:</strong> Double-click canvas or press Reset View.
          </p>
        </div>
      )}

      {/* Minimal top-right help trigger */}
      <div className="pointer-events-none absolute top-3 right-3 z-10 flex items-center gap-1.5">
        {!helpOpen && (
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            aria-label="Show interaction guide"
            title="Interaction guide"
            className="pointer-events-auto h-8 w-8 rounded-lg bg-[#111318]/90 hover:bg-[#171A20] border border-[#272B33] text-[#A0A5AF] hover:text-[#F4F5F7] flex items-center justify-center transition-colors cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Minimal bottom-right canvas toolbar */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={() => setShowFaceLabels(!showFaceLabels)}
          title="Toggle face letter markers (U/D/F/B/R/L)"
          aria-pressed={showFaceLabels}
          aria-label="Face Letters"
          className={`pointer-events-auto h-8 px-2.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
            showFaceLabels
              ? 'bg-[#F4F5F7] text-[#0B0C0F] border-[#F4F5F7]'
              : 'bg-[#111318]/90 hover:bg-[#171A20] text-[#F4F5F7] border-[#272B33]'
          }`}
        >
          <Tag className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Face Letters</span>
        </button>

        <button
          type="button"
          onClick={resetCamera}
          title="Reset camera view"
          aria-label="Reset camera view"
          className="pointer-events-auto h-8 px-2.5 rounded-lg bg-[#111318]/90 hover:bg-[#171A20] border border-[#272B33] text-xs font-medium text-[#F4F5F7] flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
        >
          <Compass className="w-3.5 h-3.5 shrink-0" />
          <span>Reset View</span>
        </button>

        {fullscreenSupported && (
          <button
            type="button"
            onClick={() => void toggleCanvasFullscreen()}
            title={isCanvasFullscreen ? 'Exit canvas fullscreen' : 'Fullscreen cube canvas'}
            aria-label={isCanvasFullscreen ? 'Exit canvas fullscreen' : 'Fullscreen cube canvas'}
            className="pointer-events-auto h-8 w-8 rounded-lg bg-[#111318]/90 hover:bg-[#171A20] border border-[#272B33] text-[#A0A5AF] hover:text-[#F4F5F7] hidden sm:flex items-center justify-center transition-colors cursor-pointer"
          >
            {isCanvasFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        )}
      </div>
    </>
  );
};
