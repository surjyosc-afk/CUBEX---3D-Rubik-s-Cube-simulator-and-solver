import React from 'react';
import { useCubeStore } from '../../store/cubeStore';

export const Footer: React.FC = () => {
  const cubeVersion = useCubeStore((s) => s.cubeVersion);
  const moveCount = useCubeStore((s) => s.moveHistory.length);

  return (
    <footer className="hidden lg:flex h-8 px-6 border-t border-white/[0.06] bg-zinc-950/90 items-center justify-between text-[11px] text-zinc-500 shrink-0">
      <div className="flex items-center gap-4">
        <span>CUBEX Two-Phase Kociemba Engine</span>
        <span className="font-mono">State v{cubeVersion}</span>
        <span className="font-mono">Session Moves: {moveCount}</span>
      </div>
      <div className="font-mono text-zinc-500">
        Keys: R L U D F B · Shift=Inv · S=Shuffle · Enter=Solve · Space=Pause · Ctrl+Z/Y=Undo/Redo
      </div>
    </footer>
  );
};
