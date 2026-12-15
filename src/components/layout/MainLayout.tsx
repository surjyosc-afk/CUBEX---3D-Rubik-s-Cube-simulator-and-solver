import React, { Component, type ErrorInfo, type ReactNode, Suspense, lazy, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react';
import { useCubeStore } from '../../store/cubeStore';
import { CameraControls } from '../controls/CameraControls';
import { ManualControls } from '../controls/ManualControls';
import { ShuffleControls } from '../controls/ShuffleControls';
import { SolverControls } from '../controls/SolverControls';
import { CubeScene } from '../cube/CubeScene';
import { HintPanel } from '../panels/HintPanel';
import { MoveHistory } from '../panels/MoveHistory';
import { QuickGuidePanel } from '../panels/QuickGuidePanel';
import { SettingsPanel } from '../panels/SettingsPanel';
import { SolutionPanel } from '../panels/SolutionPanel';
import { StatisticsPanel } from '../panels/StatisticsPanel';
import { Footer } from './Footer';
import { Header } from './Header';

const TutorialPanel = lazy(() =>
  import('../panels/TutorialPanel').then((m) => ({ default: m.TutorialPanel }))
);

class SceneErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('3D Viewport Error:', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full min-h-[340px] rounded-2xl bg-zinc-950 border border-rose-500/30 flex flex-col items-center justify-center p-6 text-center space-y-2">
          <AlertTriangle className="w-8 h-8 text-rose-400" />
          <p className="text-sm font-semibold text-white">3D WebGL Viewport Unavailable</p>
          <p className="text-xs text-zinc-400 max-w-sm">{this.state.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

export const MainLayout: React.FC = () => {
  const [statsOpen, setStatsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<'none' | 'manual' | 'intel'>('none');
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);

  const tutorialOpen = useCubeStore((s) => s.tutorialOpen);
  const setTutorialOpen = useCubeStore((s) => s.setTutorialOpen);
  const isCubeValid = useCubeStore((s) => s.isCubeValid);
  const validationErrors = useCubeStore((s) => s.validationErrors);
  const resetCube = useCubeStore((s) => s.resetCube);

  return (
    <div className="min-h-[100dvh] lg:h-[100dvh] bg-[#09090b] text-zinc-100 flex flex-col">
      <Header
        onOpenStats={() => setStatsOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {!isCubeValid && (
        <div className="px-4 py-2 bg-rose-500/15 border-b border-rose-500/30 flex items-center justify-between gap-3 text-xs text-rose-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>
              <strong>Invalid Cube State Detected:</strong> {validationErrors.join(' ')}
            </span>
          </div>
          <button
            type="button"
            onClick={resetCube}
            className="px-2.5 py-1 rounded bg-rose-500 text-white font-semibold shrink-0 cursor-pointer"
          >
            Restore Solved Cube
          </button>
        </div>
      )}

      {/* Main Responsive Workspace */}
      <main className="flex-1 min-h-0 p-2.5 sm:p-3 lg:p-4 flex flex-col gap-3 overflow-y-auto lg:overflow-hidden">
        {/* Desktop 3-Column / Tablet 2-Column / Mobile Stacked */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[296px_1fr_304px] xl:grid-cols-[316px_1fr_320px] gap-3">
          {/* LEFT PANEL — Manipulation (Desktop) */}
          <aside
            className={`hidden lg:flex flex-col rounded-2xl bg-zinc-900/70 backdrop-blur-md border border-white/[0.08] overflow-hidden ${
              leftCollapsed ? 'lg:w-12' : ''
            }`}
            aria-label="Manipulation panel"
          >
            <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
              {!leftCollapsed && (
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                  Manipulation
                </span>
              )}
              <button
                type="button"
                onClick={() => setLeftCollapsed((v) => !v)}
                className="p-1 rounded hover:bg-zinc-800 text-zinc-400 cursor-pointer"
                aria-label="Toggle manipulation panel"
              >
                {leftCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
              </button>
            </div>
            {!leftCollapsed && (
              <div className="flex-1 overflow-y-auto p-4 space-y-5">
                <ShuffleControls />
                <div className="border-t border-white/[0.06] pt-4">
                  <ManualControls />
                </div>
              </div>
            )}
          </aside>

          {/* CENTER STAGE — 3D Cube Viewport + Bottom Solver Dock */}
          <div className="flex flex-col gap-3 min-h-0">
            <div className="relative h-[min(46dvh,360px)] sm:h-[400px] md:h-[450px] lg:h-auto lg:flex-1 lg:min-h-0">
              <SceneErrorBoundary>
                <CubeScene />
              </SceneErrorBoundary>
              <CameraControls />
            </div>

            <SolverControls />
          </div>

          {/* RIGHT PANEL — Intelligence (Desktop) */}
          <aside
            className="hidden lg:flex flex-col rounded-2xl bg-zinc-900/70 backdrop-blur-md border border-white/[0.08] overflow-hidden"
            aria-label="Intelligence panel"
          >
            <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                Intelligence
              </span>
              <button
                type="button"
                onClick={() => setRightCollapsed((v) => !v)}
                className="p-1 rounded hover:bg-zinc-800 text-zinc-400 cursor-pointer"
                aria-label="Toggle intelligence panel"
              >
                {rightCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
              </button>
            </div>
            {!rightCollapsed && (
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
                <QuickGuidePanel />
                <HintPanel />
                <SolutionPanel />
                <MoveHistory />
              </div>
            )}
          </aside>
        </div>

        {/* Mobile / Tablet Collapsible Panels */}
        <div className="lg:hidden space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMobileTab((t) => (t === 'manual' ? 'none' : 'manual'))}
              className={`h-9 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                mobileTab === 'manual'
                  ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                  : 'bg-zinc-900 text-zinc-300 border-white/10'
              }`}
            >
              Shuffle & Manual Moves
            </button>
            <button
              type="button"
              onClick={() => setMobileTab((t) => (t === 'intel' ? 'none' : 'intel'))}
              className={`h-9 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                mobileTab === 'intel'
                  ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                  : 'bg-zinc-900 text-zinc-300 border-white/10'
              }`}
            >
              Hints & Solution
            </button>
          </div>

          {mobileTab === 'manual' && (
            <div className="rounded-2xl bg-zinc-900/80 border border-white/[0.08] p-4 grid grid-cols-1 md:grid-cols-2 gap-5">
              <ShuffleControls />
              <ManualControls />
            </div>
          )}

          {mobileTab === 'intel' && (
            <div className="rounded-2xl bg-zinc-900/80 border border-white/[0.08] p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-4">
                <QuickGuidePanel />
                <HintPanel />
              </div>
              <div className="space-y-4">
                <SolutionPanel />
                <MoveHistory />
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer />

      <StatisticsPanel open={statsOpen} onClose={() => setStatsOpen(false)} />
      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      {tutorialOpen && (
        <Suspense fallback={null}>
          <TutorialPanel open={tutorialOpen} onClose={() => setTutorialOpen(false)} />
        </Suspense>
      )}
    </div>
  );
};
