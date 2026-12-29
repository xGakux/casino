import React from 'react';
import type { ChipFlyEvent } from '../../types/poker';

interface ChipFlyLayerProps {
  events: ChipFlyEvent[];
  humanSeatId: string;
}

export const ChipFlyLayer: React.FC<ChipFlyLayerProps> = ({ events, humanSeatId }) => {
  if (events.length === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center overflow-hidden">
      {events.map((ev, idx) => {
        const toPot = ev.toSeatId === 'pot';
        const fromHuman = ev.fromSeatId === humanSeatId;
        const toHuman = ev.toSeatId === humanSeatId;

        const spreadX = ((idx % 5) - 2) * 32;
        const fromX = toPot ? (fromHuman ? '0px' : `${spreadX}px`) : '0px';
        const fromY = toPot ? (fromHuman ? '190px' : '-140px') : '0px';
        const toX = toPot ? '0px' : toHuman ? '0px' : `${spreadX}px`;
        const toY = toPot ? '0px' : toHuman ? '190px' : '-140px';

        return (
          <div
            key={ev.id}
            style={
              {
                '--from-x': fromX,
                '--from-y': fromY,
                '--to-x': toX,
                '--to-y': toY,
              } as React.CSSProperties
            }
            className="animate-chip-fly absolute flex items-center gap-1 px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 font-black text-xs tabular-nums border-2 border-white shadow-[0_0_18px_rgba(251,191,36,0.85)]"
          >
            <span>🪙</span>
            <span>{ev.amount.toLocaleString()}</span>
          </div>
        );
      })}
    </div>
  );
};
