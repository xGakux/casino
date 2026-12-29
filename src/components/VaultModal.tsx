import React from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Coins,
  Landmark,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  X,
} from 'lucide-react';
import { DEFAULT_INITIAL_CHIPS } from '../store/storage';
import { MAX_TABLE_CHIPS, type PlayerProfile } from '../types/lounge';
import { sound } from '../utils/sound';

interface VaultModalProps {
  open: boolean;
  profile: PlayerProfile;
  onClose: () => void;
  onDepositToVault: (amount: number) => void;
  onWithdrawFromVault: (amount: number) => void;
  onRepayDebt: (amount: number) => void;
}

export const VaultModal: React.FC<VaultModalProps> = ({
  open,
  profile,
  onClose,
  onDepositToVault,
  onWithdrawFromVault,
  onRepayDebt,
}) => {
  if (!open) return null;

  const totalWealth = profile.chips + profile.vaultChips;
  const effectiveDebt =
    profile.totalDebt > 0
      ? profile.totalDebt
      : profile.debtCount * DEFAULT_INITIAL_CHIPS;
  const capPercent = Math.min(100, Math.round((profile.chips / MAX_TABLE_CHIPS) * 100));
  const roomToCap = Math.max(0, MAX_TABLE_CHIPS - profile.chips);

  // Build SVG polyline points for wealth history
  const points =
    profile.history.length >= 2
      ? profile.history
      : [
          {
            timestamp: Date.now() - 1000,
            totalWealth: profile.initialChips,
            chips: profile.initialChips,
            vaultChips: 0,
            source: 'init' as const,
            delta: 0,
          },
          {
            timestamp: Date.now(),
            totalWealth,
            chips: profile.chips,
            vaultChips: profile.vaultChips,
            source: 'vault' as const,
            delta: totalWealth - profile.initialChips,
          },
        ];

  const values = points.map((p) => p.totalWealth);
  const minVal = Math.min(...values, 0);
  const maxVal = Math.max(...values, MAX_TABLE_CHIPS);
  const span = Math.max(1000, maxVal - minVal);
  const svgW = 320;
  const svgH = 96;

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1 ? svgW / 2 : (idx / (points.length - 1)) * (svgW - 16) + 8;
    const y = svgH - 12 - ((p.totalWealth - minVal) / span) * (svgH - 24);
    return { x, y };
  });

  const linePath = coords.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');
  const areaPath = `8,${svgH - 8} ${linePath} ${(svgW - 8).toFixed(1)},${svgH - 8}`;
  const netProfit = totalWealth - profile.initialChips;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-3">
      <div className="w-full max-w-md rounded-2xl bg-[#0a122a] border border-amber-400/40 p-4 shadow-[0_20px_60px_rgba(0,0,0,0.85)] animate-speech-pop max-h-[88vh] overflow-y-auto no-scrollbar flex flex-col gap-3">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center">
              <Landmark className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">VIP金庫 ＆ 収支グラフ</h3>
              <p className="text-[10px] text-amber-300/90 font-bold">
                AUTO VAULT：20,000超過分を自動預入
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Rule Banner */}
        <div className="rounded-xl bg-cyan-950/45 border border-cyan-400/30 px-3 py-2 flex items-start gap-2 text-[11px] text-cyan-100">
          <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
          <span>
            ポーカー等の公平性を保つため、手持ちチップが{' '}
            <strong className="text-amber-300">{MAX_TABLE_CHIPS.toLocaleString()}</strong>{' '}
            を超えた分は自動でVIP金庫へ退避されます。破産時も金庫があれば借金なしで補充できます！
          </span>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-[#060a18] border border-slate-800 p-3">
            <span className="text-[10px] text-slate-400 font-bold block">
              手持ち（上限 {MAX_TABLE_CHIPS.toLocaleString()}）
            </span>
            <p className="text-lg font-black tabular-nums text-cyan-300 mt-0.5 flex items-center gap-1">
              <Coins className="w-4 h-4 text-cyan-400" />
              {profile.chips.toLocaleString()}
            </p>
            <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-amber-400 transition-all"
                style={{ width: `${capPercent}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl bg-[#141024] border border-amber-400/35 p-3">
            <span className="text-[10px] text-amber-300/80 font-bold block">
              VIP金庫（安全貯金）
            </span>
            <p className="text-lg font-black tabular-nums text-amber-300 mt-0.5 flex items-center gap-1">
              <Landmark className="w-4 h-4 text-amber-400" />
              {profile.vaultChips.toLocaleString()}
            </p>
            <p className="text-[10px] text-slate-400 mt-1 tabular-nums">
              総資産: <strong className="text-white">{totalWealth.toLocaleString()}</strong>
            </p>
          </div>
        </div>

        {/* Manual Deposit / Withdraw Controls */}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-[#070c1e] border border-slate-800 p-2.5 flex flex-col gap-1.5">
            <p className="text-[10px] font-black text-amber-300 flex items-center gap-1">
              <ArrowDownToLine className="w-3.5 h-3.5" />
              金庫へ預ける
            </p>
            <div className="grid grid-cols-2 gap-1">
              {[1000, 5000].map((amt) => (
                <button
                  key={amt}
                  disabled={profile.chips < amt}
                  onClick={() => {
                    sound.playChip();
                    onDepositToVault(amt);
                  }}
                  className="py-1.5 rounded-lg bg-amber-500/15 disabled:opacity-35 border border-amber-400/40 text-[10px] font-black text-amber-200 active:scale-95 transition"
                >
                  -{amt / 1000}K
                </button>
              ))}
            </div>
            <button
              disabled={profile.chips <= 0}
              onClick={() => {
                sound.playChip();
                onDepositToVault(profile.chips);
              }}
              className="py-1.5 rounded-lg bg-slate-800 disabled:opacity-35 border border-slate-700 text-[10px] font-bold text-slate-200 active:scale-95 transition"
            >
              手持ち全額を預ける
            </button>
          </div>

          <div className="rounded-xl bg-[#070c1e] border border-slate-800 p-2.5 flex flex-col gap-1.5">
            <p className="text-[10px] font-black text-cyan-300 flex items-center gap-1">
              <ArrowUpFromLine className="w-3.5 h-3.5" />
              金庫から引き出す
            </p>
            <div className="grid grid-cols-2 gap-1">
              {[1000, 5000].map((amt) => (
                <button
                  key={amt}
                  disabled={profile.vaultChips <= 0 || roomToCap <= 0}
                  onClick={() => {
                    sound.playChip();
                    onWithdrawFromVault(Math.min(amt, profile.vaultChips, roomToCap));
                  }}
                  className="py-1.5 rounded-lg bg-cyan-500/15 disabled:opacity-35 border border-cyan-400/40 text-[10px] font-black text-cyan-200 active:scale-95 transition"
                >
                  +{amt / 1000}K
                </button>
              ))}
            </div>
            <button
              disabled={profile.vaultChips <= 0 || roomToCap <= 0}
              onClick={() => {
                sound.playChip();
                onWithdrawFromVault(Math.min(profile.vaultChips, roomToCap));
              }}
              className="py-1.5 rounded-lg bg-cyan-500/20 disabled:opacity-35 border border-cyan-400/40 text-[10px] font-black text-cyan-200 active:scale-95 transition"
            >
              上限2万まで補充
            </button>
          </div>
        </div>

        {/* Debt Repayment Section (shown whenever player has debt) */}
        {effectiveDebt > 0 && (
          <div className="rounded-xl bg-rose-950/50 border border-rose-500/45 p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-rose-200 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-rose-400" />
                借金返済（金庫優先で充当）
              </span>
              <span className="text-xs font-black tabular-nums text-rose-300">
                残高 {effectiveDebt.toLocaleString()} (×{profile.debtCount})
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[1000, 5000, 10000].map((amt) => (
                <button
                  key={amt}
                  disabled={totalWealth <= 0}
                  onClick={() => {
                    sound.playChip();
                    onRepayDebt(amt);
                  }}
                  className="py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 disabled:opacity-35 border border-rose-400/50 text-[10px] font-black text-rose-100 active:scale-95 transition"
                >
                  -{amt / 1000}K返済
                </button>
              ))}
              <button
                disabled={totalWealth < effectiveDebt}
                onClick={() => {
                  sound.playWin();
                  onRepayDebt(effectiveDebt);
                }}
                className="py-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-cyan-500 disabled:opacity-35 text-[10px] font-black text-slate-950 active:scale-95 transition"
              >
                一括完済
              </button>
            </div>
            <p className="text-[9px] text-rose-200/80">
              ※完済すると赤い「借金ラベル」が消滅し、無借金プレイヤーへ復帰します！
            </p>
          </div>
        )}

        {/* Wealth History Neon Chart */}
        <div className="rounded-xl bg-[#060a18] border border-slate-800 p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-black text-slate-200 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-cyan-400" />
              総資産推移グラフ（手持ち＋金庫）
            </span>
            <span
              className={`text-[11px] font-black tabular-nums ${
                netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {netProfit >= 0 ? '+' : ''}
              {netProfit.toLocaleString()}
            </span>
          </div>

          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-24 overflow-visible"
            role="img"
            aria-label="総資産推移グラフ"
          >
            <defs>
              <linearGradient id="wealthArea" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            <line
              x1="8"
              y1={svgH - 8}
              x2={svgW - 8}
              y2={svgH - 8}
              stroke="rgba(148,163,184,0.2)"
              strokeWidth="1"
            />
            <polygon points={areaPath} fill="url(#wealthArea)" />
            <polyline
              fill="none"
              stroke="#22d3ee"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={linePath}
            />
            {coords.length > 0 && (
              <circle
                cx={coords[coords.length - 1].x}
                cy={coords[coords.length - 1].y}
                r="4"
                fill="#fbbf24"
                stroke="#ffffff"
                strokeWidth="1.5"
              />
            )}
          </svg>

          <div className="flex items-center justify-between text-[9px] text-slate-500 mt-1 tabular-nums">
            <span>最小 {minVal.toLocaleString()}</span>
            <span>履歴 {profile.history.length} ポイント</span>
            <span>最大 {maxVal.toLocaleString()}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
