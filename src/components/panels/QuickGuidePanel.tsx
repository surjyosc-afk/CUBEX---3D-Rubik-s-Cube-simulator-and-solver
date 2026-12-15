import React, { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, HelpCircle } from 'lucide-react';
import { useCubeStore } from '../../store/cubeStore';

export const QuickGuidePanel: React.FC = () => {
  const [expanded, setExpanded] = useState(true);
  const setTutorialOpen = useCubeStore((s) => s.setTutorialOpen);

  return (
    <section
      className="rounded-2xl bg-zinc-950/75 border border-white/[0.08] overflow-hidden"
      aria-label="How to operate CUBEX"
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-zinc-900/60 transition-colors cursor-pointer"
        aria-expanded={expanded}
      >
        <div className="flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-sky-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
            How to Operate
          </h3>
        </div>
        {expanded ? (
          <ChevronUp className="w-3.5 h-3.5 text-zinc-400" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
        )}
      </button>

      {expanded && (
        <div className="px-3.5 pb-3.5 pt-1 space-y-2.5 text-xs text-zinc-300 border-t border-white/[0.06]">
          <ol className="space-y-2 leading-relaxed">
            <li>
              <strong className="text-white">1. Turn a Face:</strong> Drag any colored square on
              the 3D cube in the direction you want it to spin, or click the{' '}
              <span className="text-zinc-100 font-medium">Top / Bottom / Left…</span> buttons.
            </li>
            <li>
              <strong className="text-white">2. Move Camera:</strong> Drag the dark space around
              the cube to orbit, scroll to zoom, or double-click to reset view.
            </li>
            <li>
              <strong className="text-white">3. Notation Guide:</strong>{' '}
              <code className="px-1 py-0.5 rounded bg-zinc-900 text-zinc-100">↻</code> = clockwise,{' '}
              <code className="px-1 py-0.5 rounded bg-zinc-900 text-zinc-100">↺ &apos;</code> =
              counter-clockwise,{' '}
              <code className="px-1 py-0.5 rounded bg-zinc-900 text-zinc-100">⟳ 2</code> = half
              turn (180°).
            </li>
            <li>
              <strong className="text-white">4. Hints &amp; Solver:</strong> Click{' '}
              <span className="text-zinc-100 font-medium">Random Shuffle</span> to mix, wait 15s (or
              click <span className="text-amber-300 font-medium">Get Hint Now</span>) for a 3D
              arrow hint, or press <span className="text-emerald-400 font-medium">AUTO SOLVE</span>{' '}
              to watch the cube solve itself.
            </li>
          </ol>

          <button
            type="button"
            onClick={() => setTutorialOpen(true)}
            className="w-full h-8 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-200 text-xs font-medium flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Open Interactive 3D Tutorial</span>
          </button>
        </div>
      )}
    </section>
  );
};
