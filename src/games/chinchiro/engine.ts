export type ChinchiroHandKind =
  | 'pinzoro'
  | 'arashi'
  | 'shigoro'
  | 'point'
  | 'menashi'
  | 'shonben'
  | 'hifumi';

export interface ChinchiroHandResult {
  kind: ChinchiroHandKind;
  dice: [number, number, number];
  /** Comparable strength score (higher is stronger). */
  rankScore: number;
  /** Multiplier applied when this hand wins (or loses in the case of hifumi). */
  multiplier: number;
  labelJa: string;
  subLabelJa: string;
  isInstantStop: boolean;
}

export function rollChinchiroDice(): [number, number, number] {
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
 * Evaluates a 3-dice Chinchirorin roll.
 * Ranking (strongest to weakest):
 *   ピンゾロ (1-1-1, 5x) > アラシ (666..222, 3x) > シゴロ (4-5-6, 2x)
 *   > 出目 (6..1, 1x) > 目なし (1x) > ションベン (1x instant lose) > ヒフミ (1-2-3, 2x lose)
 */
export function evaluateChinchiroRoll(
  dice: [number, number, number],
  isShonben = false
): ChinchiroHandResult {
  if (isShonben) {
    return {
      kind: 'shonben',
      dice,
      rankScore: 10,
      multiplier: 1,
      labelJa: 'ションベン！',
      subLabelJa: 'どんぶりから飛び出した…（即負け）',
      isInstantStop: true,
    };
  }

  const sorted = [...dice].sort((a, b) => a - b);
  const [a, b, c] = sorted;

  // 1-1-1: Pinzoro (5x)
  if (a === 1 && b === 1 && c === 1) {
    return {
      kind: 'pinzoro',
      dice,
      rankScore: 1000,
      multiplier: 5,
      labelJa: '🔥 ピンゾロ (5倍)',
      subLabelJa: '最強役！1のゾロ目！',
      isInstantStop: true,
    };
  }

  // 2-2-2 .. 6-6-6: Arashi / Triple (3x)
  if (a === b && b === c) {
    return {
      kind: 'arashi',
      dice,
      rankScore: 800 + a * 10,
      multiplier: 3,
      labelJa: `⚡ アラシ ${a}ゾロ (3倍)`,
      subLabelJa: `${a}のゾロ目！3倍付け！`,
      isInstantStop: true,
    };
  }

  // 4-5-6: Shigoro (2x)
  if (a === 4 && b === 5 && c === 6) {
    return {
      kind: 'shigoro',
      dice,
      rankScore: 600,
      multiplier: 2,
      labelJa: '✨ シゴロ (2倍)',
      subLabelJa: '4・5・6！2倍付け！',
      isInstantStop: true,
    };
  }

  // 1-2-3: Hifumi (2x loss)
  if (a === 1 && b === 2 && c === 3) {
    return {
      kind: 'hifumi',
      dice,
      rankScore: 0,
      multiplier: 2,
      labelJa: '😱 ヒフミ (2倍払い)',
      subLabelJa: '1・2・3…最弱役（倍付け）',
      isInstantStop: true,
    };
  }

  // Pair + odd die = Point (1..6)
  if (a === b || b === c || a === c) {
    const point = a === b ? c : b === c ? a : b;
    return {
      kind: 'point',
      dice,
      rankScore: 200 + point * 10,
      multiplier: 1,
      labelJa: `🎲 ${point} の目`,
      subLabelJa: `通常の目（${point}）`,
      isInstantStop: true,
    };
  }

  // Menashi (no hand - can re-roll up to 3 attempts)
  return {
    kind: 'menashi',
    dice,
    rankScore: 50,
    multiplier: 1,
    labelJa: '目なし',
    subLabelJa: '役なし',
    isInstantStop: false,
  };
}

export interface ChinchiroSettlement {
  outcome: 'win' | 'lose' | 'push';
  /** Net chip change for the player (+profit or -loss, already clamped to available chips). */
  netDelta: number;
  multiplier: number;
  summaryJa: string;
}

/**
 * Compares Player (子) vs Dealer (親) final Chinchirorin results and computes chip settlement.
 * Note: Loss is clamped so player's chip balance never goes negative.
 */
export function settleChinchiroMatch(
  playerHand: ChinchiroHandResult,
  dealerHand: ChinchiroHandResult,
  bet: number,
  playerTotalChipsBeforeBet: number
): ChinchiroSettlement {
  if (playerHand.rankScore === dealerHand.rankScore) {
    return {
      outcome: 'push',
      netDelta: 0,
      multiplier: 1,
      summaryJa: `🤝 引き分け（${playerHand.labelJa} vs ${dealerHand.labelJa}）`,
    };
  }

  if (playerHand.rankScore > dealerHand.rankScore) {
    // Player wins: use the larger multiplier between player's winning hand and dealer's hifumi penalty
    const mult =
      dealerHand.kind === 'hifumi'
        ? Math.max(playerHand.multiplier, dealerHand.multiplier)
        : playerHand.multiplier;
    const profit = bet * mult;
    return {
      outcome: 'win',
      netDelta: profit,
      multiplier: mult,
      summaryJa: `🏆 勝利！+${profit.toLocaleString()}（${mult}倍獲得！）`,
    };
  }

  // Dealer wins: player loses bet * multiplier (capped at player's chips)
  const mult =
    playerHand.kind === 'hifumi'
      ? Math.max(dealerHand.multiplier, playerHand.multiplier)
      : dealerHand.multiplier;
  const rawLoss = bet * mult;
  const actualLoss = Math.min(playerTotalChipsBeforeBet, rawLoss);
  return {
    outcome: 'lose',
    netDelta: -actualLoss,
    multiplier: mult,
    summaryJa: `💀 親の勝ち… -${actualLoss.toLocaleString()}（${mult}倍払い）`,
  };
}
