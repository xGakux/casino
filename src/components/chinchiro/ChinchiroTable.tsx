import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  Coins,
  Dices,
  Flame,
  HelpCircle,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  type ChinchiroHandResult,
  evaluateChinchiroRoll,
  rollChinchiroDice,
  settleChinchiroMatch,
} from '../../games/chinchiro/engine';
import { DEFAULT_INITIAL_CHIPS, MAX_TABLE_CHIPS } from '../../store/storage';
import type { PlayerProfile } from '../../types/lounge';
import { sound } from '../../utils/sound';
import { GameRulesModal } from '../GameRulesModal';

interface ChinchiroTableProps {
  profile: PlayerProfile;
  onExitToLobby: () => void;
  onSwitchToSicBo: () => void;
  onSyncBankroll: (update: {
    chips: number;
    vaultDelta?: number;
    debtDelta?: number;
    debtAmountAdded?: number;
    handCompleted?: boolean;
    handWon?: boolean;
    wonPot?: number;
    source?: 'dice' | 'rebuy';
  }) => void;
}

const PIP_POSITIONS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [26, 26],
    [50, 50],
    [74, 74],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [26, 26],
    [74, 26],
    [50, 50],
    [26, 74],
    [74, 74],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

const BowlDie: React.FC<{
  value: number;
  rolling: boolean;
  isShonben?: boolean;
  index: number;
}> = ({ value, rolling, isShonben = false, index }) => {
  const pips = PIP_POSITIONS[value] ?? PIP_POSITIONS[1];
  const offsetClass =
    isShonben && index === 2
      ? 'translate-x-10 -translate-y-8 rotate-45 opacity-60'
      : '';
  return (
    <div
      className={`w-14 h-14 rounded-2xl bg-gradient-to-br from-white via-slate-100 to-slate-300 border-2 border-amber-300 shadow-[0_6px_18px_rgba(0,0,0,0.65)] flex items-center justify-center transition-all duration-300 ${
        rolling ? 'animate-bounce scale-105' : ''
      } ${offsetClass}`}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full">
        {pips.map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={value === 1 ? 14 : 9.5}
            fill={value === 1 || value === 4 ? '#e11d48' : '#0f172a'}
          />
        ))}
      </svg>
    </div>
  );
};

type Phase = 'betting' | 'player_rolling' | 'dealer_rolling' | 'settled';

export const ChinchiroTable: React.FC<ChinchiroTableProps> = ({
  profile,
  onExitToLobby,
  onSwitchToSicBo,
  onSyncBankroll,
}) => {
  const [chips, setChips] = useState(profile.chips);
  const [bet, setBet] = useState(Math.min(500, Math.max(100, profile.chips)));
  const [phase, setPhase] = useState<Phase>('betting');
  const [rolling, setRolling] = useState(false);
  const [shonbenEnabled, setShonbenEnabled] = useState(true);

  const [bowlDice, setBowlDice] = useState<[number, number, number]>([4, 5, 6]);
  const [playerAttempt, setPlayerAttempt] = useState(0);
  const [dealerAttempt, setDealerAttempt] = useState(0);
  const [playerResult, setPlayerResult] = useState<ChinchiroHandResult | null>(null);
  const [dealerResult, setDealerResult] = useState<ChinchiroHandResult | null>(null);
  const [message, setMessage] = useState('ベット額を選んで「勝負開始」をタップ！');
  const [cutIn, setCutIn] = useState<{ id: number; title: string; subtitle: string; accent: string } | null>(null);
  const [history, setHistory] = useState<
    { outcome: 'win' | 'lose' | 'push'; label: string; delta: number }[]
  >([]);
  const [rulesOpen, setRulesOpen] = useState(false);

  const timerRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);

  const triggerCutIn = (title: string, subtitle: string, accent: string) => {
    const id = Date.now();
    setCutIn({ id, title, subtitle, accent });
    window.setTimeout(() => {
      setCutIn((prev) => (prev?.id === id ? null : prev));
    }, 1700);
  };

  const animateRoll = (onDone: (rolled: [number, number, number], isShonben: boolean) => void) => {
    setRolling(true);
    sound.playCard();
    if (intervalRef.current) window.clearInterval(intervalRef.current);
    intervalRef.current = window.setInterval(() => {
      setBowlDice(rollChinchiroDice());
    }, 85);

    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
      const finalDice = rollChinchiroDice();
      const isShonben = shonbenEnabled && Math.random() < 0.03;
      setBowlDice(finalDice);
      setRolling(false);
      onDone(finalDice, isShonben);
    }, 780);
  };

  const runDealerTurn = (
    pHand: ChinchiroHandResult,
    attemptNum: number,
    activeBet: number,
    chipsBeforeBet: number
  ) => {
    setPhase('dealer_rolling');
    setDealerAttempt(attemptNum);
    setMessage(`親（ディーラー）が ${attemptNum}投目 を振っています…`);

    animateRoll((dDice, isShonben) => {
      const dHand = evaluateChinchiroRoll(dDice, isShonben);
      setDealerResult(dHand);

      if (dHand.kind === 'menashi' && attemptNum < 3) {
        sound.playCheck();
        setMessage(`親は目なし…！（残り ${3 - attemptNum} 回）`);
        timerRef.current = window.setTimeout(() => {
          runDealerTurn(pHand, attemptNum + 1, activeBet, chipsBeforeBet);
        }, 700);
        return;
      }

      if (dHand.kind === 'pinzoro') {
        sound.playAllIn();
        triggerCutIn('🔥 親がピンゾロ！！', '5倍付けの衝撃…！', '#f43f5e');
      } else if (dHand.kind === 'arashi') {
        sound.playAllIn();
        triggerCutIn(`⚡ 親がアラシ！`, dHand.labelJa, '#f59e0b');
      } else if (dHand.kind === 'hifumi') {
        sound.playWin();
        triggerCutIn('😱 親がヒフミ！！', '2倍獲得チャンス！', '#22d3ee');
      }

      // Settle match
      const settlement = settleChinchiroMatch(pHand, dHand, activeBet, chipsBeforeBet);
      const rawNextChips = Math.max(0, chipsBeforeBet + settlement.netDelta);
      const overflow = Math.max(0, rawNextChips - MAX_TABLE_CHIPS);
      const nextChips = overflow > 0 ? MAX_TABLE_CHIPS : rawNextChips;

      setChips(nextChips);
      setBet((prevBet) => Math.min(Math.max(100, prevBet), Math.max(100, nextChips)));
      setPhase('settled');
      setMessage(settlement.summaryJa);
      setHistory((prev) =>
        [
          {
            outcome: settlement.outcome,
            label: `${pHand.labelJa.replace(/^[^\s]+\s/, '')}`,
            delta: settlement.netDelta,
          },
          ...prev,
        ].slice(0, 12)
      );

      if (settlement.outcome === 'win') sound.playWin();
      else if (settlement.outcome === 'lose') sound.playBust();
      else sound.playCheck();

      onSyncBankroll({
        chips: nextChips,
        vaultDelta: overflow,
        handCompleted: true,
        handWon: settlement.outcome === 'win',
        wonPot: settlement.netDelta > 0 ? settlement.netDelta + activeBet : 0,
        source: 'dice',
      });
    });
  };

  const handlePlayerRoll = () => {
    if (rolling) return;
    if (phase === 'betting' || phase === 'settled') {
      if (bet <= 0 || bet > chips) return;
      setPlayerResult(null);
      setDealerResult(null);
      setDealerAttempt(0);
      setPhase('player_rolling');
      doPlayerAttempt(1, bet, chips);
    } else if (phase === 'player_rolling' && playerAttempt < 3) {
      doPlayerAttempt(playerAttempt + 1, bet, chips);
    }
  };

  const doPlayerAttempt = (
    attemptNum: number,
    activeBet: number,
    chipsBeforeBet: number
  ) => {
    setPlayerAttempt(attemptNum);
    setMessage(`あなたの ${attemptNum}投目！どんぶりへ投入！`);

    animateRoll((pDice, isShonben) => {
      const pHand = evaluateChinchiroRoll(pDice, isShonben);
      setPlayerResult(pHand);

      if (pHand.kind === 'pinzoro') {
        sound.playAllIn();
        triggerCutIn('🔥 ピンゾロ！！', '最強役 5倍！！', '#fbbf24');
      } else if (pHand.kind === 'arashi') {
        sound.playAllIn();
        triggerCutIn('⚡ アラシ！！', `${pHand.labelJa}`, '#f59e0b');
      } else if (pHand.kind === 'shigoro') {
        sound.playWin();
        triggerCutIn('✨ シゴロ！！', '4・5・6 で 2倍！！', '#22d3ee');
      } else if (pHand.kind === 'hifumi') {
        sound.playBust();
        triggerCutIn('😱 ヒフミ…', '1・2・3（2倍払いピンチ！）', '#ef4444');
      } else if (pHand.kind === 'shonben') {
        sound.playBust();
        triggerCutIn('💦 ションベン！', 'どんぶりから飛び出した…！', '#ef4444');
      }

      if (pHand.kind === 'menashi' && attemptNum < 3) {
        sound.playFold();
        setMessage(`目なし…！あと ${3 - attemptNum} 回振れます（「もう一度振る」をタップ）`);
        return;
      }

      // Player's hand is finalized -> Dealer rolls after short pause
      setMessage(`あなた: ${pHand.labelJa}！次は親の番…`);
      timerRef.current = window.setTimeout(() => {
        runDealerTurn(pHand, 1, activeBet, chipsBeforeBet);
      }, 950);
    });
  };

  const handleDebtRestart = () => {
    sound.playChip();
    setChips(DEFAULT_INITIAL_CHIPS);
    setBet(500);
    setPhase('betting');
    setPlayerResult(null);
    setDealerResult(null);
    setMessage('借金リスタート！ピンゾロで一撃返済だ！');
    onSyncBankroll({
      chips: DEFAULT_INITIAL_CHIPS,
      debtDelta: 1,
      debtAmountAdded: DEFAULT_INITIAL_CHIPS,
      source: 'rebuy',
    });
  };

  const isBettingReady = phase === 'betting' || phase === 'settled';
  const isBusted = isBettingReady && chips <= 0;
  const canReroll =
    phase === 'player_rolling' &&
    !rolling &&
    playerResult?.kind === 'menashi' &&
    playerAttempt < 3;

  return (
    <div className="h-dvh w-full bg-[radial-gradient(ellipse_at_center,_#2c1608_0%,_#090915_74%)] text-slate-100 flex justify-center overflow-hidden">
      <div className="relative w-full max-w-md h-full flex flex-col justify-between overflow-hidden border-x border-slate-800/60">
        {/* Header */}
        <header className="shrink-0 px-2.5 py-2 bg-[#0d0914]/90 border-b border-amber-400/30 flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            <button
              onClick={onExitToLobby}
              className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white active:scale-95 transition"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-xs font-black tracking-wider text-amber-300 flex items-center gap-1">
                <Dices className="w-3.5 h-3.5" />
                チンチロリン
              </h1>
              <p className="text-[9px] text-slate-400">
                ピンゾロ5倍・アラシ3倍・シゴロ2倍・ヒフミ2倍払
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={onSwitchToSicBo}
              className="px-2 py-1 rounded-lg bg-sky-500/15 border border-sky-400/40 text-[9px] font-black text-sky-200 active:scale-95 transition"
              title="大小（シックボー）へ切替"
            >
              大小へ
            </button>
            <button
              onClick={() => setRulesOpen(true)}
              className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-amber-300 active:scale-95 transition"
              title="チンチロ役＆ルール確認"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-amber-500/15 border border-amber-400/40">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-xs font-black tabular-nums text-amber-300">
                {chips.toLocaleString()}
              </span>
            </div>
          </div>
        </header>

        {/* Main Arena */}
        <main className="flex-1 min-h-0 flex flex-col justify-between px-3 py-2 gap-2 overflow-hidden">
          {/* History & Shonben toggle */}
          <div className="shrink-0 flex items-center justify-between gap-2">
            <div className="flex-1 rounded-xl bg-[#0a0c1e]/90 border border-slate-800 px-2.5 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <span className="text-[9px] font-black text-slate-400 shrink-0">戦績</span>
              {history.length > 0 ? (
                history.map((h, i) => (
                  <span
                    key={i}
                    className={`px-1.5 py-0.5 rounded shrink-0 text-[9px] font-black tabular-nums border ${
                      h.outcome === 'win'
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                        : h.outcome === 'lose'
                        ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                        : 'bg-slate-800 border-slate-600 text-slate-300'
                    }`}
                  >
                    {h.outcome === 'win'
                      ? `+${h.delta.toLocaleString()}`
                      : h.outcome === 'lose'
                      ? `${h.delta.toLocaleString()}`
                      : '分'}
                  </span>
                ))
              ) : (
                <span className="text-[10px] text-slate-500">まだ結果がありません</span>
              )}
            </div>

            <button
              onClick={() => setShonbenEnabled((v) => !v)}
              className={`shrink-0 px-2 py-1.5 rounded-xl border text-[9px] font-black transition ${
                shonbenEnabled
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                  : 'bg-slate-900 border-slate-700 text-slate-500'
              }`}
              title="3%の確率でどんぶりから飛び出すションベンあり/なし"
            >
              ションベン {shonbenEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Scoreboard: Dealer (親) vs Player (子) */}
          <div className="shrink-0 grid grid-cols-2 gap-2">
            <div
              className={`rounded-2xl p-2.5 border text-center transition ${
                phase === 'dealer_rolling'
                  ? 'bg-rose-950/60 border-rose-400 animate-turn-glow'
                  : 'bg-[#120d22]/90 border-slate-800'
              }`}
            >
              <p className="text-[10px] font-black text-rose-300">
                親（ディーラー）{dealerAttempt > 0 ? `・${dealerAttempt}/3投` : ''}
              </p>
              <p className="text-xs font-black text-white mt-1 truncate">
                {dealerResult ? dealerResult.labelJa : '待機中'}
              </p>
              {dealerResult && (
                <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                  [{dealerResult.dice.join(' - ')}]
                </p>
              )}
            </div>

            <div
              className={`rounded-2xl p-2.5 border text-center transition ${
                phase === 'player_rolling'
                  ? 'bg-cyan-950/60 border-cyan-400 animate-turn-glow'
                  : 'bg-[#0b1328]/90 border-slate-800'
              }`}
            >
              <p className="text-[10px] font-black text-cyan-300">
                子（{profile.name || 'PLAYER'}）
                {playerAttempt > 0 ? `・${playerAttempt}/3投` : ''}
              </p>
              <p className="text-xs font-black text-white mt-1 truncate">
                {playerResult ? playerResult.labelJa : '待機中'}
              </p>
              {playerResult && (
                <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                  [{playerResult.dice.join(' - ')}]
                </p>
              )}
            </div>
          </div>

          {/* Neon Donburi Bowl */}
          <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-2">
            <div className="relative w-[240px] h-[196px] rounded-[50%] bg-gradient-to-b from-[#331a0d] via-[#1c1010] to-[#0a0814] border-[4px] border-amber-400/75 shadow-[inset_0_16px_38px_rgba(0,0,0,0.85),0_0_38px_rgba(245,158,11,0.3)] flex flex-col items-center justify-center gap-3">
              {/* Decorative inner rim */}
              <div className="pointer-events-none absolute inset-2.5 rounded-[50%] border border-dashed border-amber-300/35" />
              <div className="relative flex items-center justify-center gap-2.5 z-10">
                <BowlDie
                  value={bowlDice[0]}
                  rolling={rolling}
                  isShonben={
                    (phase === 'player_rolling' && playerResult?.kind === 'shonben') ||
                    (phase === 'dealer_rolling' && dealerResult?.kind === 'shonben')
                  }
                  index={0}
                />
                <BowlDie
                  value={bowlDice[1]}
                  rolling={rolling}
                  isShonben={
                    (phase === 'player_rolling' && playerResult?.kind === 'shonben') ||
                    (phase === 'dealer_rolling' && dealerResult?.kind === 'shonben')
                  }
                  index={1}
                />
                <BowlDie
                  value={bowlDice[2]}
                  rolling={rolling}
                  isShonben={
                    (phase === 'player_rolling' && playerResult?.kind === 'shonben') ||
                    (phase === 'dealer_rolling' && dealerResult?.kind === 'shonben')
                  }
                  index={2}
                />
              </div>
              <span className="relative z-10 text-[9px] font-black tracking-[0.25em] text-amber-300/75">
                NEON DONBURI
              </span>
            </div>

            <div className="px-3.5 py-1.5 rounded-full bg-slate-950/85 border border-amber-400/35 text-[11px] font-black text-amber-200 text-center flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>{message}</span>
            </div>
          </div>

          {/* Payout Quick Reference Strip */}
          <div className="shrink-0 grid grid-cols-5 gap-1 text-center text-[9px] font-black">
            <div className="rounded-lg bg-amber-500/15 border border-amber-400/40 py-1 text-amber-200">
              ピンゾロ<span className="block text-[8px]">5倍</span>
            </div>
            <div className="rounded-lg bg-orange-500/15 border border-orange-400/40 py-1 text-orange-200">
              アラシ<span className="block text-[8px]">3倍</span>
            </div>
            <div className="rounded-lg bg-cyan-500/15 border border-cyan-400/40 py-1 text-cyan-200">
              シゴロ<span className="block text-[8px]">2倍</span>
            </div>
            <div className="rounded-lg bg-slate-800/80 border border-slate-700 py-1 text-slate-300">
              出目<span className="block text-[8px]">1倍</span>
            </div>
            <div className="rounded-lg bg-rose-500/15 border border-rose-400/40 py-1 text-rose-300">
              ヒフミ<span className="block text-[8px]">-2倍</span>
            </div>
          </div>
        </main>

        {/* Bottom Controls */}
        <div className="shrink-0 px-3 pt-2 pb-3 bg-[#0a0814]/95 border-t border-amber-400/25">
          {isBusted ? (
            <button
              onClick={handleDebtRestart}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 text-white font-black text-sm flex items-center justify-center gap-2 active:scale-95 transition"
            >
              <RotateCcw className="w-4 h-4" />
              BUST — 借金リスタート (+{DEFAULT_INITIAL_CHIPS.toLocaleString()})
            </button>
          ) : canReroll ? (
            <button
              onClick={handlePlayerRoll}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white font-black text-sm tracking-wider shadow-[0_0_24px_rgba(245,158,11,0.5)] flex items-center justify-center gap-2 active:scale-95 transition"
            >
              <Flame className="w-4 h-4" />
              もう一度振る！（{playerAttempt + 1}/3投目）
            </button>
          ) : isBettingReady ? (
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-5 gap-1.5">
                {[100, 500, 1000, 3000].map((v) => (
                  <button
                    key={v}
                    disabled={chips < v}
                    onClick={() => {
                      sound.playCheck();
                      setBet(v);
                    }}
                    className={`py-1.5 rounded-lg text-[10px] font-black tabular-nums border transition ${
                      bet === v
                        ? 'bg-amber-400 text-slate-950 border-white shadow-[0_0_12px_rgba(251,191,36,0.7)]'
                        : 'bg-[#121126] disabled:opacity-35 border-slate-700 text-slate-300'
                    }`}
                  >
                    {v >= 1000 ? `${v / 1000}K` : v}
                  </button>
                ))}
                <button
                  disabled={chips <= 0}
                  onClick={() => {
                    sound.playChip();
                    setBet(chips);
                  }}
                  className={`py-1.5 rounded-lg text-[10px] font-black border transition ${
                    bet === chips
                      ? 'bg-rose-500 text-white border-white'
                      : 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                  }`}
                >
                  全額
                </button>
              </div>

              <button
                onClick={handlePlayerRoll}
                disabled={bet <= 0 || bet > chips}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 disabled:opacity-40 text-white font-black text-sm tracking-wider shadow-[0_0_22px_rgba(245,158,11,0.45)] flex items-center justify-center gap-1.5 active:scale-95 transition"
              >
                <Play className="w-4 h-4 fill-current" />
                どんぶりに振る！（賭け {bet.toLocaleString()}）
              </button>
            </div>
          ) : (
            <div className="h-[46px] rounded-xl bg-[#121126] border border-slate-800 flex items-center justify-center gap-2 text-xs font-bold text-amber-200">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
              {phase === 'dealer_rolling' ? '親がサイコロを振っています…' : 'ロール中…'}
            </div>
          )}
        </div>

        {/* Dramatic Cut-in */}
        {cutIn && (
          <div
            key={cutIn.id}
            className="pointer-events-none fixed inset-x-0 top-[40%] z-40 flex items-center justify-center px-4"
          >
            <div className="animate-cutin w-full max-w-md py-3 px-5 rounded-xl bg-gradient-to-r from-slate-950/95 via-amber-950/95 to-rose-950/95 border-y-2 border-amber-400 text-center shadow-2xl">
              <p className="text-xl font-black italic text-amber-300">{cutIn.title}</p>
              <p className="text-xs font-bold text-white mt-0.5">{cutIn.subtitle}</p>
            </div>
          </div>
        )}

        <GameRulesModal
          open={rulesOpen}
          gameId="dice"
          onClose={() => setRulesOpen(false)}
        />
      </div>
    </div>
  );
};
