import type { Card, PokerSeat } from '../../types/poker';
import { evaluateBestHand } from './evaluator';

/**
 * Estimates win/tie equity percentage (0..100) for each active contender during an ALL-IN runout.
 * Runs a fast Monte Carlo simulation over the remaining deck so it stays responsive on mobile.
 */
export function calculateRunoutEquities(
  contenders: PokerSeat[],
  communityCards: Card[],
  remainingDeck: Card[],
  iterations = 350
): Record<string, number> {
  const result: Record<string, number> = {};
  if (contenders.length === 0) return result;
  if (contenders.length === 1) {
    result[contenders[0].id] = 100;
    return result;
  }

  const cardsNeeded = Math.max(0, 5 - communityCards.length);

  // Exact evaluation when all 5 board cards are already dealt
  if (cardsNeeded === 0 || remainingDeck.length < cardsNeeded) {
    const scores = contenders.map((seat) => ({
      id: seat.id,
      score:
        seat.holeCards.length >= 2 && communityCards.length >= 3
          ? evaluateBestHand([...seat.holeCards, ...communityCards]).score
          : 0,
    }));
    const best = Math.max(...scores.map((s) => s.score));
    const winners = scores.filter((s) => s.score === best);
    const share = 100 / Math.max(1, winners.length);
    for (const s of scores) {
      result[s.id] = winners.some((w) => w.id === s.id) ? Math.round(share) : 0;
    }
    return result;
  }

  const wins: Record<string, number> = {};
  for (const c of contenders) wins[c.id] = 0;

  const deckPool = [...remainingDeck];
  const poolLen = deckPool.length;

  for (let iter = 0; iter < iterations; iter++) {
    // Partial Fisher-Yates for cardsNeeded random cards
    const drawn: Card[] = [];
    for (let k = 0; k < cardsNeeded; k++) {
      const idx = k + Math.floor(Math.random() * (poolLen - k));
      const tmp = deckPool[k];
      deckPool[k] = deckPool[idx];
      deckPool[idx] = tmp;
      drawn.push(deckPool[k]);
    }

    const board = [...communityCards, ...drawn];
    let bestScore = -1;
    let bestIds: string[] = [];

    for (const seat of contenders) {
      const evaluated = evaluateBestHand([...seat.holeCards, ...board]);
      if (evaluated.score > bestScore) {
        bestScore = evaluated.score;
        bestIds = [seat.id];
      } else if (evaluated.score === bestScore) {
        bestIds.push(seat.id);
      }
    }

    const share = 1 / bestIds.length;
    for (const id of bestIds) {
      wins[id] += share;
    }
  }

  for (const c of contenders) {
    result[c.id] = Math.round((wins[c.id] / iterations) * 100);
  }
  return result;
}
