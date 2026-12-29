import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Coins,
  Dices,
  HelpCircle,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  type DiceBetKey,
  evaluateDicePayout,
  rollThreeDice,
} from '../../games/dice/engine';
import { DEFAULT_INITIAL_CHIPS, MAX_TABLE_CHIPS } from '../../store/storage';
import type { PlayerProfile } from '../../types/lounge';
import { sound } from '../../utils/sound';
import { GameRulesModal } from '../GameRulesModal';

interface DiceTableProps {
  profile: PlayerProfile;
  onExitToLobby: () => void;
  onSwitchToChinchiro?: () => void;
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

const NeonDie: React.FC<{ value: number; rolling: boolean }> = ({
  value,
  rolling,
}) => {
  const pips = PIP_POSITIONS[value] ?? PIP_POSITIONS[1];
  return (
    <div
      className={`w-16 h-16 rounded-2xl bg-gradient-to-br from-white via-slate-100 to-slate-300 border-2 border-cyan-400 shadow-[0_0_24px_rgba(56,189,248,0.45)] flex items-center justify-center transition-transform ${
        rolling ? 'animate-bounce scale-105' : ''
      }`}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full">
        {pips.map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={value === 1 ? 13 : 9.5}
            fill={value === 1 || value === 4 ? '#e11d48' : '#0f172a'}
          />
        ))}
      </svg>
    </div>
  );
};

export const DiceTable: React.FC<DiceTableProps> = ({
  profile,
  onExitToLobby,
  onSwitchToChinchiro,
  onSyncBankroll,
}) => {
  const [chips, setChips] = useState(profile.chips);
  const [selectedChip, setSelectedChip] = useState(500);
  const [bets, setBets] = useState<Partial<Record<DiceBetKey, number>>>({});
  const [dice, setDice] = useState<[number, number, number]>([1, 5, 6]);
  const [rolling, setRolling] = useState(false);
  const [message, setMessage] = useState('大小・偶奇・ゾロ目に賭けて ROLL！');
  const [history, setHistory] = useState<
    { total: number; isTriple: boolean; dice: [number, number, number] }[]
  >([]);
  const [rulesOpen, setRulesOpen] = useState(false);

  const rollIntervalRef = useRef<number | null>(null);
  const rollTimeoutRef = useRef<number | null>(null);

  const totalPendingBet = useMemo(
    () => Object.values(bets).reduce<number>((sum, v) => sum + (v ?? 0), 0),
    [bets]
  );
  const available = Math.max(0, chips - totalPendingBet);
  const isBusted = !rolling && chips <= 0 && totalPendingBet === 0;

  const placeBet = (key: DiceBetKey) => {
    if (rolling) return;
    const add = Math.min(selectedChip, available);
    if (add <= 0) return;
    sound.playChip();
    setBets((prev) => ({ ...prev, [key]: (prev[key] ?? 0) + add }));
  };

  const handleRoll = () => {
    if (rolling || totalPendingBet <= 0 || totalPendingBet > chips) return;
    setRolling(true);
    setMessage('ダイスロール中…！');
    sound.playCard();

    if (rollIntervalRef.current) window.clearInterval(rollIntervalRef.current);
    rollIntervalRef.current = window.setInterval(() => {
      setDice(rollThreeDice());
    }, 90);

    if (rollTimeoutRef.current) window.clearTimeout(rollTimeoutRef.current);
    rollTimeoutRef.current = window.setTimeout(() => {
      if (rollIntervalRef.current) window.clearInterval(rollIntervalRef.current);
      const finalDice = rollThreeDice();
      const outcome = evaluateDicePayout(bets, finalDice);

      const rawNextChips = chips - outcome.totalBet + outcome.payout;
      const overflow = Math.max(0, rawNextChips - MAX_TABLE_CHIPS);
      const nextChips = overflow > 0 ? MAX_TABLE_CHIPS : rawNextChips;

      setDice(finalDice);
      setChips(nextChips);
      setBets({});
      setRolling(false);
      setHistory((prev) =>
        [{ total: outcome.total, isTriple: outcome.isTriple, dice: finalDice }, ...prev].slice(
          0,
          14
        )
      );

      const tag = outcome.isTriple
        ? `🔥 ゾロ目 (${finalDice[0]}-${finalDice[1]}-${finalDice[2]})`
        : outcome.total <= 10
        ? `小 (${outcome.total})`
        : `大 (${outcome.total})`;

      if (outcome.payout > outcome.totalBet) {
        sound.playWin();
        setMessage(`🎲 ${tag}！+${outcome.payout.toLocaleString()} チップ獲得！`);
      } else if (outcome.payout > 0) {
        sound.playChip();
        setMessage(`🎲 ${tag} / ${outcome.payout.toLocaleString()} 配当`);
      } else {
        sound.playFold();
        setMessage(`🎲 ${tag} — ハズレ`);
      }

      onSyncBankroll({
        chips: nextChips,
        vaultDelta: overflow,
        handCompleted: true,
        handWon: outcome.payout > outcome.totalBet,
        wonPot: outcome.payout,
        source: 'dice',
      });
    }, 1050);
  };

  const handleDebtRestart = () => {
    sound.playChip();
    setChips(DEFAULT_INITIAL_CHIPS);
    setBets({});
    setMessage('借金リスタート！サイコロで逆転だ！');
    onSyncBankroll({
      chips: DEFAULT_INITIAL_CHIPS,
      debtDelta: 1,
      debtAmountAdded: DEFAULT_INITIAL_CHIPS,
      source: 'rebuy',
    });
  };

  const currentTotal = dice[0] + dice[1] + dice[2];
  const isCurrentTriple = dice[0] === dice[1] && dice[1] === dice[2];

  return (
    <div className="h-dvh w-full bg-[radial-gradient(ellipse_at_center,_#111c45_0%,_#050814_75%)] text-slate-100 flex justify-center overflow-hidden">
      <div className="relative w-full max-w-md h-full flex flex-col justify-between overflow-hidden border-x border-slate-800/60">
        {/* Header */}
        <header className="shrink-0 px-3 py-2 bg-[#070b1d]/90 border-b border-sky-400/25 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={onExitToLobby}
              className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white active:scale-95 transition"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-xs font-black tracking-wider text-sky-300 flex items-center gap-1">
                <Dices className="w-3.5 h-3.5" />
                CYBER DICE（大小）
              </h1>
              <p className="text-[9px] text-slate-400">
                3ダイス・ゾロ目31倍・指定ゾロ目181倍
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {onSwitchToChinchiro && (
              <button
                onClick={onSwitchToChinchiro}
                className="px-2 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 text-[9px] font-black text-amber-200 active:scale-95 transition"
              >
                チンチロへ
              </button>
            )}
            <button
              onClick={() => setRulesOpen(true)}
              className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-sky-300 active:scale-95 transition"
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
          {/* History Strip */}
          <div className="shrink-0 rounded-xl bg-[#090e24]/90 border border-slate-800 px-2.5 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="text-[9px] font-black text-slate-400 shrink-0">履歴</span>
            {history.length > 0 ? (
              history.map((h, i) => (
                <span
                  key={i}
                  className={`px-1.5 py-0.5 rounded-md shrink-0 text-[10px] font-black tabular-nums border ${
                    h.isTriple
                      ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                      : h.total <= 10
                      ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                      : 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                  }`}
                >
                  {h.isTriple ? `ゾロ${h.dice[0]}` : `${h.total <= 10 ? '小' : '大'}${h.total}`}
                </span>
              ))
            ) : (
              <span className="text-[10px] text-slate-500">まだ結果がありません</span>
            )}
          </div>

          {/* 3 Neon Dice Tray */}
          <div className="shrink-0 rounded-2xl poker-felt border border-sky-400/35 px-3 py-3.5 flex flex-col items-center gap-2.5">
            <div className="flex items-center justify-center gap-3">
              <NeonDie value={dice[0]} rolling={rolling} />
              <NeonDie value={dice[1]} rolling={rolling} />
              <NeonDie value={dice[2]} rolling={rolling} />
            </div>

            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-slate-950/85 border border-sky-400/40 text-xs font-black tabular-nums text-sky-200">
                合計 {currentTotal} {isCurrentTriple ? '🔥 TRIPLE!' : currentTotal <= 10 ? '(小)' : '(大)'}
              </span>
            </div>

            <div className="text-center text-[11px] font-black text-amber-200 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              {message}
            </div>
          </div>

          {/* Betting Zones */}
          <div className="flex flex-col gap-1.5">
            {/* SMALL / BIG */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => placeBet('small')}
                className="py-2.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-center active:scale-95 transition"
              >
                <span className="block text-xs font-black text-sky-200">
                  小 SMALL (4〜10 / 2×)
                </span>
                <span className="block text-xs font-black tabular-nums text-amber-300 mt-0.5">
                  🪙 {(bets.small ?? 0).toLocaleString()}
                </span>
              </button>
              <button
                onClick={() => placeBet('big')}
                className="py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-center active:scale-95 transition"
              >
                <span className="block text-xs font-black text-rose-200">
                  大 BIG (11〜17 / 2×)
                </span>
                <span className="block text-xs font-black tabular-nums text-amber-300 mt-0.5">
                  🪙 {(bets.big ?? 0).toLocaleString()}
                </span>
              </button>
            </div>

            {/* EVEN / ODD / ANY TRIPLE */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                onClick={() => placeBet('even')}
                className="py-2 rounded-xl bg-[#0d142c] border border-cyan-400/35 text-center active:scale-95 transition"
              >
                <span className="block text-[10px] font-black text-cyan-200">偶数 (2×)</span>
                <span className="block text-[10px] font-black tabular-nums text-amber-300">
                  {(bets.even ?? 0).toLocaleString()}
                </span>
              </button>
              <button
                onClick={() => placeBet('odd')}
                className="py-2 rounded-xl bg-[#0d142c] border border-cyan-400/35 text-center active:scale-95 transition"
              >
                <span className="block text-[10px] font-black text-cyan-200">奇数 (2×)</span>
                <span className="block text-[10px] font-black tabular-nums text-amber-300">
                  {(bets.odd ?? 0).toLocaleString()}
                </span>
              </button>
              <button
                onClick={() => placeBet('any_triple')}
                className="py-2 rounded-xl bg-amber-500/20 border border-amber-400/60 text-center active:scale-95 transition"
              >
                <span className="block text-[10px] font-black text-amber-200">
                  全ゾロ目 (31×)
                </span>
                <span className="block text-[10px] font-black tabular-nums text-white">
                  {(bets.any_triple ?? 0).toLocaleString()}
                </span>
              </button>
            </div>

            {/* Single Face Bets (1..6) */}
            <div className="rounded-xl bg-[#090e24]/90 border border-slate-800 p-2">
              <p className="text-[9px] font-bold text-slate-400 mb-1">
                出目シングル（1個で2× / 2個で3× / 3個で4×）
              </p>
              <div className="grid grid-cols-6 gap-1">
                {([1, 2, 3, 4, 5, 6] as const).map((face) => {
                  const key: DiceBetKey = `single_${face}`;
                  const amt = bets[key] ?? 0;
                  return (
                    <button
                      key={face}
                      onClick={() => placeBet(key)}
                      className={`py-1.5 rounded-lg text-xs font-black border active:scale-95 transition ${
                        amt > 0
                          ? 'bg-indigo-500/35 border-cyan-300 text-white'
                          : 'bg-slate-900 border-slate-700 text-slate-200'
                      }`}
                    >
                      {face}
                      <span className="block text-[8px] text-amber-300 tabular-nums">
                        {amt > 0 ? (amt >= 1000 ? `${amt / 1000}K` : amt) : '-'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Specific Triple (181x Jackpot!) */}
            <div className="rounded-xl bg-[#140d28]/90 border border-fuchsia-500/30 p-2">
              <p className="text-[9px] font-bold text-fuchsia-300 mb-1">
                🔥 指定ゾロ目ジャックポット（181× 配当！）
              </p>
              <div className="grid grid-cols-6 gap-1">
                {([1, 2, 3, 4, 5, 6] as const).map((face) => {
                  const key: DiceBetKey = `triple_${face}`;
                  const amt = bets[key] ?? 0;
                  return (
                    <button
                      key={face}
                      onClick={() => placeBet(key)}
                      className={`py-1.5 rounded-lg text-[10px] font-black border active:scale-95 transition ${
                        amt > 0
                          ? 'bg-fuchsia-600/50 border-amber-300 text-white'
                          : 'bg-slate-950 border-fuchsia-500/30 text-fuchsia-200'
                      }`}
                    >
                      {face}{face}{face}
                      <span className="block text-[8px] text-amber-300 tabular-nums">
                        {amt > 0 ? (amt >= 1000 ? `${amt / 1000}K` : amt) : '-'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </main>

        {/* Bottom Chip Selector & Roll */}
        <div className="shrink-0 px-3 pt-2 pb-3 bg-[#070a1c]/95 border-t border-sky-400/25">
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
                          ? 'bg-sky-500 text-slate-950 border-white shadow-[0_0_12px_rgba(56,189,248,0.7)]'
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
                  disabled={rolling}
                  onClick={() => setBets({})}
                  className="px-4 py-3 rounded-xl bg-slate-800 disabled:opacity-40 border border-slate-700 text-xs font-bold text-slate-300 active:scale-95 transition"
                >
                  クリア
                </button>
                <button
                  onClick={handleRoll}
                  disabled={rolling || totalPendingBet <= 0}
                  className="flex-1 py-3 rounded-xl bg-gradient-to-r from-sky-400 via-indigo-500 to-violet-500 disabled:opacity-40 text-white font-black text-sm tracking-wider shadow-[0_0_20px_rgba(56,189,248,0.45)] flex items-center justify-center gap-1.5 active:scale-95 transition"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {rolling
                    ? 'ROLLING...'
                    : `ROLL（計 ${totalPendingBet.toLocaleString()}）`}
                </button>
              </div>
            </div>
          )}
        </div>

        <GameRulesModal
          open={rulesOpen}
          gameId="dice"
          onClose={() => setRulesOpen(false)}
        />
      </div>
    </div>
  );
};
