import { describe, expect, it } from 'vitest';
import type { Card } from '../../types/poker';
import {
  baccaratHandScore,
  createInitialBaccaratState,
  playBaccaratRound,
} from '../baccarat/engine';
import {
  createInitialBlackjackState,
  dealBlackjackRound,
  evaluateBlackjackTotal,
  standBlackjack,
} from '../blackjack/engine';
import {
  addDaifugoCpu,
  calculateDaifugoDeckCount,
  createInitialDaifugoState,
  type DaifugoCard,
  startDaifugoRound,
  validateDaifugoSelection,
} from '../daifugo/engine';
import { calculateRunoutEquities } from '../poker/equity';
import { createShuffledDeck } from '../poker/deck';
import { applyAutoVaultCap, MAX_TABLE_CHIPS } from '../../store/storage';
import type { PokerSeat } from '../../types/poker';

describe('Daifugo engine', () => {
  it('supports revolution, 8-cut, joker wildcard, and multi-deck scaling', () => {
    expect(calculateDaifugoDeckCount(4)).toBe(1);
    expect(calculateDaifugoDeckCount(8)).toBe(2);

    const fourFives: DaifugoCard[] = [
      { id: '1', suit: 'spades', rank: 5, isJoker: false, deckIndex: 0 },
      { id: '2', suit: 'hearts', rank: 5, isJoker: false, deckIndex: 0 },
      { id: '3', suit: 'diamonds', rank: 5, isJoker: false, deckIndex: 0 },
      { id: '4', suit: 'joker', rank: 16, isJoker: true, deckIndex: 0 },
    ];
    const check = validateDaifugoSelection(fourFives, null, false);
    expect(check.valid).toBe(true);
    expect(check.triggersRevolution).toBe(true);

    const eightCard: DaifugoCard[] = [
      { id: '8s', suit: 'spades', rank: 8, isJoker: false, deckIndex: 0 },
    ];
    const eightCheck = validateDaifugoSelection(eightCard, null, false);
    expect(eightCheck.valid).toBe(true);
    expect(eightCheck.isEightCut).toBe(true);

    let state = createInitialDaifugoState({
      humanId: 'p1',
      humanName: 'HERO',
      humanChips: 10000,
    });
    state = addDaifugoCpu(state, 5);
    expect(state.players).toHaveLength(9);
    expect(state.deckCount).toBe(2);
    state = startDaifugoRound(state, 500);
    expect(state.phase).toBe('playing');
    expect(state.pot).toBe(9 * 500);
  });
});

describe('Blackjack engine', () => {
  it('evaluates soft aces accurately and settles full round', () => {
    const soft18: Card[] = [
      { id: 'a1', suit: 'spades', rank: 14, deckIndex: 0 },
      { id: 'c7', suit: 'hearts', rank: 7, deckIndex: 0 },
    ];
    expect(evaluateBlackjackTotal(soft18)).toEqual({ total: 18, isSoft: true });

    const hard15: Card[] = [
      { id: 'a1', suit: 'spades', rank: 14, deckIndex: 0 },
      { id: 'c9', suit: 'hearts', rank: 9, deckIndex: 0 },
      { id: 'c5', suit: 'clubs', rank: 5, deckIndex: 0 },
    ];
    expect(evaluateBlackjackTotal(hard15)).toEqual({ total: 15, isSoft: false });

    let bj = createInitialBlackjackState(10000);
    bj = dealBlackjackRound(bj, 1000);
    if (bj.phase === 'player_turn') {
      bj = standBlackjack(bj);
    }
    expect(bj.phase).toBe('settled');
    expect(bj.chips).toBeGreaterThanOrEqual(9000);
  });
});

describe('Baccarat engine', () => {
  it('computes modulo-10 hand scores and settles rounds cleanly', () => {
    const nine: Card[] = [
      { id: '1', suit: 'spades', rank: 13, deckIndex: 0 },
      { id: '2', suit: 'hearts', rank: 9, deckIndex: 0 },
    ];
    expect(baccaratHandScore(nine)).toBe(9);

    let state = createInitialBaccaratState(10000);
    state = { ...state, bets: { player: 1000, banker: 0, tie: 0 } };
    state = playBaccaratRound(state);
    expect(state.roundNumber).toBe(1);
    expect(state.winner).not.toBeNull();
    expect(state.history).toHaveLength(1);
    expect(state.playerCards.length).toBeGreaterThanOrEqual(2);
    expect(state.bankerCards.length).toBeGreaterThanOrEqual(2);
  });
});

describe('Poker ALL-IN equity calculator', () => {
  it('gives pocket Aces high preflop equity over 72o', () => {
    const deck = createShuffledDeck(1).filter(
      (c) => !['d0-spades-14', 'd0-hearts-14', 'd0-clubs-7', 'd0-diamonds-2'].includes(c.id)
    );
    const seatA: PokerSeat = {
      id: 'A',
      seatIndex: 0,
      name: 'A',
      isHuman: true,
      isCpu: false,
      avatar: '♠',
      accentColor: '#fff',
      chips: 0,
      currentBet: 0,
      totalCommitted: 1000,
      holeCards: [
        { id: 'd0-spades-14', suit: 'spades', rank: 14, deckIndex: 0 },
        { id: 'd0-hearts-14', suit: 'hearts', rank: 14, deckIndex: 0 },
      ],
      status: 'allin',
      hasActed: true,
      isThinking: false,
      debtCount: 0,
    };
    const seatB: PokerSeat = {
      ...seatA,
      id: 'B',
      seatIndex: 1,
      name: 'B',
      holeCards: [
        { id: 'd0-clubs-7', suit: 'clubs', rank: 7, deckIndex: 0 },
        { id: 'd0-diamonds-2', suit: 'diamonds', rank: 2, deckIndex: 0 },
      ],
    };

    const eq = calculateRunoutEquities([seatA, seatB], [], deck, 250);
    expect(eq.A).toBeGreaterThan(70);
    expect(eq.B).toBeLessThan(30);
  });
});

describe('20,000 Auto-Vault cap', () => {
  it('automatically sweeps chips above 20,000 into the VIP Vault', () => {
    expect(MAX_TABLE_CHIPS).toBe(20000);
    expect(applyAutoVaultCap(18500, 3000)).toEqual({
      chips: 18500,
      vaultChips: 3000,
      autoDeposited: 0,
    });
    expect(applyAutoVaultCap(27400, 5000)).toEqual({
      chips: 20000,
      vaultChips: 12400,
      autoDeposited: 7400,
    });
  });
});
