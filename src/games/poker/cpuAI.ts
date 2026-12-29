import type {
  PersonalityType,
  PlayerActionPayload,
  PokerGameState,
  PokerSeat,
} from '../../types/poker';
import { evaluatePostflopStrength, evaluatePreflopStrength } from './evaluator';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function roundToUnit(amount: number, unit: number): number {
  if (unit <= 1) return Math.round(amount);
  return Math.max(unit, Math.round(amount / unit) * unit);
}

/**
 * Computes a CPU player's next action based on their distinct personality archetype,
 * hand strength, pot odds, stack depth, and street.
 */
export function decideCpuAction(
  state: PokerGameState,
  seat: PokerSeat
): PlayerActionPayload {
  const personality: PersonalityType = seat.personality ?? 'balanced';
  const toCall = Math.max(0, state.currentBet - seat.currentBet);
  const canCheck = toCall === 0;
  const maxTotalBet = seat.currentBet + seat.chips;
  const minRaiseTarget = Math.min(
    maxTotalBet,
    state.currentBet === 0
      ? state.blind.bb
      : state.currentBet + Math.max(state.minRaise, state.blind.bb)
  );
  const canRaise = maxTotalBet > state.currentBet && seat.chips > toCall;

  const strength =
    state.street === 'preflop'
      ? evaluatePreflopStrength(seat.holeCards)
      : evaluatePostflopStrength(seat.holeCards, state.communityCards);

  const potAfterCall = Math.max(1, state.pot + toCall);
  const potOdds = toCall / potAfterCall; // 0..1
  const stackRatio = toCall / Math.max(1, seat.chips);
  const rand = Math.random();

  const makeRaise = (multiplierOfPot: number): PlayerActionPayload => {
    if (!canRaise) {
      return { seatId: seat.id, type: canCheck ? 'check' : 'call' };
    }
    const desired =
      state.currentBet +
      Math.max(state.minRaise, Math.round(Math.max(state.pot, state.blind.bb * 2) * multiplierOfPot));
    const rounded = roundToUnit(desired, Math.max(10, Math.floor(state.blind.sb / 2)));
    const target = clamp(rounded, minRaiseTarget, maxTotalBet);
    if (target >= maxTotalBet) {
      return { seatId: seat.id, type: 'allin' };
    }
    return { seatId: seat.id, type: 'raise', raiseTo: target };
  };

  switch (personality) {
    case 'tight': {
      // Plays only premium/strong hands, folds quickly to pressure
      if (canCheck) {
        if (strength >= 0.78 && rand < 0.75) {
          return makeRaise(0.65);
        }
        return { seatId: seat.id, type: 'check' };
      }
      if (strength >= 0.86) {
        if (rand < 0.25 || stackRatio > 0.6) {
          return { seatId: seat.id, type: 'allin' };
        }
        return makeRaise(0.8);
      }
      if (strength >= 0.66 && stackRatio <= 0.35 && potOdds <= 0.32) {
        return { seatId: seat.id, type: 'call' };
      }
      if (strength >= 0.56 && toCall <= state.blind.bb) {
        return { seatId: seat.id, type: 'call' };
      }
      return { seatId: seat.id, type: 'fold' };
    }

    case 'bluffer': {
      // Loose-aggressive: bluffs weak hands with raises and occasional all-ins
      const isBluffWindow = rand < 0.36;
      const isMegaBluff = rand < 0.11;

      if (isMegaBluff && canRaise && state.street !== 'preflop') {
        return { seatId: seat.id, type: 'allin' };
      }
      if (canCheck) {
        if (strength >= 0.62 || isBluffWindow) {
          return makeRaise(0.6 + rand * 0.5);
        }
        return { seatId: seat.id, type: 'check' };
      }
      if (strength >= 0.74) {
        return rand < 0.3 ? { seatId: seat.id, type: 'allin' } : makeRaise(0.9);
      }
      if (isBluffWindow && stackRatio < 0.55 && canRaise) {
        return makeRaise(0.75);
      }
      if (strength >= 0.42 || toCall <= state.blind.bb * 2) {
        return { seatId: seat.id, type: 'call' };
      }
      return rand < 0.25 ? { seatId: seat.id, type: 'call' } : { seatId: seat.id, type: 'fold' };
    }

    case 'calling_station': {
      // Loves seeing the next card; rarely folds, rarely raises unless very strong
      if (canCheck) {
        if (strength >= 0.85 && rand < 0.55) {
          return makeRaise(0.5);
        }
        return { seatId: seat.id, type: 'check' };
      }
      if (strength >= 0.88 && rand < 0.45 && canRaise) {
        return makeRaise(0.6);
      }
      // Almost always calls unless massive overbet with total air
      if (strength < 0.22 && stackRatio > 0.65 && rand < 0.55) {
        return { seatId: seat.id, type: 'fold' };
      }
      return { seatId: seat.id, type: 'call' };
    }

    case 'chaos': {
      // Unpredictable: ignores math and randomly shoves all-in or folds
      const chaosRoll = Math.random();
      if (chaosRoll < 0.16 && seat.chips > 0) {
        return { seatId: seat.id, type: 'allin' };
      }
      if (chaosRoll < 0.38 && canRaise) {
        return makeRaise(0.4 + Math.random() * 1.1);
      }
      if (canCheck) {
        return { seatId: seat.id, type: 'check' };
      }
      if (chaosRoll < 0.76 || strength > 0.5) {
        return { seatId: seat.id, type: 'call' };
      }
      return { seatId: seat.id, type: 'fold' };
    }

    case 'balanced':
    default: {
      // Pot-odds & equity-driven GTO-inspired play
      const effectiveEquity = clamp(strength * 0.92 + (rand - 0.5) * 0.08, 0.05, 0.98);
      const evEdge = effectiveEquity - potOdds;

      if (canCheck) {
        if (effectiveEquity >= 0.72) {
          return makeRaise(0.65);
        }
        if (effectiveEquity >= 0.58 && rand < 0.35) {
          return makeRaise(0.5);
        }
        // Occasional balanced semi-bluff
        if (effectiveEquity < 0.35 && rand < 0.12 && canRaise) {
          return makeRaise(0.55);
        }
        return { seatId: seat.id, type: 'check' };
      }

      if (effectiveEquity >= 0.86) {
        if (stackRatio > 0.45 || rand < 0.28) {
          return { seatId: seat.id, type: 'allin' };
        }
        return makeRaise(0.8);
      }
      if (evEdge >= 0.22 && canRaise && rand < 0.6) {
        return makeRaise(0.65);
      }
      if (evEdge >= -0.02 || (toCall <= state.blind.bb && effectiveEquity >= 0.35)) {
        return { seatId: seat.id, type: 'call' };
      }
      return { seatId: seat.id, type: 'fold' };
    }
  }
}

/**
 * Returns a comfortable m HOLD'EM-style thinking duration in milliseconds
 * so players can comfortably follow each CPU's action, bet, and speech bubble.
 */
export function getCpuThinkDelayMs(personality?: PersonalityType, fastMode = false): number {
  const base = (() => {
    switch (personality) {
      case 'chaos':
        return 1150 + Math.random() * 450;
      case 'calling_station':
        return 1250 + Math.random() * 450;
      case 'bluffer':
        return 1400 + Math.random() * 500;
      case 'tight':
        return 1450 + Math.random() * 550;
      case 'balanced':
      default:
        return 1500 + Math.random() * 550;
    }
  })();
  return Math.round(fastMode ? base * 0.48 : base);
}
