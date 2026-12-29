import type { GameId, GameModuleDefinition } from '../types/lounge';

export const GAME_REGISTRY: Record<GameId, GameModuleDefinition> = {
  poker: {
    id: 'poker',
    titleJa: 'テキサスホールデム',
    titleEn: "TEXAS HOLD'EM",
    subtitle: '無限CPU・5人格AI・ALL-IN勝率表示・サイドポット・ブラインド自動上昇',
    badge: 'LIVE',
    status: 'available',
    minPlayers: 2,
    supportsUnlimitedCpu: true,
    sharedBankrollReady: true,
    accentGradient: 'from-cyan-500 via-blue-500 to-fuchsia-500',
  },
  daifugo: {
    id: 'daifugo',
    titleJa: '大富豪',
    titleEn: 'DAIFUGO / MILLIONAIRE',
    subtitle: '革命・8切り・ジョーカー・無限CPU＆複数デッキ対応。順位配当で共通チップ獲得',
    badge: 'NEW',
    status: 'available',
    minPlayers: 3,
    supportsUnlimitedCpu: true,
    sharedBankrollReady: true,
    accentGradient: 'from-amber-400 via-orange-500 to-rose-500',
  },
  blackjack: {
    id: 'blackjack',
    titleJa: 'ブラックジャック',
    titleEn: 'BLACKJACK 21',
    subtitle: '6デック本格シュー・HIT / STAND / DOUBLE / SPLIT対応・BJ 2.5倍配当',
    badge: 'NEW',
    status: 'available',
    minPlayers: 1,
    supportsUnlimitedCpu: false,
    sharedBankrollReady: true,
    accentGradient: 'from-emerald-400 via-teal-500 to-cyan-500',
  },
  baccarat: {
    id: 'baccarat',
    titleJa: 'バカラ',
    titleEn: 'ROYAL BACCARAT',
    subtitle: 'PLAYER / BANKER / TIE・3枚目公式ルール＆大路（ロードマップ）履歴付き',
    badge: 'NEW',
    status: 'available',
    minPlayers: 1,
    supportsUnlimitedCpu: false,
    sharedBankrollReady: true,
    accentGradient: 'from-fuchsia-500 via-purple-500 to-indigo-500',
  },
};

export const GAME_LIST: GameModuleDefinition[] = [
  GAME_REGISTRY.poker,
  GAME_REGISTRY.daifugo,
  GAME_REGISTRY.blackjack,
  GAME_REGISTRY.baccarat,
];
