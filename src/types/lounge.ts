export type GameId =
  | 'poker'
  | 'daifugo'
  | 'blackjack'
  | 'baccarat'
  | 'roulette'
  | 'dice';

export const MAX_TABLE_CHIPS = 20000;

export interface BalanceHistoryPoint {
  timestamp: number;
  totalWealth: number;
  chips: number;
  vaultChips: number;
  source: GameId | 'vault' | 'rebuy' | 'init';
  delta: number;
}

export interface PlayerProfile {
  id: string;
  name: string;
  /** Active chips currently carried to tables (auto-capped at MAX_TABLE_CHIPS = 20,000). */
  chips: number;
  /** Safe chips stored in VIP Vault (overflow above 20,000 is auto-deposited here). */
  vaultChips: number;
  initialChips: number;
  debtCount: number;
  totalDebt: number;
  handsPlayed: number;
  handsWon: number;
  biggestPot: number;
  /** Registered cloud/local account username (when linked with 4-digit PIN). */
  linkedUsername?: string;
  pinHash?: string;
  cloudSyncedAt?: number;
  history: BalanceHistoryPoint[];
}

export interface CloudAccountRecord {
  username: string;
  pinHash: string;
  chips: number;
  vaultChips: number;
  totalWealth: number;
  debtCount: number;
  totalDebt: number;
  handsPlayed: number;
  handsWon: number;
  biggestPot: number;
  history: BalanceHistoryPoint[];
  updatedAt: number;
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
