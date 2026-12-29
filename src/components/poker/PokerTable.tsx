import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Coins,
  Copy,
  Eye,
  Gauge,
  HelpCircle,
  Layers,
  ListOrdered,
  RotateCcw,
  ShieldAlert,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { decideCpuAction, getCpuThinkDelayMs } from '../../games/poker/cpuAI';
import {
  addCpuToTable,
  advanceToNextStreet,
  applyPlayerAction,
  createInitialPokerState,
  enterSpectateMode,
  removeCpuFromTable,
  restartHumanWithDebt,
  setSeatThinking,
  startNewHand,
} from '../../games/poker/engine';
import { calculateRunoutEquities } from '../../games/poker/equity';
import { evaluateBestHand } from '../../games/poker/evaluator';
import { buildInviteUrl, DEFAULT_INITIAL_CHIPS, MAX_TABLE_CHIPS } from '../../store/storage';
import type { PlayerProfile, RoomConfig } from '../../types/lounge';
import type {
  ChipFlyEvent,
  CutInEvent,
  PersonalityType,
  PlayerActionPayload,
  PokerGameState,
} from '../../types/poker';
import { sound } from '../../utils/sound';
import { ActionPanel } from './ActionPanel';
import { AddCpuModal } from './AddCpuModal';
import { ChipFlyLayer } from './ChipFlyLayer';
import { CutInOverlay } from './CutInOverlay';
import { HandRankingsModal } from './HandRankingsModal';
import { PlayerBustModal } from './PlayerBustModal';
import { PlayingCard } from './PlayingCard';
import { SeatBadge } from './SeatBadge';

interface PokerTableProps {
  profile: PlayerProfile;
  roomId: string;
  roomConfig: RoomConfig;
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

const STREET_LABELS: Record<PokerGameState['street'], string> = {
  idle: 'READY',
  preflop: 'PRE-FLOP',
  flop: 'FLOP',
  turn: 'TURN',
  river: 'RIVER',
  showdown: 'SHOWDOWN',
};

export const PokerTable: React.FC<PokerTableProps> = ({
  profile,
  roomId,
  roomConfig,
  onExitToLobby,
  onSyncBankroll,
}) => {
  const [state, setState] = useState<PokerGameState>(() =>
    createInitialPokerState({
      humanId: profile.id,
      humanName: profile.name || 'PLAYER',
      humanChips: profile.chips,
      humanDebtCount: profile.debtCount,
      initialCpuCount: 5,
      cpuInitialStack: roomConfig.initialStack,
      startingSmallBlind: roomConfig.startingSmallBlind,
      startingBigBlind: roomConfig.startingBigBlind,
      handsPerBlindLevel: roomConfig.handsPerBlindLevel,
    })
  );

  const [addCpuOpen, setAddCpuOpen] = useState(false);
  const [rankingsOpen, setRankingsOpen] = useState(false);
  const [logsOpen, setLogsOpen] = useState(false);
  const [fastMode, setFastMode] = useState(false);
  const [autoNextHand, setAutoNextHand] = useState(true);
  const [muted, setMuted] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [activeCutIn, setActiveCutIn] = useState<CutInEvent | null>(null);
  const [activeChipFlies, setActiveChipFlies] = useState<ChipFlyEvent[]>([]);
  const [shakeScreen, setShakeScreen] = useState(false);

  const lastSyncedHandRef = useRef<number>(0);
  const lastCutInIdRef = useRef<string | null>(null);
  const lastFlyKeyRef = useRef<string>('');
  const opponentStripRef = useRef<HTMLDivElement | null>(null);

  const humanSeat = useMemo(
    () => state.seats.find((s) => s.isHuman) ?? state.seats[0],
    [state.seats]
  );

  const opponents = useMemo(
    () => state.seats.filter((s) => !s.isHuman),
    [state.seats]
  );

  const isHumanTurn =
    state.activeSeatIndex !== null &&
    state.seats[state.activeSeatIndex]?.id === humanSeat.id &&
    state.street !== 'idle' &&
    state.street !== 'showdown';

  const activeContenders = useMemo(
    () => state.seats.filter((s) => s.status === 'active' || s.status === 'allin'),
    [state.seats]
  );

  const isAllInRunout =
    state.street !== 'idle' &&
    state.street !== 'showdown' &&
    state.activeSeatIndex === null &&
    activeContenders.length > 1;

  const revealOpponentCards =
    (state.street === 'showdown' || isAllInRunout) && activeContenders.length > 1;

  const runoutEquities = useMemo(() => {
    if (!isAllInRunout) return {};
    return calculateRunoutEquities(
      activeContenders,
      state.communityCards,
      state.deck,
      320
    );
  }, [isAllInRunout, activeContenders, state.communityCards, state.deck]);

  const winningCardIds = useMemo(() => {
    const ids = new Set<string>();
    for (const w of state.winners) {
      for (const cid of w.bestFiveIds) ids.add(cid);
    }
    return ids;
  }, [state.winners]);

  const humanLiveHand = useMemo(() => {
    if (
      humanSeat.holeCards.length < 2 ||
      state.communityCards.length < 3 ||
      humanSeat.status === 'folded' ||
      humanSeat.status === 'busted'
    ) {
      return null;
    }
    return evaluateBestHand([...humanSeat.holeCards, ...state.communityCards]);
  }, [humanSeat.holeCards, humanSeat.status, state.communityCards]);

  // Sync cut-in banner & sound effects
  useEffect(() => {
    const cutIn = state.lastCutIn;
    if (!cutIn || cutIn.id === lastCutInIdRef.current) return;
    lastCutInIdRef.current = cutIn.id;
    setActiveCutIn(cutIn);

    if (cutIn.type === 'allin') {
      sound.playAllIn();
    } else if (cutIn.type === 'cpu_bust') {
      sound.playBust();
      setShakeScreen(true);
      setTimeout(() => setShakeScreen(false), 500);
    } else if (cutIn.type === 'victory') {
      sound.playWin();
    }

    const timer = window.setTimeout(() => {
      setActiveCutIn((prev) => (prev?.id === cutIn.id ? null : prev));
    }, 1950);
    return () => window.clearTimeout(timer);
  }, [state.lastCutIn]);

  // Sync flying chips animation
  useEffect(() => {
    if (state.chipFlyQueue.length === 0) return;
    const key = state.chipFlyQueue.map((e) => e.id).join(',');
    if (key === lastFlyKeyRef.current) return;
    lastFlyKeyRef.current = key;
    setActiveChipFlies(state.chipFlyQueue);

    const timer = window.setTimeout(() => {
      setActiveChipFlies([]);
    }, 680);
    return () => window.clearTimeout(timer);
  }, [state.chipFlyQueue]);

  // Sync human bankroll & hand stats back to shared Lounge state (auto-sweep >20,000 to VIP Vault)
  useEffect(() => {
    if (state.street === 'showdown' && state.handNumber > lastSyncedHandRef.current) {
      lastSyncedHandRef.current = state.handNumber;
      const humanWonAmount = state.winners
        .filter((w) => w.seatId === humanSeat.id)
        .reduce((sum, w) => sum + w.amount, 0);

      const overflow = Math.max(0, humanSeat.chips - MAX_TABLE_CHIPS);
      const cappedChips = overflow > 0 ? MAX_TABLE_CHIPS : humanSeat.chips;

      if (overflow > 0) {
        setState((prev) => ({
          ...prev,
          seats: prev.seats.map((s) =>
            s.id === humanSeat.id ? { ...s, chips: MAX_TABLE_CHIPS } : s
          ),
          logs: [
            {
              id: `vault-${Date.now()}`,
              text: `🏦 20,000超過分 +${overflow.toLocaleString()} チップをVIP金庫へ自動預入しました！`,
              tone: 'win' as const,
              timestamp: Date.now(),
            },
            ...prev.logs,
          ].slice(0, 40),
        }));
      }

      onSyncBankroll({
        chips: cappedChips,
        vaultDelta: overflow,
        handCompleted: !state.humanSpectating,
        handWon: humanWonAmount > 0,
        wonPot: humanWonAmount,
        source: 'poker',
      });

      if (state.humanBusted) {
        sound.playBust();
        setShakeScreen(true);
        setTimeout(() => setShakeScreen(false), 500);
      }
    } else if (state.street !== 'idle') {
      onSyncBankroll({ chips: Math.min(humanSeat.chips, MAX_TABLE_CHIPS), source: 'poker' });
    }
  }, [
    state.street,
    state.handNumber,
    state.winners,
    state.humanBusted,
    state.humanSpectating,
    humanSeat.chips,
    humanSeat.id,
    onSyncBankroll,
  ]);

  // Auto-start first hand if human has chips
  useEffect(() => {
    if (state.street === 'idle' && !state.humanBusted && state.handNumber === 0) {
      const timer = window.setTimeout(() => {
        sound.playCard();
        setState((prev) =>
          startNewHand(prev, {
            cpuDefaultStack: roomConfig.initialStack,
            startingSb: roomConfig.startingSmallBlind,
            startingBb: roomConfig.startingBigBlind,
          })
        );
      }, 450);
      return () => window.clearTimeout(timer);
    }
  }, [state.street, state.humanBusted, state.handNumber, roomConfig]);

  const fastModeRef = useRef(fastMode);
  fastModeRef.current = fastMode;
  const opponentCountRef = useRef(opponents.length);
  opponentCountRef.current = opponents.length;

  // Stable key that changes only when a genuinely new betting turn begins
  const activeSeat =
    state.activeSeatIndex !== null ? state.seats[state.activeSeatIndex] : null;
  const actedCount = useMemo(
    () => state.seats.filter((s) => s.hasActed).length,
    [state.seats]
  );
  const cpuTurnKey =
    state.street !== 'idle' &&
    state.street !== 'showdown' &&
    activeSeat?.isCpu
      ? `${state.handNumber}:${state.street}:${activeSeat.id}:${state.currentBet}:${state.pot}:${actedCount}`
      : null;

  // CPU Turn Automation (Thinking pause -> Decision -> Action)
  useEffect(() => {
    if (!cpuTurnKey || !activeSeat || !activeSeat.isCpu) {
      return;
    }

    const targetSeatId = activeSeat.id;
    const isMega = opponentCountRef.current > 8;
    const delay = getCpuThinkDelayMs(
      activeSeat.personality,
      fastModeRef.current || isMega
    );

    // Pause briefly so the previous player's action/speech can be read before next CPU thinks
    const thinkStartTimer = window.setTimeout(() => {
      setState((prev) => setSeatThinking(prev, targetSeatId, true));
    }, fastModeRef.current ? 120 : 320);

    // Execute AI decision after comfortable thinking delay
    const actTimer = window.setTimeout(() => {
      setState((prev) => {
        if (prev.activeSeatIndex === null) return prev;
        const currentActor = prev.seats[prev.activeSeatIndex];
        if (!currentActor || currentActor.id !== targetSeatId) return prev;
        const decision = decideCpuAction(prev, currentActor);
        if (decision.type === 'fold') sound.playFold();
        else if (decision.type === 'check') sound.playCheck();
        else if (decision.type === 'allin') sound.playAllIn();
        else sound.playChip();
        return applyPlayerAction(prev, decision);
      });
    }, delay);

    return () => {
      window.clearTimeout(thinkStartTimer);
      window.clearTimeout(actTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cpuTurnKey]);

  // All-in Runout Automation (steps through flop -> turn -> river -> showdown smoothly)
  useEffect(() => {
    if (
      state.street === 'idle' ||
      state.street === 'showdown' ||
      state.activeSeatIndex !== null
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      sound.playCard();
      setState((prev) => advanceToNextStreet(prev));
    }, fastMode ? 850 : 1650);

    return () => window.clearTimeout(timer);
  }, [state.street, state.activeSeatIndex, state.communityCards.length, fastMode]);

  // Auto-advance to next hand after showdown (paused if human just busted and modal is up)
  useEffect(() => {
    if (
      state.street !== 'showdown' ||
      !autoNextHand ||
      (state.humanBusted && !state.humanSpectating)
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      sound.playCard();
      setState((prev) =>
        startNewHand(prev, {
          cpuDefaultStack: roomConfig.initialStack,
          startingSb: roomConfig.startingSmallBlind,
          startingBb: roomConfig.startingBigBlind,
        })
      );
    }, fastMode ? 3500 : 7500);

    return () => window.clearTimeout(timer);
  }, [
    state.street,
    state.handNumber,
    state.humanBusted,
    state.humanSpectating,
    autoNextHand,
    fastMode,
    roomConfig,
  ]);

  // Auto-scroll opponent strip to active CPU when playing with many CPUs
  useEffect(() => {
    if (opponents.length <= 7 || state.activeSeatIndex === null) return;
    const container = opponentStripRef.current;
    if (!container) return;
    const activeSeat = state.seats[state.activeSeatIndex];
    if (!activeSeat || activeSeat.isHuman) return;
    const el = container.querySelector<HTMLElement>(`[data-seat-id="${activeSeat.id}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [state.activeSeatIndex, opponents.length, state.seats]);

  const handleHumanAction = useCallback((payload: PlayerActionPayload) => {
    if (payload.type === 'fold') sound.playFold();
    else if (payload.type === 'check') sound.playCheck();
    else if (payload.type === 'allin') sound.playAllIn();
    else sound.playChip();

    setState((prev) => applyPlayerAction(prev, payload));
  }, []);

  const handleStartNextHand = useCallback(() => {
    sound.playCard();
    setState((prev) =>
      startNewHand(prev, {
        cpuDefaultStack: roomConfig.initialStack,
        startingSb: roomConfig.startingSmallBlind,
        startingBb: roomConfig.startingBigBlind,
      })
    );
  }, [roomConfig]);

  const handleAddCpu = useCallback(
    (personality?: PersonalityType, count = 1) => {
      sound.playChip();
      setState((prev) => {
        let next = prev;
        for (let i = 0; i < count; i++) {
          next = addCpuToTable(next, roomConfig.initialStack, personality);
        }
        return next;
      });
    },
    [roomConfig.initialStack]
  );

  const handleRemoveCpu = useCallback((count = 1) => {
    sound.playFold();
    setState((prev) => removeCpuFromTable(prev, count));
  }, []);

  const handleSpectate = useCallback(() => {
    setState((prev) => enterSpectateMode(prev));
  }, []);

  const handleRecoverFromVault = useCallback(() => {
    const withdraw = Math.min(profile.vaultChips, MAX_TABLE_CHIPS);
    if (withdraw <= 0) return;
    sound.playChip();
    setState((prev) => ({
      ...prev,
      humanBusted: false,
      humanSpectating: false,
      seats: prev.seats.map((s) =>
        s.isHuman
          ? {
              ...s,
              chips: withdraw,
              status:
                prev.street === 'idle' || prev.street === 'showdown'
                  ? 'active'
                  : 'sitting_out',
            }
          : s
      ),
      logs: [
        {
          id: `vault-rec-${Date.now()}`,
          text: `🏦 VIP金庫から +${withdraw.toLocaleString()} チップを引き出して復帰しました！`,
          tone: 'system' as const,
          timestamp: Date.now(),
        },
        ...prev.logs,
      ].slice(0, 40),
    }));
    onSyncBankroll({
      chips: withdraw,
      vaultDelta: -withdraw,
      source: 'vault',
    });
  }, [profile.vaultChips, onSyncBankroll]);

  const handleRestartWithDebt = useCallback(() => {
    sound.playChip();
    setState((prev) => restartHumanWithDebt(prev, DEFAULT_INITIAL_CHIPS));
    onSyncBankroll({
      chips: DEFAULT_INITIAL_CHIPS,
      debtDelta: 1,
      debtAmountAdded: DEFAULT_INITIAL_CHIPS,
      source: 'rebuy',
    });
  }, [onSyncBankroll]);

  const handleCopyRoomInvite = async () => {
    const url = buildInviteUrl(roomId);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // fallback ignored
    }
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 1800);
  };

  const toggleMute = () => {
    sound.muted = !muted;
    setMuted(!muted);
  };

  const handsUntilBlindUp =
    state.blind.handsPerLevel -
    ((Math.max(1, state.handNumber) - 1) % state.blind.handsPerLevel);

  // Split opponents into neat rows for <= 7 CPUs, or horizontal scrollable rail for 8+ CPUs
  const isMegaTable = opponents.length > 7;
  const hasAnyAllIn = state.seats.some((s) => s.status === 'allin');
  const topOpponents = isMegaTable
    ? opponents
    : opponents.slice(0, Math.min(3, opponents.length));
  const sideOpponents = isMegaTable ? [] : opponents.slice(3);

  return (
    <div
      className={`h-dvh w-full bg-[radial-gradient(ellipse_at_center,_#0f1b3d_0%,_#050814_75%)] text-slate-100 flex justify-center overflow-hidden ${
        shakeScreen ? 'animate-bust-shake' : ''
      }`}
    >
      <div className="relative w-full max-w-md h-full flex flex-col justify-between overflow-hidden border-x border-slate-800/60 shadow-[0_0_80px_rgba(0,0,0,0.85)]">
        {/* Top HUD */}
        <header className="shrink-0 px-2.5 pt-2 pb-1.5 bg-[#060a18]/90 border-b border-cyan-500/20 backdrop-blur-md z-20">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5">
              <button
                onClick={onExitToLobby}
                className="p-1.5 rounded-lg bg-slate-900/90 border border-slate-700/80 text-slate-300 hover:text-white active:scale-95 transition"
                title="ロビーへ戻る"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>

              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-black tracking-wider text-cyan-300">
                    HAND #{state.handNumber || 1}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-[9px] font-black text-amber-300 tabular-nums">
                    LV.{state.blind.level} {state.blind.sb}/{state.blind.bb}
                  </span>
                  {state.deckCount > 1 && (
                    <span className="px-1.5 py-0.5 rounded bg-fuchsia-500/20 border border-fuchsia-400/50 text-[9px] font-black text-fuchsia-200 flex items-center gap-0.5">
                      <Layers className="w-2.5 h-2.5" />
                      {state.deckCount} DECKS
                    </span>
                  )}
                </div>
                <p className="text-[9px] text-slate-400 tabular-nums">
                  参加 {state.seats.length}名 ・ 次のブラインド上昇まで {handsUntilBlindUp} ハンド
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setAddCpuOpen(true)}
                className="px-2 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500/25 to-fuchsia-500/25 hover:from-cyan-500/40 hover:to-fuchsia-500/40 border border-cyan-400/50 text-[10px] font-black text-cyan-200 flex items-center gap-1 active:scale-95 transition"
                title="CPU人数を追加・減少"
              >
                <UserPlus className="w-3.5 h-3.5" />
                ± CPU
              </button>

              <button
                onClick={handleCopyRoomInvite}
                className="p-1.5 rounded-lg bg-slate-900/90 border border-slate-700/80 text-slate-300 hover:text-cyan-300 active:scale-95 transition"
                title={`招待リンク (?room=${roomId}) をコピー`}
              >
                {copiedInvite ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                onClick={() => setFastMode((v) => !v)}
                className={`p-1.5 rounded-lg border text-[10px] font-black active:scale-95 transition ${
                  fastMode
                    ? 'bg-amber-500/25 border-amber-400/60 text-amber-300'
                    : 'bg-slate-900/90 border-slate-700/80 text-slate-400'
                }`}
                title="CPU速度切替 (高速モード)"
              >
                <Gauge className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => setRankingsOpen(true)}
                className="p-1.5 rounded-lg bg-slate-900/90 border border-slate-700/80 text-slate-300 hover:text-cyan-300 active:scale-95 transition"
                title="ポーカー役一覧"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => setLogsOpen((v) => !v)}
                className="p-1.5 rounded-lg bg-slate-900/90 border border-slate-700/80 text-slate-300 hover:text-white active:scale-95 transition"
                title="アクションログ"
              >
                <ListOrdered className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={toggleMute}
                className="p-1.5 rounded-lg bg-slate-900/90 border border-slate-700/80 text-slate-300 hover:text-white active:scale-95 transition"
                title="サウンド切替"
              >
                {muted ? (
                  <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-cyan-300" />
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Main Poker Arena */}
        <main className="relative flex-1 min-h-0 flex flex-col justify-between px-2 py-1.5 overflow-hidden">
          {/* Opponents Top Area */}
          {isMegaTable ? (
            <div className="shrink-0">
              <div className="flex items-center justify-between px-1 mb-0.5 text-[10px] text-slate-400">
                <span className="font-bold text-cyan-300">
                  MEGA TABLE ({opponents.length} CPUs / 横スクロール)
                </span>
                <span>自動フォーカス ON</span>
              </div>
              <div
                ref={opponentStripRef}
                className="flex gap-2 overflow-x-auto no-scrollbar pt-6 pb-3 px-1"
              >
                {topOpponents.map((seat) => (
                  <div key={seat.id} data-seat-id={seat.id} className="shrink-0">
                    <SeatBadge
                      seat={seat}
                      isDealer={state.dealerSeatIndex === seat.seatIndex}
                      isSb={state.sbSeatIndex === seat.seatIndex}
                      isBb={state.bbSeatIndex === seat.seatIndex}
                      isActiveTurn={state.activeSeatIndex === seat.seatIndex}
                      revealCards={revealOpponentCards}
                      winningCardIds={winningCardIds}
                      compact
                      equityPercent={runoutEquities[seat.id]}
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="shrink-0 flex items-start justify-around gap-1 pt-5">
              {topOpponents.map((seat) => (
                <SeatBadge
                  key={seat.id}
                  seat={seat}
                  isDealer={state.dealerSeatIndex === seat.seatIndex}
                  isSb={state.sbSeatIndex === seat.seatIndex}
                  isBb={state.bbSeatIndex === seat.seatIndex}
                  isActiveTurn={state.activeSeatIndex === seat.seatIndex}
                  revealCards={revealOpponentCards}
                  winningCardIds={winningCardIds}
                  compact={opponents.length >= 4}
                  equityPercent={runoutEquities[seat.id]}
                />
              ))}
            </div>
          )}

          {/* Middle Section: Side Opponents + Central Luxury Felt Table */}
          <div className="relative flex-1 min-h-0 flex flex-col items-center justify-center gap-1.5 my-0.5">
            {/* Side Seats (for 4 to 7 CPUs) */}
            {!isMegaTable && sideOpponents.length > 0 && (
              <div className="w-full flex items-start justify-between gap-1 z-10 px-0.5 pt-2">
                <div className="flex items-start gap-1.5">
                  {sideOpponents
                    .filter((_, idx) => idx % 2 === 0)
                    .map((seat) => (
                      <SeatBadge
                        key={seat.id}
                        seat={seat}
                        isDealer={state.dealerSeatIndex === seat.seatIndex}
                        isSb={state.sbSeatIndex === seat.seatIndex}
                        isBb={state.bbSeatIndex === seat.seatIndex}
                        isActiveTurn={state.activeSeatIndex === seat.seatIndex}
                        revealCards={revealOpponentCards}
                        winningCardIds={winningCardIds}
                        compact
                        speechPlacement="bottom"
                        equityPercent={runoutEquities[seat.id]}
                      />
                    ))}
                </div>
                <div className="flex items-start gap-1.5">
                  {sideOpponents
                    .filter((_, idx) => idx % 2 === 1)
                    .map((seat) => (
                      <SeatBadge
                        key={seat.id}
                        seat={seat}
                        isDealer={state.dealerSeatIndex === seat.seatIndex}
                        isSb={state.sbSeatIndex === seat.seatIndex}
                        isBb={state.bbSeatIndex === seat.seatIndex}
                        isActiveTurn={state.activeSeatIndex === seat.seatIndex}
                        revealCards={revealOpponentCards}
                        winningCardIds={winningCardIds}
                        compact
                        speechPlacement="bottom"
                        equityPercent={runoutEquities[seat.id]}
                      />
                    ))}
                </div>
              </div>
            )}

            {/* Central Neon Table Felt */}
            <div className="w-full max-w-[390px] rounded-[38px] p-[5px] poker-rail">
              <div className="relative w-full rounded-[33px] poker-felt border border-cyan-400/35 px-2.5 py-2.5 flex flex-col items-center justify-center gap-2 min-h-[126px]">
                {/* Watermark & Street Indicator */}
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-950/75 border border-cyan-400/30 text-[10px] font-black tracking-[0.2em] text-cyan-300">
                    {STREET_LABELS[state.street]}
                  </span>
                  <div className="flex items-center gap-1 px-3 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/50 shadow-[0_0_16px_rgba(251,191,36,0.2)]">
                    <Coins className="w-3.5 h-3.5 text-amber-400" />
                    <span className="text-xs font-black tabular-nums text-amber-300">
                      POT {state.pot.toLocaleString()}
                    </span>
                  </div>
                </div>

                {/* Side Pots Strip (shown only when an ALL-IN creates side pots) */}
                {hasAnyAllIn && state.sidePots.length > 1 && (
                  <div className="flex flex-wrap items-center justify-center gap-1">
                    {state.sidePots.map((sp, idx) => (
                      <span
                        key={sp.id}
                        className="px-2 py-0.5 rounded-md bg-slate-950/80 border border-fuchsia-400/40 text-[9px] font-bold tabular-nums text-fuchsia-200"
                      >
                        {idx === 0 ? 'MAIN' : `SIDE #${idx}`}: {sp.amount.toLocaleString()}
                      </span>
                    ))}
                  </div>
                )}

                {/* Community Cards (5 slots) */}
                <div className="flex items-center justify-center gap-1.5">
                  {[0, 1, 2, 3, 4].map((slot) => {
                    const card = state.communityCards[slot];
                    if (!card) {
                      return (
                        <div
                          key={slot}
                          className="w-11 h-[62px] rounded-lg border border-dashed border-cyan-400/20 bg-slate-950/35 flex items-center justify-center text-cyan-500/20 text-xs font-black"
                        >
                          ♠
                        </div>
                      );
                    }
                    return (
                      <PlayingCard
                        key={card.id}
                        card={card}
                        size="md"
                        highlighted={
                          state.street === 'showdown' && winningCardIds.has(card.id)
                        }
                        delayMs={slot * 60}
                      />
                    );
                  })}
                </div>

                {/* Showdown Summary Banner inside Table */}
                {state.street === 'showdown' && state.winners.length > 0 && (
                  <div className="w-full rounded-xl bg-slate-950/85 border border-amber-400/45 px-2.5 py-1.5 text-center animate-speech-pop">
                    <p className="text-[11px] font-black text-amber-300 truncate">
                      🏆 {state.winners[0].seatName}：{state.winners[0].handNameJa} (+
                      {state.winners[0].amount.toLocaleString()})
                    </p>
                    {state.bustedCpuNames.length > 0 && (
                      <p className="text-[10px] font-bold text-rose-300 mt-0.5 truncate">
                        💀 {state.bustedCpuNames.join('・')} がBUST！次ハンドで新CPU補充
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Human Player Area */}
          <div className="shrink-0 pt-1">
            {state.humanSpectating ? (
              <div className="rounded-2xl bg-[#0b132b]/95 border border-cyan-400/35 px-3 py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Eye className="w-5 h-5 text-cyan-400" />
                  <div>
                    <p className="text-xs font-black text-cyan-200">観戦モード中</p>
                    <p className="text-[10px] text-slate-400">
                      いつでも借金ラベル付きで再参戦できます
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleRestartWithDebt}
                  className="shrink-0 px-3 py-2 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 text-white text-[11px] font-black flex items-center gap-1 active:scale-95 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  借金再起
                </button>
              </div>
            ) : (
              <div
                className={`relative rounded-2xl px-3 py-2 border backdrop-blur-md transition-all ${
                  humanSeat.isWinner
                    ? 'bg-gradient-to-r from-amber-500/20 via-[#0e1736]/95 to-cyan-500/20 border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.35)]'
                    : isHumanTurn
                    ? 'bg-[#0f1b3d]/95 border-cyan-400 animate-turn-glow'
                    : 'bg-[#091127]/90 border-slate-700/75'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  {/* Left: Player Info & Bankroll */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-black text-white truncate max-w-[120px]">
                        {humanSeat.name}
                      </span>
                      {state.dealerSeatIndex === humanSeat.seatIndex && (
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black">
                          D
                        </span>
                      )}
                      {state.sbSeatIndex === humanSeat.seatIndex && (
                        <span className="px-1.5 py-0.5 rounded-full bg-sky-500 text-slate-950 text-[9px] font-black">
                          SB
                        </span>
                      )}
                      {state.bbSeatIndex === humanSeat.seatIndex && (
                        <span className="px-1.5 py-0.5 rounded-full bg-fuchsia-500 text-white text-[9px] font-black">
                          BB
                        </span>
                      )}
                      {humanSeat.debtCount > 0 && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-[9px] font-black text-rose-300">
                          <ShieldAlert className="w-2.5 h-2.5" />
                          借金×{humanSeat.debtCount}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-lg font-black tabular-nums text-amber-300 flex items-center gap-1">
                        <Coins className="w-4 h-4 text-amber-400" />
                        {humanSeat.chips.toLocaleString()}
                      </span>
                      {humanSeat.currentBet > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-[10px] font-black tabular-nums text-cyan-200">
                          BET {humanSeat.currentBet.toLocaleString()}
                        </span>
                      )}
                    </div>

                    {humanLiveHand && (
                      <div className="mt-1 inline-flex items-center px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-400/35 text-[10px] font-black text-cyan-200">
                        現在の役: {humanLiveHand.descriptionJa}
                      </div>
                    )}
                    {humanSeat.status === 'folded' && (
                      <span className="mt-1 inline-block text-[10px] font-bold text-slate-400">
                        フォールド済み
                      </span>
                    )}
                    {humanSeat.status === 'allin' && (
                      <span className="mt-1 inline-block px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-black">
                        🔥 ALL-IN 中！
                      </span>
                    )}
                  </div>

                  {/* Right: Human Hole Cards */}
                  <div className="relative flex items-center gap-1.5 shrink-0">
                    {humanSeat.holeCards.length > 0 ? (
                      humanSeat.holeCards.map((card, i) => (
                        <PlayingCard
                          key={card.id}
                          card={card}
                          size="lg"
                          highlighted={
                            state.street === 'showdown' && winningCardIds.has(card.id)
                          }
                          dimmed={humanSeat.status === 'folded'}
                          delayMs={i * 90}
                        />
                      ))
                    ) : (
                      <>
                        <PlayingCard faceDown size="lg" animate={false} />
                        <PlayingCard faceDown size="lg" animate={false} />
                      </>
                    )}
                    {runoutEquities[humanSeat.id] !== undefined && (
                      <span className="absolute -top-2.5 -right-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-cyan-500 to-fuchsia-500 text-white text-[11px] font-black tabular-nums border border-white shadow-[0_0_12px_rgba(34,211,238,0.8)]">
                        勝率 {runoutEquities[humanSeat.id]}%
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>

        {/* Bottom Action Panel */}
        <ActionPanel
          state={state}
          humanSeat={humanSeat}
          isHumanTurn={isHumanTurn}
          autoNextHand={autoNextHand}
          onToggleAutoNext={() => setAutoNextHand((v) => !v)}
          onAction={handleHumanAction}
          onStartNextHand={handleStartNextHand}
        />

        {/* Action Log Drawer */}
        {logsOpen && (
          <div className="absolute inset-x-2 top-14 z-40 rounded-2xl bg-[#070c1e]/96 border border-cyan-400/35 p-3 shadow-2xl backdrop-blur-lg max-h-[55vh] flex flex-col">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-black text-cyan-300 tracking-wider">
                TABLE ACTION LOG
              </h3>
              <button
                onClick={() => setLogsOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto flex flex-col gap-1 pr-1 text-[11px]">
              {state.logs.map((entry) => (
                <div
                  key={entry.id}
                  className={`px-2 py-1 rounded-lg ${
                    entry.tone === 'allin'
                      ? 'bg-rose-500/20 text-rose-200 font-bold'
                      : entry.tone === 'win'
                      ? 'bg-amber-500/15 text-amber-200 font-bold'
                      : entry.tone === 'bust'
                      ? 'bg-red-950/80 text-red-300 font-bold'
                      : entry.tone === 'system'
                      ? 'bg-cyan-500/10 text-cyan-300'
                      : 'bg-slate-900/70 text-slate-300'
                  }`}
                >
                  {entry.text}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Animations & Modals */}
        <ChipFlyLayer events={activeChipFlies} humanSeatId={humanSeat.id} />
        <CutInOverlay event={activeCutIn} />

        <AddCpuModal
          open={addCpuOpen}
          currentSeatCount={state.seats.length}
          currentDeckCount={state.deckCount}
          onClose={() => setAddCpuOpen(false)}
          onAddCpu={handleAddCpu}
          onRemoveCpu={handleRemoveCpu}
        />

        <HandRankingsModal
          open={rankingsOpen}
          onClose={() => setRankingsOpen(false)}
        />

        <PlayerBustModal
          open={state.humanBusted && !state.humanSpectating}
          debtCount={humanSeat.debtCount}
          vaultChips={profile.vaultChips}
          onSpectate={handleSpectate}
          onRecoverFromVault={handleRecoverFromVault}
          onRestartWithDebt={handleRestartWithDebt}
        />
      </div>
    </div>
  );
};
