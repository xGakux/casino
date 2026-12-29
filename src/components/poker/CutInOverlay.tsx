import React from 'react';
import type { CutInEvent } from '../../types/poker';

interface CutInOverlayProps {
  event: CutInEvent | null;
}

export const CutInOverlay: React.FC<CutInOverlayProps> = ({ event }) => {
  if (!event) return null;

  const isAllIn = event.type === 'allin';
  const isBust = event.type === 'cpu_bust';
  const isVictory = event.type === 'victory';

  return (
    <div
      key={event.id}
      className="pointer-events-none fixed inset-x-0 top-[42%] z-40 flex items-center justify-center px-3 overflow-hidden"
    >
      <div
        className={`animate-cutin w-full max-w-md py-3.5 px-5 border-y-2 backdrop-blur-md shadow-[0_0_45px_rgba(0,0,0,0.9)] ${
          isAllIn
            ? 'bg-gradient-to-r from-rose-950/95 via-fuchsia-900/95 to-amber-900/95 border-rose-400'
            : isBust
            ? 'bg-gradient-to-r from-red-950/95 via-rose-950/95 to-slate-950/95 border-red-500'
            : isVictory
            ? 'bg-gradient-to-r from-cyan-950/95 via-indigo-950/95 to-amber-950/95 border-amber-400'
            : 'bg-gradient-to-r from-slate-950/95 via-indigo-950/95 to-cyan-950/95 border-cyan-400'
        }`}
      >
        <div className="flex items-center justify-center gap-3">
          {event.avatar && (
            <div className="w-11 h-11 rounded-xl bg-black/50 border border-white/25 flex items-center justify-center text-2xl shadow-lg">
              {event.avatar}
            </div>
          )}
          <div className="text-center">
            <div
              className={`text-xl sm:text-2xl font-black italic tracking-[0.14em] drop-shadow ${
                isAllIn
                  ? 'text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-white to-rose-300'
                  : isBust
                  ? 'text-rose-300'
                  : isVictory
                  ? 'text-amber-300'
                  : 'text-cyan-300'
              }`}
            >
              {event.title}
            </div>
            <p className="text-xs font-bold text-white/95 mt-0.5">{event.subtitle}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
