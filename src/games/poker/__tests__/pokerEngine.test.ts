import { describe, expect, it } from 'vitest';
import type { Card, PokerSeat, Rank, Suit } from '../../../types/poker';
import { calculateRequiredDeckCount, createShuffledDeck } from '../deck';
import {
  addCpuToTable,
  advanceToNextStreet,
  applyPlayerAction,
  createInitialPokerState,
  restartHumanWithDebt,
  startNewHand,
} from '../engine';
import { evaluateBestHand } from '../evaluator';
import { calculateSidePots } from '../sidePots';

function c(rank: Rank, suit: Suit, deckIndex = 0): Card {
  return { id: `d${deckIndex}-${suit}-${rank}`, rank, suit, deckIndex };
}

describe('Multi-deck auto-scaling', () => {
  it('uses 1 deck up to 22 players and expands automatically beyond 52 cards', () => {
    expect(calculateRequiredDeckCount(6)).toBe(1);
    expect(calculateRequiredDeckCount(22)).toBe(1);
    expect(calculateRequiredDeckCount(23)).toBe(2);
    expect(calculateRequiredDeckCount(49)).toBe(3);

    const deck2 = createShuffledDeck(2);
    expect(deck2).toHaveLength(104);
    expect(new Set(deck2.map((x) => x.id)).size).toBe(104);
  });
});

describe('Poker hand evaluator', () => {
  it('accurately ranks Royal Flush through High Card', () => {
    const royal = evaluateBestHand([
      c(14, 'spades'),
      c(13, 'spades'),
      c(12, 'spades'),
      c(11, 'spades'),
      c(10, 'spades'),
      c(2, 'hearts'),
      c(3, 'clubs'),
    ]);
    expect(royal.category).toBe(9);

    const wheelStraightFlush = evaluateBestHand([
      c(14, 'hearts'),
      c(2, 'hearts'),
      c(3, 'hearts'),
      c(4, 'hearts'),
      c(5, 'hearts'),
      c(13, 'clubs'),
      c(12, 'diamonds'),
    ]);
    expect(wheelStraightFlush.category).toBe(8);
    expect(wheelStraightFlush.tiebreakers[0]).toBe(5);

    const quads = evaluateBestHand([
      c(9, 'spades'),
      c(9, 'hearts'),
      c(9, 'diamonds'),
      c(9, 'clubs'),
      c(14, 'spades'),
      c(4, 'clubs'),
      c(2, 'diamonds'),
    ]);
    expect(quads.category).toBe(7);

    const fullHouse = evaluateBestHand([
      c(13, 'spades'),
      c(13, 'hearts'),
      c(13, 'diamonds'),
      c(7, 'clubs'),
      c(7, 'spades'),
      c(2, 'hearts'),
      c(3, 'clubs'),
    ]);
    expect(fullHouse.category).toBe(6);

    const flush = evaluateBestHand([
      c(14, 'diamonds'),
      c(11, 'diamonds'),
      c(8, 'diamonds'),
      c(5, 'diamonds'),
      c(2, 'diamonds'),
      c(14, 'clubs'),
      c(13, 'spades'),
    ]);
    expect(flush.category).toBe(5);

    const straight = evaluateBestHand([
      c(10, 'spades'),
      c(9, 'hearts'),
      c(8, 'diamonds'),
      c(7, 'clubs'),
      c(6, 'spades'),
      c(2, 'hearts'),
      c(2, 'clubs'),
    ]);
    expect(straight.category).toBe(4);

    const trips = evaluateBestHand([
      c(12, 'spades'),
      c(12, 'hearts'),
      c(12, 'diamonds'),
      c(14, 'clubs'),
      c(9, 'spades'),
      c(4, 'hearts'),
      c(2, 'clubs'),
    ]);
    expect(trips.category).toBe(3);

    const twoPair = evaluateBestHand([
      c(11, 'spades'),
      c(11, 'hearts'),
      c(5, 'diamonds'),
      c(5, 'clubs'),
      c(14, 'spades'),
      c(3, 'hearts'),
      c(2, 'clubs'),
    ]);
    expect(twoPair.category).toBe(2);

    const onePair = evaluateBestHand([
      c(14, 'spades'),
      c(14, 'hearts'),
      c(10, 'diamonds'),
      c(7, 'clubs'),
      c(4, 'spades'),
      c(3, 'hearts'),
      c(2, 'clubs'),
    ]);
    expect(onePair.category).toBe(1);

    const highCard = evaluateBestHand([
      c(14, 'spades'),
      c(12, 'hearts'),
      c(9, 'diamonds'),
      c(6, 'clubs'),
      c(4, 'spades'),
      c(3, 'hearts'),
      c(2, 'clubs'),
    ]);
    expect(highCard.category).toBe(0);

    expect(royal.score).toBeGreaterThan(wheelStraightFlush.score);
    expect(wheelStraightFlush.score).toBeGreaterThan(quads.score);
    expect(quads.score).toBeGreaterThan(fullHouse.score);
    expect(fullHouse.score).toBeGreaterThan(flush.score);
    expect(flush.score).toBeGreaterThan(straight.score);
    expect(straight.score).toBeGreaterThan(trips.score);
    expect(trips.score).toBeGreaterThan(twoPair.score);
    expect(twoPair.score).toBeGreaterThan(onePair.score);
    expect(onePair.score).toBeGreaterThan(highCard.score);
  });

  it('handles multi-deck duplicate ranks without crashing', () => {
    const fiveAces = evaluateBestHand([
      c(14, 'spades', 0),
      c(14, 'hearts', 0),
      c(14, 'diamonds', 0),
      c(14, 'clubs', 0),
      c(14, 'spades', 1),
      c(8, 'hearts', 0),
      c(2, 'clubs', 0),
    ]);
    expect(fiveAces.category).toBe(7);
  });
});

describe('Side pot calculation', () => {
  it('splits main and side pots accurately including folded dead money', () => {
    const baseSeat = (
      id: string,
      committed: number,
      status: PokerSeat['status']
    ): PokerSeat => ({
      id,
      seatIndex: 0,
      name: id,
      isHuman: false,
      isCpu: true,
      avatar: '🦊',
      accentColor: '#fff',
      chips: 0,
      currentBet: 0,
      totalCommitted: committed,
      holeCards: [],
      status,
      hasActed: true,
      isThinking: false,
      debtCount: 0,
    });

    const pots = calculateSidePots([
      baseSeat('A', 1000, 'allin'),
      baseSeat('B', 3000, 'allin'),
      baseSeat('C', 5000, 'active'),
      baseSeat('D', 5000, 'active'),
      baseSeat('F', 1500, 'folded'),
    ]);

    // Total committed = 1000 + 3000 + 5000 + 5000 + 1500 = 15500
    const sum = pots.reduce((acc, p) => acc + p.amount, 0);
    expect(sum).toBe(15500);

    // Main pot: 5 players * 1000 = 5000 (A, B, C, D eligible)
    expect(pots[0].amount).toBe(5000);
    expect(pots[0].eligibleSeatIds).toEqual(['A', 'B', 'C', 'D']);

    // Side pot 1: B,C,D put 2000 more each (=6000) + F put 500 more = 6500 (B, C, D eligible)
    expect(pots[1].amount).toBe(6500);
    expect(pots[1].eligibleSeatIds).toEqual(['B', 'C', 'D']);

    // Side pot 2: C,D put 2000 more each (=4000) (C, D eligible)
    expect(pots[2].amount).toBe(4000);
    expect(pots[2].eligibleSeatIds).toEqual(['C', 'D']);
  });
});

describe('Poker engine lifecycle, unlimited CPUs, and BUST replacement', () => {
  it('expands deck count when adding 25 CPUs and runs a complete hand to showdown', () => {
    let state = createInitialPokerState({
      humanId: 'human-1',
      humanName: 'HERO',
      humanChips: 10000,
      humanDebtCount: 0,
      initialCpuCount: 5,
      cpuInitialStack: 10000,
      startingSmallBlind: 50,
      startingBigBlind: 100,
      handsPerBlindLevel: 3,
    });

    for (let i = 0; i < 20; i++) {
      state = addCpuToTable(state, 10000);
    }
    expect(state.seats).toHaveLength(26);
    expect(state.deckCount).toBe(2);

    state = startNewHand(state, {
      cpuDefaultStack: 10000,
      startingSb: 50,
      startingBb: 100,
    });
    expect(state.street).toBe('preflop');
    expect(state.deckCount).toBe(2);
    expect(state.seats.every((s) => s.holeCards.length === 2)).toBe(true);

    // Every actor calls/checks until showdown
    let guard = 0;
    while (state.street !== 'showdown' && guard < 200) {
      guard++;
      if (state.activeSeatIndex === null) {
        state = advanceToNextStreet(state);
      } else {
        const actor = state.seats[state.activeSeatIndex];
        const canCheck = actor.currentBet === state.currentBet;
        state = applyPlayerAction(state, {
          seatId: actor.id,
          type: canCheck ? 'check' : 'call',
        });
      }
    }

    expect(state.street).toBe('showdown');
    expect(state.winners.length).toBeGreaterThanOrEqual(1);
    const totalChips = state.seats.reduce((acc, s) => acc + s.chips, 0);
    expect(totalChips).toBe(26 * 10000);
  });

  it('replaces a busted CPU with a new CPU of different personality on the next hand', () => {
    let state = createInitialPokerState({
      humanId: 'human-1',
      humanName: 'HERO',
      humanChips: 10000,
      humanDebtCount: 0,
      initialCpuCount: 2,
      cpuInitialStack: 10000,
      startingSmallBlind: 50,
      startingBigBlind: 100,
      handsPerBlindLevel: 5,
    });

    const oldCpu = state.seats[1];
    state = {
      ...state,
      seats: state.seats.map((s, idx) =>
        idx === 1 ? { ...s, chips: 0, status: 'busted' } : s
      ),
    };

    const nextHand = startNewHand(state, {
      cpuDefaultStack: 10000,
      startingSb: 50,
      startingBb: 100,
    });

    const replacedCpu = nextHand.seats[1];
    expect(replacedCpu.id).not.toBe(oldCpu.id);
    expect(replacedCpu.name).not.toBe(oldCpu.name);
    expect(replacedCpu.personality).not.toBe(oldCpu.personality);
    expect(replacedCpu.chips).toBeGreaterThan(0);
  });

  it('supports human debt restart with incremented debtCount', () => {
    let state = createInitialPokerState({
      humanId: 'human-1',
      humanName: 'HERO',
      humanChips: 0,
      humanDebtCount: 0,
      initialCpuCount: 2,
      cpuInitialStack: 10000,
      startingSmallBlind: 50,
      startingBigBlind: 100,
      handsPerBlindLevel: 5,
    });

    expect(state.humanBusted).toBe(true);
    state = restartHumanWithDebt(state, 10000);
    expect(state.humanBusted).toBe(false);
    expect(state.seats[0].chips).toBe(10000);
    expect(state.seats[0].debtCount).toBe(1);
  });
});
