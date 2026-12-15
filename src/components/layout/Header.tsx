import React, { useEffect, useState } from 'react';
import { BarChart3, BookOpen, Box, Maximize2, Minimize2, Settings } from 'lucide-react';
import { useCubeStore } from '../../store/cubeStore';

interface HeaderProps {
  onOpenStats: () => void;
  onOpenSettings: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenStats, onOpenSettings }) => {
  const setTutorialOpen = useCubeStore((s) => s.setTutorialOpen);
  const isCubeSolved = useCubeStore((s) => s.isCubeSolved);
  const isCubeValid = useCubeStore((s) => s.isCubeValid);
  const isScrambling = useCubeStore((s) => s.isScrambling);
  const solverStatus = useCubeStore((s) => s.solverStatus);

  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted iframes
    }
  };

  const statusBadge = (() => {
    if (!isCubeValid) {
      return { text: 'INVALID STATE', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' };
    }
    if (solverStatus === 'calculating') {
      return { text: 'CALCULATING', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' };
    }
    if (solverStatus === 'running') {
      return { text: 'AUTO SOLVING', cls: 'bg-teal-500/15 text-teal-300 border-teal-500/30' };
    }
    if (solverStatus === 'paused') {
      return { text: 'PAUSED', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' };
    }
    if (isScrambling) {
      return { text: 'SCRAMBLING', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' };
    }
    if (isCubeSolved) {
      return { text: 'SOLVED', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' };
    }
    return { text: 'UNSOLVED', cls: 'bg-zinc-800 text-zinc-300 border-white/10' };
  })();

  return (
    <header className="h-14 px-2.5 sm:px-4 lg:px-6 border-b border-white/[0.08] bg-zinc-950/90 backdrop-blur-md flex items-center justify-between gap-2 sm:gap-3 shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        {/* CUBEX Brand Mark */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-zinc-900 border border-white/15 grid grid-cols-3 gap-0.5 p-1 sm:p-1.5 shadow-inner shrink-0">
            <span className="rounded-[2px] bg-[#F8FAFC]" />
            <span className="rounded-[2px] bg-[#EF4444]" />
            <span className="rounded-[2px] bg-[#22C55E]" />
            <span className="rounded-[2px] bg-[#FACC15]" />
            <span className="rounded-[2px] bg-[#2563EB]" />
            <span className="rounded-[2px] bg-[#F97316]" />
            <span className="rounded-[2px] bg-[#22C55E]" />
            <span className="rounded-[2px] bg-[#F8FAFC]" />
            <span className="rounded-[2px] bg-[#EF4444]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="text-sm font-bold tracking-wider text-white">CUBEX</span>
              <span
                className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-mono font-semibold border whitespace-nowrap ${statusBadge.cls}`}
              >
                {statusBadge.text}
              </span>
            </div>
            <p className="text-[11px] text-zinc-500 hidden sm:block">
              3D Kociemba Rubik’s Cube Simulator
            </p>
          </div>
        </div>
      </div>

      <nav className="flex items-center gap-0.5 sm:gap-1.5 shrink-0" aria-label="Primary navigation">
        <span className="hidden md:inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-zinc-900 border border-white/10 text-xs font-medium text-white">
          <Box className="w-3.5 h-3.5 text-emerald-400" />
          <span>Simulator</span>
        </span>

        <button
          type="button"
          onClick={() => setTutorialOpen(true)}
          aria-label="How to Play"
          className="h-8 px-2 sm:px-3 rounded-lg hover:bg-zinc-900 border border-transparent hover:border-white/10 text-xs font-medium text-zinc-300 hover:text-white flex items-center gap-1.5 transition-all cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">How to Play</span>
        </button>

        <button
          type="button"
          onClick={onOpenStats}
          aria-label="Statistics"
          className="h-8 px-2 sm:px-3 rounded-lg hover:bg-zinc-900 border border-transparent hover:border-white/10 text-xs font-medium text-zinc-300 hover:text-white flex items-center gap-1.5 transition-all cursor-pointer"
        >
          <BarChart3 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Statistics</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Settings"
          className="h-8 px-2 sm:px-3 rounded-lg hover:bg-zinc-900 border border-transparent hover:border-white/10 text-xs font-medium text-zinc-300 hover:text-white flex items-center gap-1.5 transition-all cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Settings</span>
        </button>

        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          className="h-8 w-8 rounded-lg hover:bg-zinc-900 border border-transparent hover:border-white/10 text-zinc-300 hover:text-white flex items-center justify-center transition-all cursor-pointer"
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </nav>
    </header>
  );
};
