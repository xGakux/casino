import React from 'react';
import { Layers, Shuffle, UserMinus, UserPlus, Users, X } from 'lucide-react';
import { PERSONALITIES, PERSONALITY_LIST } from '../../games/poker/cpuProfiles';
import { calculateRequiredDeckCount } from '../../games/poker/deck';
import type { PersonalityType } from '../../types/poker';

interface AddCpuModalProps {
  open: boolean;
  currentSeatCount: number;
  currentDeckCount: number;
  onClose: () => void;
  onAddCpu: (personality?: PersonalityType, count?: number) => void;
  onRemoveCpu: (count?: number) => void;
}

export const AddCpuModal: React.FC<AddCpuModalProps> = ({
  open,
  currentSeatCount,
  currentDeckCount,
  onClose,
  onAddCpu,
  onRemoveCpu,
}) => {
  if (!open) return null;

  const nextDeckForPlus5 = calculateRequiredDeckCount(currentSeatCount + 5);
  const canRemove = currentSeatCount > 2;
  const maxRemovable = Math.max(0, currentSeatCount - 2);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-3">
      <div className="w-full max-w-md rounded-2xl bg-[#0b132b] border border-cyan-400/40 p-4 shadow-[0_20px_60px_rgba(0,0,0,0.85)] animate-speech-pop">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-cyan-400" />
            <div>
              <h3 className="text-sm font-black text-white">CPU 人数管理（追加 / 減少）</h3>
              <p className="text-[11px] text-slate-400">
                現在の着席: {currentSeatCount}名（最小2名） ／ 使用デッキ: {currentDeckCount}セット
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

        {/* Multi-deck info banner */}
        <div className="mb-3 rounded-xl bg-cyan-950/40 border border-cyan-500/25 px-3 py-2 flex items-center gap-2 text-[11px] text-cyan-200">
          <Layers className="w-4 h-4 text-cyan-400 shrink-0" />
          <span>
            23人以上で自動で2デッキ（104枚）〜へ拡張、22人以下へ減らすと1デッキに戻ります。
          </span>
        </div>

        {/* Quick Add & Remove Buttons */}
        <div className="grid grid-cols-2 gap-2 mb-2">
          <button
            onClick={() => {
              onAddCpu(undefined, 1);
            }}
            className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-black text-xs flex items-center justify-center gap-1.5 active:scale-95 transition"
          >
            <Shuffle className="w-3.5 h-3.5" />
            ランダム +1人
          </button>
          <button
            onClick={() => {
              onAddCpu(undefined, 5);
            }}
            className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-fuchsia-600 to-indigo-600 text-white font-black text-xs flex items-center justify-center gap-1.5 active:scale-95 transition"
          >
            <Users className="w-3.5 h-3.5" />
            一気に +5人 {nextDeckForPlus5 > currentDeckCount ? `(${nextDeckForPlus5}デック)` : ''}
          </button>
        </div>

        {/* Reduce CPU Controls */}
        <div className="grid grid-cols-2 gap-2 mb-3">
          <button
            disabled={!canRemove}
            onClick={() => onRemoveCpu(1)}
            className="py-2 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-35 border border-rose-400/45 text-rose-200 font-black text-xs flex items-center justify-center gap-1.5 active:scale-95 transition"
          >
            <UserMinus className="w-3.5 h-3.5" />
            CPU -1人
          </button>
          <button
            disabled={maxRemovable < 2}
            onClick={() => onRemoveCpu(Math.min(5, maxRemovable))}
            className="py-2 px-3 rounded-xl bg-slate-800/90 hover:bg-slate-700 disabled:opacity-35 border border-slate-600 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition"
          >
            <UserMinus className="w-3.5 h-3.5" />
            一気に -{Math.min(5, Math.max(1, maxRemovable))}人
          </button>
        </div>

        {/* Specific Personality Selection */}
        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">
          人格を指定して追加
        </p>
        <div className="flex flex-col gap-1.5 max-h-[36vh] overflow-y-auto no-scrollbar">
          {PERSONALITY_LIST.map((type) => {
            const meta = PERSONALITIES[type];
            return (
              <button
                key={type}
                onClick={() => {
                  onAddCpu(type, 1);
                  onClose();
                }}
                className="w-full text-left rounded-xl bg-[#070c1e] hover:bg-[#111c40] border border-slate-800 hover:border-cyan-400/40 px-3 py-2 transition active:scale-[0.99] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-white">{meta.labelJa}</span>
                    <span
                      className={`text-[9px] font-black px-1.5 py-0.5 rounded border ${meta.badgeClass}`}
                    >
                      {meta.tagEn}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">{meta.descriptionJa}</p>
                </div>
                <span className="shrink-0 text-xs font-black text-cyan-300">+ 追加</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
