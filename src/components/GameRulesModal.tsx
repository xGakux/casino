import React from 'react';
import { BookOpen, Check, Sliders, Sparkles, X } from 'lucide-react';
import {
  DAIFUGO_RULE_META,
  type DaifugoRulesConfig,
  DEFAULT_DAIFUGO_RULES,
} from '../games/daifugo/engine';
import type { GameId } from '../types/lounge';

interface GameRulesModalProps {
  open: boolean;
  gameId: GameId;
  onClose: () => void;
  /** Provided when viewing/customizing Daifugo rules */
  daifugoRules?: DaifugoRulesConfig;
  onChangeDaifugoRules?: (next: DaifugoRulesConfig) => void;
}

const STATIC_RULES: Record<
  Exclude<GameId, 'daifugo'>,
  {
    title: string;
    subtitle: string;
    sections: { heading: string; bullets: string[] }[];
  }
> = {
  poker: {
    title: 'テキサスホールデム ルール',
    subtitle: '手札2枚＋場の5枚から最強の5枚を作る心理戦ポーカー',
    sections: [
      {
        heading: '進行の流れ',
        bullets: [
          'プリフロップ（手札2枚）→ フロップ（場3枚）→ ターン（4枚目）→ リバー（5枚目）→ ショーダウンの順に進行します。',
          '各ラウンドで FOLD（降りる）/ CHECK / CALL / RAISE / ALL-IN を選択します。',
          '指定ハンド数ごとにブラインド（SB/BB）が自動上昇します。',
        ],
      },
      {
        heading: '特別ルール＆公平性',
        bullets: [
          '23人以上で自動で2デッキ（104枚）〜へ拡張され、人数無制限でCPUを追加できます。',
          '複数のALL-INが発生するとメインポット＆サイドポットを正確に分けて精算します。',
          '手持ちが 20,000 チップを超えた分は自動でVIP金庫へ退避されるため、チップ格差のないフェアな勝負が楽しめます。',
        ],
      },
    ],
  },
  blackjack: {
    title: 'ブラックジャック 21 ルール',
    subtitle: '合計21を超えずにディーラーより強い手を作る王道カジノゲーム',
    sections: [
      {
        heading: 'カードの数え方と配当',
        bullets: [
          '2〜10は数字そのまま、J・Q・Kは「10」、Aは「1」または「11」の有利な方で自動計算されます。',
          '最初の2枚で21（ナチュラル・ブラックジャック）は 2.5倍配当！通常の勝利は 2倍、引き分け（PUSH）はベット返却。',
          'ディーラーは合計17以上になるまで必ず引き、17以上でスタンドします（6デッキシュー）。',
        ],
      },
      {
        heading: 'アクション解説',
        bullets: [
          'HIT：もう1枚カードを引く（21を超えるとBUSTで即負け）。',
          'STAND：今の合計でディーラーと勝負する。',
          'DOUBLE DOWN：ベットを2倍にして1枚だけ引き、即STAND。',
          'SPLIT：最初の2枚が同じ数値（例：8と8、10とK）なら2つのハンドに分割して勝負！',
        ],
      },
    ],
  },
  baccarat: {
    title: 'ロイヤルバカラ ルール',
    subtitle: 'PLAYER と BANKER どちらが「9」に近いかを予想するハイローラーゲーム',
    sections: [
      {
        heading: '点数計算と配当',
        bullets: [
          'Aは1点、2〜9はそのまま、10・J・Q・Kは0点。合計の「下一桁（0〜9）」が点数になります（例：7+8=15 → 5点）。',
          'PLAYER勝利：2.0倍 ／ BANKER勝利：1.95倍 ／ TIE（引き分け）：9.0倍（TIE時はP/Bベット返却）。',
          '複数のエリア（例：BANKER＋TIE保険）に同時ベットも可能です。',
        ],
      },
      {
        heading: '公式3枚目ルール＆大路（履歴）',
        bullets: [
          '最初の2枚でどちらかが8または9（ナチュラル）なら即決着。',
          'それ以外はPLAYERが0〜5点で3枚目をドロー、BANKERは公式バンカー表に従って自動で3枚目を引きます。',
          '画面上部の「大路（P=青・B=赤・T=緑）」で直近の連勝トレンドを確認できます。',
        ],
      },
    ],
  },
  roulette: {
    title: 'ネオンルーレット ルール',
    subtitle: 'ヨーロピアン0〜36の回転ホイールで当選番号を当てる王道カジノゲーム',
    sections: [
      {
        heading: '賭け方と配当',
        bullets: [
          '赤/黒・偶数/奇数・1-18/19-36：2倍配当（0が出た場合はハズレ）。',
          'ダズン（1〜12 / 13〜24 / 25〜36）：3倍配当。',
          '一点賭け（0 または 1〜36の好きな数字）：的中すると36倍のビッグ配当！',
        ],
      },
      {
        heading: '遊び方',
        bullets: [
          'チップ単位を選んで複数エリアへ同時に賭けられます。「1〜36 一点賭け」ボタンで数字盤面へ切り替え可能です。',
          '手持ちが 20,000 チップを超えた分は自動でVIP金庫へ安全退避されます。',
        ],
      },
    ],
  },
  dice: {
    title: 'チンチロリン（＆ 大小）ルール',
    subtitle: 'どんぶりにサイコロ3つを投げて親（ディーラー）と役を競う伝統勝負！',
    sections: [
      {
        heading: 'チンチロリンの役と倍率（強い順）',
        bullets: [
          '🔥 ピンゾロ（1-1-1）：最強役！ 5倍付け！',
          '⚡ アラシ（2〜6のゾロ目）：3倍付け！（数字が大きいほど強い）',
          '✨ シゴロ（4-5-6）：2倍付け！',
          '🎲 通常の目（2個同じ＋残り1個）：残り1個の数字が自分の「目」（6最強〜1最弱・1倍）',
          '💀 目なし：3回振っても役が出ない場合（1倍）。',
          '💦 ションベン：ごく稀（3%）にどんぶりから飛び出し即負け（右上ボタンでON/OFF可）。',
          '😱 ヒフミ（1-2-3）：最弱役！出した側が 2倍払い（倍付け）！',
        ],
      },
      {
        heading: '大小（シックボー）モード',
        bullets: [
          'テーブル右上の「大小へ」ボタンから、3ダイス大小(2倍)・全ゾロ目(31倍)・指定ゾロ目(181倍)のシックボーモードにも切り替えられます。',
        ],
      },
    ],
  },
};

export const GameRulesModal: React.FC<GameRulesModalProps> = ({
  open,
  gameId,
  onClose,
  daifugoRules,
  onChangeDaifugoRules,
}) => {
  if (!open) return null;

  const rules = daifugoRules ?? DEFAULT_DAIFUGO_RULES;

  const toggleRule = (key: keyof DaifugoRulesConfig) => {
    if (!onChangeDaifugoRules) return;
    const next = { ...rules, [key]: !rules[key] };
    // If jokers are turned off, spade3Return is automatically disabled
    if (key === 'jokers' && !next.jokers) {
      next.spade3Return = false;
    }
    if (key === 'spade3Return' && next.spade3Return) {
      next.jokers = true;
    }
    onChangeDaifugoRules(next);
  };

  const applyPreset = (preset: 'standard' | 'chaos' | 'classic') => {
    if (!onChangeDaifugoRules) return;
    if (preset === 'standard') {
      onChangeDaifugoRules({
        revolution: true,
        eightCut: true,
        jokers: true,
        spade3Return: true,
        stairs: true,
        elevenBack: false,
        suitBind: false,
        forbiddenFinish: true,
        miyakoOchi: true,
        cardExchange: true,
        sevenPass: false,
        tenDiscard: false,
      });
    } else if (preset === 'chaos') {
      onChangeDaifugoRules({ ...DEFAULT_DAIFUGO_RULES });
    } else {
      onChangeDaifugoRules({
        revolution: false,
        eightCut: false,
        jokers: true,
        spade3Return: false,
        stairs: false,
        elevenBack: false,
        suitBind: false,
        forbiddenFinish: false,
        miyakoOchi: false,
        cardExchange: false,
        sevenPass: false,
        tenDiscard: false,
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-3">
      <div className="w-full max-w-md rounded-2xl bg-[#0a122a] border border-cyan-400/40 p-4 shadow-[0_20px_60px_rgba(0,0,0,0.85)] animate-speech-pop max-h-[86vh] flex flex-col gap-3">
        {/* Header */}
        <div className="flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            {gameId === 'daifugo' ? (
              <Sliders className="w-5 h-5 text-amber-400" />
            ) : (
              <BookOpen className="w-5 h-5 text-cyan-400" />
            )}
            <div>
              <h3 className="text-sm font-black text-white">
                {gameId === 'daifugo'
                  ? '大富豪 ルール確認 ＆ カスタム設定'
                  : STATIC_RULES[gameId].title}
              </h3>
              <p className="text-[10px] text-slate-400">
                {gameId === 'daifugo'
                  ? '使うローカルルールを自由にON/OFFできます（次ラウンドから適用）'
                  : STATIC_RULES[gameId].subtitle}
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

        {/* Content */}
        <div className="overflow-y-auto no-scrollbar flex flex-col gap-2.5 pr-0.5">
          {gameId === 'daifugo' ? (
            <>
              {/* Base Daifugo rules */}
              <div className="rounded-xl bg-[#060a18] border border-slate-800 p-3 text-[11px] text-slate-300 space-y-1">
                <p className="text-xs font-black text-amber-300 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  基本ルール・チップ配当
                </p>
                <p>・カード強さ：3（最弱）＜ 4 … ＜ A ＜ 2 ＜ ジョーカー（最強）</p>
                <p>・同じ数字の複数枚出し（ペア・トリプル等）は場と同じ枚数で返します。</p>
                <p>・全員アンティをプールし、4人以上は1位(大富豪)65%・2位(富豪)35%獲得！</p>
              </div>

              {/* Quick Presets */}
              {onChangeDaifugoRules && (
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    onClick={() => applyPreset('classic')}
                    className="py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-200 active:scale-95 transition"
                  >
                    シンプル
                  </button>
                  <button
                    onClick={() => applyPreset('standard')}
                    className="py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-[10px] font-black text-amber-200 active:scale-95 transition"
                  >
                    定番ルール
                  </button>
                  <button
                    onClick={() => applyPreset('chaos')}
                    className="py-1.5 rounded-lg bg-fuchsia-500/20 hover:bg-fuchsia-500/30 border border-fuchsia-400/50 text-[10px] font-black text-fuchsia-200 active:scale-95 transition"
                  >
                    全12種ON
                  </button>
                </div>
              )}

              {/* Toggleable Local Rules */}
              <div className="flex flex-col gap-1.5">
                {DAIFUGO_RULE_META.map((item) => {
                  const enabled = rules[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      disabled={!onChangeDaifugoRules}
                      onClick={() => toggleRule(item.key)}
                      className={`w-full text-left rounded-xl p-2.5 border transition flex items-start justify-between gap-2.5 ${
                        enabled
                          ? 'bg-amber-500/12 border-amber-400/50'
                          : 'bg-[#060a18] border-slate-800 opacity-75'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-black text-white">
                            {item.labelJa}
                          </span>
                          <span
                            className={`text-[9px] font-black px-1.5 py-0.5 rounded ${
                              enabled
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {enabled ? 'ON' : 'OFF'}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">
                          {item.descJa}
                        </p>
                      </div>
                      <div
                        className={`w-6 h-6 rounded-lg shrink-0 mt-0.5 flex items-center justify-center border ${
                          enabled
                            ? 'bg-amber-400 border-amber-200 text-slate-950'
                            : 'bg-slate-900 border-slate-700 text-transparent'
                        }`}
                      >
                        <Check className="w-4 h-4 stroke-[3]" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            STATIC_RULES[gameId].sections.map((sec) => (
              <div
                key={sec.heading}
                className="rounded-xl bg-[#060a18] border border-slate-800 p-3 flex flex-col gap-1.5"
              >
                <h4 className="text-xs font-black text-cyan-300">{sec.heading}</h4>
                <ul className="space-y-1 text-[11px] text-slate-300 leading-relaxed">
                  {sec.bullets.map((b, i) => (
                    <li key={i}>・{b}</li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>

        <button
          onClick={onClose}
          className="shrink-0 w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-black text-xs active:scale-95 transition"
        >
          OK（閉じる）
        </button>
      </div>
    </div>
  );
};
