import React from 'react';
import { isRedSuit, rankToLabel, suitToSymbol } from '../../games/poker/deck';
import type { Card } from '../../types/poker';

interface PlayingCardProps {
  card?: Card;
  faceDown?: boolean;
  size?: 'xxs' | 'xs' | 'sm' | 'md' | 'lg';
  highlighted?: boolean;
  dimmed?: boolean;
  animate?: boolean;
  delayMs?: number;
}

const SIZE_CLASSES: Record<NonNullable<PlayingCardProps['size']>, string> = {
  xxs: 'w-5 h-7 rounded-[4px] text-[8px]',
  xs: 'w-7 h-10 rounded-[5px] text-[10px]',
  sm: 'w-9 h-[52px] rounded-md text-xs',
  md: 'w-11 h-[62px] rounded-lg text-sm',
  lg: 'w-[54px] h-[76px] rounded-xl text-base',
};

export const PlayingCard: React.FC<PlayingCardProps> = ({
  card,
  faceDown = false,
  size = 'md',
  highlighted = false,
  dimmed = false,
  animate = true,
  delayMs = 0,
}) => {
  const sizeClass = SIZE_CLASSES[size];

  if (faceDown || !card) {
    return (
      <div
        style={delayMs ? { animationDelay: `${delayMs}ms` } : undefined}
        className={`${sizeClass} ${
          animate ? 'animate-card-deal' : ''
        } relative overflow-hidden border border-cyan-400/45 bg-gradient-to-br from-[#13224a] via-[#0a132e] to-[#1a1338] shadow-[0_4px_12px_rgba(0,0,0,0.65)] select-none shrink-0 flex items-center justify-center`}
      >
        <div
          className="absolute inset-[2px] rounded-[4px] border border-cyan-300/20 opacity-80"
          style={{
            backgroundImage:
              'radial-gradient(circle at 2px 2px, rgba(34,211,238,0.28) 1px, transparent 0)',
            backgroundSize: '6px 6px',
          }}
        />
        <span className="relative text-cyan-300/70 font-black text-[0.75em] drop-shadow-[0_0_6px_rgba(34,211,238,0.6)]">
          ♠
        </span>
      </div>
    );
  }

  const red = isRedSuit(card.suit);
  const rankStr = rankToLabel(card.rank);
  const suitStr = suitToSymbol(card.suit);

  return (
    <div
      style={delayMs ? { animationDelay: `${delayMs}ms` } : undefined}
      className={`${sizeClass} ${
        animate ? 'animate-card-deal' : ''
      } relative select-none shrink-0 flex flex-col justify-between p-1 bg-gradient-to-b from-white via-slate-50 to-slate-200 border transition-all duration-200 ${
        highlighted
          ? 'border-amber-400 ring-2 ring-amber-400/90 shadow-[0_0_18px_rgba(251,191,36,0.75)] -translate-y-1 z-10'
          : 'border-slate-300/90 shadow-[0_6px_14px_rgba(0,0,0,0.55)]'
      } ${dimmed ? 'opacity-45 grayscale-[30%]' : ''}`}
    >
      <div
        className={`leading-none font-black tracking-tighter flex flex-col items-start ${
          red ? 'text-rose-600' : 'text-slate-900'
        }`}
      >
        <span>{rankStr}</span>
        {size !== 'xs' && size !== 'xxs' && (
          <span className="text-[0.72em] -mt-0.5">{suitStr}</span>
        )}
      </div>

      <div
        className={`self-center leading-none ${
          size === 'xxs'
            ? 'text-[10px]'
            : size === 'xs'
            ? 'text-xs'
            : size === 'sm'
            ? 'text-base'
            : size === 'md'
            ? 'text-xl'
            : 'text-2xl'
        } ${red ? 'text-rose-600' : 'text-slate-900'}`}
      >
        {suitStr}
      </div>

      {size !== 'xs' && size !== 'xxs' && (
        <div
          className={`leading-none font-black self-end rotate-180 text-[0.7em] opacity-75 ${
            red ? 'text-rose-600' : 'text-slate-900'
          }`}
        >
          {rankStr}
        </div>
      )}
    </div>
  );
};
