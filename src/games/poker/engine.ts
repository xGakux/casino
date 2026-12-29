import type {
  ActionLogEntry,
  BlindConfig,
  ChipFlyEvent,
  CutInEvent,
  PersonalityType,
  PlayerActionPayload,
  PokerGameState,
  PokerSeat,
  PokerStreet,
  ShowdownWinner,
} from '../../types/poker';
import { generateCpuIdentity, PERSONALITIES, pickCpuSpeech } from './cpuProfiles';
import { calculateRequiredDeckCount, createShuffledDeck } from './deck';
import { evaluateBestHand } from './evaluator';
import { calculateSidePots } from './sidePots';

let uidSeq = 1;
function nextUid(prefix: string): string {
  uidSeq += 1;
  return `${prefix}-${Date.now()}-${uidSeq}`;
}

function appendLog(
  logs: ActionLogEntry[],
  text: string,
  tone: ActionLogEntry['tone'] = 'neutral'
): ActionLogEntry[] {
  const entry: ActionLogEntry = {
    id: nextUid('log'),
    text,
    tone,
    timestamp: Date.now(),
  };
  return [entry, ...logs].slice(0, 40);
}

export function getBlindsForLevel(
  level: number,
  startingSb: number,
  startingBb: number
): { sb: number; bb: number } {
  const multipliers = [1, 2, 3, 5, 8, 12, 20, 30, 50, 80, 120];
  const idx = Math.max(0, level - 1);
  if (idx < multipliers.length) {
    return {
      sb: startingSb * multipliers[idx],
      bb: startingBb * multipliers[idx],
    };
  }
  const extraSteps = idx - (multipliers.length - 1);
  const factor = Math.pow(1.5, extraSteps);
  const baseSb = startingSb * multipliers[multipliers.length - 1];
  const baseBb = startingBb * multipliers[multipliers.length - 1];
  return {
    sb: Math.round((baseSb * factor) / 50) * 50,
    bb: Math.round((baseBb * factor) / 50) * 50,
  };
}

export interface CreateInitialTableParams {
  humanId: string;
  humanName: string;
  humanChips: number;
  humanDebtCount: number;
  initialCpuCount?: number;
  cpuInitialStack: number;
  startingSmallBlind: number;
  startingBigBlind: number;
  handsPerBlindLevel: number;
}

export function createInitialPokerState(
  params: CreateInitialTableParams
): PokerGameState {
  const cpuCount = params.initialCpuCount ?? 5;
  const seats: PokerSeat[] = [];

  const humanSeat: PokerSeat = {
    id: params.humanId,
    seatIndex: 0,
    name: params.humanName,
    isHuman: true,
    isCpu: false,
    avatar: '♠️',
    accentColor: '#22d3ee',
    chips: Math.max(0, params.humanChips),
    currentBet: 0,
    totalCommitted: 0,
    holeCards: [],
    status: params.humanChips > 0 ? 'active' : 'busted',
    hasActed: false,
    isThinking: false,
    debtCount: params.humanDebtCount,
  };
  seats.push(humanSeat);

  const existingNames = new Set<string>([params.humanName]);
  const initialPersonalities: PersonalityType[] = [
    'tight',
    'bluffer',
    'calling_station',
    'balanced',
    'chaos',
  ];

  let cpuCounter = 0;
  for (let i = 0; i < cpuCount; i++) {
    const preferred = i < initialPersonalities.length ? initialPersonalities[i] : undefined;
    const identity = generateCpuIdentity(cpuCounter, existingNames, preferred);
    existingNames.add(identity.name);
    cpuCounter += 1;

    seats.push({
      id: `cpu-${cpuCounter}`,
      seatIndex: i + 1,
      name: identity.name,
      isHuman: false,
      isCpu: true,
      personality: identity.personality,
      avatar: identity.avatar,
      accentColor: identity.accentColor,
      chips: params.cpuInitialStack,
      currentBet: 0,
      totalCommitted: 0,
      holeCards: [],
      status: 'active',
      hasActed: false,
      isThinking: false,
      debtCount: 0,
    });
  }

  const blind: BlindConfig = {
    level: 1,
    sb: params.startingSmallBlind,
    bb: params.startingBigBlind,
    handsPerLevel: Math.max(2, params.handsPerBlindLevel),
  };

  return {
    handNumber: 0,
    street: 'idle',
    seats,
    communityCards: [],
    deck: [],
    deckCount: calculateRequiredDeckCount(seats.length),
    dealerSeatIndex: 0,
    sbSeatIndex: 1,
    bbSeatIndex: seats.length > 2 ? 2 : 0,
    activeSeatIndex: null,
    currentBet: 0,
    minRaise: params.startingBigBlind,
    pot: 0,
    sidePots: [],
    blind,
    winners: [],
    bustedCpuNames: [],
    pendingReplacementSeats: [],
    logs: [
      {
        id: nextUid('log'),
        text: `テーブル準備完了！${seats.length}名でプレイ可能です。`,
        tone: 'system',
        timestamp: Date.now(),
      },
    ],
    lastCutIn: null,
    chipFlyQueue: [],
    humanSpectating: false,
    humanBusted: params.humanChips <= 0,
    cpuCounter,
  };
}

export function addHumanPlayerToTable(
  state: PokerGameState,
  guest: { id: string; name: string; chips: number; debtCount: number }
): PokerGameState {
  const existing = state.seats.find((s) => s.id === guest.id);
  if (existing) {
    return {
      ...state,
      seats: state.seats.map((s) =>
        s.id === guest.id ? { ...s, name: guest.name } : s
      ),
    };
  }

  const inHand = state.street !== 'idle' && state.street !== 'showdown';
  const newSeat: PokerSeat = {
    id: guest.id,
    seatIndex: state.seats.length,
    name: guest.name,
    isHuman: true,
    isCpu: false,
    avatar: '💎',
    accentColor: '#38bdf8',
    chips: Math.max(0, guest.chips),
    currentBet: 0,
    totalCommitted: 0,
    holeCards: [],
    status: guest.chips <= 0 ? 'busted' : inHand ? 'sitting_out' : 'active',
    hasActed: false,
    isThinking: false,
    debtCount: guest.debtCount,
    justJoined: true,
  };

  const seats = [...state.seats, newSeat];
  const deckCount = calculateRequiredDeckCount(seats.length);
  return {
    ...state,
    seats,
    deckCount,
    logs: appendLog(
      state.logs,
      `🎉 オンラインプレイヤー ${guest.name} がテーブルに参加しました！`,
      'system'
    ),
  };
}

export function addCpuToTable(
  state: PokerGameState,
  cpuStack: number,
  preferredPersonality?: PersonalityType
): PokerGameState {
  const existingNames = new Set(state.seats.map((s) => s.name));
  const nextCounter = state.cpuCounter + 1;
  const identity = generateCpuIdentity(
    nextCounter - 1,
    existingNames,
    preferredPersonality
  );

  const inHand = state.street !== 'idle' && state.street !== 'showdown';
  const newSeat: PokerSeat = {
    id: `cpu-${nextCounter}`,
    seatIndex: state.seats.length,
    name: identity.name,
    isHuman: false,
    isCpu: true,
    personality: identity.personality,
    avatar: identity.avatar,
    accentColor: identity.accentColor,
    chips: Math.max(cpuStack, state.blind.bb * 25),
    currentBet: 0,
    totalCommitted: 0,
    holeCards: [],
    status: inHand ? 'sitting_out' : 'active',
    hasActed: false,
    isThinking: false,
    debtCount: 0,
    justJoined: true,
    speech: '参戦するぜ！',
    speechId: Date.now(),
  };

  const seats = [...state.seats, newSeat];
  const deckCount = calculateRequiredDeckCount(seats.length);
  const personalityMeta = PERSONALITIES[identity.personality];
  const deckNotice =
    deckCount > state.deckCount
      ? `（人数増加により自動で ${deckCount} デッキ体制へ拡張！）`
      : '';

  return {
    ...state,
    seats,
    deckCount,
    cpuCounter: nextCounter,
    logs: appendLog(
      state.logs,
      `${identity.name}【${personalityMeta.shortLabelJa}】がテーブルに参加！${deckNotice}`,
      'system'
    ),
    lastCutIn: {
      id: nextUid('cutin'),
      type: 'cpu_join',
      title: `NEW CHALLENGER`,
      subtitle: `${identity.name}（${personalityMeta.labelJa}）参戦${deckNotice}`,
      accent: identity.accentColor,
      avatar: identity.avatar,
      seatId: newSeat.id,
    },
  };
}

/**
 * Removes CPU seat(s) from the poker table (keeps at least 2 total players).
 * Safely handles removals both between hands and mid-hand (prefers folded/sitting-out CPUs first).
 */
export function removeCpuFromTable(
  state: PokerGameState,
  count = 1
): PokerGameState {
  let seats = [...state.seats];
  let removedNames: string[] = [];
  let activeSeatId =
    state.activeSeatIndex !== null ? state.seats[state.activeSeatIndex]?.id ?? null : null;
  const dealerSeatId = state.seats[state.dealerSeatIndex]?.id ?? null;
  const sbSeatId = state.seats[state.sbSeatIndex]?.id ?? null;
  const bbSeatId = state.seats[state.bbSeatIndex]?.id ?? null;

  const inHand = state.street !== 'idle' && state.street !== 'showdown';

  for (let i = 0; i < count && seats.length > 2; i++) {
    // Prefer removing sitting_out / folded / busted CPUs first so mid-hand disruption is minimal
    let removeIdx = -1;
    for (let idx = seats.length - 1; idx >= 0; idx--) {
      if (
        seats[idx].isCpu &&
        (seats[idx].status === 'sitting_out' ||
          seats[idx].status === 'folded' ||
          seats[idx].status === 'busted')
      ) {
        removeIdx = idx;
        break;
      }
    }
    if (removeIdx === -1) {
      for (let idx = seats.length - 1; idx >= 0; idx--) {
        if (seats[idx].isCpu && seats[idx].id !== activeSeatId) {
          removeIdx = idx;
          break;
        }
      }
    }
    if (removeIdx === -1) {
      for (let idx = seats.length - 1; idx >= 0; idx--) {
        if (seats[idx].isCpu) {
          removeIdx = idx;
          break;
        }
      }
    }
    if (removeIdx === -1) break;

    const [removed] = seats.splice(removeIdx, 1);
    removedNames.push(removed.name);
    if (removed.id === activeSeatId) {
      activeSeatId = null;
    }
  }

  if (removedNames.length === 0) return state;

  seats = seats.map((s, idx) => ({ ...s, seatIndex: idx }));
  const deckCount = calculateRequiredDeckCount(seats.length);

  const remapIndex = (id: string | null, fallback: number): number => {
    if (!id) return Math.min(fallback, seats.length - 1);
    const found = seats.findIndex((s) => s.id === id);
    return found >= 0 ? found : Math.min(fallback, seats.length - 1);
  };

  const dealerSeatIndex = remapIndex(dealerSeatId, 0);
  const sbSeatIndex = remapIndex(sbSeatId, 0);
  const bbSeatIndex = remapIndex(bbSeatId, Math.min(1, seats.length - 1));

  let activeSeatIndex: number | null =
    activeSeatId !== null ? seats.findIndex((s) => s.id === activeSeatId) : null;
  if (activeSeatIndex === -1) activeSeatIndex = null;

  const logs = appendLog(
    state.logs,
    `CPU ${removedNames.length} 名（${removedNames.slice(0, 3).join('・')}${removedNames.length > 3 ? ' 他' : ''}）が退出しました（現在 ${seats.length} 名）`,
    'system'
  );

  const nextState: PokerGameState = {
    ...state,
    seats,
    deckCount,
    dealerSeatIndex,
    sbSeatIndex,
    bbSeatIndex,
    activeSeatIndex,
    logs,
  };

  if (inHand) {
    const contenders = seats.filter((s) => s.status === 'active' || s.status === 'allin');
    if (contenders.length === 1) {
      return resolveSingleWinner(nextState, contenders[0].id);
    }
    if (activeSeatIndex === null) {
      const nextAct = seats.findIndex(
        (s) => s.status === 'active' && s.chips > 0 && (!s.hasActed || s.currentBet < state.currentBet)
      );
      return {
        ...nextState,
        activeSeatIndex: nextAct >= 0 ? nextAct : null,
      };
    }
  }

  return nextState;
}

function findNextIndexMatching(
  seats: PokerSeat[],
  fromIndex: number,
  predicate: (seat: PokerSeat) => boolean
): number {
  const len = seats.length;
  for (let offset = 1; offset <= len; offset++) {
    const idx = (fromIndex + offset) % len;
    if (predicate(seats[idx])) return idx;
  }
  return -1;
}

function isHandEligible(seat: PokerSeat): boolean {
  return seat.chips > 0 && seat.status !== 'busted' && seat.status !== 'sitting_out';
}

function canStillAct(seat: PokerSeat): boolean {
  return seat.status === 'active' && seat.chips > 0;
}

function isContender(seat: PokerSeat): boolean {
  return seat.status === 'active' || seat.status === 'allin';
}

export function startNewHand(
  state: PokerGameState,
  config: {
    cpuDefaultStack: number;
    startingSb: number;
    startingBb: number;
  }
): PokerGameState {
  let logs = [...state.logs];
  let cpuCounter = state.cpuCounter;
  const existingNames = new Set(
    state.seats
      .filter((s) => !(s.isCpu && (s.chips <= 0 || s.status === 'busted')))
      .map((s) => s.name)
  );

  const replacementNotices: string[] = [];

  // 1. Replace any busted CPUs with brand-new CPUs of a DIFFERENT personality & name
  let seats: PokerSeat[] = state.seats.map((seat) => {
    if (seat.isCpu && (seat.chips <= 0 || seat.status === 'busted')) {
      cpuCounter += 1;
      const identity = generateCpuIdentity(
        cpuCounter - 1,
        existingNames,
        undefined,
        seat.personality
      );
      existingNames.add(identity.name);
      const refillStack = Math.max(config.cpuDefaultStack, state.blind.bb * 40);
      replacementNotices.push(
        `${identity.name}【${PERSONALITIES[identity.personality].shortLabelJa}】`
      );
      return {
        id: `cpu-${cpuCounter}`,
        seatIndex: seat.seatIndex,
        name: identity.name,
        isHuman: false,
        isCpu: true,
        personality: identity.personality,
        avatar: identity.avatar,
        accentColor: identity.accentColor,
        chips: refillStack,
        currentBet: 0,
        totalCommitted: 0,
        holeCards: [],
        status: 'active',
        hasActed: false,
        lastAction: undefined,
        lastActionAmount: undefined,
        speech: '新参者だがよろしく！',
        speechId: Date.now() + seat.seatIndex,
        isThinking: false,
        debtCount: 0,
        justJoined: true,
        isWinner: false,
        wonAmount: undefined,
        evaluatedHand: undefined,
      };
    }

    // Reset surviving/waiting seats for the new hand
    const isHumanOut =
      seat.isHuman && (state.humanSpectating || state.humanBusted || seat.chips <= 0);
    return {
      ...seat,
      currentBet: 0,
      totalCommitted: 0,
      holeCards: [],
      status: isHumanOut ? (state.humanSpectating ? 'sitting_out' : 'busted') : 'active',
      hasActed: false,
      lastAction: undefined,
      lastActionAmount: undefined,
      speech: undefined,
      isThinking: false,
      justJoined: false,
      isWinner: false,
      wonAmount: undefined,
      evaluatedHand: undefined,
    };
  });

  if (replacementNotices.length > 0) {
    logs = appendLog(
      logs,
      `新CPU補充: ${replacementNotices.join(' / ')} が着席しました。`,
      'system'
    );
  }

  // Ensure at least 2 eligible players exist (auto-add CPU if only 1 player remains)
  let eligibleSeats = seats.filter(isHandEligible);
  while (eligibleSeats.length < 2) {
    cpuCounter += 1;
    const identity = generateCpuIdentity(cpuCounter - 1, existingNames);
    existingNames.add(identity.name);
    const added: PokerSeat = {
      id: `cpu-${cpuCounter}`,
      seatIndex: seats.length,
      name: identity.name,
      isHuman: false,
      isCpu: true,
      personality: identity.personality,
      avatar: identity.avatar,
      accentColor: identity.accentColor,
      chips: Math.max(config.cpuDefaultStack, state.blind.bb * 40),
      currentBet: 0,
      totalCommitted: 0,
      holeCards: [],
      status: 'active',
      hasActed: false,
      isThinking: false,
      debtCount: 0,
      justJoined: true,
    };
    seats = [...seats, added];
    eligibleSeats = seats.filter(isHandEligible);
  }

  const handNumber = state.handNumber + 1;

  // 2. Blind auto-level-up calculation
  const newLevel = Math.floor((handNumber - 1) / state.blind.handsPerLevel) + 1;
  const leveledUp = newLevel > state.blind.level;
  const nextBlinds = getBlindsForLevel(newLevel, config.startingSb, config.startingBb);
  const blind: BlindConfig = {
    ...state.blind,
    level: newLevel,
    sb: nextBlinds.sb,
    bb: nextBlinds.bb,
  };

  let lastCutIn: CutInEvent | null = null;
  if (leveledUp) {
    logs = appendLog(
      logs,
      `BLIND UP! Level ${blind.level}: SB ${blind.sb.toLocaleString()} / BB ${blind.bb.toLocaleString()}`,
      'system'
    );
    lastCutIn = {
      id: nextUid('cutin'),
      type: 'blind_up',
      title: `BLIND LEVEL ${blind.level}`,
      subtitle: `SB ${blind.sb.toLocaleString()} / BB ${blind.bb.toLocaleString()} に上昇！`,
      accent: '#f59e0b',
    };
  }

  // 3. Multi-deck auto scaling
  const deckCount = calculateRequiredDeckCount(eligibleSeats.length);
  const deck = createShuffledDeck(deckCount);

  // 4. Rotate Dealer / SB / BB
  const dealerSeatIndex =
    state.handNumber === 0
      ? findNextIndexMatching(seats, seats.length - 1, isHandEligible)
      : findNextIndexMatching(seats, state.dealerSeatIndex, isHandEligible);

  const isHeadsUp = eligibleSeats.length === 2;
  const sbSeatIndex = isHeadsUp
    ? dealerSeatIndex
    : findNextIndexMatching(seats, dealerSeatIndex, isHandEligible);
  const bbSeatIndex = findNextIndexMatching(seats, sbSeatIndex, isHandEligible);

  // 5. Post blinds
  let pot = 0;
  const chipFlyQueue: ChipFlyEvent[] = [];

  const postBlind = (seatIdx: number, amount: number, kind: 'sb' | 'bb'): number => {
    const s = seats[seatIdx];
    const posted = Math.min(s.chips, amount);
    const remaining = s.chips - posted;
    seats[seatIdx] = {
      ...s,
      chips: remaining,
      currentBet: s.currentBet + posted,
      totalCommitted: s.totalCommitted + posted,
      status: remaining === 0 ? 'allin' : 'active',
      lastAction: kind,
      lastActionAmount: posted,
      hasActed: false,
    };
    pot += posted;
    if (posted > 0) {
      chipFlyQueue.push({
        id: nextUid('fly'),
        fromSeatId: s.id,
        toSeatId: 'pot',
        amount: posted,
      });
    }
    return posted;
  };

  const sbPosted = postBlind(sbSeatIndex, blind.sb, 'sb');
  const bbPosted = postBlind(bbSeatIndex, blind.bb, 'bb');

  // 6. Deal 2 hole cards to each eligible seat
  for (let i = 0; i < seats.length; i++) {
    if (seats[i].status === 'active' || seats[i].status === 'allin') {
      const c1 = deck.pop()!;
      const c2 = deck.pop()!;
      seats[i] = {
        ...seats[i],
        holeCards: [c1, c2],
      };
    }
  }

  const currentBet = Math.max(sbPosted, bbPosted);
  const sidePots = calculateSidePots(seats);

  // 7. Determine first actor preflop
  let firstActor = isHeadsUp
    ? canStillAct(seats[sbSeatIndex])
      ? sbSeatIndex
      : findNextIndexMatching(seats, sbSeatIndex, canStillAct)
    : findNextIndexMatching(seats, bbSeatIndex, canStillAct);

  // Check if betting is already closed (e.g. everyone all-in from blinds)
  const actableSeats = seats.filter(canStillAct);
  if (
    actableSeats.length === 0 ||
    (actableSeats.length === 1 && actableSeats[0].currentBet >= currentBet)
  ) {
    firstActor = -1;
  }

  logs = appendLog(
    logs,
    `--- Hand #${handNumber} 開始 (SB ${blind.sb} / BB ${blind.bb}${deckCount > 1 ? ` / ${deckCount}デック` : ''}) ---`,
    'system'
  );

  return {
    ...state,
    handNumber,
    street: 'preflop',
    seats,
    communityCards: [],
    deck,
    deckCount,
    dealerSeatIndex,
    sbSeatIndex,
    bbSeatIndex,
    activeSeatIndex: firstActor >= 0 ? firstActor : null,
    currentBet,
    minRaise: blind.bb,
    pot,
    sidePots,
    blind,
    winners: [],
    bustedCpuNames: [],
    pendingReplacementSeats: [],
    logs,
    lastCutIn,
    chipFlyQueue,
    cpuCounter,
  };
}

export function setSeatThinking(
  state: PokerGameState,
  seatId: string,
  thinking: boolean
): PokerGameState {
  return {
    ...state,
    seats: state.seats.map((s) =>
      s.id === seatId ? { ...s, isThinking: thinking } : { ...s, isThinking: false }
    ),
  };
}

export function applyPlayerAction(
  state: PokerGameState,
  action: PlayerActionPayload
): PokerGameState {
  if (state.activeSeatIndex === null || state.street === 'idle' || state.street === 'showdown') {
    return state;
  }

  const actor = state.seats[state.activeSeatIndex];
  if (!actor || actor.id !== action.seatId || !canStillAct(actor)) {
    return state;
  }

  const seats = state.seats.map((s) => ({ ...s, isThinking: false }));
  const seat = seats[state.activeSeatIndex];
  let currentBet = state.currentBet;
  let minRaise = state.minRaise;
  let pot = state.pot;
  let logs = [...state.logs];
  let lastCutIn: CutInEvent | null = null;
  const chipFlyQueue: ChipFlyEvent[] = [];

  const toCall = Math.max(0, currentBet - seat.currentBet);
  const maxTotal = seat.currentBet + seat.chips;

  let effectiveAction = action.type;
  let addedChips = 0;

  // Normalize invalid check to fold/call safely
  if (effectiveAction === 'check' && toCall > 0) {
    effectiveAction = 'call';
  }

  if (effectiveAction === 'fold') {
    seat.status = 'folded';
    seat.hasActed = true;
    seat.lastAction = 'fold';
    seat.lastActionAmount = 0;
    logs = appendLog(logs, `${seat.name} がフォールド`, 'action');
  } else if (effectiveAction === 'check') {
    seat.hasActed = true;
    seat.lastAction = 'check';
    seat.lastActionAmount = 0;
    logs = appendLog(logs, `${seat.name} がチェック`, 'action');
  } else if (effectiveAction === 'call') {
    addedChips = Math.min(seat.chips, toCall);
    seat.chips -= addedChips;
    seat.currentBet += addedChips;
    seat.totalCommitted += addedChips;
    pot += addedChips;
    seat.hasActed = true;
    if (seat.chips === 0) {
      seat.status = 'allin';
      seat.lastAction = 'allin';
      effectiveAction = 'allin';
      seat.lastActionAmount = seat.currentBet;
      logs = appendLog(
        logs,
        `${seat.name} がコール ALL-IN！ (${addedChips.toLocaleString()})`,
        'allin'
      );
      lastCutIn = {
        id: nextUid('cutin'),
        type: 'allin',
        title: 'ALL-IN !!',
        subtitle: `${seat.name} が全チップ ${seat.totalCommitted.toLocaleString()} を賭けた！`,
        accent: '#f43f5e',
        avatar: seat.avatar,
        seatId: seat.id,
      };
    } else {
      seat.lastAction = 'call';
      seat.lastActionAmount = addedChips;
      logs = appendLog(
        logs,
        `${seat.name} がコール (${addedChips.toLocaleString()})`,
        'action'
      );
    }
  } else if (effectiveAction === 'raise' || effectiveAction === 'allin') {
    const minTarget = Math.min(
      maxTotal,
      currentBet === 0 ? state.blind.bb : currentBet + Math.max(minRaise, state.blind.bb)
    );
    const targetBet =
      effectiveAction === 'allin'
        ? maxTotal
        : Math.max(minTarget, Math.min(maxTotal, Math.round(action.raiseTo ?? minTarget)));

    addedChips = Math.max(0, targetBet - seat.currentBet);
    seat.chips -= addedChips;
    seat.currentBet += addedChips;
    seat.totalCommitted += addedChips;
    pot += addedChips;
    seat.hasActed = true;

    const raiseDelta = seat.currentBet - currentBet;
    if (raiseDelta > 0) {
      if (raiseDelta >= minRaise) {
        minRaise = raiseDelta;
      }
      currentBet = seat.currentBet;
      // Re-open action for other active seats
      for (const other of seats) {
        if (other.id !== seat.id && other.status === 'active') {
          other.hasActed = false;
        }
      }
    }

    if (seat.chips === 0) {
      seat.status = 'allin';
      seat.lastAction = 'allin';
      effectiveAction = 'allin';
      seat.lastActionAmount = seat.currentBet;
      logs = appendLog(
        logs,
        `${seat.name} が ALL-IN！ (合計 ${seat.currentBet.toLocaleString()})`,
        'allin'
      );
      lastCutIn = {
        id: nextUid('cutin'),
        type: 'allin',
        title: 'ALL-IN !!',
        subtitle: `${seat.name} が全額勝負！ (ベット ${seat.currentBet.toLocaleString()})`,
        accent: '#f43f5e',
        avatar: seat.avatar,
        seatId: seat.id,
      };
    } else {
      seat.lastAction = 'raise';
      seat.lastActionAmount = seat.currentBet;
      logs = appendLog(
        logs,
        `${seat.name} が ${seat.currentBet.toLocaleString()} にレイズ！`,
        'action'
      );
    }
  }

  if (addedChips > 0) {
    chipFlyQueue.push({
      id: nextUid('fly'),
      fromSeatId: seat.id,
      toSeatId: 'pot',
      amount: addedChips,
    });
  }

  if (seat.isCpu && seat.personality) {
    seat.speech = pickCpuSpeech(seat.personality, effectiveAction);
    seat.speechId = Date.now() + Math.floor(Math.random() * 1000);
  }

  const sidePots = calculateSidePots(seats);

  const intermediateState: PokerGameState = {
    ...state,
    seats,
    currentBet,
    minRaise,
    pot,
    sidePots,
    logs,
    lastCutIn,
    chipFlyQueue,
  };

  return checkRoundCompletionOrNextActor(intermediateState, state.activeSeatIndex);
}

function checkRoundCompletionOrNextActor(
  state: PokerGameState,
  lastActorIndex: number
): PokerGameState {
  const contenders = state.seats.filter(isContender);

  // Everyone else folded -> single winner immediately
  if (contenders.length === 1) {
    return resolveSingleWinner(state, contenders[0].id);
  }

  const actable = state.seats.filter(canStillAct);
  const allActableSettled = actable.every(
    (s) => s.hasActed && s.currentBet === state.currentBet
  );

  // If 0 active players left, or only 1 active player who already matched currentBet, betting is closed
  const runoutNeeded =
    actable.length === 0 ||
    (actable.length === 1 && actable[0].currentBet >= state.currentBet);

  if (runoutNeeded) {
    return {
      ...state,
      activeSeatIndex: null,
    };
  }

  if (allActableSettled) {
    return advanceToNextStreet(state);
  }

  const nextActor = findNextIndexMatching(
    state.seats,
    lastActorIndex,
    (s) => canStillAct(s) && (!s.hasActed || s.currentBet < state.currentBet)
  );

  if (nextActor === -1) {
    return advanceToNextStreet(state);
  }

  return {
    ...state,
    activeSeatIndex: nextActor,
  };
}

/**
 * Advances the board by one street (preflop->flop->turn->river->showdown).
 * Used both at the end of a normal betting round and step-by-step during all-in runouts.
 */
export function advanceToNextStreet(state: PokerGameState): PokerGameState {
  if (state.street === 'idle' || state.street === 'showdown') {
    return state;
  }

  const contenders = state.seats.filter(isContender);
  if (contenders.length === 1) {
    return resolveSingleWinner(state, contenders[0].id);
  }

  if (state.street === 'river') {
    return resolveShowdown(state);
  }

  const deck = [...state.deck];
  const communityCards = [...state.communityCards];
  let nextStreet: PokerStreet = state.street;
  let logs = [...state.logs];

  // Burn 1 card if available
  if (deck.length > 0) deck.pop();

  if (state.street === 'preflop') {
    nextStreet = 'flop';
    for (let i = 0; i < 3; i++) {
      if (deck.length > 0) communityCards.push(deck.pop()!);
    }
    logs = appendLog(logs, '--- FLOP が開かれました ---', 'system');
  } else if (state.street === 'flop') {
    nextStreet = 'turn';
    if (deck.length > 0) communityCards.push(deck.pop()!);
    logs = appendLog(logs, '--- TURN が開かれました ---', 'system');
  } else if (state.street === 'turn') {
    nextStreet = 'river';
    if (deck.length > 0) communityCards.push(deck.pop()!);
    logs = appendLog(logs, '--- RIVER が開かれました ---', 'system');
  }

  const seats = state.seats.map((s) => ({
    ...s,
    currentBet: 0,
    hasActed: false,
    isThinking: false,
    lastAction: s.status === 'active' ? undefined : s.lastAction,
    lastActionAmount: s.status === 'active' ? undefined : s.lastActionAmount,
  }));

  const actable = seats.filter(canStillAct);
  // If fewer than 2 players can still make bets, keep activeSeatIndex null so UI steps through runout
  const firstActor =
    actable.length >= 2
      ? findNextIndexMatching(seats, state.dealerSeatIndex, canStillAct)
      : -1;

  return {
    ...state,
    street: nextStreet,
    deck,
    communityCards,
    seats,
    currentBet: 0,
    minRaise: state.blind.bb,
    activeSeatIndex: firstActor >= 0 ? firstActor : null,
    logs,
    chipFlyQueue: [],
  };
}

function finalizeBustChecks(
  state: PokerGameState,
  seats: PokerSeat[],
  logs: ActionLogEntry[],
  winners: ShowdownWinner[],
  chipFlyQueue: ChipFlyEvent[],
  existingCutIn: CutInEvent | null
): PokerGameState {
  const bustedCpuNames: string[] = [];
  const pendingReplacementSeats: number[] = [];
  let humanBusted = state.humanBusted;
  let cutIn = existingCutIn;

  const updatedSeats = seats.map((s) => {
    if (s.chips <= 0 && s.status !== 'sitting_out') {
      if (s.isCpu) {
        bustedCpuNames.push(s.name);
        pendingReplacementSeats.push(s.seatIndex);
        logs = appendLog(
          logs,
          `💥 ${s.name} がゲームオーバー（BUST）！次ハンドで新CPUが補充されます。`,
          'bust'
        );
        return {
          ...s,
          chips: 0,
          status: 'busted' as const,
          speech: s.personality ? pickCpuSpeech(s.personality, 'bust') : '破産した…',
          speechId: Date.now() + s.seatIndex + 500,
        };
      } else if (s.isHuman) {
        humanBusted = true;
        logs = appendLog(logs, `💀 ${s.name} のチップが0になりました（BUST）！`, 'bust');
        return {
          ...s,
          chips: 0,
          status: 'busted' as const,
        };
      }
    }
    return s;
  });

  if (bustedCpuNames.length > 0) {
    cutIn = {
      id: nextUid('cutin'),
      type: 'cpu_bust',
      title: 'PLAYER BUST !!',
      subtitle: `${bustedCpuNames.join('・')} がゲームオーバー！次ハンドで新メンバー補充`,
      accent: '#ef4444',
    };
  }

  return {
    ...state,
    street: 'showdown',
    seats: updatedSeats,
    activeSeatIndex: null,
    winners,
    bustedCpuNames,
    pendingReplacementSeats,
    logs,
    lastCutIn: cutIn,
    chipFlyQueue,
    humanBusted,
  };
}

function resolveSingleWinner(
  state: PokerGameState,
  winnerSeatId: string
): PokerGameState {
  const totalPot = state.pot;
  const chipFlyQueue: ChipFlyEvent[] = [];
  let logs = [...state.logs];

  const seats = state.seats.map((s) => {
    if (s.id === winnerSeatId) {
      chipFlyQueue.push({
        id: nextUid('fly'),
        fromSeatId: 'pot',
        toSeatId: s.id,
        amount: totalPot,
      });
      return {
        ...s,
        chips: s.chips + totalPot,
        isWinner: true,
        wonAmount: totalPot,
        speech: s.isCpu && s.personality ? pickCpuSpeech(s.personality, 'win') : s.speech,
        speechId: s.isCpu ? Date.now() + 99 : s.speechId,
      };
    }
    return s;
  });

  const winnerSeat = seats.find((s) => s.id === winnerSeatId)!;
  logs = appendLog(
    logs,
    `🏆 ${winnerSeat.name} が全員フォールドにより ${totalPot.toLocaleString()} チップ獲得！`,
    'win'
  );

  const winners: ShowdownWinner[] = [
    {
      seatId: winnerSeat.id,
      seatName: winnerSeat.name,
      amount: totalPot,
      potIndex: 0,
      handNameJa: '全員フォールド勝利',
      bestFiveIds: [],
    },
  ];

  const victoryCutIn: CutInEvent = {
    id: nextUid('cutin'),
    type: 'victory',
    title: `${winnerSeat.name} WINS!`,
    subtitle: `+${totalPot.toLocaleString()} チップ獲得（全員フォールド）`,
    accent: '#22d3ee',
    avatar: winnerSeat.avatar,
    seatId: winnerSeat.id,
  };

  return finalizeBustChecks(state, seats, logs, winners, chipFlyQueue, victoryCutIn);
}

export function resolveShowdown(state: PokerGameState): PokerGameState {
  const seats = state.seats.map((s) => ({ ...s, isThinking: false }));
  const pots = calculateSidePots(seats);
  let logs = [...state.logs];
  const chipFlyQueue: ChipFlyEvent[] = [];
  const winners: ShowdownWinner[] = [];

  // Evaluate hands for all remaining contenders
  for (const seat of seats) {
    if (isContender(seat) && seat.holeCards.length >= 2 && state.communityCards.length >= 3) {
      seat.evaluatedHand = evaluateBestHand([...seat.holeCards, ...state.communityCards]);
    }
  }

  const totalWonBySeat = new Map<string, number>();

  // Distance clockwise from dealer (for odd-chip rule)
  const seatDistanceFromDealer = (seatIndex: number): number => {
    const len = seats.length;
    return (seatIndex - state.dealerSeatIndex - 1 + len * 2) % len;
  };

  pots.forEach((pot, potIdx) => {
    const eligibleSeats = seats.filter(
      (s) => pot.eligibleSeatIds.includes(s.id) && s.evaluatedHand
    );
    if (eligibleSeats.length === 0) return;

    let bestScore = -1;
    for (const s of eligibleSeats) {
      if (s.evaluatedHand!.score > bestScore) {
        bestScore = s.evaluatedHand!.score;
      }
    }

    const potWinners = eligibleSeats
      .filter((s) => s.evaluatedHand!.score === bestScore)
      .sort(
        (a, b) =>
          seatDistanceFromDealer(a.seatIndex) - seatDistanceFromDealer(b.seatIndex)
      );

    const share = Math.floor(pot.amount / potWinners.length);
    let remainder = pot.amount - share * potWinners.length;

    for (const w of potWinners) {
      const award = share + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder -= 1;

      w.chips += award;
      totalWonBySeat.set(w.id, (totalWonBySeat.get(w.id) ?? 0) + award);

      chipFlyQueue.push({
        id: nextUid('fly'),
        fromSeatId: 'pot',
        toSeatId: w.id,
        amount: award,
      });

      winners.push({
        seatId: w.id,
        seatName: w.name,
        amount: award,
        potIndex: potIdx,
        handNameJa: w.evaluatedHand!.descriptionJa,
        bestFiveIds: w.evaluatedHand!.bestFiveIds,
      });

      const potLabel = potIdx === 0 ? 'メインポット' : `サイドポット#${potIdx}`;
      logs = appendLog(
        logs,
        `🏆 ${w.name} が【${w.evaluatedHand!.descriptionJa}】で ${potLabel} (${award.toLocaleString()}) を獲得！`,
        'win'
      );
    }
  });

  for (const s of seats) {
    const won = totalWonBySeat.get(s.id) ?? 0;
    if (won > 0) {
      s.isWinner = true;
      s.wonAmount = won;
      if (s.isCpu && s.personality) {
        s.speech = pickCpuSpeech(s.personality, 'win');
        s.speechId = Date.now() + s.seatIndex + 200;
      }
    }
  }

  const mainWinner = winners[0];
  const victoryCutIn: CutInEvent | null = mainWinner
    ? {
        id: nextUid('cutin'),
        type: 'victory',
        title:
          winners.filter((w) => w.potIndex === 0).length > 1
            ? 'SPLIT POT!'
            : `${mainWinner.seatName} WINS!`,
        subtitle: `${mainWinner.handNameJa} (+${(totalWonBySeat.get(mainWinner.seatId) ?? mainWinner.amount).toLocaleString()})`,
        accent: '#22d3ee',
        seatId: mainWinner.seatId,
      }
    : null;

  return finalizeBustChecks(state, seats, logs, winners, chipFlyQueue, victoryCutIn);
}

export function enterSpectateMode(state: PokerGameState): PokerGameState {
  return {
    ...state,
    humanSpectating: true,
    seats: state.seats.map((s) =>
      s.isHuman ? { ...s, status: 'sitting_out' } : s
    ),
    logs: appendLog(state.logs, '観戦モードへ移行しました。', 'system'),
  };
}

export function restartHumanWithDebt(
  state: PokerGameState,
  rebuyAmount: number
): PokerGameState {
  return {
    ...state,
    humanBusted: false,
    humanSpectating: false,
    seats: state.seats.map((s) =>
      s.isHuman
        ? {
            ...s,
            chips: rebuyAmount,
            debtCount: s.debtCount + 1,
            status:
              state.street === 'idle' || state.street === 'showdown'
                ? 'active'
                : 'sitting_out',
          }
        : s
    ),
    logs: appendLog(
      state.logs,
      `💸 借金リスタート！+${rebuyAmount.toLocaleString()} チップでテーブルに再起しました！`,
      'system'
    ),
  };
}
