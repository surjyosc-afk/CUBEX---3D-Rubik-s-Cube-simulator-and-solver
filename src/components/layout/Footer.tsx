import React from 'react';
import { useCubeStore } from '../../store/cubeStore';
import { useSettingsStore } from '../../store/settingsStore';

export const Footer: React.FC = () => {
  const cubeVersion = useCubeStore((s) => s.cubeVersion);
  const moveCount = useCubeStore((s) => s.moveHistory.length);
  const experienceMode = useSettingsStore((s) => s.experienceMode);

  return (
    <footer className="hidden lg:flex h-8 px-6 border-t border-[#272B33] bg-[#111318] items-center justify-between text-xs text-[#848B98] shrink-0">
      <div className="flex items-center gap-4">
        <span>CUBEX Studio</span>
        <span className="font-mono capitalize">{experienceMode} mode</span>
        {experienceMode === 'advanced' && (
          <>
            <span className="font-mono">State v{cubeVersion}</span>
            <span className="font-mono">Moves: {moveCount}</span>
          </>
        )}
      </div>
      <div className="font-mono text-[#848B98]">
        Shortcuts: R L U D F B · Shift=CCW · S=Shuffle · Enter=Solve · Space=Pause · Ctrl+Z/Y
      </div>
    </footer>
  );
};
