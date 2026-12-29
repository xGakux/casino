import React from 'react';
import { PERSONALITIES } from '../../games/poker/cpuProfiles';
import type { PokerSeat } from '../../types/poker';
import { PlayingCard } from './PlayingCard';

interface SeatBadgeProps {
  seat: PokerSeat;
  isDealer: boolean;
  isSb: boolean;
  isBb: boolean;
  isActiveTurn: boolean;
  revealCards: boolean;
  winningCardIds: Set<string>;
  compact?: boolean;
  speechPlacement?: 'top' | 'bottom';
  equityPercent?: number;
}

const ACTION_BADGE_MAP: Record<
  NonNullable<PokerSeat['lastAction']>,
  { label: string; cls: string }
> = {
  fold: { label: 'FOLD', cls: 'bg-slate-700/90 text-slate-300 border-slate-500/40' },
  check: { label: 'CHECK', cls: 'bg-sky-500/25 text-sky-200 border-sky-400/50' },
  call: { label: 'CALL', cls: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50' },
  raise: { label: 'RAISE', cls: 'bg-amber-500/25 text-amber-200 border-amber-400/60' },
  allin: { label: 'ALL-IN', cls: 'bg-rose-600 text-white border-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.8)]' },
  sb: { label: 'SB', cls: 'bg-indigo-500/30 text-indigo-200 border-indigo-400/50' },
  bb: { label: 'BB', cls: 'bg-violet-500/30 text-violet-200 border-violet-400/50' },
};

export const SeatBadge: React.FC<SeatBadgeProps> = ({
  seat,
  isDealer,
  isSb,
  isBb,
  isActiveTurn,
  revealCards,
  winningCardIds,
  compact = false,
  speechPlacement = 'top',
  equityPercent,
}) => {
  const personalityMeta = seat.personality ? PERSONALITIES[seat.personality] : null;
  const isFolded = seat.status === 'folded';
  const isBusted = seat.status === 'busted';
  const isSittingOut = seat.status === 'sitting_out';

  const actionMeta = seat.lastAction ? ACTION_BADGE_MAP[seat.lastAction] : null;

  return (
    <div
      className={`relative flex flex-col items-center transition-all duration-200 ${
        compact ? 'w-[104px]' : 'w-[116px]'
      } ${isFolded || isSittingOut ? 'opacity-55' : ''}`}
    >
      {/* Speech Bubble */}
      {seat.speech && !isSittingOut && (
        <div
          key={seat.speechId ?? seat.speech}
          className={`animate-speech-pop absolute left-1/2 -translate-x-1/2 z-30 whitespace-nowrap max-w-[144px] truncate px-2 py-0.5 rounded-full bg-white text-slate-950 text-[10px] font-black shadow-[0_4px_14px_rgba(0,0,0,0.65)] border border-cyan-300 ${
            speechPlacement === 'bottom' ? '-bottom-5' : '-top-6'
          }`}
        >
          {seat.speech}
        </div>
      )}

      {/* Main Seat Card */}
      <div
        className={`relative w-full rounded-xl ${
          compact ? 'px-1.5 py-1' : 'px-2 py-1.5'
        } backdrop-blur-md border transition-all ${
          seat.isWinner
            ? 'bg-gradient-to-b from-amber-500/30 to-[#0e1733]/95 border-amber-400 shadow-[0_0_22px_rgba(251,191,36,0.5)]'
            : isBusted
            ? 'bg-rose-950/85 border-rose-500/70'
            : isActiveTurn
            ? 'bg-[#101c3d]/95 border-cyan-400 animate-turn-glow'
            : 'bg-[#0b1229]/90 border-slate-700/70'
        }`}
      >
        {/* Dealer / Blind Chips */}
        <div className="absolute -top-2 -right-1.5 flex items-center gap-0.5 z-20">
          {isDealer && (
            <span className="w-5 h-5 rounded-full bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 text-[10px] font-black flex items-center justify-center border border-white shadow">
              D
            </span>
          )}
          {!isDealer && isSb && (
            <span className="px-1 h-4 rounded-full bg-sky-500 text-slate-950 text-[8px] font-black flex items-center justify-center">
              SB
            </span>
          )}
          {isBb && (
            <span className="px-1 h-4 rounded-full bg-fuchsia-500 text-white text-[8px] font-black flex items-center justify-center">
              BB
            </span>
          )}
        </div>

        {/* Top Row: Avatar + Name + Personality */}
        <div className="flex items-center gap-1.5">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center text-sm shrink-0 border border-white/15 bg-slate-900/90"
            style={{ boxShadow: `0 0 10px ${seat.accentColor}33` }}
          >
            {seat.avatar}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-bold text-white truncate">
                {seat.name}
              </span>
            </div>
            {personalityMeta && (
              <span
                className={`inline-block text-[8px] font-black px-1.5 py-[1px] rounded border leading-tight ${personalityMeta.badgeClass}`}
              >
                {personalityMeta.shortLabelJa}
              </span>
            )}
          </div>
        </div>

        {/* Chips Row */}
        <div className="mt-1 flex items-center justify-between text-[11px]">
          <span className="font-black tabular-nums text-amber-300">
            {seat.chips.toLocaleString()}
          </span>
          {seat.isThinking ? (
            <span className="text-[9px] font-bold text-cyan-300 animate-pulse">
              思考中…
            </span>
          ) : actionMeta ? (
            <span
              className={`text-[8px] font-black px-1.5 py-[1px] rounded border ${actionMeta.cls}`}
            >
              {actionMeta.label}
            </span>
          ) : isSittingOut ? (
            <span className="text-[8px] text-slate-400">待機</span>
          ) : null}
        </div>

        {/* Hole Cards Strip */}
        {seat.holeCards.length > 0 && !isBusted && (
          <div className="mt-1 relative flex items-center justify-center gap-1">
            {seat.holeCards.map((card, i) => (
              <PlayingCard
                key={card.id}
                card={card}
                faceDown={!revealCards || isFolded}
                size={compact && !revealCards ? 'xxs' : 'xs'}
                highlighted={revealCards && winningCardIds.has(card.id)}
                dimmed={isFolded}
                animate={false}
                delayMs={i * 60}
              />
            ))}
            {equityPercent !== undefined && revealCards && !isFolded && (
              <span className="absolute -bottom-1.5 right-0 px-1.5 py-[1px] rounded-full bg-gradient-to-r from-cyan-500 to-fuchsia-500 text-white text-[9px] font-black tabular-nums border border-white/80 shadow">
                {equityPercent}%
              </span>
            )}
          </div>
        )}

        {/* Showdown Hand Name */}
        {revealCards && seat.evaluatedHand && !isFolded && (
          <div className="mt-1 text-center text-[9px] font-bold text-cyan-200 truncate bg-slate-950/75 rounded px-1 py-0.5">
            {seat.evaluatedHand.categoryNameJa}
          </div>
        )}

        {/* BUST Stamp */}
        {isBusted && (
          <div className="mt-1 text-center text-[10px] font-black tracking-widest text-rose-300 bg-rose-950 border border-rose-500/60 rounded py-0.5">
            💀 BUST
          </div>
        )}

        {/* Winner Chip Popup */}
        {seat.isWinner && seat.wonAmount && seat.wonAmount > 0 && (
          <div className="mt-1 text-center text-[10px] font-black tabular-nums text-amber-300 bg-amber-500/20 border border-amber-400/50 rounded py-0.5">
            +{seat.wonAmount.toLocaleString()}
          </div>
        )}
      </div>

      {/* Current Street Bet Pill */}
      {seat.currentBet > 0 && (
        <div className="mt-1 px-2 py-0.5 rounded-full bg-[#091228]/95 border border-cyan-400/50 text-[10px] font-black tabular-nums text-cyan-200 shadow">
          🪙 {seat.currentBet.toLocaleString()}
        </div>
      )}
    </div>
  );
};
