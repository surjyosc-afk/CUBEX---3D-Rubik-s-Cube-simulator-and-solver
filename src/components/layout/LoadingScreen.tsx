import React from 'react';

interface LoadingScreenProps {
  message?: string;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  message = 'Loading CUBEX 3D Engine...',
}) => {
  return (
    <div
      className="w-full h-full min-h-[280px] flex flex-col items-center justify-center bg-[#09090b] text-zinc-100 p-6 select-none"
      role="status"
      aria-live="polite"
    >
      <div className="relative flex flex-col items-center gap-4">
        {/* Animated 3x3 CUBEX emblem */}
        <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-white/15 grid grid-cols-3 gap-1 p-2 shadow-2xl animate-pulse">
          <span className="rounded-[3px] bg-[#F8FAFC]" />
          <span className="rounded-[3px] bg-[#EF4444]" />
          <span className="rounded-[3px] bg-[#22C55E]" />
          <span className="rounded-[3px] bg-[#FACC15]" />
          <span className="rounded-[3px] bg-[#2563EB]" />
          <span className="rounded-[3px] bg-[#F97316]" />
          <span className="rounded-[3px] bg-[#22C55E]" />
          <span className="rounded-[3px] bg-[#F8FAFC]" />
          <span className="rounded-[3px] bg-[#EF4444]" />
        </div>

        <div className="text-center space-y-1">
          <div className="text-sm font-bold tracking-widest text-white">CUBEX</div>
          <p className="text-xs text-zinc-400">{message}</p>
        </div>

        <div className="w-36 h-1 rounded-full bg-zinc-900 overflow-hidden border border-white/[0.06]">
          <div className="h-full w-1/2 bg-gradient-to-r from-emerald-400 to-sky-400 rounded-full animate-[pulse_1.2s_ease-in-out_infinite]" />
        </div>
      </div>
    </div>
  );
};
