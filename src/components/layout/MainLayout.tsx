import React, { Component, type ErrorInfo, type ReactNode, Suspense, lazy, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Lightbulb, RotateCcw, Shuffle } from 'lucide-react';
import { isActiveSolverStatus } from '../../engine/solver/SolutionPlan';
import { useCubeStore } from '../../store/cubeStore';
import { useSettingsStore } from '../../store/settingsStore';
import { CameraControls } from '../controls/CameraControls';
import { ManualControls } from '../controls/ManualControls';
import { ShuffleControls } from '../controls/ShuffleControls';
import { SolverControls } from '../controls/SolverControls';
import { CubeScene } from '../cube/CubeScene';
import { HintPanel } from '../panels/HintPanel';
import { MoveHistory } from '../panels/MoveHistory';
import { OnboardingModal } from '../panels/OnboardingModal';
import { SettingsPanel } from '../panels/SettingsPanel';
import { SolutionPanel } from '../panels/SolutionPanel';
import { StatisticsPanel } from '../panels/StatisticsPanel';
import { Footer } from './Footer';
import { Header } from './Header';

const TutorialPanel = lazy(() =>
  import('../panels/TutorialPanel').then((m) => ({ default: m.TutorialPanel }))
);

type LayoutTier = 'desktop' | 'tablet-landscape' | 'compact';

function getLayoutTier(): LayoutTier {
  if (typeof window === 'undefined') return 'desktop';
  const w = window.innerWidth;
  if (w >= 1200) return 'desktop';
  if (w >= 1024) return 'tablet-landscape';
  return 'compact';
}

function useLayoutTier(): LayoutTier {
  const [tier, setTier] = useState<LayoutTier>(() => getLayoutTier());

  useEffect(() => {
    const update = () => setTier(getLayoutTier());
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return tier;
}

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
        <div className="w-full h-full min-h-[240px] rounded-2xl bg-[#111318] border border-[#ED6666]/35 flex flex-col items-center justify-center p-6 text-center space-y-2">
          <AlertTriangle className="w-8 h-8 text-[#ED6666]" />
          <p className="text-sm font-semibold text-[#F4F5F7]">3D WebGL Viewport Unavailable</p>
          <p className="text-xs text-[#A0A5AF] max-w-sm">{this.state.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

export const MainLayout: React.FC = () => {
  const tier = useLayoutTier();
  const canvasWrapperRef = useRef<HTMLDivElement>(null);

  const experienceMode = useSettingsStore((s) => s.experienceMode);
  const onboardingCompleted = useSettingsStore((s) => s.onboardingCompleted);

  const [statsOpen, setStatsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(() => !onboardingCompleted);
  const [tabletTab, setTabletTab] = useState<'controls' | 'intel'>('intel');
  const [mobileDrawer, setMobileDrawer] = useState<'none' | 'controls' | 'intel'>('none');

  const tutorialOpen = useCubeStore((s) => s.tutorialOpen);
  const setTutorialOpen = useCubeStore((s) => s.setTutorialOpen);
  const isCubeValid = useCubeStore((s) => s.isCubeValid);
  const isCubeSolved = useCubeStore((s) => s.isCubeSolved);
  const isScrambling = useCubeStore((s) => s.isScrambling);
  const validationErrors = useCubeStore((s) => s.validationErrors);
  const currentSolution = useCubeStore((s) => s.currentSolution);
  const solverStatus = useCubeStore((s) => s.solverStatus);
  const resetCube = useCubeStore((s) => s.resetCube);
  const startScramble = useCubeStore((s) => s.startScramble);
  const requestHintNow = useCubeStore((s) => s.requestHintNow);

  const showSolutionCard =
    experienceMode === 'advanced' ||
    currentSolution.length > 0 ||
    solverStatus === 'calculating' ||
    solverStatus === 'verifying' ||
    solverStatus === 'ready';

  return (
    <div className="min-h-[100dvh] lg:h-[100dvh] bg-[#0B0C0F] text-[#F4F5F7] flex flex-col">
      <Header
        onOpenStats={() => setStatsOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenOnboarding={() => setOnboardingOpen(true)}
      />

      {!isCubeValid && (
        <div
          role="alert"
          className="px-4 py-2 bg-[#ED6666]/15 border-b border-[#ED6666]/35 flex items-center justify-between gap-3 text-xs text-[#F4F5F7]"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#ED6666] shrink-0" />
            <span>
              <strong>Invalid Cube State:</strong> {validationErrors.join(' ')}
            </span>
          </div>
          <button
            type="button"
            onClick={resetCube}
            className="px-2.5 py-1 rounded-md bg-[#ED6666] text-[#0B0C0F] font-semibold shrink-0 cursor-pointer"
          >
            Restore Solved Cube
          </button>
        </div>
      )}

      {/* Main Adaptive Workspace */}
      <main className="flex-1 min-h-0 p-2.5 sm:p-3 lg:p-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex flex-col gap-3 overflow-y-auto lg:overflow-hidden">
        {tier === 'desktop' && (
          /* DESKTOP & STANDARD LAPTOP (1200px+): 3-Column Spacious Studio Layout */
          <div className="flex-1 min-h-0 grid grid-cols-[minmax(268px,308px)_minmax(0,1fr)_minmax(284px,328px)] 2xl:grid-cols-[minmax(290px,336px)_minmax(0,1fr)_minmax(308px,352px)] gap-3.5">
            <aside
              aria-label="Manipulation panel"
              className="flex flex-col rounded-2xl bg-[#111318] border border-[#272B33] overflow-hidden"
            >
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                <ShuffleControls />
                <ManualControls />
              </div>
            </aside>

            <div className="flex flex-col gap-3 min-h-0">
              <div ref={canvasWrapperRef} className="relative flex-1 min-h-0">
                <SceneErrorBoundary>
                  <CubeScene />
                </SceneErrorBoundary>
                <CameraControls canvasContainerRef={canvasWrapperRef} />
              </div>
              <SolverControls />
            </div>

            <aside
              aria-label="Intelligence panel"
              className="flex flex-col rounded-2xl bg-[#111318] border border-[#272B33] overflow-hidden"
            >
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                <HintPanel />
                {showSolutionCard && <SolutionPanel />}
                {experienceMode === 'advanced' && <MoveHistory />}
              </div>
            </aside>
          </div>
        )}

        {tier === 'tablet-landscape' && (
          /* TABLET LANDSCAPE (1024px–1199px): 2-Column Layout with Tabbed Drawer */
          <div className="flex-1 min-h-0 grid grid-cols-[minmax(0,1fr)_minmax(310px,360px)] gap-3">
            <div className="flex flex-col gap-3 min-h-0">
              <div ref={canvasWrapperRef} className="relative flex-1 min-h-0">
                <SceneErrorBoundary>
                  <CubeScene />
                </SceneErrorBoundary>
                <CameraControls canvasContainerRef={canvasWrapperRef} />
              </div>
              <SolverControls />
            </div>

            <aside
              aria-label="Controls and intelligence panel"
              className="flex flex-col rounded-2xl bg-[#111318] border border-[#272B33] overflow-hidden"
            >
              <div className="p-2 border-b border-[#272B33] grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setTabletTab('intel')}
                  aria-pressed={tabletTab === 'intel'}
                  className={`h-8 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    tabletTab === 'intel'
                      ? 'bg-[#F4F5F7] text-[#0B0C0F]'
                      : 'text-[#A0A5AF] hover:text-[#F4F5F7]'
                  }`}
                >
                  Hints &amp; Solution
                </button>
                <button
                  type="button"
                  onClick={() => setTabletTab('controls')}
                  aria-pressed={tabletTab === 'controls'}
                  className={`h-8 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    tabletTab === 'controls'
                      ? 'bg-[#F4F5F7] text-[#0B0C0F]'
                      : 'text-[#A0A5AF] hover:text-[#F4F5F7]'
                  }`}
                >
                  Shuffle &amp; Moves
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-3">
                {tabletTab === 'intel' ? (
                  <>
                    <HintPanel />
                    {showSolutionCard && <SolutionPanel />}
                    <MoveHistory />
                  </>
                ) : (
                  <>
                    <ShuffleControls />
                    <ManualControls />
                  </>
                )}
              </div>
            </aside>
          </div>
        )}

        {tier === 'compact' && (
          /* MOBILE PORTRAIT, MOBILE LANDSCAPE & TABLET PORTRAIT (< 1024px) */
          <div className="flex flex-col gap-3 cubex-landscape-grid">
            {/* 3D Cube Stage */}
            <div
              ref={canvasWrapperRef}
              className="relative h-[clamp(250px,42dvh,420px)] sm:h-[clamp(300px,46dvh,460px)] cubex-landscape-stage"
            >
              <SceneErrorBoundary>
                <CubeScene />
              </SceneErrorBoundary>
              <CameraControls canvasContainerRef={canvasWrapperRef} />
            </div>

            <div className="flex flex-col gap-3 min-w-0">
              {/* Quick Beginner Action Strip on Mobile/Tablet */}
              <div className="grid grid-cols-3 gap-2" aria-label="Quick actions">
                <button
                  type="button"
                  onClick={() => startScramble(20)}
                  className="h-10 rounded-xl bg-[#171A20] hover:bg-[#1E222B] border border-[#272B33] text-xs font-semibold text-[#F4F5F7] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5 text-[#27C997]" />
                  <span>Shuffle</span>
                </button>

                <button
                  type="button"
                  disabled={isCubeSolved || isScrambling || isActiveSolverStatus(solverStatus)}
                  onClick={requestHintNow}
                  className="h-10 rounded-xl bg-[#171A20] hover:bg-[#1E222B] disabled:opacity-40 border border-[#272B33] text-xs font-semibold text-[#F4F5F7] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-[#E7B45C]" />
                  <span>Hint</span>
                </button>

                <button
                  type="button"
                  onClick={resetCube}
                  className="h-10 rounded-xl bg-[#171A20] hover:bg-[#ED6666]/15 border border-[#272B33] text-xs font-semibold text-[#A0A5AF] hover:text-[#ED6666] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>

              {/* Solver Control Dock */}
              <SolverControls />

              {/* Prominent Hint Card in Beginner Mode (or whenever a hint is active) */}
              {experienceMode === 'beginner' && !isCubeSolved && <HintPanel />}

              {/* Collapsible Bottom Drawers */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setMobileDrawer((d) => (d === 'controls' ? 'none' : 'controls'))
                  }
                  aria-expanded={mobileDrawer === 'controls'}
                  className={`h-10 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    mobileDrawer === 'controls'
                      ? 'bg-[#F4F5F7] text-[#0B0C0F] border-[#F4F5F7]'
                      : 'bg-[#111318] text-[#F4F5F7] border-[#272B33]'
                  }`}
                >
                  {experienceMode === 'beginner'
                    ? 'Shuffle & Turn Faces'
                    : 'Shuffle & Manual'}
                </button>
                <button
                  type="button"
                  onClick={() => setMobileDrawer((d) => (d === 'intel' ? 'none' : 'intel'))}
                  aria-expanded={mobileDrawer === 'intel'}
                  className={`h-10 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    mobileDrawer === 'intel'
                      ? 'bg-[#F4F5F7] text-[#0B0C0F] border-[#F4F5F7]'
                      : 'bg-[#111318] text-[#F4F5F7] border-[#272B33]'
                  }`}
                >
                  Hints, Solution &amp; History
                </button>
              </div>

              {mobileDrawer === 'controls' && (
                <div className="rounded-2xl bg-[#111318] border border-[#272B33] p-3.5 grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <ShuffleControls />
                  <ManualControls />
                </div>
              )}

              {mobileDrawer === 'intel' && (
                <div className="rounded-2xl bg-[#111318] border border-[#272B33] p-3.5 grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {!(experienceMode === 'beginner' && !isCubeSolved) && <HintPanel />}
                  <div className="space-y-3">
                    {showSolutionCard && <SolutionPanel />}
                    <MoveHistory />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <Footer />

      <StatisticsPanel open={statsOpen} onClose={() => setStatsOpen(false)} />
      <SettingsPanel
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onReopenTour={() => setOnboardingOpen(true)}
      />
      <OnboardingModal open={onboardingOpen} onClose={() => setOnboardingOpen(false)} />
      {tutorialOpen && (
        <Suspense fallback={null}>
          <TutorialPanel open={tutorialOpen} onClose={() => setTutorialOpen(false)} />
        </Suspense>
      )}
    </div>
  );
};
