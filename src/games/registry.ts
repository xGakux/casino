import type { GameId, GameModuleDefinition } from '../types/lounge';

export const GAME_REGISTRY: Record<GameId, GameModuleDefinition> = {
  poker: {
    id: 'poker',
    titleJa: 'テキサスホールデム',
    titleEn: "TEXAS HOLD'EM",
    subtitle: '無限CPU・5人格AI・サイドポット・ブラインド自動上昇対応',
    badge: 'PLAYABLE MVP',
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
    subtitle: '革命・8切り・都落ち対応予定。共通チップ残高をそのまま持ち込み可能',
    badge: 'COMING SOON',
    status: 'coming_soon',
    minPlayers: 3,
    supportsUnlimitedCpu: true,
    sharedBankrollReady: true,
    accentGradient: 'from-amber-400 via-orange-500 to-rose-500',
  },
};

export const GAME_LIST: GameModuleDefinition[] = [
  GAME_REGISTRY.poker,
  GAME_REGISTRY.daifugo,
];
