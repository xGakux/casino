import type { Card, EvaluatedHand, HandCategory, Rank } from '../../types/poker';
import { rankToLabel } from './deck';

const CATEGORY_NAMES: Record<HandCategory, { ja: string; en: string }> = {
  0: { ja: 'ハイカード', en: 'HIGH CARD' },
  1: { ja: 'ワンペア', en: 'ONE PAIR' },
  2: { ja: 'ツーペア', en: 'TWO PAIR' },
  3: { ja: 'スリーカード', en: 'THREE OF A KIND' },
  4: { ja: 'ストレート', en: 'STRAIGHT' },
  5: { ja: 'フラッシュ', en: 'FLUSH' },
  6: { ja: 'フルハウス', en: 'FULL HOUSE' },
  7: { ja: 'フォーカード', en: 'FOUR OF A KIND' },
  8: { ja: 'ストレートフラッシュ', en: 'STRAIGHT FLUSH' },
  9: { ja: 'ロイヤルフラッシュ', en: 'ROYAL FLUSH' },
};

const BASE = 15;

function computeScore(category: HandCategory, tiebreakers: number[]): number {
  let score = category;
  for (let i = 0; i < 5; i++) {
    score = score * BASE + (tiebreakers[i] ?? 0);
  }
  return score;
}

function getStraightHigh(ranksDesc: number[]): number | null {
  const unique = Array.from(new Set(ranksDesc)).sort((a, b) => b - a);
  if (unique.length !== 5) return null;

  // Normal straight: e.g. 14, 13, 12, 11, 10
  if (unique[0] - unique[4] === 4) {
    return unique[0];
  }
  // Wheel straight: A-5-4-3-2
  if (
    unique[0] === 14 &&
    unique[1] === 5 &&
    unique[2] === 4 &&
    unique[3] === 3 &&
    unique[4] === 2
  ) {
    return 5;
  }
  return null;
}

function buildDescription(category: HandCategory, tiebreakers: number[]): string {
  const label = (r: number) => rankToLabel(r as Rank);
  switch (category) {
    case 9:
      return 'ロイヤルフラッシュ';
    case 8:
      return `ストレートフラッシュ (${label(tiebreakers[0])}ハイ)`;
    case 7:
      return `フォーカード (${label(tiebreakers[0])})`;
    case 6:
      return `フルハウス (${label(tiebreakers[0])}フル・${label(tiebreakers[1])})`;
    case 5:
      return `フラッシュ (${label(tiebreakers[0])}ハイ)`;
    case 4:
      return `ストレート (${label(tiebreakers[0])}ハイ)`;
    case 3:
      return `スリーカード (${label(tiebreakers[0])})`;
    case 2:
      return `ツーペア (${label(tiebreakers[0])} & ${label(tiebreakers[1])})`;
    case 1:
      return `ワンペア (${label(tiebreakers[0])})`;
    default:
      return `ハイカード (${label(tiebreakers[0])})`;
  }
}

/**
 * Evaluates an exact 5-card poker hand.
 * Safely handles multi-deck edge cases (e.g. 5 of the same rank is treated as Four of a Kind).
 */
export function evaluateFiveCards(cards: Card[]): EvaluatedHand {
  if (cards.length !== 5) {
    throw new Error(`evaluateFiveCards requires 5 cards, received ${cards.length}`);
  }

  const ranksDesc = cards.map((c) => c.rank).sort((a, b) => b - a);
  const isFlush = cards.every((c) => c.suit === cards[0].suit);
  const straightHigh = getStraightHigh(ranksDesc);

  const freqMap = new Map<number, number>();
  for (const r of ranksDesc) {
    freqMap.set(r, (freqMap.get(r) ?? 0) + 1);
  }
  const groups = Array.from(freqMap.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return b[0] - a[0];
  });

  let category: HandCategory = 0;
  let tiebreakers: number[] = ranksDesc;

  if (isFlush && straightHigh !== null) {
    if (straightHigh === 14) {
      category = 9;
      tiebreakers = [14];
    } else {
      category = 8;
      tiebreakers = [straightHigh];
    }
  } else if (groups[0][1] >= 4) {
    // Supports standard 4-of-a-kind and multi-deck 5-of-a-kind gracefully as Four of a Kind
    const quadRank = groups[0][0];
    const kicker = groups[1]?.[0] ?? quadRank;
    category = 7;
    tiebreakers = [quadRank, kicker];
  } else if (groups[0][1] === 3 && groups[1]?.[1] === 2) {
    category = 6;
    tiebreakers = [groups[0][0], groups[1][0]];
  } else if (isFlush) {
    category = 5;
    tiebreakers = ranksDesc;
  } else if (straightHigh !== null) {
    category = 4;
    tiebreakers = [straightHigh];
  } else if (groups[0][1] === 3) {
    const tripRank = groups[0][0];
    const kickers = groups
      .slice(1)
      .map((g) => g[0])
      .sort((a, b) => b - a);
    category = 3;
    tiebreakers = [tripRank, ...kickers];
  } else if (groups[0][1] === 2 && groups[1]?.[1] === 2) {
    const highPair = Math.max(groups[0][0], groups[1][0]);
    const lowPair = Math.min(groups[0][0], groups[1][0]);
    const kicker = groups[2]?.[0] ?? 0;
    category = 2;
    tiebreakers = [highPair, lowPair, kicker];
  } else if (groups[0][1] === 2) {
    const pairRank = groups[0][0];
    const kickers = groups
      .slice(1)
      .map((g) => g[0])
      .sort((a, b) => b - a);
    category = 1;
    tiebreakers = [pairRank, ...kickers];
  } else {
    category = 0;
    tiebreakers = ranksDesc;
  }

  return {
    category,
    categoryNameJa: CATEGORY_NAMES[category].ja,
    categoryNameEn: CATEGORY_NAMES[category].en,
    score: computeScore(category, tiebreakers),
    tiebreakers,
    bestFiveIds: cards.map((c) => c.id),
    descriptionJa: buildDescription(category, tiebreakers),
  };
}

/**
 * Evaluates the best 5-card Texas Hold'em hand out of 5 to 7 (or more) cards.
 */
export function evaluateBestHand(cards: Card[]): EvaluatedHand {
  if (cards.length < 5) {
    throw new Error(`evaluateBestHand requires at least 5 cards, received ${cards.length}`);
  }
  if (cards.length === 5) {
    return evaluateFiveCards(cards);
  }

  let best: EvaluatedHand | null = null;
  const n = cards.length;
  for (let i = 0; i < n - 4; i++) {
    for (let j = i + 1; j < n - 3; j++) {
      for (let k = j + 1; k < n - 2; k++) {
        for (let l = k + 1; l < n - 1; l++) {
          for (let m = l + 1; m < n; m++) {
            const hand = evaluateFiveCards([
              cards[i],
              cards[j],
              cards[k],
              cards[l],
              cards[m],
            ]);
            if (!best || hand.score > best.score) {
              best = hand;
            }
          }
        }
      }
    }
  }

  return best!;
}

/**
 * Evaluates preflop hole-card strength on a 0..1 scale for AI decision making.
 */
export function evaluatePreflopStrength(holeCards: Card[]): number {
  if (holeCards.length < 2) return 0.25;
  const [c1, c2] = holeCards;
  const high = Math.max(c1.rank, c2.rank);
  const low = Math.min(c1.rank, c2.rank);
  const suited = c1.suit === c2.suit;
  const paired = high === low;
  const gap = high - low;

  if (paired) {
    // 22 -> 0.56, AA -> 0.99
    return Math.min(0.99, 0.52 + ((high - 2) / 12) * 0.47);
  }

  let score = ((high - 2) / 12) * 0.44 + ((low - 2) / 12) * 0.24;
  if (suited) score += 0.09;
  if (gap === 1) score += 0.06;
  else if (gap === 2) score += 0.03;
  else if (gap >= 4) score -= 0.05;

  // Broadway bonus (AK, AQ, AJ, KQ)
  if (high === 14 && low >= 10) score += 0.14;
  else if (high === 13 && low >= 10) score += 0.09;

  return Math.max(0.08, Math.min(0.95, score));
}

/**
 * Computes a normalized postflop hand strength (0..1) from hole cards + community cards.
 */
export function evaluatePostflopStrength(holeCards: Card[], communityCards: Card[]): number {
  const all = [...holeCards, ...communityCards];
  if (all.length < 5) {
    return evaluatePreflopStrength(holeCards);
  }

  const evaluated = evaluateBestHand(all);
  const baseByCategory: Record<HandCategory, number> = {
    0: 0.16,
    1: 0.42,
    2: 0.65,
    3: 0.76,
    4: 0.84,
    5: 0.88,
    6: 0.94,
    7: 0.97,
    8: 0.99,
    9: 1.0,
  };

  let strength = baseByCategory[evaluated.category];
  // Adjust slightly by top tiebreaker rank
  const topRank = evaluated.tiebreakers[0] ?? 7;
  strength += ((topRank - 2) / 12) * 0.12;

  // Draw detection on flop/turn (flush draw / open-ended straight draw)
  if (communityCards.length < 5 && evaluated.category < 4) {
    const suitCounts = new Map<string, number>();
    for (const c of all) {
      suitCounts.set(c.suit, (suitCounts.get(c.suit) ?? 0) + 1);
    }
    const hasFlushDraw = Array.from(suitCounts.values()).some((cnt) => cnt === 4);
    if (hasFlushDraw) strength += 0.12;

    const uniqueRanks = Array.from(new Set(all.map((c) => c.rank))).sort((a, b) => a - b);
    let maxRun = 1;
    let run = 1;
    for (let i = 1; i < uniqueRanks.length; i++) {
      if (uniqueRanks[i] === uniqueRanks[i - 1] + 1) {
        run++;
        maxRun = Math.max(maxRun, run);
      } else {
        run = 1;
      }
    }
    if (maxRun >= 4) strength += 0.1;
  }

  return Math.max(0.05, Math.min(1.0, strength));
}
