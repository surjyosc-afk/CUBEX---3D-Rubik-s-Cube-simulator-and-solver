import React, { useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { BookOpen, ChevronLeft, ChevronRight, RotateCcw, X } from 'lucide-react';
import { FACE_COLORS, FACE_COLOR_NAMES, FACE_FULL_NAMES, FACES, type Move } from '../../utils/constants';
import { applyMove } from '../../engine/cube/CubeMoves';
import { cubeStateToCubies } from '../../engine/cube/CubeSerializer';
import { createSolvedCubeState, type CubeState } from '../../engine/cube/CubeState';
import { useSettingsStore } from '../../store/settingsStore';
import { Cubie } from '../cube/Cubie';
import { MovePreview } from '../cube/MovePreview';

interface TutorialPanelProps {
  open: boolean;
  onClose: () => void;
}

interface TutorialLesson {
  title: string;
  subtitle: string;
  body: string;
  demoMove: Move | null;
  highlightFace?: (typeof FACES)[number] | null;
}

const LESSONS: readonly TutorialLesson[] = [
  {
    title: '1. The Six Cube Faces',
    subtitle: 'Fixed spatial centers & canonical color scheme',
    body: 'A 3×3×3 Rubik’s Cube has 6 fixed center pieces, 12 edges, and 8 corners (26 visible cubies, 54 stickers). CUBEX uses the standard orientation: Up = White, Down = Yellow, Front = Green, Back = Blue, Right = Red, Left = Orange.',
    demoMove: null,
  },
  {
    title: '2. Standard Cube Notation',
    subtitle: 'Singmaster letters U, D, F, B, R, L',
    body: 'Each face is identified by its first letter: U (Up), D (Down), F (Front), B (Back), R (Right), and L (Left). A bare letter means a 90° clockwise quarter-turn when looking directly at that face.',
    demoMove: 'R',
    highlightFace: 'R',
  },
  {
    title: '3. Clockwise, Counterclockwise & 180°',
    subtitle: 'Modifiers: bare letter, prime (\'), and 2',
    body: "Adding an apostrophe (e.g., R') rotates the face 90° counterclockwise when looking directly at it. Adding 2 (e.g., R2) rotates the face 180°.",
    demoMove: "R'",
    highlightFace: 'R',
  },
  {
    title: '4. Manual Face Manipulation',
    subtitle: '3D sticker drag, control grid & keyboard',
    body: 'Drag directly on any colored sticker in the 3D viewport to turn that layer, drag the background to orbit the camera, use the 18-button Manual Moves grid, or press R, L, U, D, F, B (hold Shift for inverse, Ctrl+Z to Undo, Ctrl+Y to Redo).',
    demoMove: 'F',
    highlightFace: 'F',
  },
  {
    title: '5. Random Scrambling',
    subtitle: 'Guaranteed solvable states',
    body: 'Choose Quick (10), Standard (20), Expert (30), or a Custom move count. CUBEX generates a clean sequence without redundant consecutive same-face moves and animates every turn through the central mathematical engine.',
    demoMove: 'U2',
    highlightFace: 'U',
  },
  {
    title: '6. Intelligent Hint Engine',
    subtitle: 'Live Kociemba guidance every 15 seconds',
    body: 'While your cube is scrambled, a 15-second countdown runs automatically. At 00:00, Kociemba’s solver calculates the optimal next move from your exact current state, highlights the face, and draws a directional 3D arrow without changing your cube.',
    demoMove: "U'",
    highlightFace: 'U',
  },
  {
    title: '7. Automatic Kociemba Solver',
    subtitle: 'Independent Two-Phase solving in a Web Worker',
    body: 'Press AUTO SOLVE (or Enter) at any time. A background Web Worker computes an independent solution in ≤22 moves, verifies it on a mathematical clone, and animates each turn sequentially. Use Pause, Resume, Stop, Restart, or Step Forward/Back.',
    demoMove: 'L',
    highlightFace: 'L',
  },
  {
    title: '8. Configurable Solving Speed',
    subtitle: '0.5x, 0.75x, 1x, and 2x speed control',
    body: 'Switch between 0.5x (Very slow), 0.75x (Relaxed), 1x (Normal), and 2x (Fast) in the bottom dock or Settings—even while an automatic solve is actively running.',
    demoMove: 'D',
    highlightFace: 'D',
  },
];

/**
 * Isolated 3D tutorial demo scene. Never touches the main session's useCubeStore.
 */
const TutorialDemoCube: React.FC<{
  demoState: CubeState;
  previewMove: Move | null;
}> = ({ demoState, previewMove }) => {
  const cubies = useMemo(() => cubeStateToCubies(demoState), [demoState]);
  const reducedMotion = useSettingsStore((s) => s.reducedMotion);

  return (
    <Canvas
      dpr={reducedMotion ? [1, 1.25] : [1, 1.5]}
      camera={{ position: [4.2, 3.4, 4.6], fov: 38 }}
      gl={{ antialias: true }}
    >
      <color attach="background" args={['#0B0C0F']} />
      <ambientLight intensity={0.72} />
      <directionalLight position={[5, 8, 6]} intensity={1.3} />
      <directionalLight position={[-5, -4, -5]} intensity={0.4} />
      <group>
        {cubies.map((cubie) => (
          <Cubie key={cubie.id} cubie={cubie} />
        ))}
        {previewMove && <MovePreview move={previewMove} animate={!reducedMotion} />}
      </group>
      <OrbitControls
        enableZoom={false}
        enablePan={false}
        autoRotate={!reducedMotion}
        autoRotateSpeed={0.8}
      />
    </Canvas>
  );
};

export const TutorialPanel: React.FC<TutorialPanelProps> = ({ open, onClose }) => {
  const [step, setStep] = useState(0);
  const [demoState, setDemoState] = useState<CubeState>(() => createSolvedCubeState());

  if (!open) return null;

  const lesson = LESSONS[step];

  const handleTryDemoMove = () => {
    if (!lesson.demoMove) return;
    setDemoState((prev) => applyMove(prev, lesson.demoMove!));
  };

  const handleRestartTutorial = () => {
    setStep(0);
    setDemoState(createSolvedCubeState());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Interactive CUBEX Tutorial"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-[#111318] border border-[#272B33] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#272B33]">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#27C997]" />
            <h2 className="text-sm font-semibold text-[#F4F5F7]">How to Play — Interactive Guide</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRestartTutorial}
              className="h-8 px-2.5 rounded-lg bg-[#171A20] hover:bg-[#1E222B] border border-[#272B33] text-xs font-medium text-[#F4F5F7] flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Restart</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-[#171A20] text-[#A0A5AF] hover:text-[#F4F5F7] cursor-pointer"
              aria-label="Close tutorial"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5 overflow-y-auto">
          {/* Isolated 3D Demo Viewport */}
          <div className="h-60 md:h-72 rounded-xl overflow-hidden border border-[#272B33] bg-[#0B0C0F] relative">
            <TutorialDemoCube demoState={demoState} previewMove={lesson.demoMove} />
            <div className="absolute bottom-2 inset-x-2 flex items-center justify-between gap-2 pointer-events-none">
              <span className="px-2 py-0.5 rounded bg-[#111318]/90 border border-[#272B33] text-[11px] text-[#A0A5AF]">
                Sandbox Preview (session safe)
              </span>
              {lesson.demoMove && (
                <button
                  type="button"
                  onClick={handleTryDemoMove}
                  className="pointer-events-auto px-2.5 py-1 rounded-lg bg-[#27C997] hover:bg-[#2ED9A4] text-[#0B0C0F] text-xs font-mono font-semibold cursor-pointer shadow"
                >
                  Demo {lesson.demoMove}
                </button>
              )}
            </div>
          </div>

          {/* Lesson Content */}
          <div className="flex flex-col justify-between space-y-4">
            <div className="space-y-2.5">
              <div className="text-xs font-mono text-[#27C997]">
                Step {step + 1} of {LESSONS.length}
              </div>
              <h3 className="text-lg font-bold text-[#F4F5F7] leading-snug">{lesson.title}</h3>
              <p className="text-xs font-medium text-[#A0A5AF]">{lesson.subtitle}</p>
              <p className="text-sm text-[#F4F5F7]/90 leading-relaxed pt-1">{lesson.body}</p>

              {step === 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-2">
                  {FACES.map((face) => (
                    <div
                      key={face}
                      className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-[#0B0C0F] border border-[#272B33] text-xs"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: FACE_COLORS[face] }}
                      />
                      <span className="font-mono font-semibold text-[#F4F5F7]">{face}</span>
                      <span className="text-[#A0A5AF] truncate">{FACE_COLOR_NAMES[face]}</span>
                    </div>
                  ))}
                </div>
              )}

              {lesson.demoMove && lesson.highlightFace && (
                <div className="rounded-lg bg-[#0B0C0F] border border-[#272B33] p-2.5 text-xs text-[#A0A5AF]">
                  Previewing <strong className="font-mono text-[#F4F5F7]">{lesson.demoMove}</strong> on{' '}
                  {FACE_FULL_NAMES[lesson.highlightFace]} ({FACE_COLOR_NAMES[lesson.highlightFace]}) face.
                </div>
              )}
            </div>

            {/* Stepper Dots */}
            <div className="flex items-center gap-1.5 pt-2">
              {LESSONS.map((l, idx) => (
                <button
                  key={l.title}
                  type="button"
                  onClick={() => setStep(idx)}
                  aria-label={`Go to lesson ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === step ? 'w-6 bg-[#27C997]' : 'w-2 bg-[#272B33] hover:bg-[#3A404D]'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-t border-[#272B33] bg-[#0B0C0F]/60">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="h-9 px-3 rounded-lg bg-[#171A20] hover:bg-[#1E222B] disabled:opacity-35 border border-[#272B33] text-xs font-medium text-[#F4F5F7] flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Previous</span>
          </button>

          {step < LESSONS.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(LESSONS.length - 1, s + 1))}
              className="h-9 px-4 rounded-lg bg-[#27C997] hover:bg-[#2ED9A4] text-[#0B0C0F] text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-lg bg-[#22C98B] hover:bg-[#2ED9A4] text-[#0B0C0F] text-xs font-semibold cursor-pointer"
            >
              Start Playing
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
