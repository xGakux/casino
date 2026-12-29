import type { Card } from '../../types/poker';
import { createShuffledDeck } from '../poker/deck';

export interface BlackjackHand {
  id: string;
  cards: Card[];
  bet: number;
  doubled: boolean;
  stood: boolean;
  busted: boolean;
  isBlackjack: boolean;
  outcome?: 'blackjack' | 'win' | 'lose' | 'push' | 'bust';
  payout: number;
}

export interface BlackjackState {
  shoe: Card[];
  chips: number;
  phase: 'betting' | 'player_turn' | 'dealer_turn' | 'settled';
  pendingBet: number;
  lastBet: number;
  dealerCards: Card[];
  hands: BlackjackHand[];
  activeHandIndex: number;
  message: string;
  roundNumber: number;
}

export function cardBlackjackValue(card: Card): number {
  if (card.rank === 14) return 11;
  if (card.rank >= 10) return 10;
  return card.rank;
}

export function evaluateBlackjackTotal(cards: Card[]): {
  total: number;
  isSoft: boolean;
} {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.rank === 14) {
      total += 11;
      aces += 1;
    } else if (c.rank >= 10) {
      total += 10;
    } else {
      total += c.rank;
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return { total, isSoft: aces > 0 };
}

function drawFromShoe(shoe: Card[]): { card: Card; shoe: Card[] } {
  const nextShoe = shoe.length < 52 ? createShuffledDeck(6) : [...shoe];
  const card = nextShoe.pop()!;
  return { card, shoe: nextShoe };
}

export function createInitialBlackjackState(initialChips: number): BlackjackState {
  return {
    shoe: createShuffledDeck(6),
    chips: Math.max(0, initialChips),
    phase: 'betting',
    pendingBet: Math.min(500, Math.max(0, initialChips)),
    lastBet: 500,
    dealerCards: [],
    hands: [],
    activeHandIndex: 0,
    message: 'ベット額を選んで DEAL をタップ！',
    roundNumber: 0,
  };
}

export function dealBlackjackRound(
  state: BlackjackState,
  betAmount: number
): BlackjackState {
  const bet = Math.min(state.chips, Math.max(10, Math.floor(betAmount)));
  if (bet <= 0 || state.chips < bet) return state;

  let shoe = state.shoe.length < 60 ? createShuffledDeck(6) : [...state.shoe];
  const draw = () => {
    const res = drawFromShoe(shoe);
    shoe = res.shoe;
    return res.card;
  };

  const p1 = draw();
  const d1 = draw();
  const p2 = draw();
  const d2 = draw();

  const playerCards = [p1, p2];
  const dealerCards = [d1, d2];

  const playerEval = evaluateBlackjackTotal(playerCards);
  const dealerEval = evaluateBlackjackTotal(dealerCards);
  const playerBJ = playerEval.total === 21;
  const dealerBJ = dealerEval.total === 21;

  const hand: BlackjackHand = {
    id: `bj-hand-0-${Date.now()}`,
    cards: playerCards,
    bet,
    doubled: false,
    stood: playerBJ,
    busted: false,
    isBlackjack: playerBJ,
    payout: 0,
  };

  const base: BlackjackState = {
    ...state,
    shoe,
    chips: state.chips - bet,
    phase: 'player_turn',
    pendingBet: bet,
    lastBet: bet,
    dealerCards,
    hands: [hand],
    activeHandIndex: 0,
    message: 'HIT / STAND / DOUBLE を選択',
    roundNumber: state.roundNumber + 1,
  };

  if (playerBJ || dealerBJ) {
    return settleBlackjackHands(base);
  }

  return base;
}

export function hitBlackjack(state: BlackjackState): BlackjackState {
  if (state.phase !== 'player_turn') return state;
  const hand = state.hands[state.activeHandIndex];
  if (!hand || hand.stood || hand.busted) return state;

  const { card, shoe } = drawFromShoe(state.shoe);
  const nextCards = [...hand.cards, card];
  const { total } = evaluateBlackjackTotal(nextCards);
  const busted = total > 21;
  const stood = total === 21;

  const hands = state.hands.map((h, i) =>
    i === state.activeHandIndex
      ? { ...h, cards: nextCards, busted, stood }
      : h
  );

  const nextState: BlackjackState = {
    ...state,
    shoe,
    hands,
  };

  if (busted || stood) {
    return advanceBlackjackHand(nextState);
  }
  return nextState;
}

export function standBlackjack(state: BlackjackState): BlackjackState {
  if (state.phase !== 'player_turn') return state;
  const hands = state.hands.map((h, i) =>
    i === state.activeHandIndex ? { ...h, stood: true } : h
  );
  return advanceBlackjackHand({ ...state, hands });
}

export function doubleDownBlackjack(state: BlackjackState): BlackjackState {
  if (state.phase !== 'player_turn') return state;
  const hand = state.hands[state.activeHandIndex];
  if (!hand || hand.cards.length !== 2 || state.chips < hand.bet) return state;

  const { card, shoe } = drawFromShoe(state.shoe);
  const nextCards = [...hand.cards, card];
  const { total } = evaluateBlackjackTotal(nextCards);
  const busted = total > 21;

  const hands = state.hands.map((h, i) =>
    i === state.activeHandIndex
      ? {
          ...h,
          cards: nextCards,
          bet: h.bet * 2,
          doubled: true,
          stood: true,
          busted,
        }
      : h
  );

  return advanceBlackjackHand({
    ...state,
    shoe,
    chips: state.chips - hand.bet,
    hands,
  });
}

export function canSplitBlackjack(state: BlackjackState): boolean {
  if (state.phase !== 'player_turn' || state.hands.length >= 2) return false;
  const hand = state.hands[state.activeHandIndex];
  if (!hand || hand.cards.length !== 2 || state.chips < hand.bet) return false;
  return cardBlackjackValue(hand.cards[0]) === cardBlackjackValue(hand.cards[1]);
}

export function splitBlackjack(state: BlackjackState): BlackjackState {
  if (!canSplitBlackjack(state)) return state;
  const hand = state.hands[state.activeHandIndex];
  let shoe = [...state.shoe];
  const d1 = drawFromShoe(shoe);
  shoe = d1.shoe;
  const d2 = drawFromShoe(shoe);
  shoe = d2.shoe;

  const h1Cards = [hand.cards[0], d1.card];
  const h2Cards = [hand.cards[1], d2.card];

  const splitHands: BlackjackHand[] = [
    {
      id: `bj-split-0-${Date.now()}`,
      cards: h1Cards,
      bet: hand.bet,
      doubled: false,
      stood: evaluateBlackjackTotal(h1Cards).total === 21,
      busted: false,
      isBlackjack: false,
      payout: 0,
    },
    {
      id: `bj-split-1-${Date.now()}`,
      cards: h2Cards,
      bet: hand.bet,
      doubled: false,
      stood: evaluateBlackjackTotal(h2Cards).total === 21,
      busted: false,
      isBlackjack: false,
      payout: 0,
    },
  ];

  const nextState: BlackjackState = {
    ...state,
    shoe,
    chips: state.chips - hand.bet,
    hands: splitHands,
    activeHandIndex: 0,
    message: 'スプリット！ハンド #1 をプレイ中',
  };

  if (splitHands[0].stood) {
    return advanceBlackjackHand(nextState);
  }
  return nextState;
}

function advanceBlackjackHand(state: BlackjackState): BlackjackState {
  const nextIdx = state.hands.findIndex(
    (h, idx) => idx > state.activeHandIndex && !h.stood && !h.busted
  );
  if (nextIdx >= 0) {
    return {
      ...state,
      activeHandIndex: nextIdx,
      message: `ハンド #${nextIdx + 1} をプレイ中`,
    };
  }

  // All hands done -> Dealer draws to 17 (if at least one hand not busted)
  const anyLive = state.hands.some((h) => !h.busted);
  let shoe = [...state.shoe];
  const dealerCards = [...state.dealerCards];

  if (anyLive) {
    while (evaluateBlackjackTotal(dealerCards).total < 17) {
      const drawn = drawFromShoe(shoe);
      shoe = drawn.shoe;
      dealerCards.push(drawn.card);
    }
  }

  return settleBlackjackHands({
    ...state,
    shoe,
    dealerCards,
  });
}

function settleBlackjackHands(state: BlackjackState): BlackjackState {
  const dealerEval = evaluateBlackjackTotal(state.dealerCards);
  const dealerTotal = dealerEval.total;
  const dealerBust = dealerTotal > 21;
  const dealerBJ = state.dealerCards.length === 2 && dealerTotal === 21;

  let totalPayout = 0;
  let totalBet = 0;

  const hands: BlackjackHand[] = state.hands.map((hand) => {
    totalBet += hand.bet;
    const { total } = evaluateBlackjackTotal(hand.cards);

    let outcome: BlackjackHand['outcome'];
    let payout = 0;

    if (hand.busted || total > 21) {
      outcome = 'bust';
      payout = 0;
    } else if (hand.isBlackjack && !dealerBJ) {
      outcome = 'blackjack';
      payout = Math.floor(hand.bet * 2.5);
    } else if (dealerBJ && !hand.isBlackjack) {
      outcome = 'lose';
      payout = 0;
    } else if (dealerBust || total > dealerTotal) {
      outcome = 'win';
      payout = hand.bet * 2;
    } else if (total === dealerTotal) {
      outcome = 'push';
      payout = hand.bet;
    } else {
      outcome = 'lose';
      payout = 0;
    }

    totalPayout += payout;
    return { ...hand, outcome, payout, stood: true };
  });

  const net = totalPayout - totalBet;
  const message =
    hands.some((h) => h.outcome === 'blackjack')
      ? `🎉 BLACKJACK! +${totalPayout.toLocaleString()} 配当！`
      : net > 0
      ? `🏆 WIN! +${totalPayout.toLocaleString()} チップ獲得！`
      : net === 0
      ? '🤝 PUSH（引き分け・ベット返却）'
      : '💀 DEALER WINS';

  const newChips = state.chips + totalPayout;

  return {
    ...state,
    chips: newChips,
    phase: 'settled',
    hands,
    pendingBet: Math.min(state.lastBet, newChips),
    message,
  };
}
