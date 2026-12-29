import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Coins,
  Crown,
  Gauge,
  HelpCircle,
  Layers,
  Play,
  RotateCcw,
  Sparkles,
  UserMinus,
  UserPlus,
  Zap,
} from 'lucide-react';
import {
  addDaifugoCpu,
  createInitialDaifugoState,
  DAIFUGO_RULE_META,
  type DaifugoCard,
  type DaifugoGameState,
  daifugoRankLabel,
  type DaifugoRulesConfig,
  decideDaifugoCpuMove,
  findLegalPlays,
  getDaifugoTitle,
  getPersonalityShortLabel,
  isStrengthReversed,
  passDaifugoTurn,
  playDaifugoCards,
  removeDaifugoCpu,
  startDaifugoRound,
  validateDaifugoSelection,
} from '../../games/daifugo/engine';
import { isRedSuit, suitToSymbol } from '../../games/poker/deck';
import { DEFAULT_INITIAL_CHIPS, MAX_TABLE_CHIPS } from '../../store/storage';
import type { PlayerProfile } from '../../types/lounge';
import { sound } from '../../utils/sound';
import { GameRulesModal } from '../GameRulesModal';

interface DaifugoTableProps {
  profile: PlayerProfile;
  rules: DaifugoRulesConfig;
  onChangeRules: (rules: DaifugoRulesConfig) => void;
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

const DaifugoMiniCard: React.FC<{
  card: DaifugoCard;
  selected?: boolean;
  onClick?: () => void;
  size?: 'sm' | 'md';
  overlapPx?: number;
  zIndex?: number;
}> = ({ card, selected = false, onClick, size = 'md', overlapPx = 0, zIndex = 1 }) => {
  const red = !card.isJoker && isRedSuit(card.suit as 'hearts' | 'diamonds');
  const label = daifugoRankLabel(card);
  const symbol = card.isJoker
    ? '🃏'
    : suitToSymbol(card.suit as 'spades' | 'hearts' | 'diamonds' | 'clubs');

  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        marginLeft: overlapPx > 0 ? `-${overlapPx}px` : undefined,
        zIndex: selected ? 40 : zIndex,
      }}
      className={`relative select-none shrink-0 flex flex-col justify-between p-1 rounded-lg border transition-all duration-150 ${
        size === 'sm' ? 'w-10 h-14 text-xs' : 'w-[46px] h-[68px] text-[13px]'
      } ${
        card.isJoker
          ? 'bg-gradient-to-b from-fuchsia-950 via-indigo-950 to-slate-950 border-fuchsia-400 text-fuchsia-200 shadow-[0_0_16px_rgba(217,70,239,0.5)]'
          : 'bg-gradient-to-b from-white via-slate-50 to-slate-200 border-slate-300'
      } ${
        selected
          ? '-translate-y-4 ring-2 ring-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.85)]'
          : 'hover:-translate-y-1 shadow-[0_4px_10px_rgba(0,0,0,0.55)]'
      }`}
    >
      {/* Top-left rank + suit stacked clearly so overlapped cards remain 100% readable */}
      <div
        className={`leading-[1.02] font-black flex flex-col items-start ${
          card.isJoker ? 'text-fuchsia-300' : red ? 'text-rose-600' : 'text-slate-900'
        }`}
      >
        <span className="tracking-tighter">{label}</span>
        <span className="text-[11px]">{symbol}</span>
      </div>
      <div
        className={`self-center leading-none ${
          size === 'sm' ? 'text-base' : 'text-lg'
        } opacity-90 ${card.isJoker ? '' : red ? 'text-rose-600' : 'text-slate-900'}`}
      >
        {symbol}
      </div>
    </button>
  );
};

export const DaifugoTable: React.FC<DaifugoTableProps> = ({
  profile,
  rules,
  onChangeRules,
  onExitToLobby,
  onSyncBankroll,
}) => {
  const [state, setState] = useState<DaifugoGameState>(() =>
    createInitialDaifugoState({
      humanId: profile.id,
      humanName: profile.name || 'PLAYER',
      humanChips: profile.chips,
      ante: 500,
      initialCpuCount: 3,
      rules,
    })
  );

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [fastMode, setFastMode] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [activeBanner, setActiveBanner] = useState<DaifugoGameState['banner']>(null);

  const fastModeRef = useRef(fastMode);
  fastModeRef.current = fastMode;
  const lastBannerIdRef = useRef<string | null>(null);
  const lastSyncedRoundRef = useRef<number>(0);

  const human = useMemo(
    () => state.players.find((p) => p.isHuman) ?? state.players[0],
    [state.players]
  );
  const opponents = useMemo(
    () => state.players.filter((p) => !p.isHuman),
    [state.players]
  );

  const activePlayer = state.players[state.activePlayerIndex];
  const isHumanTurn =
    state.phase === 'playing' && activePlayer?.id === human.id;

  const selectedCards = useMemo(
    () => human.hand.filter((c) => selectedIds.includes(c.id)),
    [human.hand, selectedIds]
  );

  const selectionValidation = useMemo(
    () =>
      validateDaifugoSelection(
        selectedCards,
        state.tablePlay,
        state.revolution,
        state.rules,
        state.elevenBackActive,
        state.boundSuits
      ),
    [
      selectedCards,
      state.tablePlay,
      state.revolution,
      state.rules,
      state.elevenBackActive,
      state.boundSuits,
    ]
  );

  // Banner auto-hide
  useEffect(() => {
    if (!state.banner || state.banner.id === lastBannerIdRef.current) return;
    lastBannerIdRef.current = state.banner.id;
    setActiveBanner(state.banner);
    const t = window.setTimeout(() => {
      setActiveBanner((prev) => (prev?.id === state.banner?.id ? null : prev));
    }, 1800);
    return () => window.clearTimeout(t);
  }, [state.banner]);

  // Sync bankroll back to shared lounge with 20,000 auto-vault sweep
  useEffect(() => {
    if (state.phase === 'finished' && state.roundNumber > lastSyncedRoundRef.current) {
      lastSyncedRoundRef.current = state.roundNumber;
      if (human.wonChips > 0) sound.playWin();
      const overflow = Math.max(0, human.chips - MAX_TABLE_CHIPS);
      const cappedChips = overflow > 0 ? MAX_TABLE_CHIPS : human.chips;
      if (overflow > 0) {
        setState((prev) => ({
          ...prev,
          players: prev.players.map((p) =>
            p.isHuman ? { ...p, chips: MAX_TABLE_CHIPS } : p
          ),
        }));
      }
      onSyncBankroll({
        chips: cappedChips,
        vaultDelta: overflow,
        handCompleted: true,
        handWon: human.finishRank === 1,
        wonPot: human.wonChips,
        source: 'daifugo',
      });
    } else if (state.phase === 'playing') {
      onSyncBankroll({ chips: Math.min(human.chips, MAX_TABLE_CHIPS), source: 'daifugo' });
    }
  }, [state.phase, state.roundNumber, human.chips, human.wonChips, human.finishRank, onSyncBankroll]);

  // Auto-start round 1
  useEffect(() => {
    if (state.phase === 'idle' && state.roundNumber === 0 && human.chips > 0) {
      const t = window.setTimeout(() => {
        sound.playCard();
        setState((prev) => startDaifugoRound(prev));
      }, 400);
      return () => window.clearTimeout(t);
    }
  }, [state.phase, state.roundNumber, human.chips]);

  // CPU turn loop using stable turn key
  const cpuTurnKey =
    state.phase === 'playing' && activePlayer?.isCpu
      ? `${state.roundNumber}:${state.activePlayerIndex}:${state.tablePlay?.cards.map((c) => c.id).join(',') ?? 'empty'}:${state.logs.length}`
      : null;

  useEffect(() => {
    if (!cpuTurnKey || !activePlayer || !activePlayer.isCpu) return;
    const targetId = activePlayer.id;
    const delay = fastModeRef.current ? 550 : 1280 + Math.random() * 420;

    const timer = window.setTimeout(() => {
      setState((prev) => {
        const cur = prev.players[prev.activePlayerIndex];
        if (!cur || cur.id !== targetId) return prev;
        const move = decideDaifugoCpuMove(prev, cur);
        if (move === 'pass') {
          sound.playFold();
          return passDaifugoTurn(prev, cur.id);
        }
        sound.playCard();
        return playDaifugoCards(prev, cur.id, move);
      });
    }, delay);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cpuTurnKey]);

  const toggleSelect = useCallback((id: string) => {
    sound.playCheck();
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }, []);

  const handleHint = useCallback(() => {
    const legal = findLegalPlays(
      human.hand,
      state.tablePlay,
      state.revolution,
      state.rules,
      state.elevenBackActive,
      state.boundSuits
    );
    if (legal.length === 0) return;
    sound.playCheck();
    setSelectedIds(legal[0].map((c) => c.id));
  }, [
    human.hand,
    state.tablePlay,
    state.revolution,
    state.rules,
    state.elevenBackActive,
    state.boundSuits,
  ]);

  const handlePlay = useCallback(() => {
    if (!selectionValidation.valid) return;
    if (selectionValidation.triggersRevolution) sound.playAllIn();
    else sound.playCard();
    setState((prev) => playDaifugoCards(prev, human.id, selectedIds));
    setSelectedIds([]);
  }, [selectionValidation, human.id, selectedIds]);

  const handlePass = useCallback(() => {
    sound.playFold();
    setSelectedIds([]);
    setState((prev) => passDaifugoTurn(prev, human.id));
  }, [human.id]);

  const handleNextRound = useCallback(
    (ante?: number) => {
      sound.playCard();
      setSelectedIds([]);
      setState((prev) => startDaifugoRound(prev, ante, rules));
    },
    [rules]
  );

  const handleUpdateRules = useCallback(
    (nextRules: DaifugoRulesConfig) => {
      onChangeRules(nextRules);
      setState((prev) =>
        prev.phase === 'idle' || prev.phase === 'finished'
          ? { ...prev, rules: nextRules }
          : prev
      );
    },
    [onChangeRules]
  );

  const handleDebtRestart = useCallback(() => {
    sound.playChip();
    setState((prev) => ({
      ...prev,
      players: prev.players.map((p) =>
        p.isHuman ? { ...p, chips: DEFAULT_INITIAL_CHIPS } : p
      ),
    }));
    onSyncBankroll({
      chips: DEFAULT_INITIAL_CHIPS,
      debtDelta: 1,
      debtAmountAdded: DEFAULT_INITIAL_CHIPS,
    });
  }, [onSyncBankroll]);

  const humanBusted = state.phase !== 'playing' && human.chips <= 0;

  return (
    <div className="h-dvh w-full bg-[radial-gradient(ellipse_at_center,_#20133d_0%,_#060917_75%)] text-slate-100 flex justify-center overflow-hidden">
      <div className="relative w-full max-w-md h-full flex flex-col justify-between overflow-hidden border-x border-slate-800/60">
        {/* Top HUD */}
        <header className="shrink-0 px-2.5 py-2 bg-[#080a1c]/90 border-b border-amber-400/25 backdrop-blur-md flex items-center justify-between gap-1.5 z-20">
          <div className="flex items-center gap-1.5">
            <button
              onClick={onExitToLobby}
              className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white active:scale-95 transition"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black text-amber-300 tracking-wider">
                  大富豪 #{state.roundNumber || 1}
                </span>
                {state.revolution && (
                  <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-black animate-pulse flex items-center gap-0.5">
                    <Zap className="w-2.5 h-2.5" />
                    革命中
                  </span>
                )}
                {state.deckCount > 1 && (
                  <span className="px-1.5 py-0.5 rounded bg-fuchsia-500/20 border border-fuchsia-400/40 text-[9px] font-black text-fuchsia-200 flex items-center gap-0.5">
                    <Layers className="w-2.5 h-2.5" />
                    {state.deckCount} DECKS
                  </span>
                )}
              </div>
              <p className="text-[9px] text-slate-400">
                参加 {state.players.length}名・アンティ {state.ante.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              disabled={state.players.length <= 2}
              onClick={() => {
                sound.playFold();
                setState((prev) => removeDaifugoCpu(prev, 1));
              }}
              className="px-1.5 py-1.5 rounded-lg bg-rose-500/15 disabled:opacity-35 border border-rose-400/45 text-[10px] font-black text-rose-200 flex items-center gap-0.5 active:scale-95 transition"
              title="CPUを1人減らす（最小2名）"
            >
              <UserMinus className="w-3.5 h-3.5" />
              -1
            </button>
            <button
              onClick={() => {
                sound.playChip();
                setState((prev) => addDaifugoCpu(prev, 1));
              }}
              className="px-2 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/50 text-[10px] font-black text-amber-200 flex items-center gap-0.5 active:scale-95 transition"
              title="CPUを1人追加"
            >
              <UserPlus className="w-3.5 h-3.5" />
              +1
            </button>
            <button
              onClick={() => setRulesOpen(true)}
              className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-amber-300 active:scale-95 transition"
              title="ルール確認・カスタム設定"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setFastMode((v) => !v)}
              className={`p-1.5 rounded-lg border active:scale-95 transition ${
                fastMode
                  ? 'bg-amber-500/25 border-amber-400 text-amber-300'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
              title="高速モード"
            >
              <Gauge className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* Main Arena */}
        <main className="flex-1 min-h-0 flex flex-col justify-between px-2.5 py-2 overflow-hidden">
          {/* Opponents Strip */}
          <div className="shrink-0 flex gap-2 overflow-x-auto no-scrollbar pt-5 pb-1">
            {opponents.map((cpu) => {
              const isTurn =
                state.phase === 'playing' && activePlayer?.id === cpu.id;
              return (
                <div
                  key={cpu.id}
                  className={`relative shrink-0 w-[108px] rounded-xl p-2 border transition-all ${
                    isTurn
                      ? 'bg-[#171e42] border-amber-400 animate-turn-glow'
                      : cpu.finishRank
                      ? 'bg-emerald-950/50 border-emerald-400/50'
                      : cpu.passed
                      ? 'bg-slate-900/60 border-slate-800 opacity-55'
                      : 'bg-[#0b1128]/90 border-slate-700/70'
                  }`}
                >
                  {cpu.speech && (
                    <div
                      key={cpu.speechId ?? cpu.speech}
                      className="animate-speech-pop absolute -top-5 left-1/2 -translate-x-1/2 z-20 whitespace-nowrap max-w-[120px] truncate px-2 py-0.5 rounded-full bg-white text-slate-950 text-[9px] font-black shadow"
                    >
                      {cpu.speech}
                    </div>
                  )}

                  <div className="flex items-center gap-1.5">
                    <span className="text-base">{cpu.avatar}</span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-white truncate">
                        {cpu.name}
                      </p>
                      <p className="text-[8px] text-amber-300/90 font-bold">
                        {getPersonalityShortLabel(cpu.personality)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-1.5 flex items-center justify-between text-[10px]">
                    <span className="font-black text-cyan-300 tabular-nums">
                      残 {cpu.hand.length}枚
                    </span>
                    {cpu.finishRank ? (
                      <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[8px] font-black">
                        {getDaifugoTitle(cpu.finishRank, state.players.length)}
                      </span>
                    ) : cpu.passed ? (
                      <span className="text-[9px] text-slate-400 font-bold">PASS</span>
                    ) : isTurn ? (
                      <span className="text-[9px] text-amber-300 font-bold animate-pulse">
                        思考中
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Central Table Felt */}
          <div className="flex-1 min-h-0 flex flex-col items-center justify-center my-1">
            <div className="w-full rounded-[38px] p-[5px] poker-rail">
              <div className="w-full rounded-[33px] poker-felt border border-amber-400/35 px-3 py-4 min-h-[168px] flex flex-col items-center justify-center gap-2.5">
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-950/80 border border-amber-400/40 text-[10px] font-black text-amber-300 flex items-center gap-1 tabular-nums">
                    <Coins className="w-3 h-3" />
                    POT {state.pot.toLocaleString()}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-950/80 border border-slate-700 text-[10px] font-bold text-slate-300">
                    {isStrengthReversed(state.revolution, state.elevenBackActive)
                      ? '2 < A < ... < 3 (反転中)'
                      : state.rules.jokers
                      ? '3 < ... < A < 2 < JK'
                      : '3 < ... < A < 2'}
                  </span>
                  {state.elevenBackActive && (
                    <span className="px-2 py-0.5 rounded-full bg-purple-500/25 border border-purple-400 text-[9px] font-black text-purple-200">
                      🔄 11バック
                    </span>
                  )}
                  {state.boundSuits && (
                    <span className="px-2 py-0.5 rounded-full bg-sky-500/25 border border-sky-400 text-[9px] font-black text-sky-200">
                      🔒 縛り {state.boundSuits.map(suitToSymbol).join('')}
                    </span>
                  )}
                </div>

                {/* Active Local Rules Strip */}
                <div className="flex flex-wrap justify-center gap-1">
                  {DAIFUGO_RULE_META.filter((m) => state.rules[m.key]).map((m) => (
                    <span
                      key={m.key}
                      className="px-1.5 py-0.5 rounded bg-slate-950/60 border border-slate-700/70 text-[8px] font-bold text-slate-300"
                    >
                      {m.shortJa}
                    </span>
                  ))}
                </div>

                {state.tablePlay ? (
                  <div className="flex flex-col items-center gap-1.5">
                    <div className="flex items-center justify-center gap-1.5">
                      {state.tablePlay.cards.map((card) => (
                        <DaifugoMiniCard key={card.id} card={card} size="md" />
                      ))}
                    </div>
                    <p className="text-[10px] text-cyan-200 font-bold">
                      {state.tablePlay.playerName} のプレイ（
                      {state.tablePlay.isStairs ? '階段 ' : ''}
                      {state.tablePlay.count}枚出し）
                    </p>
                  </div>
                ) : (
                  <div className="py-5 text-center">
                    <p className="text-xs font-black text-cyan-300/80 tracking-widest">
                      {state.phase === 'finished' ? 'ROUND FINISHED' : '親番・フリー場'}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-1">
                      {state.phase === 'finished'
                        ? '次のラウンドを開始してください'
                        : '好きな枚数（1枚〜4枚同ランク）を出せます'}
                    </p>
                  </div>
                )}

                {state.phase === 'finished' && (
                  <div className="w-full rounded-xl bg-slate-950/85 border border-amber-400/40 p-2 text-center">
                    <div className="flex flex-wrap justify-center gap-1.5 text-[10px]">
                      {state.players
                        .slice()
                        .sort((a, b) => (a.finishRank ?? 99) - (b.finishRank ?? 99))
                        .slice(0, 4)
                        .map((p) => (
                          <span
                            key={p.id}
                            className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-700 font-bold"
                          >
                            {p.finishRank}位 {p.name}
                            {p.wonChips > 0 && (
                              <span className="text-amber-300 ml-1">
                                +{p.wonChips.toLocaleString()}
                              </span>
                            )}
                          </span>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Human Info & Hand */}
          <div className="shrink-0 flex flex-col gap-1.5">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-black text-white">{human.name}</span>
                {human.finishRank && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black">
                    {getDaifugoTitle(human.finishRank, state.players.length)}
                  </span>
                )}
              </div>
              <span className="text-sm font-black tabular-nums text-amber-300 flex items-center gap-1">
                <Coins className="w-3.5 h-3.5" />
                {human.chips.toLocaleString()}
              </span>
            </div>

            {/* No-scroll dynamic overlapped hand cards so all 13 cards fit in one screen */}
            <div className="rounded-2xl bg-[#091026]/90 border border-slate-800 px-2 pt-5 pb-2 overflow-hidden">
              {human.hand.length > 0 ? (
                (() => {
                  const n = human.hand.length;
                  const cardWidth = 46;
                  const maxRowWidth = 344;
                  const idealSpacing = n <= 1 ? cardWidth : (maxRowWidth - cardWidth) / (n - 1);
                  const step = Math.min(cardWidth + 3, Math.max(18, idealSpacing));
                  const overlapPx = Math.max(0, Math.round(cardWidth - step));
                  return (
                    <div className="flex items-end justify-center w-full">
                      {human.hand.map((card, idx) => (
                        <DaifugoMiniCard
                          key={card.id}
                          card={card}
                          selected={selectedIds.includes(card.id)}
                          onClick={isHumanTurn ? () => toggleSelect(card.id) : undefined}
                          size="md"
                          overlapPx={idx === 0 ? 0 : overlapPx}
                          zIndex={idx + 1}
                        />
                      ))}
                    </div>
                  );
                })()
              ) : (
                <p className="text-center text-xs text-slate-400 py-4 font-bold">
                  {human.finishRank ? '🎉 上がり済み！' : 'カード配布待機中'}
                </p>
              )}
            </div>
          </div>
        </main>

        {/* Bottom Controls */}
        <div className="shrink-0 px-3 pt-2 pb-3 bg-[#070b1a]/95 border-t border-amber-400/25">
          {humanBusted ? (
            <button
              onClick={handleDebtRestart}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 text-white font-black text-sm flex items-center justify-center gap-2 active:scale-95 transition"
            >
              <RotateCcw className="w-4 h-4" />
              チップ0（BUST）— 借金リスタート (+{DEFAULT_INITIAL_CHIPS.toLocaleString()})
            </button>
          ) : state.phase === 'idle' || state.phase === 'finished' ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-center gap-1.5">
                {[250, 500, 1000, 2500].map((bet) => (
                  <button
                    key={bet}
                    onClick={() => setState((prev) => ({ ...prev, ante: bet }))}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black tabular-nums border transition ${
                      state.ante === bet
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    ANTE {bet}
                  </button>
                ))}
              </div>
              <button
                onClick={() => handleNextRound()}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white font-black text-sm tracking-wider shadow-[0_0_20px_rgba(245,158,11,0.4)] flex items-center justify-center gap-2 active:scale-95 transition"
              >
                <Play className="w-4 h-4 fill-current" />
                {state.phase === 'idle' ? 'ラウンド開始' : '次のラウンドへ'}
              </button>
            </div>
          ) : isHumanTurn ? (
            <div className="flex flex-col gap-1.5">
              {selectedIds.length > 0 && !selectionValidation.valid && (
                <p className="text-center text-[10px] font-bold text-rose-300">
                  {selectionValidation.reason}
                </p>
              )}
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={handlePass}
                  disabled={!state.tablePlay}
                  className="py-3 rounded-xl bg-slate-800 disabled:opacity-40 border border-slate-600 text-slate-200 font-black text-xs active:scale-95 transition"
                >
                  PASS
                </button>
                <button
                  onClick={handleHint}
                  className="py-3 rounded-xl bg-indigo-500/20 border border-indigo-400/50 text-indigo-200 font-black text-xs flex items-center justify-center gap-1 active:scale-95 transition"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  自動選択
                </button>
                <button
                  onClick={handlePlay}
                  disabled={!selectionValidation.valid}
                  className="py-3 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 disabled:opacity-35 text-white font-black text-xs shadow-lg active:scale-95 transition"
                >
                  出す ({selectedIds.length}枚)
                </button>
              </div>
            </div>
          ) : (
            <div className="h-[46px] rounded-xl bg-[#0d142c] border border-slate-800 flex items-center justify-center gap-2 text-xs font-bold text-slate-300">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
              {activePlayer?.name} が考え中…
            </div>
          )}
        </div>

        {/* Floating Cut-in Banner */}
        {activeBanner && (
          <div
            key={activeBanner.id}
            className="pointer-events-none fixed inset-x-0 top-[40%] z-40 flex items-center justify-center px-4"
          >
            <div className="animate-cutin w-full max-w-md py-3 px-5 rounded-xl bg-gradient-to-r from-slate-950/95 via-indigo-950/95 to-amber-950/95 border-y-2 border-amber-400 text-center shadow-2xl">
              <p className="text-lg font-black italic text-amber-300">
                {activeBanner.title}
              </p>
              <p className="text-xs font-bold text-white mt-0.5">
                {activeBanner.subtitle}
              </p>
            </div>
          </div>
        )}
        <GameRulesModal
          open={rulesOpen}
          gameId="daifugo"
          onClose={() => setRulesOpen(false)}
          daifugoRules={rules}
          onChangeDaifugoRules={handleUpdateRules}
        />
      </div>
    </div>
  );
};
