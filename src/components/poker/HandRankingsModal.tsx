import React from 'react';
import { HelpCircle, X } from 'lucide-react';

interface HandRankingsModalProps {
  open: boolean;
  onClose: () => void;
}

const HAND_RANKINGS = [
  {
    rank: 1,
    ja: 'ロイヤルフラッシュ',
    en: 'ROYAL FLUSH',
    example: 'A♠ K♠ Q♠ J♠ 10♠',
    desc: '同じマークの 10・J・Q・K・A（最強）',
    accent: 'from-amber-400 to-rose-500',
  },
  {
    rank: 2,
    ja: 'ストレートフラッシュ',
    en: 'STRAIGHT FLUSH',
    example: '9♥ 8♥ 7♥ 6♥ 5♥',
    desc: '同じマークで数字が5枚連続',
    accent: 'from-fuchsia-500 to-rose-500',
  },
  {
    rank: 3,
    ja: 'フォーカード',
    en: 'FOUR OF A KIND',
    example: 'K♠ K♥ K♦ K♣ 9♠',
    desc: '同じ数字が4枚',
    accent: 'from-violet-500 to-fuchsia-500',
  },
  {
    rank: 4,
    ja: 'フルハウス',
    en: 'FULL HOUSE',
    example: 'Q♠ Q♥ Q♦ 7♣ 7♠',
    desc: 'スリーカード＋ワンペア',
    accent: 'from-indigo-500 to-violet-500',
  },
  {
    rank: 5,
    ja: 'フラッシュ',
    en: 'FLUSH',
    example: 'A♦ J♦ 8♦ 5♦ 2♦',
    desc: '同じマークが5枚（数字バラバラ）',
    accent: 'from-cyan-500 to-blue-500',
  },
  {
    rank: 6,
    ja: 'ストレート',
    en: 'STRAIGHT',
    example: '10♠ 9♦ 8♣ 7♥ 6♠',
    desc: 'マーク問わず数字が5枚連続',
    accent: 'from-teal-500 to-cyan-500',
  },
  {
    rank: 7,
    ja: 'スリーカード',
    en: 'THREE OF A KIND',
    example: 'J♠ J♥ J♦ A♣ 4♠',
    desc: '同じ数字が3枚',
    accent: 'from-emerald-500 to-teal-500',
  },
  {
    rank: 8,
    ja: 'ツーペア',
    en: 'TWO PAIR',
    example: '10♠ 10♥ 6♦ 6♣ A♠',
    desc: '同じ数字のペアが2組',
    accent: 'from-sky-500 to-indigo-500',
  },
  {
    rank: 9,
    ja: 'ワンペア',
    en: 'ONE PAIR',
    example: 'A♠ A♥ K♦ 8♣ 3♠',
    desc: '同じ数字のペアが1組',
    accent: 'from-slate-500 to-sky-600',
  },
  {
    rank: 10,
    ja: 'ハイカード',
    en: 'HIGH CARD',
    example: 'A♠ Q♦ 9♣ 6♥ 2♠',
    desc: '役なし（一番強い数字で勝負）',
    accent: 'from-slate-600 to-slate-700',
  },
];

export const HandRankingsModal: React.FC<HandRankingsModalProps> = ({
  open,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-3">
      <div className="w-full max-w-md rounded-2xl bg-[#0a1128] border border-cyan-400/40 p-4 shadow-[0_20px_60px_rgba(0,0,0,0.85)] animate-speech-pop max-h-[82vh] flex flex-col">
        <div className="flex items-center justify-between mb-3 shrink-0">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-cyan-400" />
            <div>
              <h3 className="text-sm font-black text-white">ポーカー役一覧（強い順）</h3>
              <p className="text-[10px] text-slate-400">
                手札2枚＋場の5枚から最強の5枚で勝負します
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

        <div className="overflow-y-auto no-scrollbar flex flex-col gap-1.5 pr-0.5">
          {HAND_RANKINGS.map((item) => (
            <div
              key={item.rank}
              className="rounded-xl bg-[#060a18]/90 border border-slate-800/90 px-3 py-2 flex items-center justify-between gap-2"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`w-5 h-5 rounded-md bg-gradient-to-br ${item.accent} text-[10px] font-black text-white flex items-center justify-center shrink-0`}
                  >
                    {item.rank}
                  </span>
                  <span className="text-xs font-black text-white">{item.ja}</span>
                  <span className="text-[9px] text-slate-500 font-bold hidden sm:inline">
                    {item.en}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5 pl-6">{item.desc}</p>
              </div>
              <div className="shrink-0 px-2 py-1 rounded-lg bg-slate-900/95 border border-slate-700/70 font-mono text-[10px] font-bold text-cyan-200 tracking-tight">
                {item.example}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
