import { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useCubeStore } from '../store/cubeStore';
import { useSettingsStore } from '../store/settingsStore';

export function useHints() {
  const hintsEnabled = useSettingsStore((s) => s.hintsEnabled);
  const setHintsEnabled = useSettingsStore((s) => s.setHintsEnabled);
  const showHintPreviewAnimation = useSettingsStore((s) => s.showHintPreviewAnimation);

  const hint = useCubeStore(
    useShallow((s) => ({
      hintMove: s.hintMove,
      hintCountdown: s.hintCountdown,
      hintStatus: s.hintStatus,
      hintError: s.hintError,
      hintPreviewPlaying: s.hintPreviewPlaying,
      isCubeSolved: s.isCubeSolved,
      isCubeValid: s.isCubeValid,
      requestHintNow: s.requestHintNow,
      applyCurrentHint: s.applyCurrentHint,
      syncHintScheduler: s.syncHintScheduler,
      triggerHintPreview: s.triggerHintPreview,
      clearHintPreview: s.clearHintPreview,
    }))
  );

  useEffect(() => {
    hint.syncHintScheduler();
  }, [hintsEnabled, hint.isCubeSolved, hint.isCubeValid]);

  return {
    ...hint,
    hintsEnabled,
    setHintsEnabled,
    showHintPreviewAnimation,
  };
}
