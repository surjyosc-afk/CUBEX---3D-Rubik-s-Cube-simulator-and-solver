import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Box,
  Maximize2,
  Menu,
  Minimize2,
  Settings,
  X,
} from 'lucide-react';
import { useCubeStore } from '../../store/cubeStore';
import { useSettingsStore } from '../../store/settingsStore';

interface HeaderProps {
  onOpenStats: () => void;
  onOpenSettings: () => void;
  onOpenOnboarding: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenStats,
  onOpenSettings,
  onOpenOnboarding,
}) => {
  const setTutorialOpen = useCubeStore((s) => s.setTutorialOpen);
  const isCubeSolved = useCubeStore((s) => s.isCubeSolved);
  const isCubeValid = useCubeStore((s) => s.isCubeValid);
  const isScrambling = useCubeStore((s) => s.isScrambling);
  const solverStatus = useCubeStore((s) => s.solverStatus);

  const experienceMode = useSettingsStore((s) => s.experienceMode);
  const setExperienceMode = useSettingsStore((s) => s.setExperienceMode);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const fullscreenSupported =
    typeof document !== 'undefined' &&
    typeof document.documentElement?.requestFullscreen === 'function';

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    if (!fullscreenSupported) return;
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
      return { text: 'INVALID', cls: 'bg-[#ED6666]/15 text-[#ED6666] border-[#ED6666]/35' };
    }
    if (solverStatus === 'calculating') {
      return { text: 'CALCULATING', cls: 'bg-[#E7B45C]/15 text-[#E7B45C] border-[#E7B45C]/35' };
    }
    if (solverStatus === 'verifying') {
      return { text: 'VERIFYING', cls: 'bg-[#E7B45C]/15 text-[#E7B45C] border-[#E7B45C]/35' };
    }
    if (solverStatus === 'running' || solverStatus === 'ready') {
      return { text: 'SOLVING', cls: 'bg-[#27C997]/15 text-[#27C997] border-[#27C997]/35' };
    }
    if (solverStatus === 'paused') {
      return { text: 'PAUSED', cls: 'bg-[#E7B45C]/15 text-[#E7B45C] border-[#E7B45C]/35' };
    }
    if (isScrambling) {
      return { text: 'SHUFFLING', cls: 'bg-sky-400/15 text-sky-300 border-sky-400/35' };
    }
    if (isCubeSolved) {
      return { text: 'SOLVED', cls: 'bg-[#22C98B]/15 text-[#22C98B] border-[#22C98B]/35' };
    }
    return { text: 'MIXED', cls: 'bg-[#171A20] text-[#A0A5AF] border-[#272B33]' };
  })();

  return (
    <header className="relative z-30 border-b border-[#272B33] bg-[#111318] shrink-0">
      <div className="px-3 sm:px-5 lg:px-6 py-2 sm:py-0 sm:h-14 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-2 gap-y-2 sm:gap-3">
        {/* Left: Brand + Status */}
        <div className="order-1 flex items-center gap-2.5 min-w-0 shrink-0">
          <div
            className="w-8 h-8 rounded-lg bg-[#171A20] border border-[#272B33] grid grid-cols-3 gap-0.5 p-1.5 shrink-0"
            aria-hidden="true"
          >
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
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-wider text-[#F4F5F7] leading-none">
                CUBEX
              </h1>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold border whitespace-nowrap ${statusBadge.cls}`}
              >
                {statusBadge.text}
              </span>
            </div>
            <p className="text-xs text-[#848B98] hidden lg:block truncate mt-0.5">
              3D Rubik&apos;s Cube Studio
            </p>
          </div>
        </div>

        {/* Mobile Menu Button (Row 1 right on < 640px, inline right on 640-767px) */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileMenuOpen}
          className="order-2 sm:order-4 md:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#171A20] border border-[#272B33] text-[#F4F5F7] cursor-pointer shrink-0"
        >
          {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>

        {/* Center: Primary Navigation (Desktop & Tablet >= 768px) */}
        <nav
          className="order-2 hidden md:flex items-center gap-1"
          aria-label="Primary navigation"
        >
          <span className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#171A20] border border-[#272B33] text-xs font-medium text-[#F4F5F7]">
            <Box className="w-3.5 h-3.5 text-[#27C997]" />
            <span>Simulator</span>
          </span>

          <button
            type="button"
            onClick={() => setTutorialOpen(true)}
            className="h-9 px-3 rounded-lg hover:bg-[#171A20] text-xs font-medium text-[#A0A5AF] hover:text-[#F4F5F7] flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Learn</span>
          </button>

          <button
            type="button"
            onClick={onOpenStats}
            className="h-9 px-3 rounded-lg hover:bg-[#171A20] text-xs font-medium text-[#A0A5AF] hover:text-[#F4F5F7] flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Statistics</span>
          </button>
        </nav>

        {/* Mode Toggle + Utility Actions (wraps to clean row 2 on < 640px) */}
        <div className="order-3 w-full sm:w-auto pt-2 sm:pt-0 border-t border-[#272B33]/70 sm:border-t-0 flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2 shrink-0">
          <span className="text-xs font-medium text-[#848B98] sm:hidden">Mode</span>

          {/* Experience Mode Switcher */}
          <div
            role="group"
            aria-label="Experience mode"
            className="inline-flex items-center rounded-lg bg-[#0B0C0F] border border-[#272B33] p-0.5"
          >
            <button
              type="button"
              onClick={() => setExperienceMode('beginner')}
              aria-pressed={experienceMode === 'beginner'}
              className={`h-7 px-2.5 rounded-md text-[11px] sm:text-xs font-semibold tracking-wide transition-colors cursor-pointer ${
                experienceMode === 'beginner'
                  ? 'bg-[#27C997] text-[#0B0C0F]'
                  : 'text-[#A0A5AF] hover:text-[#F4F5F7]'
              }`}
            >
              BEGINNER
            </button>
            <button
              type="button"
              onClick={() => setExperienceMode('advanced')}
              aria-pressed={experienceMode === 'advanced'}
              className={`h-7 px-2.5 rounded-md text-[11px] sm:text-xs font-semibold tracking-wide transition-colors cursor-pointer ${
                experienceMode === 'advanced'
                  ? 'bg-[#F4F5F7] text-[#0B0C0F]'
                  : 'text-[#A0A5AF] hover:text-[#F4F5F7]'
              }`}
            >
              ADVANCED
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Settings"
            title="Settings & Shortcuts"
            className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[#171A20] border border-transparent hover:border-[#272B33] text-[#A0A5AF] hover:text-[#F4F5F7] transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>

          {fullscreenSupported && (
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[#171A20] border border-transparent hover:border-[#272B33] text-[#A0A5AF] hover:text-[#F4F5F7] transition-colors cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Mobile Dropdown Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#272B33] bg-[#111318] px-3 py-2.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setTutorialOpen(true);
            }}
            className="h-10 px-3 rounded-xl bg-[#171A20] border border-[#272B33] text-xs font-medium text-[#F4F5F7] flex items-center gap-2 cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-[#27C997]" />
            <span>Learn &amp; Tutorial</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenStats();
            }}
            className="h-10 px-3 rounded-xl bg-[#171A20] border border-[#272B33] text-xs font-medium text-[#F4F5F7] flex items-center gap-2 cursor-pointer"
          >
            <BarChart3 className="w-4 h-4 text-[#27C997]" />
            <span>Statistics</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenSettings();
            }}
            className="h-10 px-3 rounded-xl bg-[#171A20] border border-[#272B33] text-xs font-medium text-[#F4F5F7] flex items-center gap-2 cursor-pointer"
          >
            <Settings className="w-4 h-4 text-[#A0A5AF]" />
            <span>Settings</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenOnboarding();
            }}
            className="h-10 px-3 rounded-xl bg-[#171A20] border border-[#272B33] text-xs font-medium text-[#F4F5F7] flex items-center gap-2 cursor-pointer"
          >
            <Box className="w-4 h-4 text-[#A0A5AF]" />
            <span>Quick Tour</span>
          </button>

          {fullscreenSupported && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                void toggleFullscreen();
              }}
              className="col-span-2 h-10 px-3 rounded-xl bg-[#171A20] border border-[#272B33] text-xs font-medium text-[#F4F5F7] flex items-center justify-center gap-2 cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
              <span>{isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}</span>
            </button>
          )}
        </div>
      )}
    </header>
  );
};
