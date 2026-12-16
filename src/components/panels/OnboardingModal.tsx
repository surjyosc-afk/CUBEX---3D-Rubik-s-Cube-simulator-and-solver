import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Box,
  ChevronLeft,
  Lightbulb,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { useSettingsStore } from '../../store/settingsStore';

interface OnboardingModalProps {
  open: boolean;
  onClose: () => void;
}

const STEPS = [
  {
    icon: Box,
    title: 'Meet your 3D cube',
    body: 'Drag any colored sticker in the direction you want that row or column to turn—including vertical and horizontal middle rows. Drag the background to orbit, or pinch/scroll to zoom.',
  },
  {
    icon: Shuffle,
    title: 'Shuffle your cube',
    body: 'Choose Quick (10), Standard (20), Expert (30), or a Custom length and press Shuffle to mix up your cube cleanly.',
  },
  {
    icon: Lightbulb,
    title: 'Get a hint',
    body: 'Stuck? Wait for the 15-second Hint Engine or tap Get a Hint anytime. CUBEX analyzes the whole cube and shows a glowing face with a 3D arrow and plain-English instruction.',
  },
  {
    icon: Sparkles,
    title: 'Auto Solve & Speed',
    body: 'Press Auto Solve whenever you want to watch the cube solve itself step by step. Switch between 0.5x, 0.75x, 1x, and 2x speed—even mid-solve.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Explore Advanced Mode',
    body: 'Switch the top toggle from BEGINNER to ADVANCED anytime to unlock the full 18-move notation grid, middle slices, move history, and Solution Analysis.',
  },
] as const;

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ open, onClose }) => {
  const [step, setStep] = useState(0);
  const [dontShowAgain, setDontShowAgain] = useState(true);
  const setOnboardingCompleted = useSettingsStore((s) => s.setOnboardingCompleted);

  const handleDismiss = useCallback(
    (persistChoice: boolean) => {
      if (persistChoice) {
        setOnboardingCompleted(true);
      }
      setStep(0);
      onClose();
    },
    [onClose, setOnboardingCompleted]
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleDismiss(dontShowAgain);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, dontShowAgain, handleDismiss]);

  if (!open) return null;

  const current = STEPS[step];
  const Icon = current.icon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to CUBEX"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#111318] border border-[#272B33] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#272B33] flex items-center justify-between">
          <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#27C997]">
            Quick Tour · {step + 1} / {STEPS.length}
          </span>
          <button
            type="button"
            onClick={() => handleDismiss(dontShowAgain)}
            className="text-xs font-medium text-[#A0A5AF] hover:text-[#F4F5F7] inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Skip</span>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="w-11 h-11 rounded-xl bg-[#171A20] border border-[#272B33] flex items-center justify-center text-[#27C997]">
            <Icon className="w-5 h-5" />
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-[#F4F5F7]">{current.title}</h2>
            <p className="text-sm text-[#A0A5AF] leading-relaxed">{current.body}</p>
          </div>

          {/* Progress indicators */}
          <div className="flex items-center gap-1.5 pt-1">
            {STEPS.map((s, idx) => (
              <button
                key={s.title}
                type="button"
                onClick={() => setStep(idx)}
                aria-label={`Tour step ${idx + 1}: ${s.title}`}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === step ? 'w-6 bg-[#27C997]' : 'w-2 bg-[#272B33] hover:bg-[#3A404D]'
                }`}
              />
            ))}
          </div>

          <label className="flex items-center gap-2 pt-1 text-xs text-[#A0A5AF] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="w-4 h-4 rounded accent-[#27C997] cursor-pointer"
            />
            <span>Don&apos;t show again on startup</span>
          </label>
        </div>

        <div className="px-5 py-3.5 border-t border-[#272B33] bg-[#0B0C0F]/60 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="h-9 px-3 rounded-lg bg-[#171A20] hover:bg-[#1E222B] disabled:opacity-35 border border-[#272B33] text-xs font-medium text-[#F4F5F7] inline-flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Previous</span>
          </button>

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
              className="h-9 px-4 rounded-lg bg-[#27C997] hover:bg-[#2ED9A4] text-[#0B0C0F] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Next</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleDismiss(true)}
              className="h-9 px-4 rounded-lg bg-[#27C997] hover:bg-[#2ED9A4] text-[#0B0C0F] text-xs font-semibold cursor-pointer"
            >
              Finish
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
