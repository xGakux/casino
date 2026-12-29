import type { Card } from '../../types/poker';
import { createShuffledDeck } from '../poker/deck';

export type BaccaratBetSide = 'player' | 'banker' | 'tie';

export interface BaccaratBets {
  player: number;
  banker: number;
  tie: number;
}

export interface BaccaratHistoryEntry {
  round: number;
  winner: BaccaratBetSide;
  playerScore: number;
  bankerScore: number;
}

export interface BaccaratState {
  shoe: Card[];
  chips: number;
  bets: BaccaratBets;
  selectedChip: number;
  playerCards: Card[];
  bankerCards: Card[];
  playerScore: number;
  bankerScore: number;
  winner: BaccaratBetSide | null;
  lastPayout: number;
  lastTotalBet: number;
  roundNumber: number;
  history: BaccaratHistoryEntry[];
  message: string;
}

export function baccaratCardPoint(card: Card): number {
  if (card.rank === 14) return 1;
  if (card.rank >= 10) return 0;
  return card.rank;
}

export function baccaratHandScore(cards: Card[]): number {
  const sum = cards.reduce((acc, c) => acc + baccaratCardPoint(c), 0);
  return sum % 10;
}

export function createInitialBaccaratState(initialChips: number): BaccaratState {
  return {
    shoe: createShuffledDeck(8),
    chips: Math.max(0, initialChips),
    bets: { player: 0, banker: 0, tie: 0 },
    selectedChip: 500,
    playerCards: [],
    bankerCards: [],
    playerScore: 0,
    bankerScore: 0,
    winner: null,
    lastPayout: 0,
    lastTotalBet: 0,
    roundNumber: 0,
    history: [],
    message: 'PLAYER / BANKER / TIE にチップを置いて DEAL！',
  };
}

/**
 * Official Punto Banco Baccarat third-card rule.
 */
function shouldBankerDraw(bankerScore: number, playerThirdPoint: number | null): boolean {
  if (playerThirdPoint === null) {
    return bankerScore <= 5;
  }
  switch (bankerScore) {
    case 0:
    case 1:
    case 2:
      return true;
    case 3:
      return playerThirdPoint !== 8;
    case 4:
      return playerThirdPoint >= 2 && playerThirdPoint <= 7;
    case 5:
      return playerThirdPoint >= 4 && playerThirdPoint <= 7;
    case 6:
      return playerThirdPoint === 6 || playerThirdPoint === 7;
    default:
      return false;
  }
}

export function playBaccaratRound(state: BaccaratState): BaccaratState {
  const totalBet = state.bets.player + state.bets.banker + state.bets.tie;
  if (totalBet <= 0 || totalBet > state.chips) return state;

  const shoe = state.shoe.length < 30 ? createShuffledDeck(8) : [...state.shoe];
  const draw = () => shoe.pop()!;

  const playerCards: Card[] = [draw(), draw()];
  const bankerCards: Card[] = [draw(), draw()];

  let pScore = baccaratHandScore(playerCards);
  let bScore = baccaratHandScore(bankerCards);

  const isNatural = pScore >= 8 || bScore >= 8;

  if (!isNatural) {
    let playerThirdPoint: number | null = null;
    if (pScore <= 5) {
      const p3 = draw();
      playerCards.push(p3);
      playerThirdPoint = baccaratCardPoint(p3);
      pScore = baccaratHandScore(playerCards);
    }

    if (shouldBankerDraw(bScore, playerThirdPoint)) {
      const b3 = draw();
      bankerCards.push(b3);
      bScore = baccaratHandScore(bankerCards);
    }
  }

  const winner: BaccaratBetSide =
    pScore > bScore ? 'player' : bScore > pScore ? 'banker' : 'tie';

  let payout = 0;
  if (winner === 'player') {
    payout += state.bets.player * 2;
  } else if (winner === 'banker') {
    // Banker pays 1.95x (5% commission)
    payout += Math.floor(state.bets.banker * 1.95);
  } else {
    // Tie pays 9x, and Player/Banker bets are pushed (returned)
    payout += state.bets.tie * 9 + state.bets.player + state.bets.banker;
  }

  const newChips = state.chips - totalBet + payout;
  const roundNumber = state.roundNumber + 1;
  const history: BaccaratHistoryEntry[] = [
    { round: roundNumber, winner, playerScore: pScore, bankerScore: bScore },
    ...state.history,
  ].slice(0, 24);

  const winnerLabel =
    winner === 'player'
      ? `PLAYER WIN (${pScore} vs ${bScore})`
      : winner === 'banker'
      ? `BANKER WIN (${bScore} vs ${pScore})`
      : `TIE! (${pScore} - ${bScore})`;

  const message =
    payout > totalBet
      ? `🏆 ${winnerLabel} / +${payout.toLocaleString()} 配当！`
      : payout === totalBet
      ? `🤝 ${winnerLabel} / ベット返却`
      : `${winnerLabel}`;

  return {
    ...state,
    shoe,
    chips: newChips,
    bets: { player: 0, banker: 0, tie: 0 },
    playerCards,
    bankerCards,
    playerScore: pScore,
    bankerScore: bScore,
    winner,
    lastPayout: payout,
    lastTotalBet: totalBet,
    roundNumber,
    history,
    message,
  };
}
