export type DiceBetKey =
  | 'small'
  | 'big'
  | 'even'
  | 'odd'
  | 'any_triple'
  | `triple_${1 | 2 | 3 | 4 | 5 | 6}`
  | `single_${1 | 2 | 3 | 4 | 5 | 6}`;

export interface DiceRollOutcome {
  dice: [number, number, number];
  total: number;
  isTriple: boolean;
  payout: number;
  totalBet: number;
}

export function rollThreeDice(): [number, number, number] {
  const one = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const arr = new Uint32Array(1);
      crypto.getRandomValues(arr);
      return (arr[0] % 6) + 1;
    }
    return Math.floor(Math.random() * 6) + 1;
  };
  return [one(), one(), one()];
}

/**
 * Evaluates classic Sic Bo / Cyber Dice payouts:
 * - SMALL (4..10, not triple): 2x
 * - BIG (11..17, not triple): 2x
 * - EVEN / ODD (not triple): 2x
 * - ANY TRIPLE (111..666): 31x
 * - SPECIFIC TRIPLE (e.g. triple_6): 181x
 * - SINGLE NUMBER (1..6): 1 match -> 2x, 2 matches -> 3x, 3 matches -> 4x
 */
export function evaluateDicePayout(
  bets: Partial<Record<DiceBetKey, number>>,
  dice: [number, number, number]
): DiceRollOutcome {
  const total = dice[0] + dice[1] + dice[2];
  const isTriple = dice[0] === dice[1] && dice[1] === dice[2];
  let totalBet = 0;
  let payout = 0;

  for (const [key, rawAmount] of Object.entries(bets)) {
    const amount = rawAmount ?? 0;
    if (amount <= 0) continue;
    totalBet += amount;

    if (key === 'small' && !isTriple && total >= 4 && total <= 10) {
      payout += amount * 2;
    } else if (key === 'big' && !isTriple && total >= 11 && total <= 17) {
      payout += amount * 2;
    } else if (key === 'even' && !isTriple && total % 2 === 0) {
      payout += amount * 2;
    } else if (key === 'odd' && !isTriple && total % 2 === 1) {
      payout += amount * 2;
    } else if (key === 'any_triple' && isTriple) {
      payout += amount * 31;
    } else if (key.startsWith('triple_')) {
      const face = Number(key.slice('triple_'.length));
      if (isTriple && dice[0] === face) {
        payout += amount * 181;
      }
    } else if (key.startsWith('single_')) {
      const face = Number(key.slice('single_'.length));
      const matches = dice.filter((d) => d === face).length;
      if (matches > 0) {
        payout += amount * (matches + 1);
      }
    }
  }

  return { dice, total, isTriple, payout, totalBet };
}
