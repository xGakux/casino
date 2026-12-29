export type RouletteColor = 'green' | 'red' | 'black';

export type RouletteBetKey =
  | 'red'
  | 'black'
  | 'even'
  | 'odd'
  | 'low'
  | 'high'
  | 'dozen1'
  | 'dozen2'
  | 'dozen3'
  | `straight_${number}`;

/** European single-zero roulette wheel order */
export const EUROPEAN_WHEEL_ORDER: readonly number[] = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24,
  16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
] as const;

export const RED_NUMBERS = new Set<number>([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

export function getRouletteColor(num: number): RouletteColor {
  if (num === 0) return 'green';
  return RED_NUMBERS.has(num) ? 'red' : 'black';
}

export function calculateRoulettePayout(
  bets: Partial<Record<RouletteBetKey, number>>,
  resultNumber: number
): number {
  const color = getRouletteColor(resultNumber);
  let payout = 0;

  for (const [key, rawAmount] of Object.entries(bets)) {
    const amount = rawAmount ?? 0;
    if (amount <= 0) continue;

    if (key === 'red' && color === 'red') payout += amount * 2;
    else if (key === 'black' && color === 'black') payout += amount * 2;
    else if (key === 'even' && resultNumber !== 0 && resultNumber % 2 === 0)
      payout += amount * 2;
    else if (key === 'odd' && resultNumber % 2 === 1) payout += amount * 2;
    else if (key === 'low' && resultNumber >= 1 && resultNumber <= 18)
      payout += amount * 2;
    else if (key === 'high' && resultNumber >= 19 && resultNumber <= 36)
      payout += amount * 2;
    else if (key === 'dozen1' && resultNumber >= 1 && resultNumber <= 12)
      payout += amount * 3;
    else if (key === 'dozen2' && resultNumber >= 13 && resultNumber <= 24)
      payout += amount * 3;
    else if (key === 'dozen3' && resultNumber >= 25 && resultNumber <= 36)
      payout += amount * 3;
    else if (key.startsWith('straight_')) {
      const target = Number(key.slice('straight_'.length));
      if (target === resultNumber) {
        payout += amount * 36;
      }
    }
  }

  return payout;
}

export function spinRouletteNumber(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0] % 37;
  }
  return Math.floor(Math.random() * 37);
}
