export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export interface Card {
  id: string;
  suit: Suit;
  rank: Rank;
  deckIndex: number;
}

export type HandCategory = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export interface EvaluatedHand {
  category: HandCategory;
  categoryNameJa: string;
  categoryNameEn: string;
  /** Comparable numeric score (larger is stronger). */
  score: number;
  tiebreakers: number[];
  bestFiveIds: string[];
  descriptionJa: string;
}

export type PersonalityType =
  | 'tight'
  | 'bluffer'
  | 'calling_station'
  | 'balanced'
  | 'chaos';

export interface PersonalityMeta {
  type: PersonalityType;
  labelJa: string;
  shortLabelJa: string;
  tagEn: string;
  descriptionJa: string;
  badgeClass: string;
  accentColor: string;
}

export type PokerStreet =
  | 'idle'
  | 'preflop'
  | 'flop'
  | 'turn'
  | 'river'
  | 'showdown';

export type PokerActionType = 'fold' | 'check' | 'call' | 'raise' | 'allin';

export type SeatStatus =
  | 'active'
  | 'folded'
  | 'allin'
  | 'busted'
  | 'sitting_out';

export interface PokerSeat {
  id: string;
  seatIndex: number;
  name: string;
  isHuman: boolean;
  isCpu: boolean;
  personality?: PersonalityType;
  avatar: string;
  accentColor: string;
  chips: number;
  currentBet: number;
  totalCommitted: number;
  holeCards: Card[];
  status: SeatStatus;
  hasActed: boolean;
  lastAction?: PokerActionType | 'sb' | 'bb';
  lastActionAmount?: number;
  speech?: string;
  speechId?: number;
  isThinking: boolean;
  debtCount: number;
  justJoined?: boolean;
  isWinner?: boolean;
  wonAmount?: number;
  evaluatedHand?: EvaluatedHand;
}

export interface SidePot {
  id: string;
  amount: number;
  eligibleSeatIds: string[];
}

export interface ShowdownWinner {
  seatId: string;
  seatName: string;
  amount: number;
  potIndex: number;
  handNameJa: string;
  bestFiveIds: string[];
}

export interface ActionLogEntry {
  id: string;
  text: string;
  tone: 'neutral' | 'action' | 'allin' | 'win' | 'bust' | 'system';
  timestamp: number;
}

export interface CutInEvent {
  id: string;
  type: 'allin' | 'cpu_bust' | 'blind_up' | 'victory' | 'cpu_join';
  title: string;
  subtitle: string;
  accent: string;
  avatar?: string;
  seatId?: string;
}

export interface ChipFlyEvent {
  id: string;
  fromSeatId: string | 'pot';
  toSeatId: string | 'pot';
  amount: number;
}

export interface BlindConfig {
  level: number;
  sb: number;
  bb: number;
  handsPerLevel: number;
}

export interface PokerGameState {
  handNumber: number;
  street: PokerStreet;
  seats: PokerSeat[];
  communityCards: Card[];
  deck: Card[];
  deckCount: number;
  dealerSeatIndex: number;
  sbSeatIndex: number;
  bbSeatIndex: number;
  activeSeatIndex: number | null;
  currentBet: number;
  minRaise: number;
  pot: number;
  sidePots: SidePot[];
  blind: BlindConfig;
  winners: ShowdownWinner[];
  bustedCpuNames: string[];
  pendingReplacementSeats: number[];
  logs: ActionLogEntry[];
  lastCutIn: CutInEvent | null;
  chipFlyQueue: ChipFlyEvent[];
  humanSpectating: boolean;
  humanBusted: boolean;
  /** Number of unique CPUs generated so far for unique naming/IDs. */
  cpuCounter: number;
}

export interface PlayerActionPayload {
  seatId: string;
  type: PokerActionType;
  /** For 'raise', target total bet for the current street. */
  raiseTo?: number;
}
