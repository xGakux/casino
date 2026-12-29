import type { Card, Rank, Suit } from '../../types/poker';

export const SUITS: readonly Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'] as const;
export const RANKS: readonly Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] as const;

const CARDS_PER_DECK = 52;
const COMMUNITY_AND_BURN_BUFFER = 8; // 5 community cards + 3 burn cards

/**
 * Computes how many 52-card decks are needed so unlimited CPUs never run out of cards.
 */
export function calculateRequiredDeckCount(activePlayerCount: number): number {
  const safePlayers = Math.max(2, activePlayerCount);
  const needed = safePlayers * 2 + COMMUNITY_AND_BURN_BUFFER;
  return Math.max(1, Math.ceil(needed / CARDS_PER_DECK));
}

function getRandomInt(maxExclusive: number): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0] % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

export function shuffleCards<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = getRandomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createShuffledDeck(deckCount: number): Card[] {
  const count = Math.max(1, deckCount);
  const cards: Card[] = [];
  for (let d = 0; d < count; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        cards.push({
          id: `d${d}-${suit}-${rank}`,
          suit,
          rank,
          deckIndex: d,
        });
      }
    }
  }
  return shuffleCards(cards);
}

export function rankToLabel(rank: Rank): string {
  switch (rank) {
    case 14:
      return 'A';
    case 13:
      return 'K';
    case 12:
      return 'Q';
    case 11:
      return 'J';
    default:
      return String(rank);
  }
}

export function suitToSymbol(suit: Suit): string {
  switch (suit) {
    case 'spades':
      return '♠';
    case 'hearts':
      return '♥';
    case 'diamonds':
      return '♦';
    case 'clubs':
      return '♣';
  }
}

export function isRedSuit(suit: Suit): boolean {
  return suit === 'hearts' || suit === 'diamonds';
}

export function formatCardShort(card: Card): string {
  return `${rankToLabel(card.rank)}${suitToSymbol(card.suit)}`;
}
