import { useEffect } from 'react';
import type { Face, Move } from '../utils/constants';
import { isActiveSolverStatus } from '../engine/solver/SolutionPlan';
import { useCubeStore } from '../store/cubeStore';

const FACE_KEYS = new Set<string>(['R', 'L', 'U', 'D', 'F', 'B']);

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('[contenteditable="true"]'));
}

export function useKeyboard() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isEditableElement(event.target)) return;

      // Do not intercept cube hotkeys while a modal dialog (Settings, Stats, Tutorial, Onboarding) is open
      if (event.key !== 'Escape' && document.querySelector('[role="dialog"]')) {
        return;
      }

      const store = useCubeStore.getState();

      // Ctrl/Cmd + Z => Undo; Ctrl/Cmd + Y (or Ctrl+Shift+Z) => Redo
      if (event.ctrlKey || event.metaKey) {
        const lower = event.key.toLowerCase();
        if (lower === 'z' && !event.shiftKey) {
          event.preventDefault();
          store.undo();
          return;
        }
        if (lower === 'y' || (lower === 'z' && event.shiftKey)) {
          event.preventDefault();
          store.redo();
          return;
        }
        return;
      }

      if (event.altKey) return;

      const upper = event.key.toUpperCase();

      if (FACE_KEYS.has(upper)) {
        event.preventDefault();
        const face = upper as Face;
        const move: Move = event.shiftKey ? `${face}'` : face;
        store.executeManualMove(move);
        return;
      }

      if (event.code === 'Space') {
        event.preventDefault();
        if (store.solverStatus === 'running') {
          store.pauseSolver();
        } else if (store.solverStatus === 'paused') {
          store.resumeSolver();
        }
        return;
      }

      if (upper === 'S') {
        event.preventDefault();
        store.startScramble(20);
        return;
      }

      if (event.key === 'Enter') {
        event.preventDefault();
        if (
          !store.isCubeSolved &&
          !isActiveSolverStatus(store.solverStatus) &&
          !store.isScrambling &&
          !store.isAnimating
        ) {
          void store.startAutoSolve();
        }
        return;
      }

      if (event.key === 'Escape') {
        event.preventDefault();
        if (store.tutorialOpen) {
          store.setTutorialOpen(false);
        } else if (store.isScrambling) {
          store.cancelScramble();
        } else if (isActiveSolverStatus(store.solverStatus)) {
          store.stopSolver();
        } else {
          store.clearHintPreview();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
