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
  type DaifugoPlay,
  DEFAULT_DAIFUGO_RULES,
  isForbiddenFinishPlay,
  removeDaifugoCpu,
  startDaifugoRound,
  validateDaifugoSelection,
} from '../daifugo/engine';
import {
  addCpuToTable,
  createInitialPokerState,
  removeCpuFromTable,
} from '../poker/engine';
import { calculateRunoutEquities } from '../poker/equity';
import { createShuffledDeck } from '../poker/deck';
import {
  evaluateChinchiroRoll,
  settleChinchiroMatch,
} from '../chinchiro/engine';
import { evaluateDicePayout } from '../dice/engine';
import { calculateRoulettePayout, getRouletteColor } from '../roulette/engine';
import {
  applyAutoVaultCap,
  MAX_TABLE_CHIPS,
  repayDebtFromBankroll,
} from '../../store/storage';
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

  it('respects custom Daifugo rules (spade 3 return, 11-back, suit bind, toggling rules off)', () => {
    const jokerPlay: DaifugoPlay = {
      playerId: 'cpu-1',
      playerName: 'CPU',
      cards: [{ id: 'jk', suit: 'joker', rank: 16, isJoker: true, deckIndex: 0 }],
      effectiveStrength: 100,
      count: 1,
      isStairs: false,
      isPureJokerSingle: true,
      suitsSignature: [],
      isEightCut: false,
      triggersRevolution: false,
      triggersElevenBack: false,
      isSpade3Return: false,
    };

    const spade3: DaifugoCard[] = [
      { id: 's3', suit: 'spades', rank: 3, isJoker: false, deckIndex: 0 },
    ];

    // Allowed when spade3Return is ON
    const allowed = validateDaifugoSelection(spade3, jokerPlay, false, {
      ...DEFAULT_DAIFUGO_RULES,
      spade3Return: true,
    });
    expect(allowed.valid).toBe(true);
    expect(allowed.isSpade3Return).toBe(true);

    // Rejected when spade3Return is OFF
    const blocked = validateDaifugoSelection(spade3, jokerPlay, false, {
      ...DEFAULT_DAIFUGO_RULES,
      spade3Return: false,
    });
    expect(blocked.valid).toBe(false);

    // 11-back trigger check
    const jack: DaifugoCard[] = [
      { id: 'hj', suit: 'hearts', rank: 11, isJoker: false, deckIndex: 0 },
    ];
    expect(
      validateDaifugoSelection(jack, null, false, {
        ...DEFAULT_DAIFUGO_RULES,
        elevenBack: true,
      }).triggersElevenBack
    ).toBe(true);

    // Suit bind enforcement
    const spadesFive: DaifugoCard[] = [
      { id: 's5', suit: 'spades', rank: 5, isJoker: false, deckIndex: 0 },
    ];
    const heartsNine: DaifugoCard[] = [
      { id: 'h9', suit: 'hearts', rank: 9, isJoker: false, deckIndex: 0 },
    ];
    const tableSpades4: DaifugoPlay = {
      playerId: 'cpu-1',
      playerName: 'CPU',
      cards: [{ id: 's4', suit: 'spades', rank: 4, isJoker: false, deckIndex: 0 }],
      effectiveStrength: 4,
      count: 1,
      isStairs: false,
      isPureJokerSingle: false,
      suitsSignature: ['spades'],
      isEightCut: false,
      triggersRevolution: false,
      triggersElevenBack: false,
      isSpade3Return: false,
    };
    expect(
      validateDaifugoSelection(
        heartsNine,
        tableSpades4,
        false,
        { ...DEFAULT_DAIFUGO_RULES, suitBind: true },
        false,
        ['spades']
      ).valid
    ).toBe(false);
    expect(
      validateDaifugoSelection(
        spadesFive,
        tableSpades4,
        false,
        { ...DEFAULT_DAIFUGO_RULES, suitBind: true },
        false,
        ['spades']
      ).valid
    ).toBe(true);

    // Stairs (same suit 3+ consecutive, including joker gap fill)
    const stairs3: DaifugoCard[] = [
      { id: 'c4', suit: 'clubs', rank: 4, isJoker: false, deckIndex: 0 },
      { id: 'jk', suit: 'joker', rank: 16, isJoker: true, deckIndex: 0 },
      { id: 'c6', suit: 'clubs', rank: 6, isJoker: false, deckIndex: 0 },
    ];
    const stairsCheck = validateDaifugoSelection(stairs3, null, false, DEFAULT_DAIFUGO_RULES);
    expect(stairsCheck.valid).toBe(true);
    expect(stairsCheck.isStairs).toBe(true);

    // Forbidden finish (2 in normal mode, 3 in revolution mode)
    const twoCard: DaifugoCard[] = [
      { id: 's2', suit: 'spades', rank: 15, isJoker: false, deckIndex: 0 },
    ];
    expect(isForbiddenFinishPlay(twoCard, false, DEFAULT_DAIFUGO_RULES)).toBe(true);
    expect(isForbiddenFinishPlay(twoCard, true, DEFAULT_DAIFUGO_RULES)).toBe(false);

    // 7-pass and 10-discard flags
    const seven: DaifugoCard[] = [
      { id: 'd7', suit: 'diamonds', rank: 7, isJoker: false, deckIndex: 0 },
    ];
    const ten: DaifugoCard[] = [
      { id: 'h10', suit: 'hearts', rank: 10, isJoker: false, deckIndex: 0 },
    ];
    expect(validateDaifugoSelection(seven, null, false, DEFAULT_DAIFUGO_RULES).triggersSevenPass).toBe(true);
    expect(validateDaifugoSelection(ten, null, false, DEFAULT_DAIFUGO_RULES).triggersTenDiscard).toBe(true);

    // CPU removal down to minimum 2 players in Daifugo & Poker
    let df = createInitialDaifugoState({
      humanId: 'p1',
      humanName: 'HERO',
      humanChips: 10000,
      initialCpuCount: 3,
    });
    df = removeDaifugoCpu(df, 10);
    expect(df.players).toHaveLength(2);

    let pk = createInitialPokerState({
      humanId: 'p1',
      humanName: 'HERO',
      humanChips: 10000,
      humanDebtCount: 0,
      initialCpuCount: 5,
      cpuInitialStack: 10000,
      startingSmallBlind: 50,
      startingBigBlind: 100,
      handsPerBlindLevel: 5,
    });
    pk = addCpuToTable(pk, 10000);
    expect(pk.seats).toHaveLength(7);
    pk = removeCpuFromTable(pk, 20);
    expect(pk.seats).toHaveLength(2);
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

  it('repays debt from VIP Vault first, then chips, and clears debt label on full payoff', () => {
    // Partial repayment draws from vault first
    const step1 = repayDebtFromBankroll({
      chips: 12000,
      vaultChips: 4000,
      totalDebt: 10000,
      debtCount: 1,
      amount: 5000,
    });
    expect(step1.vaultChips).toBe(0);
    expect(step1.chips).toBe(11000);
    expect(step1.totalDebt).toBe(5000);
    expect(step1.debtCount).toBe(1);
    expect(step1.fullyPaidOff).toBe(false);

    // Full payoff clears totalDebt & debtCount to 0
    const step2 = repayDebtFromBankroll({
      chips: step1.chips,
      vaultChips: step1.vaultChips,
      totalDebt: step1.totalDebt,
      debtCount: step1.debtCount,
      amount: 5000,
    });
    expect(step2.chips).toBe(6000);
    expect(step2.totalDebt).toBe(0);
    expect(step2.debtCount).toBe(0);
    expect(step2.fullyPaidOff).toBe(true);
  });
});

describe('Roulette & Cyber Dice engines', () => {
  it('pays Roulette straight-up 36x, dozens 3x, and even-money 2x accurately', () => {
    expect(getRouletteColor(0)).toBe('green');
    expect(getRouletteColor(7)).toBe('red');
    expect(getRouletteColor(2)).toBe('black');

    const payout = calculateRoulettePayout(
      { red: 1000, odd: 500, dozen1: 500, straight_7: 100 },
      7
    );
    // red: 2000 + odd: 1000 + dozen1: 1500 + straight_7: 3600 = 8100
    expect(payout).toBe(8100);

    // 0 loses outside bets but wins straight_0
    expect(calculateRoulettePayout({ red: 1000, even: 1000, straight_0: 100 }, 0)).toBe(
      3600
    );
  });

  it('pays Cyber Dice big/small 2x, singles, any-triple 31x, and specific triple 181x', () => {
    // 2 + 3 + 4 = 9 (small, odd, not triple)
    const r1 = evaluateDicePayout({ small: 500, big: 500, odd: 500, single_3: 500 }, [2, 3, 4]);
    expect(r1.payout).toBe(1000 + 0 + 1000 + 1000);

    // Triple 6: small/big lose, any_triple 31x, triple_6 181x, single_6 4x
    const r2 = evaluateDicePayout(
      { big: 500, any_triple: 100, triple_6: 100, single_6: 100 },
      [6, 6, 6]
    );
    expect(r2.isTriple).toBe(true);
    expect(r2.payout).toBe(3100 + 18100 + 400);
  });

  it('evaluates Chinchirorin hands (Pinzoro 5x, Arashi 3x, Shigoro 2x, Point, Menashi, Hifumi 2x loss)', () => {
    const pinzoro = evaluateChinchiroRoll([1, 1, 1]);
    const arashi6 = evaluateChinchiroRoll([6, 6, 6]);
    const shigoro = evaluateChinchiroRoll([4, 5, 6]);
    const point5 = evaluateChinchiroRoll([2, 5, 2]);
    const menashi = evaluateChinchiroRoll([1, 3, 5]);
    const hifumi = evaluateChinchiroRoll([3, 1, 2]);

    expect(pinzoro.kind).toBe('pinzoro');
    expect(pinzoro.multiplier).toBe(5);
    expect(arashi6.kind).toBe('arashi');
    expect(arashi6.multiplier).toBe(3);
    expect(shigoro.kind).toBe('shigoro');
    expect(shigoro.multiplier).toBe(2);
    expect(point5.kind).toBe('point');
    expect(menashi.kind).toBe('menashi');
    expect(hifumi.kind).toBe('hifumi');

    expect(pinzoro.rankScore).toBeGreaterThan(arashi6.rankScore);
    expect(arashi6.rankScore).toBeGreaterThan(shigoro.rankScore);
    expect(shigoro.rankScore).toBeGreaterThan(point5.rankScore);
    expect(point5.rankScore).toBeGreaterThan(menashi.rankScore);
    expect(menashi.rankScore).toBeGreaterThan(hifumi.rankScore);

    // Pinzoro win pays 5x
    const win5x = settleChinchiroMatch(pinzoro, point5, 1000, 10000);
    expect(win5x.outcome).toBe('win');
    expect(win5x.netDelta).toBe(5000);

    // Hifumi loses 2x
    const lose2x = settleChinchiroMatch(hifumi, point5, 1000, 10000);
    expect(lose2x.outcome).toBe('lose');
    expect(lose2x.netDelta).toBe(-2000);
  });
});
