import React from 'react';
import { Coins, Layers, Sparkles, Swords } from 'lucide-react';

interface DaifugoPreviewProps {
  chips: number;
  onSwitchToPoker: () => void;
}

export const DaifugoPreview: React.FC<DaifugoPreviewProps> = ({
  chips,
  onSwitchToPoker,
}) => {
  return (
    <div className="rounded-2xl bg-gradient-to-b from-[#1e1530] to-[#0b0d1f] border border-amber-400/30 p-4 flex flex-col gap-3.5 shadow-[0_16px_40px_rgba(0,0,0,0.55)]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1 text-[10px] font-black tracking-wider text-amber-300 bg-amber-500/15 border border-amber-400/30 px-2 py-0.5 rounded-full mb-1.5">
            <Sparkles className="w-3 h-3" />
            PHASE 2 / COMING SOON
          </span>
          <h2 className="text-lg font-black text-white">大富豪（MILLIONAIRE）</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            革命・8切り・縛り・都落ちを実装予定。現在のラウンジ共通チップ残高をそのまま賭けて遊べます。
          </p>
        </div>
        <Swords className="w-7 h-7 text-amber-400 shrink-0" />
      </div>

      <div className="rounded-xl bg-[#070a18]/90 border border-amber-500/20 p-3 flex items-center justify-between">
        <div>
          <p className="text-[10px] text-slate-400 font-bold">引き継ぎ待機中の共通チップ</p>
          <p className="text-base font-black text-amber-300 tabular-nums flex items-center gap-1 mt-0.5">
            <Coins className="w-4 h-4" />
            {chips.toLocaleString()} CHIPS
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-bold text-emerald-300">
          残高連携 READY
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300">
        <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-2.5 flex items-center gap-2">
          <Layers className="w-4 h-4 text-amber-400 shrink-0" />
          <span>複数デッキ自動拡張対応</span>
        </div>
        <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-2.5 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-fuchsia-400 shrink-0" />
          <span>5人格CPUをそのまま流用</span>
        </div>
      </div>

      <button
        onClick={onSwitchToPoker}
        className="w-full py-3 rounded-xl bg-slate-800/90 hover:bg-slate-700/90 border border-cyan-400/30 text-xs font-bold text-cyan-200 transition"
      >
        まずはテキサスホールデムでチップを増やす →
      </button>
    </div>
  );
};
