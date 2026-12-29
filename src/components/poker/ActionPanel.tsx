import React, { useEffect, useState } from 'react';
import { Flame, FastForward, Play, SlidersHorizontal, X } from 'lucide-react';
import type { PlayerActionPayload, PokerGameState, PokerSeat } from '../../types/poker';

interface ActionPanelProps {
  state: PokerGameState;
  humanSeat: PokerSeat;
  isHumanTurn: boolean;
  autoNextHand: boolean;
  onToggleAutoNext: () => void;
  onAction: (payload: PlayerActionPayload) => void;
  onStartNextHand: () => void;
}

export const ActionPanel: React.FC<ActionPanelProps> = ({
  state,
  humanSeat,
  isHumanTurn,
  autoNextHand,
  onToggleAutoNext,
  onAction,
  onStartNextHand,
}) => {
  const toCall = Math.max(0, state.currentBet - humanSeat.currentBet);
  const canCheck = toCall === 0;
  const maxTotalBet = humanSeat.currentBet + humanSeat.chips;
  const minRaiseTarget = Math.min(
    maxTotalBet,
    state.currentBet === 0
      ? state.blind.bb
      : state.currentBet + Math.max(state.minRaise, state.blind.bb)
  );
  const canRaise = maxTotalBet > state.currentBet && humanSeat.chips > toCall;

  const [raiseOpen, setRaiseOpen] = useState(false);
  const [raiseTarget, setRaiseTarget] = useState(minRaiseTarget);

  useEffect(() => {
    setRaiseTarget(minRaiseTarget);
    if (!isHumanTurn) {
      setRaiseOpen(false);
    }
  }, [minRaiseTarget, isHumanTurn, state.street, state.handNumber]);

  const halfPotTarget = Math.min(
    maxTotalBet,
    Math.max(minRaiseTarget, state.currentBet + Math.round((state.pot + toCall) * 0.5))
  );
  const fullPotTarget = Math.min(
    maxTotalBet,
    Math.max(minRaiseTarget, state.currentBet + Math.max(state.pot + toCall, state.blind.bb * 2))
  );

  // Idle or Showdown footer
  if (state.street === 'idle' || state.street === 'showdown') {
    return (
      <div className="w-full px-3 pt-2 pb-3 bg-[#070b1a]/95 border-t border-cyan-500/20 backdrop-blur-lg">
        <div className="flex items-center gap-2">
          <button
            onClick={onStartNextHand}
            className="flex-1 py-3 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-fuchsia-500 text-white font-black text-sm tracking-wider shadow-[0_0_20px_rgba(34,211,238,0.35)] active:scale-[0.98] transition flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4 fill-current" />
            {state.street === 'idle' ? 'ゲーム開始（DEAL）' : '次のハンドへ（NEXT HAND）'}
          </button>

          {state.street === 'showdown' && (
            <button
              onClick={onToggleAutoNext}
              className={`px-3 py-3 rounded-xl border text-[11px] font-bold transition flex items-center gap-1 ${
                autoNextHand
                  ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
              title="自動で次のハンドを開始"
            >
              <FastForward className="w-3.5 h-3.5" />
              自動
            </button>
          )}
        </div>
      </div>
    );
  }

  // Waiting for CPU or Runout
  if (!isHumanTurn) {
    const activeSeat =
      state.activeSeatIndex !== null ? state.seats[state.activeSeatIndex] : null;
    return (
      <div className="w-full px-3 py-3 bg-[#070b1a]/95 border-t border-slate-800/90 backdrop-blur-lg">
        <div className="h-[48px] rounded-xl bg-[#0d142c] border border-slate-800 flex items-center justify-center gap-2 text-xs font-bold text-slate-300">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
          {state.humanSpectating
            ? '観戦モード中 — CPU同士の対戦が進行しています'
            : activeSeat
            ? `${activeSeat.name} がアクション思考中…`
            : 'ボードオープン中（RUNOUT）…'}
        </div>
      </div>
    );
  }

  // Active Human Turn
  const isAllInRaise = raiseTarget >= maxTotalBet;

  return (
    <div className="relative w-full px-3 pt-2 pb-3 bg-[#070b1a]/98 border-t border-cyan-400/40 backdrop-blur-xl shadow-[0_-10px_30px_rgba(0,0,0,0.75)]">
      {/* Expandable Floating Raise Controls (does not compress table layout) */}
      {raiseOpen && canRaise && (
        <div className="absolute bottom-full inset-x-2 mb-2 z-30 rounded-2xl bg-[#0b1430]/98 border border-cyan-400/50 p-3 flex flex-col gap-2.5 shadow-[0_-12px_36px_rgba(0,0,0,0.85)] backdrop-blur-xl animate-speech-pop">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-400 font-bold">
                {state.currentBet === 0 ? 'ベット額' : 'レイズ先合計'}
              </span>
              <span className="text-base font-black tabular-nums text-amber-300">
                {raiseTarget.toLocaleString()}
              </span>
              <span className="text-[10px] text-slate-400 tabular-nums">
                ({(raiseTarget / Math.max(1, state.blind.bb)).toFixed(1)} BB)
              </span>
            </div>
            <button
              onClick={() => setRaiseOpen(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <input
            type="range"
            min={minRaiseTarget}
            max={maxTotalBet}
            step={Math.max(10, Math.floor(state.blind.sb / 2))}
            value={raiseTarget}
            onChange={(e) => setRaiseTarget(Number(e.target.value))}
            className="w-full neon-slider"
          />

          <div className="grid grid-cols-4 gap-1.5">
            <button
              onClick={() => setRaiseTarget(minRaiseTarget)}
              className="py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-200 active:scale-95 transition"
            >
              MIN
            </button>
            <button
              onClick={() => setRaiseTarget(halfPotTarget)}
              className="py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-cyan-500/35 text-[11px] font-bold text-cyan-200 active:scale-95 transition"
            >
              1/2 POT
            </button>
            <button
              onClick={() => setRaiseTarget(fullPotTarget)}
              className="py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-indigo-500/40 text-[11px] font-bold text-indigo-200 active:scale-95 transition"
            >
              POT
            </button>
            <button
              onClick={() => setRaiseTarget(maxTotalBet)}
              className="py-1.5 rounded-lg bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/60 text-[11px] font-black text-rose-200 active:scale-95 transition"
            >
              ALL-IN
            </button>
          </div>

          <button
            onClick={() => {
              onAction(
                isAllInRaise
                  ? { seatId: humanSeat.id, type: 'allin' }
                  : { seatId: humanSeat.id, type: 'raise', raiseTo: raiseTarget }
              );
              setRaiseOpen(false);
            }}
            className={`w-full py-2.5 rounded-xl font-black text-sm tracking-wider text-white active:scale-[0.98] transition flex items-center justify-center gap-1.5 ${
              isAllInRaise
                ? 'bg-gradient-to-r from-rose-600 via-pink-600 to-amber-500 shadow-[0_0_20px_rgba(244,63,94,0.55)]'
                : 'bg-gradient-to-r from-amber-500 to-orange-500 shadow-[0_0_16px_rgba(245,158,11,0.4)]'
            }`}
          >
            {isAllInRaise ? (
              <>
                <Flame className="w-4 h-4" />
                ALL-IN 確定 ({maxTotalBet.toLocaleString()})
              </>
            ) : (
              <>
                {state.currentBet === 0 ? 'BET' : 'RAISE'} {raiseTarget.toLocaleString()}
              </>
            )}
          </button>
        </div>
      )}

      {/* Quick Action Row */}
      <div className="grid grid-cols-3 gap-2">
        {/* FOLD */}
        <button
          onClick={() => onAction({ seatId: humanSeat.id, type: 'fold' })}
          className="py-3 rounded-xl bg-slate-800/95 hover:bg-slate-700 border border-slate-600/70 text-slate-200 font-black text-xs tracking-wider active:scale-95 transition"
        >
          FOLD
          <span className="block text-[9px] font-normal text-slate-400">降りる</span>
        </button>

        {/* CHECK / CALL */}
        <button
          onClick={() =>
            onAction({
              seatId: humanSeat.id,
              type: canCheck ? 'check' : 'call',
            })
          }
          className="py-3 rounded-xl bg-gradient-to-b from-cyan-500/90 to-blue-600/95 hover:brightness-110 border border-cyan-300/60 text-white font-black text-xs tracking-wider shadow-[0_0_16px_rgba(34,211,238,0.3)] active:scale-95 transition"
        >
          {canCheck ? 'CHECK' : toCall >= humanSeat.chips ? 'CALL ALL-IN' : 'CALL'}
          <span className="block text-[10px] font-bold tabular-nums text-cyan-100">
            {canCheck ? '無料で見る' : Math.min(toCall, humanSeat.chips).toLocaleString()}
          </span>
        </button>

        {/* RAISE / ALL-IN */}
        {canRaise ? (
          <button
            onClick={() => setRaiseOpen((prev) => !prev)}
            className={`py-3 rounded-xl font-black text-xs tracking-wider border active:scale-95 transition flex flex-col items-center justify-center ${
              raiseOpen
                ? 'bg-amber-500 text-slate-950 border-amber-200'
                : 'bg-gradient-to-b from-rose-500/90 to-fuchsia-600/95 text-white border-rose-300/60 shadow-[0_0_16px_rgba(244,63,94,0.35)]'
            }`}
          >
            <span className="flex items-center gap-1">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {state.currentBet === 0 ? 'BET' : 'RAISE'}
            </span>
            <span className="block text-[9px] font-bold opacity-90">
              額指定 / ALL-IN
            </span>
          </button>
        ) : (
          <button
            onClick={() => onAction({ seatId: humanSeat.id, type: 'allin' })}
            className="py-3 rounded-xl bg-gradient-to-r from-rose-600 to-amber-500 border border-rose-300/70 text-white font-black text-xs tracking-wider shadow-[0_0_18px_rgba(244,63,94,0.45)] active:scale-95 transition"
          >
            ALL-IN
            <span className="block text-[10px] font-bold tabular-nums">
              {humanSeat.chips.toLocaleString()}
            </span>
          </button>
        )}
      </div>

      {/* One-tap quick shortcuts when slider is closed */}
      {!raiseOpen && canRaise && (
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          <button
            onClick={() =>
              onAction({
                seatId: humanSeat.id,
                type: halfPotTarget >= maxTotalBet ? 'allin' : 'raise',
                raiseTo: halfPotTarget,
              })
            }
            className="py-1.5 rounded-lg bg-[#0e1735] hover:bg-slate-800 border border-cyan-500/30 text-[10px] font-bold text-cyan-200 tabular-nums active:scale-95 transition"
          >
            1/2 POT ({halfPotTarget.toLocaleString()})
          </button>
          <button
            onClick={() =>
              onAction({
                seatId: humanSeat.id,
                type: fullPotTarget >= maxTotalBet ? 'allin' : 'raise',
                raiseTo: fullPotTarget,
              })
            }
            className="py-1.5 rounded-lg bg-[#0e1735] hover:bg-slate-800 border border-indigo-500/35 text-[10px] font-bold text-indigo-200 tabular-nums active:scale-95 transition"
          >
            POT ({fullPotTarget.toLocaleString()})
          </button>
          <button
            onClick={() => onAction({ seatId: humanSeat.id, type: 'allin' })}
            className="py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-[10px] font-black text-rose-200 active:scale-95 transition"
          >
            🔥 ALL-IN
          </button>
        </div>
      )}
    </div>
  );
};
