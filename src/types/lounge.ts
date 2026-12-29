export type GameId = 'poker' | 'daifugo' | 'blackjack' | 'baccarat';

export interface PlayerProfile {
  id: string;
  name: string;
  chips: number;
  initialChips: number;
  debtCount: number;
  totalDebt: number;
  handsPlayed: number;
  handsWon: number;
  biggestPot: number;
}

export interface RoomConfig {
  initialStack: number;
  startingSmallBlind: number;
  startingBigBlind: number;
  handsPerBlindLevel: number;
}

export interface RoomMember {
  id: string;
  name: string;
  chips: number;
  isHost: boolean;
  isCpu: boolean;
  debtCount: number;
  status: 'active' | 'spectating' | 'busted';
}

export interface RoomState {
  roomId: string;
  hostId: string;
  activeGame: GameId;
  config: RoomConfig;
  members: RoomMember[];
  updatedAt: number;
  revision: number;
}

export type RealtimeProviderKind = 'local' | 'websocket' | 'supabase' | 'firebase';

export interface GameModuleDefinition {
  id: GameId;
  titleJa: string;
  titleEn: string;
  subtitle: string;
  badge: string;
  status: 'available' | 'coming_soon';
  minPlayers: number;
  supportsUnlimitedCpu: boolean;
  sharedBankrollReady: boolean;
  accentGradient: string;
}
