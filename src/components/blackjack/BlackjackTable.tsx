import React, { useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Coins,
  HelpCircle,
  Layers,
  Play,
  RotateCcw,
  Split,
  Sparkles,
} from 'lucide-react';
import {
  type BlackjackState,
  canSplitBlackjack,
  createInitialBlackjackState,
  dealBlackjackRound,
  doubleDownBlackjack,
  evaluateBlackjackTotal,
  hitBlackjack,
  splitBlackjack,
  standBlackjack,
} from '../../games/blackjack/engine';
import { DEFAULT_INITIAL_CHIPS, MAX_TABLE_CHIPS } from '../../store/storage';
import type { PlayerProfile } from '../../types/lounge';
import { sound } from '../../utils/sound';
import { GameRulesModal } from '../GameRulesModal';
import { PlayingCard } from '../poker/PlayingCard';

interface BlackjackTableProps {
  profile: PlayerProfile;
  onExitToLobby: () => void;
  onSyncBankroll: (update: {
    chips: number;
    vaultDelta?: number;
    debtDelta?: number;
    debtAmountAdded?: number;
    handCompleted?: boolean;
    handWon?: boolean;
    wonPot?: number;
    source?: 'poker' | 'daifugo' | 'blackjack' | 'baccarat' | 'vault' | 'rebuy';
  }) => void;
}

const OUTCOME_BADGE: Record<string, { label: string; cls: string }> = {
  blackjack: { label: 'BLACKJACK 2.5x!', cls: 'bg-amber-400 text-slate-950' },
  win: { label: 'WIN 2x', cls: 'bg-emerald-500 text-slate-950' },
  push: { label: 'PUSH', cls: 'bg-slate-600 text-white' },
  lose: { label: 'LOSE', cls: 'bg-rose-600 text-white' },
  bust: { label: 'BUST', cls: 'bg-red-700 text-white' },
};

export const BlackjackTable: React.FC<BlackjackTableProps> = ({
  profile,
  onExitToLobby,
  onSyncBankroll,
}) => {
  const [state, setState] = React.useState<BlackjackState>(() =>
    createInitialBlackjackState(profile.chips)
  );
  const [rulesOpen, setRulesOpen] = React.useState(false);
  const lastSettledRoundRef = useRef<number>(0);

  // Sync bankroll to shared lounge with 20,000 auto-vault sweep
  useEffect(() => {
    if (state.phase === 'settled' && state.roundNumber > lastSettledRoundRef.current) {
      lastSettledRoundRef.current = state.roundNumber;
      const totalPayout = state.hands.reduce((s, h) => s + h.payout, 0);
      const totalBet = state.hands.reduce((s, h) => s + h.bet, 0);
      if (totalPayout > totalBet) sound.playWin();
      else if (totalPayout === 0) sound.playBust();

      const overflow = Math.max(0, state.chips - MAX_TABLE_CHIPS);
      const cappedChips = overflow > 0 ? MAX_TABLE_CHIPS : state.chips;
      if (overflow > 0) {
        setState((prev) => ({
          ...prev,
          chips: MAX_TABLE_CHIPS,
          pendingBet: Math.min(prev.pendingBet, MAX_TABLE_CHIPS),
        }));
      }

      onSyncBankroll({
        chips: cappedChips,
        vaultDelta: overflow,
        handCompleted: true,
        handWon: totalPayout > totalBet,
        wonPot: totalPayout,
        source: 'blackjack',
      });
    } else if (state.phase === 'player_turn') {
      onSyncBankroll({ chips: Math.min(state.chips, MAX_TABLE_CHIPS), source: 'blackjack' });
    }
  }, [state.phase, state.roundNumber, state.chips, state.hands, onSyncBankroll]);

  const hideDealerHole = state.phase === 'player_turn';
  const visibleDealerCards = hideDealerHole
    ? state.dealerCards.slice(0, 1)
    : state.dealerCards;
  const dealerTotal =
    visibleDealerCards.length > 0
      ? evaluateBlackjackTotal(visibleDealerCards).total
      : 0;

  const activeHand = state.hands[state.activeHandIndex];
  const canDouble =
    state.phase === 'player_turn' &&
    activeHand?.cards.length === 2 &&
    state.chips >= activeHand.bet;
  const canSplit = canSplitBlackjack(state);

  const isBetPhase = state.phase === 'betting' || state.phase === 'settled';
  const isBusted = isBetPhase && state.chips <= 0;

  const addChipBet = (amount: number) => {
    sound.playChip();
    setState((prev) => ({
      ...prev,
      pendingBet: Math.min(prev.chips, prev.pendingBet + amount),
    }));
  };

  const handleDeal = () => {
    if (state.pendingBet <= 0 || state.pendingBet > state.chips) return;
    sound.playCard();
    setState((prev) => dealBlackjackRound(prev, prev.pendingBet));
  };

  const handleDebtRestart = () => {
    sound.playChip();
    setState((prev) => ({
      ...prev,
      chips: DEFAULT_INITIAL_CHIPS,
      pendingBet: 500,
      phase: 'betting',
      message: '借金リスタート！さあ取り戻そう！',
    }));
    onSyncBankroll({
      chips: DEFAULT_INITIAL_CHIPS,
      debtDelta: 1,
      debtAmountAdded: DEFAULT_INITIAL_CHIPS,
    });
  };

  return (
    <div className="h-dvh w-full bg-[radial-gradient(ellipse_at_center,_#0d2d2b_0%,_#050a14_76%)] text-slate-100 flex justify-center overflow-hidden">
      <div className="relative w-full max-w-md h-full flex flex-col justify-between overflow-hidden border-x border-slate-800/60">
        {/* Top HUD */}
        <header className="shrink-0 px-3 py-2 bg-[#061019]/90 border-b border-emerald-400/25 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={onExitToLobby}
              className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white active:scale-95 transition"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-xs font-black tracking-wider text-emerald-300">
                BLACKJACK 21
              </h1>
              <p className="text-[9px] text-slate-400 flex items-center gap-1">
                <Layers className="w-2.5 h-2.5" />
                6-DECK SHOE 残 {state.shoe.length}枚・BJ 2.5倍
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setRulesOpen(true)}
              className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-emerald-300 active:scale-95 transition"
              title="ルール確認"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/40">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-sm font-black tabular-nums text-amber-300">
                {state.chips.toLocaleString()}
              </span>
            </div>
          </div>
        </header>

        {/* Main Casino Felt */}
        <main className="flex-1 min-h-0 flex flex-col justify-between px-3 py-3 overflow-hidden">
          {/* Dealer Section */}
          <div className="rounded-2xl bg-[#071824]/90 border border-emerald-400/25 p-3 flex flex-col items-center gap-2">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black tracking-[0.2em] text-emerald-300">
                DEALER
              </span>
              {state.dealerCards.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-slate-950 border border-emerald-400/40 text-xs font-black tabular-nums text-white">
                  {dealerTotal}
                  {hideDealerHole ? ' + ?' : ''}
                </span>
              )}
            </div>

            <div className="flex items-center justify-center gap-1.5 min-h-[76px]">
              {state.dealerCards.length > 0 ? (
                state.dealerCards.map((card, idx) => (
                  <PlayingCard
                    key={card.id}
                    card={card}
                    faceDown={hideDealerHole && idx === 1}
                    size="md"
                    delayMs={idx * 80}
                  />
                ))
              ) : (
                <div className="text-xs text-slate-500 font-bold">
                  DEALER STANDS ON ALL 17
                </div>
              )}
            </div>
          </div>

          {/* Center Status Banner */}
          <div className="my-1.5 text-center">
            <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#091827] border border-cyan-400/35 text-xs font-black text-cyan-200 shadow">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              {state.message}
            </div>
          </div>

          {/* Player Hands Section */}
          <div className="flex-1 min-h-0 flex items-center justify-center gap-2">
            {state.hands.length > 0 ? (
              state.hands.map((hand, idx) => {
                const { total, isSoft } = evaluateBlackjackTotal(hand.cards);
                const isActive =
                  state.phase === 'player_turn' && idx === state.activeHandIndex;
                const badge = hand.outcome ? OUTCOME_BADGE[hand.outcome] : null;
                return (
                  <div
                    key={hand.id}
                    className={`flex-1 rounded-2xl p-3 border flex flex-col items-center gap-2 transition-all ${
                      isActive
                        ? 'bg-[#0b2234] border-cyan-400 animate-turn-glow'
                        : 'bg-[#081524]/90 border-slate-700/75'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-black text-slate-300">
                        {state.hands.length > 1 ? `HAND #${idx + 1}` : profile.name || 'PLAYER'}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-950 border border-cyan-400/40 text-xs font-black tabular-nums text-cyan-200">
                        {isSoft && total <= 21 ? `${total} (SOFT)` : total}
                      </span>
                    </div>

                    <div className="flex items-center justify-center -space-x-2">
                      {hand.cards.map((card, cIdx) => (
                        <PlayingCard
                          key={card.id}
                          card={card}
                          size={state.hands.length > 1 ? 'sm' : 'lg'}
                          delayMs={cIdx * 70}
                        />
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-[10px] font-black tabular-nums text-amber-300">
                        BET {hand.bet.toLocaleString()}
                      </span>
                      {badge && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="w-full rounded-2xl border border-dashed border-emerald-400/25 bg-[#061421]/60 py-10 text-center">
                <p className="text-xs font-black text-emerald-300/80 tracking-widest">
                  PLACE YOUR BET
                </p>
                <p className="text-2xl font-black tabular-nums text-amber-300 mt-1">
                  🪙 {state.pendingBet.toLocaleString()}
                </p>
              </div>
            )}
          </div>
        </main>

        {/* Bottom Action Bar */}
        <div className="shrink-0 px-3 pt-2 pb-3 bg-[#060d18]/95 border-t border-emerald-400/25">
          {isBusted ? (
            <button
              onClick={handleDebtRestart}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 text-white font-black text-sm flex items-center justify-center gap-2 active:scale-95 transition"
            >
              <RotateCcw className="w-4 h-4" />
              BUST — 借金リスタート (+{DEFAULT_INITIAL_CHIPS.toLocaleString()})
            </button>
          ) : isBetPhase ? (
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-5 gap-1.5">
                {[100, 500, 1000, 5000].map((v) => (
                  <button
                    key={v}
                    onClick={() => addChipBet(v)}
                    className="py-2 rounded-lg bg-[#0d1c2e] hover:bg-slate-800 border border-emerald-400/35 text-[11px] font-black tabular-nums text-emerald-200 active:scale-95 transition"
                  >
                    +{v >= 1000 ? `${v / 1000}K` : v}
                  </button>
                ))}
                <button
                  onClick={() => {
                    sound.playChip();
                    setState((prev) => ({ ...prev, pendingBet: prev.chips }));
                  }}
                  className="py-2 rounded-lg bg-rose-500/20 border border-rose-400/50 text-[10px] font-black text-rose-200 active:scale-95 transition"
                >
                  MAX
                </button>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => setState((prev) => ({ ...prev, pendingBet: 0 }))}
                  className="px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300 active:scale-95 transition"
                >
                  クリア
                </button>
                <button
                  onClick={handleDeal}
                  disabled={state.pendingBet <= 0 || state.pendingBet > state.chips}
                  className="flex-1 py-3 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 disabled:opacity-40 text-slate-950 font-black text-sm tracking-wider shadow-[0_0_20px_rgba(16,185,129,0.4)] flex items-center justify-center gap-1.5 active:scale-95 transition"
                >
                  <Play className="w-4 h-4 fill-current" />
                  DEAL ({state.pendingBet.toLocaleString()})
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  sound.playCard();
                  setState((prev) => hitBlackjack(prev));
                }}
                className="py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-black text-sm tracking-wider active:scale-95 transition"
              >
                HIT（もう1枚）
              </button>
              <button
                onClick={() => {
                  sound.playCheck();
                  setState((prev) => standBlackjack(prev));
                }}
                className="py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-sm tracking-wider active:scale-95 transition"
              >
                STAND（勝負）
              </button>
              <button
                disabled={!canDouble}
                onClick={() => {
                  sound.playAllIn();
                  setState((prev) => doubleDownBlackjack(prev));
                }}
                className="py-2.5 rounded-xl bg-rose-500/20 disabled:opacity-35 border border-rose-400/50 text-rose-200 font-black text-xs active:scale-95 transition"
              >
                DOUBLE DOWN (2×)
              </button>
              <button
                disabled={!canSplit}
                onClick={() => {
                  sound.playChip();
                  setState((prev) => splitBlackjack(prev));
                }}
                className="py-2.5 rounded-xl bg-fuchsia-500/20 disabled:opacity-35 border border-fuchsia-400/50 text-fuchsia-200 font-black text-xs flex items-center justify-center gap-1 active:scale-95 transition"
              >
                <Split className="w-3.5 h-3.5" />
                SPLIT
              </button>
            </div>
          )}
        </div>
        <GameRulesModal
          open={rulesOpen}
          gameId="blackjack"
          onClose={() => setRulesOpen(false)}
        />
      </div>
    </div>
  );
};
