import React from 'react';
import { Eye, RotateCcw, ShieldAlert, Skull } from 'lucide-react';
import { DEFAULT_INITIAL_CHIPS } from '../../store/storage';

interface PlayerBustModalProps {
  open: boolean;
  debtCount: number;
  onSpectate: () => void;
  onRestartWithDebt: () => void;
}

export const PlayerBustModal: React.FC<PlayerBustModalProps> = ({
  open,
  debtCount,
  onSpectate,
  onRestartWithDebt,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/82 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-3xl bg-gradient-to-b from-[#230b1b] via-[#110a1e] to-[#070a18] border border-rose-500/60 p-6 text-center shadow-[0_0_60px_rgba(244,63,94,0.4)] animate-bust-shake">
        <div className="w-16 h-16 mx-auto mb-3 rounded-2xl bg-rose-500/20 border border-rose-400/50 flex items-center justify-center">
          <Skull className="w-9 h-9 text-rose-400" />
        </div>

        <p className="text-[11px] font-black tracking-[0.25em] text-rose-400 uppercase">
          GAME OVER
        </p>
        <h2 className="text-2xl font-black text-white mt-1">BUSTED !!</h2>
        <p className="text-xs text-slate-300 mt-2 leading-relaxed">
          手持ちチップが 0 になりました。
          <br />
          観戦モードでテーブルを見続けるか、借金ラベル付きで再起できます。
        </p>

        <div className="mt-4 rounded-xl bg-rose-950/60 border border-rose-500/35 px-3 py-2 text-[11px] text-rose-200 flex items-center justify-center gap-1.5">
          <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
          <span>
            再起するとプロフィールに「借金ラベル ×{debtCount + 1}」が刻まれます
          </span>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            onClick={onRestartWithDebt}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 text-white font-black text-sm tracking-wider shadow-[0_0_24px_rgba(244,63,94,0.45)] active:scale-[0.98] transition flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            借金リスタート (+{DEFAULT_INITIAL_CHIPS.toLocaleString()})
          </button>

          <button
            onClick={onSpectate}
            className="w-full py-3 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-600/70 text-slate-200 font-bold text-xs flex items-center justify-center gap-2 active:scale-[0.98] transition"
          >
            <Eye className="w-4 h-4 text-cyan-400" />
            観戦モードで見続ける
          </button>
        </div>
      </div>
    </div>
  );
};
