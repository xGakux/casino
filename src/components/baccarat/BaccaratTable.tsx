import React, { useEffect, useRef } from 'react';
import { ArrowLeft, Coins, HelpCircle, Layers, Play, RotateCcw, Sparkles } from 'lucide-react';
import {
  type BaccaratBetSide,
  type BaccaratState,
  createInitialBaccaratState,
  playBaccaratRound,
} from '../../games/baccarat/engine';
import { DEFAULT_INITIAL_CHIPS, MAX_TABLE_CHIPS } from '../../store/storage';
import type { PlayerProfile } from '../../types/lounge';
import { sound } from '../../utils/sound';
import { GameRulesModal } from '../GameRulesModal';
import { PlayingCard } from '../poker/PlayingCard';

interface BaccaratTableProps {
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

export const BaccaratTable: React.FC<BaccaratTableProps> = ({
  profile,
  onExitToLobby,
  onSyncBankroll,
}) => {
  const [state, setState] = React.useState<BaccaratState>(() =>
    createInitialBaccaratState(profile.chips)
  );
  const [rulesOpen, setRulesOpen] = React.useState(false);
  const lastRoundSyncedRef = useRef<number>(0);

  useEffect(() => {
    if (state.roundNumber > lastRoundSyncedRef.current) {
      lastRoundSyncedRef.current = state.roundNumber;
      if (state.lastPayout > state.lastTotalBet) sound.playWin();
      else if (state.lastPayout === 0) sound.playFold();

      const overflow = Math.max(0, state.chips - MAX_TABLE_CHIPS);
      const cappedChips = overflow > 0 ? MAX_TABLE_CHIPS : state.chips;
      if (overflow > 0) {
        setState((prev) => ({ ...prev, chips: MAX_TABLE_CHIPS }));
      }

      onSyncBankroll({
        chips: cappedChips,
        vaultDelta: overflow,
        handCompleted: true,
        handWon: state.lastPayout > state.lastTotalBet,
        wonPot: state.lastPayout,
        source: 'baccarat',
      });
    }
  }, [
    state.roundNumber,
    state.chips,
    state.lastPayout,
    state.lastTotalBet,
    onSyncBankroll,
  ]);

  const totalPendingBet =
    state.bets.player + state.bets.banker + state.bets.tie;
  const availableToBet = Math.max(0, state.chips - totalPendingBet);
  const isBusted = state.chips <= 0 && totalPendingBet === 0;

  const placeBet = (side: BaccaratBetSide) => {
    const add = Math.min(state.selectedChip, availableToBet);
    if (add <= 0) return;
    sound.playChip();
    setState((prev) => ({
      ...prev,
      bets: { ...prev.bets, [side]: prev.bets[side] + add },
    }));
  };

  const handleDeal = () => {
    if (totalPendingBet <= 0 || totalPendingBet > state.chips) return;
    sound.playCard();
    setState((prev) => playBaccaratRound(prev));
  };

  const handleDebtRestart = () => {
    sound.playChip();
    setState((prev) => ({
      ...prev,
      chips: DEFAULT_INITIAL_CHIPS,
      bets: { player: 0, banker: 0, tie: 0 },
      message: '借金リスタート！勝負再開！',
    }));
    onSyncBankroll({
      chips: DEFAULT_INITIAL_CHIPS,
      debtDelta: 1,
      debtAmountAdded: DEFAULT_INITIAL_CHIPS,
    });
  };

  return (
    <div className="h-dvh w-full bg-[radial-gradient(ellipse_at_center,_#251042_0%,_#060817_75%)] text-slate-100 flex justify-center overflow-hidden">
      <div className="relative w-full max-w-md h-full flex flex-col justify-between overflow-hidden border-x border-slate-800/60">
        {/* Header */}
        <header className="shrink-0 px-3 py-2 bg-[#09071c]/90 border-b border-fuchsia-400/25 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={onExitToLobby}
              className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white active:scale-95 transition"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-xs font-black tracking-wider text-fuchsia-300">
                ROYAL BACCARAT
              </h1>
              <p className="text-[9px] text-slate-400 flex items-center gap-1">
                <Layers className="w-2.5 h-2.5" />
                8-DECK SHOE 残 {state.shoe.length}枚・公式3枚目ルール
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setRulesOpen(true)}
              className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-fuchsia-300 active:scale-95 transition"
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

        {/* Main Table */}
        <main className="flex-1 min-h-0 flex flex-col justify-between px-3 py-2.5 gap-2 overflow-hidden">
          {/* Roadmap History Bar */}
          <div className="shrink-0 rounded-xl bg-[#090d22]/90 border border-slate-800 px-2.5 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="text-[9px] font-black text-slate-400 shrink-0 mr-1">
              大路
            </span>
            {state.history.length > 0 ? (
              state.history.map((h) => (
                <span
                  key={h.round}
                  className={`w-5 h-5 rounded-full shrink-0 text-[9px] font-black flex items-center justify-center border ${
                    h.winner === 'player'
                      ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                      : h.winner === 'banker'
                      ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                      : 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                  }`}
                >
                  {h.winner === 'player' ? 'P' : h.winner === 'banker' ? 'B' : 'T'}
                </span>
              ))
            ) : (
              <span className="text-[10px] text-slate-500">まだ結果がありません</span>
            )}
          </div>

          {/* Player vs Banker Felt */}
          <div className="flex-1 min-h-0 grid grid-cols-2 gap-2">
            {/* PLAYER Side */}
            <div
              className={`rounded-2xl p-2.5 border flex flex-col items-center justify-between transition ${
                state.winner === 'player'
                  ? 'bg-sky-950/70 border-sky-400 shadow-[0_0_25px_rgba(56,189,248,0.4)]'
                  : 'bg-[#091229]/90 border-sky-500/25'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-xs font-black text-sky-300 tracking-wider">
                  PLAYER
                </span>
                <span className="px-2 py-0.5 rounded-full bg-slate-950 border border-sky-400/50 text-sm font-black tabular-nums text-white">
                  {state.playerCards.length > 0 ? state.playerScore : '-'}
                </span>
              </div>

              <div className="flex items-center justify-center -space-x-2 my-2 min-h-[70px]">
                {state.playerCards.length > 0 ? (
                  state.playerCards.map((c, idx) => (
                    <PlayingCard key={c.id} card={c} size="md" delayMs={idx * 90} />
                  ))
                ) : (
                  <span className="text-xs text-slate-500 font-bold">2.0× 配当</span>
                )}
              </div>

              <button
                onClick={() => placeBet('player')}
                className="w-full py-2.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-center active:scale-95 transition"
              >
                <span className="block text-[10px] font-bold text-sky-200">
                  PLAYER に賭ける
                </span>
                <span className="block text-sm font-black tabular-nums text-amber-300">
                  🪙 {state.bets.player.toLocaleString()}
                </span>
              </button>
            </div>

            {/* BANKER Side */}
            <div
              className={`rounded-2xl p-2.5 border flex flex-col items-center justify-between transition ${
                state.winner === 'banker'
                  ? 'bg-rose-950/70 border-rose-400 shadow-[0_0_25px_rgba(244,63,94,0.4)]'
                  : 'bg-[#190c22]/90 border-rose-500/25'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-xs font-black text-rose-300 tracking-wider">
                  BANKER
                </span>
                <span className="px-2 py-0.5 rounded-full bg-slate-950 border border-rose-400/50 text-sm font-black tabular-nums text-white">
                  {state.bankerCards.length > 0 ? state.bankerScore : '-'}
                </span>
              </div>

              <div className="flex items-center justify-center -space-x-2 my-2 min-h-[70px]">
                {state.bankerCards.length > 0 ? (
                  state.bankerCards.map((c, idx) => (
                    <PlayingCard key={c.id} card={c} size="md" delayMs={idx * 90 + 100} />
                  ))
                ) : (
                  <span className="text-xs text-slate-500 font-bold">1.95× 配当</span>
                )}
              </div>

              <button
                onClick={() => placeBet('banker')}
                className="w-full py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-center active:scale-95 transition"
              >
                <span className="block text-[10px] font-bold text-rose-200">
                  BANKER に賭ける
                </span>
                <span className="block text-sm font-black tabular-nums text-amber-300">
                  🪙 {state.bets.banker.toLocaleString()}
                </span>
              </button>
            </div>
          </div>

          {/* TIE Bet Bar */}
          <button
            onClick={() => placeBet('tie')}
            className={`shrink-0 w-full py-2 px-3 rounded-xl border flex items-center justify-between active:scale-[0.99] transition ${
              state.winner === 'tie'
                ? 'bg-emerald-950/80 border-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.4)]'
                : 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-400/40'
            }`}
          >
            <span className="text-xs font-black text-emerald-300">
              TIE（引き分け・9.0× 配当）
            </span>
            <span className="text-sm font-black tabular-nums text-amber-300">
              🪙 {state.bets.tie.toLocaleString()}
            </span>
          </button>

          {/* Status Message */}
          <div className="shrink-0 text-center">
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-950/80 border border-fuchsia-400/35 text-[11px] font-black text-fuchsia-200">
              <Sparkles className="w-3 h-3 text-amber-300" />
              {state.message}
            </span>
          </div>
        </main>

        {/* Bottom Chip Selector & Deal */}
        <div className="shrink-0 px-3 pt-2 pb-3 bg-[#07081a]/95 border-t border-fuchsia-400/25">
          {isBusted ? (
            <button
              onClick={handleDebtRestart}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 text-white font-black text-sm flex items-center justify-center gap-2 active:scale-95 transition"
            >
              <RotateCcw className="w-4 h-4" />
              BUST — 借金リスタート (+{DEFAULT_INITIAL_CHIPS.toLocaleString()})
            </button>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-5 gap-1.5">
                {[100, 500, 1000, 5000, 10000].map((v) => {
                  const active = state.selectedChip === v;
                  return (
                    <button
                      key={v}
                      onClick={() => {
                        sound.playCheck();
                        setState((prev) => ({ ...prev, selectedChip: v }));
                      }}
                      className={`py-1.5 rounded-lg text-[10px] font-black tabular-nums border transition ${
                        active
                          ? 'bg-fuchsia-500 text-white border-white shadow-[0_0_12px_rgba(217,70,239,0.7)]'
                          : 'bg-[#10142c] border-slate-700 text-slate-300'
                      }`}
                    >
                      {v >= 1000 ? `${v / 1000}K` : v}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      bets: { player: 0, banker: 0, tie: 0 },
                    }))
                  }
                  className="px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300 active:scale-95 transition"
                >
                  クリア
                </button>
                <button
                  onClick={handleDeal}
                  disabled={totalPendingBet <= 0}
                  className="flex-1 py-3 rounded-xl bg-gradient-to-r from-fuchsia-500 via-purple-500 to-indigo-500 disabled:opacity-40 text-white font-black text-sm tracking-wider shadow-[0_0_20px_rgba(168,85,247,0.45)] flex items-center justify-center gap-1.5 active:scale-95 transition"
                >
                  <Play className="w-4 h-4 fill-current" />
                  DEAL（計 {totalPendingBet.toLocaleString()}）
                </button>
              </div>
            </div>
          )}
        </div>
        <GameRulesModal
          open={rulesOpen}
          gameId="baccarat"
          onClose={() => setRulesOpen(false)}
        />
      </div>
    </div>
  );
};
