import type { PokerSeat, SidePot } from '../../types/poker';

/**
 * Calculates accurate main pot and side pots from each seat's totalCommitted chips.
 * Folded players still contribute their dead money to pots they matched,
 * but are excluded from eligibleSeatIds.
 */
export function calculateSidePots(seats: PokerSeat[]): SidePot[] {
  const contributors = seats.filter((s) => s.totalCommitted > 0);
  if (contributors.length === 0) return [];

  const contenderLevels = Array.from(
    new Set(
      contributors
        .filter((s) => s.status !== 'folded')
        .map((s) => s.totalCommitted)
    )
  ).sort((a, b) => a - b);

  // Fallback if somehow everyone folded except zero contenders
  if (contenderLevels.length === 0) {
    const total = contributors.reduce((sum, s) => sum + s.totalCommitted, 0);
    return [{ id: 'pot-0', amount: total, eligibleSeatIds: [] }];
  }

  const rawPots: { amount: number; eligibleSeatIds: string[] }[] = [];
  let prevLevel = 0;

  for (const level of contenderLevels) {
    let potAmount = 0;
    for (const seat of contributors) {
      if (seat.totalCommitted > prevLevel) {
        potAmount += Math.min(seat.totalCommitted, level) - prevLevel;
      }
    }

    const eligibleSeatIds = contributors
      .filter((s) => s.status !== 'folded' && s.totalCommitted >= level)
      .map((s) => s.id);

    if (potAmount > 0) {
      rawPots.push({ amount: potAmount, eligibleSeatIds });
    }
    prevLevel = level;
  }

  // Add any dead money from folded players who committed above the highest contender level
  let excessDeadMoney = 0;
  for (const seat of contributors) {
    if (seat.totalCommitted > prevLevel) {
      excessDeadMoney += seat.totalCommitted - prevLevel;
    }
  }
  if (excessDeadMoney > 0 && rawPots.length > 0) {
    rawPots[rawPots.length - 1].amount += excessDeadMoney;
  }

  // Merge adjacent pots with identical eligible players
  const merged: SidePot[] = [];
  for (const pot of rawPots) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      prev.eligibleSeatIds.length === pot.eligibleSeatIds.length &&
      prev.eligibleSeatIds.every((id, idx) => id === pot.eligibleSeatIds[idx])
    ) {
      prev.amount += pot.amount;
    } else {
      merged.push({
        id: `pot-${merged.length}`,
        amount: pot.amount,
        eligibleSeatIds: pot.eligibleSeatIds,
      });
    }
  }

  return merged;
}
