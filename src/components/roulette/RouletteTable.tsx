import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Coins,
  Grid3X3,
  HelpCircle,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  calculateRoulettePayout,
  EUROPEAN_WHEEL_ORDER,
  getRouletteColor,
  type RouletteBetKey,
  spinRouletteNumber,
} from '../../games/roulette/engine';
import { DEFAULT_INITIAL_CHIPS, MAX_TABLE_CHIPS } from '../../store/storage';
import type { PlayerProfile } from '../../types/lounge';
import { sound } from '../../utils/sound';
import { GameRulesModal } from '../GameRulesModal';

interface RouletteTableProps {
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
    source?: 'roulette' | 'rebuy';
  }) => void;
}

export const RouletteTable: React.FC<RouletteTableProps> = ({
  profile,
  onExitToLobby,
  onSyncBankroll,
}) => {
  const [chips, setChips] = useState(profile.chips);
  const [selectedChip, setSelectedChip] = useState(500);
  const [bets, setBets] = useState<Partial<Record<RouletteBetKey, number>>>({});
  const [spinning, setSpinning] = useState(false);
  const [wheelAngle, setWheelAngle] = useState(0);
  const [lastResult, setLastResult] = useState<number | null>(null);
  const [history, setHistory] = useState<number[]>([]);
  const [message, setMessage] = useState('好きなエリアにチップを置いて SPIN！');
  const [showNumbers, setShowNumbers] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);

  const spinTimerRef = useRef<number | null>(null);

  const totalPendingBet = useMemo(
    () => Object.values(bets).reduce<number>((sum, v) => sum + (v ?? 0), 0),
    [bets]
  );
  const available = Math.max(0, chips - totalPendingBet);
  const isBusted = !spinning && chips <= 0 && totalPendingBet === 0;

  const placeBet = (key: RouletteBetKey) => {
    if (spinning) return;
    const add = Math.min(selectedChip, available);
    if (add <= 0) return;
    sound.playChip();
    setBets((prev) => ({ ...prev, [key]: (prev[key] ?? 0) + add }));
  };

  const handleSpin = () => {
    if (spinning || totalPendingBet <= 0 || totalPendingBet > chips) return;
    const winningNum = spinRouletteNumber();
    const slotIndex = EUROPEAN_WHEEL_ORDER.indexOf(winningNum);
    const sliceDeg = 360 / 37;
    // Rotate wheel so winning slot lands at top pointer (0 deg)
    const targetMod = (360 - slotIndex * sliceDeg) % 360;
    const nextAngle =
      wheelAngle - (wheelAngle % 360) + 360 * 5 + targetMod;

    setSpinning(true);
    setWheelAngle(nextAngle);
    setMessage('ホイール回転中…！');
    sound.playCard();

    if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    spinTimerRef.current = window.setTimeout(() => {
      const payout = calculateRoulettePayout(bets, winningNum);
      const rawNextChips = chips - totalPendingBet + payout;
      const overflow = Math.max(0, rawNextChips - MAX_TABLE_CHIPS);
      const nextChips = overflow > 0 ? MAX_TABLE_CHIPS : rawNextChips;

      setChips(nextChips);
      setLastResult(winningNum);
      setHistory((prev) => [winningNum, ...prev].slice(0, 18));
      setBets({});
      setSpinning(false);

      const color = getRouletteColor(winningNum);
      const colorJa = color === 'green' ? '緑' : color === 'red' ? '赤' : '黒';
      if (payout > totalPendingBet) {
        sound.playWin();
        setMessage(
          `🎯 ${winningNum} (${colorJa})！+${payout.toLocaleString()} チップ獲得！`
        );
      } else if (payout > 0) {
        sound.playChip();
        setMessage(`🎯 ${winningNum} (${colorJa}) / ${payout.toLocaleString()} 配当`);
      } else {
        sound.playFold();
        setMessage(`🎯 ${winningNum} (${colorJa}) — 次は当てよう！`);
      }

      onSyncBankroll({
        chips: nextChips,
        vaultDelta: overflow,
        handCompleted: true,
        handWon: payout > totalPendingBet,
        wonPot: payout,
        source: 'roulette',
      });
    }, 2200);
  };

  const handleDebtRestart = () => {
    sound.playChip();
    setChips(DEFAULT_INITIAL_CHIPS);
    setBets({});
    setMessage('借金リスタート！一発逆転を狙え！');
    onSyncBankroll({
      chips: DEFAULT_INITIAL_CHIPS,
      debtDelta: 1,
      debtAmountAdded: DEFAULT_INITIAL_CHIPS,
      source: 'rebuy',
    });
  };

  // Pre-build 37 SVG slices for European wheel
  const wheelSlices = useMemo(() => {
    const r = 64;
    const cx = 72;
    const cy = 72;
    const sliceAngle = (2 * Math.PI) / 37;
    return EUROPEAN_WHEEL_ORDER.map((num, idx) => {
      const start = idx * sliceAngle - Math.PI / 2 - sliceAngle / 2;
      const end = start + sliceAngle;
      const x1 = cx + r * Math.cos(start);
      const y1 = cy + r * Math.sin(start);
      const x2 = cx + r * Math.cos(end);
      const y2 = cy + r * Math.sin(end);
      const color = getRouletteColor(num);
      const fill =
        color === 'green' ? '#10b981' : color === 'red' ? '#e11d48' : '#111827';
      return {
        num,
        path: `M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`,
        fill,
      };
    });
  }, []);

  const resultColor = lastResult !== null ? getRouletteColor(lastResult) : null;

  return (
    <div className="h-dvh w-full bg-[radial-gradient(ellipse_at_center,_#2c0d1f_0%,_#060814_75%)] text-slate-100 flex justify-center overflow-hidden">
      <div className="relative w-full max-w-md h-full flex flex-col justify-between overflow-hidden border-x border-slate-800/60">
        {/* Header */}
        <header className="shrink-0 px-3 py-2 bg-[#0d0714]/90 border-b border-rose-400/25 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={onExitToLobby}
              className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white active:scale-95 transition"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-xs font-black tracking-wider text-rose-300">
                NEON ROULETTE
              </h1>
              <p className="text-[9px] text-slate-400">
                ヨーロピアン 0〜36・一点賭け 36倍
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setRulesOpen(true)}
              className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-rose-300 active:scale-95 transition"
              title="ルール確認"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/40">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-sm font-black tabular-nums text-amber-300">
                {chips.toLocaleString()}
              </span>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 min-h-0 flex flex-col justify-between px-3 py-2 gap-2 overflow-y-auto no-scrollbar">
          {/* History Bar */}
          <div className="shrink-0 rounded-xl bg-[#0b0e20]/90 border border-slate-800 px-2.5 py-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar">
            <span className="text-[9px] font-black text-slate-400 shrink-0 mr-1">
              履歴
            </span>
            {history.length > 0 ? (
              history.map((num, idx) => {
                const c = getRouletteColor(num);
                return (
                  <span
                    key={`${num}-${idx}`}
                    className={`w-6 h-5 rounded-md shrink-0 text-[10px] font-black tabular-nums flex items-center justify-center text-white ${
                      c === 'green'
                        ? 'bg-emerald-600'
                        : c === 'red'
                        ? 'bg-rose-600'
                        : 'bg-slate-800 border border-slate-600'
                    }`}
                  >
                    {num}
                  </span>
                );
              })
            ) : (
              <span className="text-[10px] text-slate-500">まだ結果がありません</span>
            )}
          </div>

          {/* Spinning Neon Wheel */}
          <div className="shrink-0 flex items-center justify-center gap-4 py-1">
            <div className="relative w-[144px] h-[144px]">
              {/* Top Pointer */}
              <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[7px] border-r-[7px] border-t-[12px] border-l-transparent border-r-transparent border-t-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.9)]" />
              <svg
                viewBox="0 0 144 144"
                className="w-full h-full drop-shadow-[0_0_22px_rgba(244,63,94,0.35)]"
                style={{
                  transform: `rotate(${wheelAngle}deg)`,
                  transition: spinning
                    ? 'transform 2.15s cubic-bezier(0.14, 0.85, 0.22, 1)'
                    : 'none',
                }}
              >
                <circle
                  cx="72"
                  cy="72"
                  r="69"
                  fill="#0b1024"
                  stroke="#fbbf24"
                  strokeWidth="2.5"
                />
                {wheelSlices.map((s) => (
                  <path
                    key={s.num}
                    d={s.path}
                    fill={s.fill}
                    stroke="#0b1024"
                    strokeWidth="0.7"
                  />
                ))}
                <circle
                  cx="72"
                  cy="72"
                  r="34"
                  fill="#090d1f"
                  stroke="#38bdf8"
                  strokeWidth="2"
                />
              </svg>

              {/* Center Result Display */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center font-black text-lg tabular-nums border-2 border-white/80 shadow-lg ${
                    resultColor === 'green'
                      ? 'bg-emerald-600 text-white'
                      : resultColor === 'red'
                      ? 'bg-rose-600 text-white'
                      : resultColor === 'black'
                      ? 'bg-slate-900 text-white'
                      : 'bg-[#0c132b] text-amber-300'
                  }`}
                >
                  {spinning ? '✦' : lastResult !== null ? lastResult : '00'}
                </div>
              </div>
            </div>

            <div className="flex-1 flex flex-col gap-1.5">
              <div className="rounded-xl bg-slate-950/80 border border-rose-400/35 px-2.5 py-2 text-[11px] font-black text-rose-100 leading-snug">
                <Sparkles className="w-3.5 h-3.5 text-amber-300 inline mr-1" />
                {message}
              </div>
              <button
                onClick={() => setShowNumbers((v) => !v)}
                className={`py-2 px-2.5 rounded-xl border text-[11px] font-black flex items-center justify-center gap-1.5 active:scale-95 transition ${
                  showNumbers
                    ? 'bg-amber-400 text-slate-950 border-white'
                    : 'bg-slate-900/90 border-amber-400/40 text-amber-200'
                }`}
              >
                <Grid3X3 className="w-3.5 h-3.5" />
                {showNumbers ? 'アウトサイド賭けへ' : '1〜36 一点賭け (36×)'}
              </button>
            </div>
          </div>

          {/* Betting Board */}
          {showNumbers ? (
            <div className="rounded-2xl bg-[#090d20]/95 border border-slate-800 p-2 flex flex-col gap-1.5">
              <button
                onClick={() => placeBet('straight_0')}
                className="w-full py-1.5 rounded-lg bg-emerald-600/30 border border-emerald-400/60 text-xs font-black text-emerald-200 flex items-center justify-between px-3 active:scale-95 transition"
              >
                <span>0 (GREEN / 36×)</span>
                <span className="text-amber-300 tabular-nums">
                  {bets.straight_0 ? `🪙 ${bets.straight_0}` : '+ BET'}
                </span>
              </button>
              <div className="grid grid-cols-6 gap-1">
                {Array.from({ length: 36 }, (_, i) => i + 1).map((num) => {
                  const key: RouletteBetKey = `straight_${num}`;
                  const amt = bets[key] ?? 0;
                  const red = getRouletteColor(num) === 'red';
                  return (
                    <button
                      key={num}
                      onClick={() => placeBet(key)}
                      className={`relative py-1.5 rounded-md text-xs font-black tabular-nums border active:scale-95 transition ${
                        amt > 0
                          ? 'ring-2 ring-amber-400 border-white'
                          : 'border-white/15'
                      } ${red ? 'bg-rose-700/80 text-white' : 'bg-slate-900 text-slate-100'}`}
                    >
                      {num}
                      {amt > 0 && (
                        <span className="block text-[8px] text-amber-300 leading-none">
                          {amt >= 1000 ? `${amt / 1000}K` : amt}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {/* Green 0 Quick Bet */}
              <button
                onClick={() => placeBet('straight_0')}
                className="w-full py-2 px-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-400/50 flex items-center justify-between active:scale-[0.99] transition"
              >
                <span className="text-xs font-black text-emerald-300">
                  0 GREEN（36倍ロマン賭け）
                </span>
                <span className="text-xs font-black tabular-nums text-amber-300">
                  🪙 {(bets.straight_0 ?? 0).toLocaleString()}
                </span>
              </button>

              {/* Red / Black */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => placeBet('red')}
                  className="py-2.5 rounded-xl bg-rose-600/30 hover:bg-rose-600/40 border border-rose-400/60 text-center active:scale-95 transition"
                >
                  <span className="block text-xs font-black text-rose-200">
                    ♦ 赤 RED (2×)
                  </span>
                  <span className="block text-xs font-black tabular-nums text-amber-300 mt-0.5">
                    🪙 {(bets.red ?? 0).toLocaleString()}
                  </span>
                </button>
                <button
                  onClick={() => placeBet('black')}
                  className="py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-500/70 text-center active:scale-95 transition"
                >
                  <span className="block text-xs font-black text-slate-200">
                    ♠ 黒 BLACK (2×)
                  </span>
                  <span className="block text-xs font-black tabular-nums text-amber-300 mt-0.5">
                    🪙 {(bets.black ?? 0).toLocaleString()}
                  </span>
                </button>
              </div>

              {/* Even / Odd / Low / High */}
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    ['low', '1-18'],
                    ['even', '偶数'],
                    ['odd', '奇数'],
                    ['high', '19-36'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => placeBet(key)}
                    className="py-2 rounded-xl bg-[#0d142c] hover:bg-slate-800 border border-cyan-400/30 text-center active:scale-95 transition"
                  >
                    <span className="block text-[10px] font-black text-cyan-200">
                      {label} (2×)
                    </span>
                    <span className="block text-[10px] font-black tabular-nums text-amber-300">
                      {(bets[key] ?? 0).toLocaleString()}
                    </span>
                  </button>
                ))}
              </div>

              {/* Dozens (3x) */}
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['dozen1', '1〜12'],
                    ['dozen2', '13〜24'],
                    ['dozen3', '25〜36'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => placeBet(key)}
                    className="py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/40 text-center active:scale-95 transition"
                  >
                    <span className="block text-[10px] font-black text-indigo-200">
                      {label} (3×)
                    </span>
                    <span className="block text-[10px] font-black tabular-nums text-amber-300">
                      🪙 {(bets[key] ?? 0).toLocaleString()}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </main>

        {/* Bottom Chip Selector & Spin */}
        <div className="shrink-0 px-3 pt-2 pb-3 bg-[#090714]/95 border-t border-rose-400/25">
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
                  const active = selectedChip === v;
                  return (
                    <button
                      key={v}
                      onClick={() => {
                        sound.playCheck();
                        setSelectedChip(v);
                      }}
                      className={`py-1.5 rounded-lg text-[10px] font-black tabular-nums border transition ${
                        active
                          ? 'bg-rose-500 text-white border-white shadow-[0_0_12px_rgba(244,63,94,0.7)]'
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
                  disabled={spinning}
                  onClick={() => setBets({})}
                  className="px-4 py-3 rounded-xl bg-slate-800 disabled:opacity-40 border border-slate-700 text-xs font-bold text-slate-300 active:scale-95 transition"
                >
                  クリア
                </button>
                <button
                  onClick={handleSpin}
                  disabled={spinning || totalPendingBet <= 0}
                  className="flex-1 py-3 rounded-xl bg-gradient-to-r from-rose-500 via-red-500 to-amber-500 disabled:opacity-40 text-white font-black text-sm tracking-wider shadow-[0_0_20px_rgba(244,63,94,0.45)] flex items-center justify-center gap-1.5 active:scale-95 transition"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {spinning
                    ? 'SPINNING...'
                    : `SPIN（計 ${totalPendingBet.toLocaleString()}）`}
                </button>
              </div>
            </div>
          )}
        </div>

        <GameRulesModal
          open={rulesOpen}
          gameId="roulette"
          onClose={() => setRulesOpen(false)}
        />
      </div>
    </div>
  );
};
