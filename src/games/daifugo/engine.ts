import type { PersonalityType, Rank, Suit } from '../../types/poker';
import { generateCpuIdentity, PERSONALITIES } from '../poker/cpuProfiles';
import { RANKS, shuffleCards, SUITS } from '../poker/deck';

export interface DaifugoCard {
  id: string;
  suit: Suit | 'joker';
  /** 3..14 (14=A), 15=2, 16=JOKER in standard ordering */
  rank: Rank | 15 | 16;
  isJoker: boolean;
  deckIndex: number;
}

export interface DaifugoPlay {
  playerId: string;
  playerName: string;
  cards: DaifugoCard[];
  effectiveStrength: number;
  count: number;
  isEightCut: boolean;
  triggersRevolution: boolean;
}

export interface DaifugoPlayer {
  id: string;
  name: string;
  isHuman: boolean;
  isCpu: boolean;
  personality?: PersonalityType;
  avatar: string;
  accentColor: string;
  chips: number;
  hand: DaifugoCard[];
  passed: boolean;
  finishRank: number | null; // 1 = 大富豪, 2 = 富豪...
  wonChips: number;
  speech?: string;
  speechId?: number;
  isThinking: boolean;
}

export interface DaifugoGameState {
  roundNumber: number;
  phase: 'idle' | 'playing' | 'finished';
  players: DaifugoPlayer[];
  activePlayerIndex: number;
  tablePlay: DaifugoPlay | null;
  lastPlayerId: string | null;
  revolution: boolean;
  deckCount: number;
  ante: number;
  pot: number;
  finishOrder: string[];
  banner: { id: string; title: string; subtitle: string; accent: string } | null;
  logs: string[];
  cpuCounter: number;
}

/** Converts standard playing card rank (2..14) to Daifugo power (3=3..A=14, 2=15, Joker=16). */
export function getCardPower(card: DaifugoCard, revolution: boolean): number {
  if (card.isJoker) return 100; // Joker is always strongest
  const normal = card.rank === 2 ? 15 : card.rank; // 3..15
  if (!revolution) return normal;
  // Reversed: 3(3)->15, 4(4)->14 ... 2(15)->3
  return 18 - normal;
}

export function daifugoRankLabel(card: DaifugoCard): string {
  if (card.isJoker) return 'JK';
  switch (card.rank) {
    case 14:
      return 'A';
    case 13:
      return 'K';
    case 12:
      return 'Q';
    case 11:
      return 'J';
    case 15:
      return '2';
    default:
      return String(card.rank);
  }
}

export function sortHand(hand: DaifugoCard[], revolution: boolean): DaifugoCard[] {
  return [...hand].sort((a, b) => {
    const diff = getCardPower(a, revolution) - getCardPower(b, revolution);
    if (diff !== 0) return diff;
    return a.suit.localeCompare(b.suit);
  });
}

export function calculateDaifugoDeckCount(playerCount: number): number {
  // Aim for at least 8 cards per player (54 cards per deck including 2 jokers)
  return Math.max(1, Math.ceil((playerCount * 9) / 54));
}

function createDaifugoDeck(deckCount: number): DaifugoCard[] {
  const cards: DaifugoCard[] = [];
  for (let d = 0; d < deckCount; d++) {
    for (const suit of SUITS) {
      for (const r of RANKS) {
        cards.push({
          id: `df-d${d}-${suit}-${r}`,
          suit,
          rank: r === 2 ? 15 : r,
          isJoker: false,
          deckIndex: d,
        });
      }
    }
    // 2 Jokers per deck
    cards.push({
      id: `df-d${d}-joker-1`,
      suit: 'joker',
      rank: 16,
      isJoker: true,
      deckIndex: d,
    });
    cards.push({
      id: `df-d${d}-joker-2`,
      suit: 'joker',
      rank: 16,
      isJoker: true,
      deckIndex: d,
    });
  }
  return shuffleCards(cards);
}

/** Validates whether selected cards form a legal Daifugo play against the current table. */
export function validateDaifugoSelection(
  selected: DaifugoCard[],
  tablePlay: DaifugoPlay | null,
  revolution: boolean
): {
  valid: boolean;
  reason?: string;
  effectiveStrength: number;
  isEightCut: boolean;
  triggersRevolution: boolean;
} {
  if (selected.length === 0) {
    return {
      valid: false,
      reason: 'カードを選択してください',
      effectiveStrength: 0,
      isEightCut: false,
      triggersRevolution: false,
    };
  }

  const nonJokers = selected.filter((c) => !c.isJoker);
  // Check same-rank set (jokers act as wildcards)
  if (nonJokers.length > 0) {
    const baseRank = nonJokers[0].rank;
    const allSameRank = nonJokers.every((c) => c.rank === baseRank);
    if (!allSameRank) {
      return {
        valid: false,
        reason: '同じ数字のカード（またはジョーカー）を組み合わせてください',
        effectiveStrength: 0,
        isEightCut: false,
        triggersRevolution: false,
      };
    }
  }

  if (tablePlay && selected.length !== tablePlay.count) {
    return {
      valid: false,
      reason: `場と同じ ${tablePlay.count} 枚で出す必要があります`,
      effectiveStrength: 0,
      isEightCut: false,
      triggersRevolution: false,
    };
  }

  const effectiveStrength =
    nonJokers.length > 0
      ? getCardPower(nonJokers[0], revolution)
      : 100; // pure Joker(s)

  if (tablePlay && effectiveStrength <= tablePlay.effectiveStrength) {
    return {
      valid: false,
      reason: revolution
        ? '革命中です！場より小さい数字を出してください'
        : '場のカードより強いカードを出してください',
      effectiveStrength,
      isEightCut: false,
      triggersRevolution: false,
    };
  }

  const isEightCut = nonJokers.some((c) => c.rank === 8);
  const triggersRevolution = selected.length >= 4;

  return {
    valid: true,
    effectiveStrength,
    isEightCut,
    triggersRevolution,
  };
}

/** Finds all legal plays for a given hand (sorted weakest-first). */
export function findLegalPlays(
  hand: DaifugoCard[],
  tablePlay: DaifugoPlay | null,
  revolution: boolean
): DaifugoCard[][] {
  const sorted = sortHand(hand, revolution);
  const jokers = sorted.filter((c) => c.isJoker);
  const byRank = new Map<number, DaifugoCard[]>();

  for (const c of sorted) {
    if (c.isJoker) continue;
    const arr = byRank.get(c.rank) ?? [];
    arr.push(c);
    byRank.set(c.rank, arr);
  }

  const candidates: DaifugoCard[][] = [];
  const requiredCount = tablePlay?.count ?? null;

  for (const [, group] of byRank.entries()) {
    const maxLen = group.length + jokers.length;
    const minLen = requiredCount ?? 1;
    const endLen = requiredCount ?? Math.min(4, maxLen);

    for (let len = minLen; len <= endLen; len++) {
      if (len > maxLen) continue;
      const takeNatural = Math.min(group.length, len);
      const needJokers = len - takeNatural;
      const combo = [...group.slice(0, takeNatural), ...jokers.slice(0, needJokers)];
      const check = validateDaifugoSelection(combo, tablePlay, revolution);
      if (check.valid) {
        candidates.push(combo);
      }
    }
  }

  // Pure joker play
  if (jokers.length > 0) {
    const jokerCount = requiredCount ?? 1;
    if (jokers.length >= jokerCount) {
      const combo = jokers.slice(0, jokerCount);
      if (validateDaifugoSelection(combo, tablePlay, revolution).valid) {
        candidates.push(combo);
      }
    }
  }

  candidates.sort((a, b) => {
    const va = validateDaifugoSelection(a, tablePlay, revolution);
    const vb = validateDaifugoSelection(b, tablePlay, revolution);
    // Prefer larger sets when leading, otherwise weakest valid power
    if (!tablePlay && b.length !== a.length) return b.length - a.length;
    return va.effectiveStrength - vb.effectiveStrength;
  });

  return candidates;
}

export function createInitialDaifugoState(params: {
  humanId: string;
  humanName: string;
  humanChips: number;
  ante?: number;
  initialCpuCount?: number;
}): DaifugoGameState {
  const cpuCount = params.initialCpuCount ?? 3;
  const players: DaifugoPlayer[] = [
    {
      id: params.humanId,
      name: params.humanName || 'PLAYER',
      isHuman: true,
      isCpu: false,
      avatar: '👑',
      accentColor: '#22d3ee',
      chips: Math.max(0, params.humanChips),
      hand: [],
      passed: false,
      finishRank: null,
      wonChips: 0,
      isThinking: false,
    },
  ];

  const existingNames = new Set([players[0].name]);
  const archetypes: PersonalityType[] = [
    'tight',
    'bluffer',
    'balanced',
    'chaos',
    'calling_station',
  ];

  let cpuCounter = 0;
  for (let i = 0; i < cpuCount; i++) {
    const idn = generateCpuIdentity(
      cpuCounter,
      existingNames,
      archetypes[i % archetypes.length]
    );
    existingNames.add(idn.name);
    cpuCounter += 1;
    players.push({
      id: `df-cpu-${cpuCounter}`,
      name: idn.name,
      isHuman: false,
      isCpu: true,
      personality: idn.personality,
      avatar: idn.avatar,
      accentColor: idn.accentColor,
      chips: 10000,
      hand: [],
      passed: false,
      finishRank: null,
      wonChips: 0,
      isThinking: false,
    });
  }

  return {
    roundNumber: 0,
    phase: 'idle',
    players,
    activePlayerIndex: 0,
    tablePlay: null,
    lastPlayerId: null,
    revolution: false,
    deckCount: calculateDaifugoDeckCount(players.length),
    ante: params.ante ?? 500,
    pot: 0,
    finishOrder: [],
    banner: null,
    logs: ['大富豪テーブル準備完了！アンティを賭けて勝負しましょう。'],
    cpuCounter,
  };
}

export function addDaifugoCpu(
  state: DaifugoGameState,
  count = 1
): DaifugoGameState {
  let cpuCounter = state.cpuCounter;
  const existingNames = new Set(state.players.map((p) => p.name));
  const players = [...state.players];

  for (let i = 0; i < count; i++) {
    cpuCounter += 1;
    const idn = generateCpuIdentity(cpuCounter - 1, existingNames);
    existingNames.add(idn.name);
    players.push({
      id: `df-cpu-${cpuCounter}`,
      name: idn.name,
      isHuman: false,
      isCpu: true,
      personality: idn.personality,
      avatar: idn.avatar,
      accentColor: idn.accentColor,
      chips: 10000,
      hand: [],
      passed: state.phase === 'playing',
      finishRank: null,
      wonChips: 0,
      speech: '次ラウンドから参戦！',
      speechId: Date.now() + i,
      isThinking: false,
    });
  }

  const deckCount = calculateDaifugoDeckCount(players.length);
  return {
    ...state,
    players,
    deckCount,
    cpuCounter,
    logs: [
      `CPUを ${count} 名追加しました（計 ${players.length} 名 / ${deckCount} デッキ）`,
      ...state.logs,
    ].slice(0, 30),
  };
}

export function startDaifugoRound(
  state: DaifugoGameState,
  anteOverride?: number
): DaifugoGameState {
  const ante = anteOverride ?? state.ante;
  const deckCount = calculateDaifugoDeckCount(state.players.length);
  const deck = createDaifugoDeck(deckCount);

  let pot = 0;
  const players: DaifugoPlayer[] = state.players.map((p) => {
    const refillChips = p.isCpu && p.chips < ante ? 10000 : p.chips;
    const paid = Math.min(refillChips, ante);
    pot += paid;
    return {
      ...p,
      chips: refillChips - paid,
      hand: [],
      passed: false,
      finishRank: null,
      wonChips: 0,
      speech: undefined,
      isThinking: false,
    };
  });

  // Deal evenly (cap at 13 cards per player if huge multi-deck)
  const cardsPerPlayer = Math.min(13, Math.floor(deck.length / players.length));
  for (let c = 0; c < cardsPerPlayer; c++) {
    for (let i = 0; i < players.length; i++) {
      const card = deck.pop();
      if (card) players[i].hand.push(card);
    }
  }

  for (const p of players) {
    p.hand = sortHand(p.hand, false);
  }

  // Player holding 3 of diamonds (or first player) starts
  let starter = players.findIndex((p) =>
    p.hand.some((c) => !c.isJoker && c.suit === 'diamonds' && c.rank === 3)
  );
  if (starter < 0) starter = 0;

  return {
    ...state,
    roundNumber: state.roundNumber + 1,
    phase: 'playing',
    players,
    activePlayerIndex: starter,
    tablePlay: null,
    lastPlayerId: null,
    revolution: false,
    deckCount,
    ante,
    pot,
    finishOrder: [],
    banner: {
      id: `df-start-${Date.now()}`,
      title: `ROUND #${state.roundNumber + 1}`,
      subtitle: `${players[starter].name} からスタート！（POT ${pot.toLocaleString()}）`,
      accent: '#f59e0b',
    },
    logs: [
      `--- Round #${state.roundNumber + 1} 開始 (${players.length}名 / POT ${pot.toLocaleString()}) ---`,
      ...state.logs,
    ].slice(0, 30),
  };
}

function findNextActivePlayer(
  players: DaifugoPlayer[],
  fromIdx: number,
  skipPassed: boolean
): number {
  const n = players.length;
  for (let step = 1; step <= n; step++) {
    const idx = (fromIdx + step) % n;
    const p = players[idx];
    if (p.finishRank === null && p.hand.length > 0 && (!skipPassed || !p.passed)) {
      return idx;
    }
  }
  return -1;
}

function finalizeDaifugoRound(
  state: DaifugoGameState,
  players: DaifugoPlayer[],
  finishOrder: string[],
  logs: string[]
): DaifugoGameState {
  // Append remaining unfinished player(s) as lowest rank (大貧民)
  const finalOrder = [...finishOrder];
  for (const p of players) {
    if (!finalOrder.includes(p.id)) {
      finalOrder.push(p.id);
    }
  }

  const totalPot = state.pot;
  const firstAward =
    players.length >= 4 ? Math.round(totalPot * 0.65) : totalPot;
  const secondAward = players.length >= 4 ? totalPot - firstAward : 0;

  const updated = players.map((p) => {
    const rank = finalOrder.indexOf(p.id) + 1;
    const won = rank === 1 ? firstAward : rank === 2 ? secondAward : 0;
    return {
      ...p,
      finishRank: rank,
      chips: p.chips + won,
      wonChips: won,
      isThinking: false,
      speech:
        rank === 1
          ? '大富豪だぜ！！'
          : rank === finalOrder.length
          ? '大貧民かよ…'
          : p.speech,
      speechId: Date.now() + rank,
    };
  });

  const winner = updated.find((p) => p.finishRank === 1)!;

  return {
    ...state,
    phase: 'finished',
    players: updated,
    tablePlay: null,
    finishOrder: finalOrder,
    banner: {
      id: `df-win-${Date.now()}`,
      title: `👑 大富豪: ${winner.name}`,
      subtitle: `+${winner.wonChips.toLocaleString()} チップ獲得！`,
      accent: '#fbbf24',
    },
    logs: [
      `🏆 決着！1位(大富豪): ${winner.name} (+${winner.wonChips.toLocaleString()})`,
      ...logs,
    ].slice(0, 30),
  };
}

export function playDaifugoCards(
  state: DaifugoGameState,
  playerId: string,
  cardIds: string[]
): DaifugoGameState {
  if (state.phase !== 'playing') return state;
  const actor = state.players[state.activePlayerIndex];
  if (!actor || actor.id !== playerId) return state;

  const selected = actor.hand.filter((c) => cardIds.includes(c.id));
  const check = validateDaifugoSelection(selected, state.tablePlay, state.revolution);
  if (!check.valid) return state;

  let revolution = state.revolution;
  let banner = state.banner;
  let logs = [...state.logs];

  if (check.triggersRevolution) {
    revolution = !revolution;
    banner = {
      id: `df-rev-${Date.now()}`,
      title: revolution ? '⚡ 革命発生！！' : '⚡ 革命返し！！',
      subtitle: `${actor.name} が4枚出し！カードの強さが反転！`,
      accent: '#f43f5e',
    };
    logs = [`⚡ ${actor.name} が革命を起こした！`, ...logs];
  } else if (check.isEightCut) {
    banner = {
      id: `df-8cut-${Date.now()}`,
      title: '✂️ 8切り！',
      subtitle: `${actor.name} が場を流した！`,
      accent: '#22d3ee',
    };
    logs = [`✂️ ${actor.name} が8切りで場を流した！`, ...logs];
  }

  const labelText = selected.map(daifugoRankLabel).join('・');
  logs = [`${actor.name} が [${labelText}] を出した`, ...logs];

  const finishOrder = [...state.finishOrder];
  const remainingHand = sortHand(
    actor.hand.filter((c) => !cardIds.includes(c.id)),
    revolution
  );
  const justFinished = remainingHand.length === 0;
  if (justFinished) {
    finishOrder.push(actor.id);
    logs = [`🎉 ${actor.name} が ${finishOrder.length}位 で上がり！`, ...logs];
  }

  const players = state.players.map((p, idx) => {
    const handSorted = idx === state.activePlayerIndex ? remainingHand : sortHand(p.hand, revolution);
    if (idx === state.activePlayerIndex) {
      return {
        ...p,
        hand: handSorted,
        passed: false,
        finishRank: justFinished ? finishOrder.length : p.finishRank,
        isThinking: false,
        speech: check.triggersRevolution
          ? '革命だぁ！！'
          : check.isEightCut
          ? '8切りで流すぜ！'
          : justFinished
          ? '上がり！！'
          : p.isCpu
          ? 'これで行く！'
          : undefined,
        speechId: Date.now() + idx,
      };
    }
    return {
      ...p,
      hand: handSorted,
      passed: check.isEightCut ? false : p.passed,
      isThinking: false,
    };
  });

  // Check if only 1 (or 0) players remain with cards
  const remainingPlayers = players.filter((p) => p.finishRank === null && p.hand.length > 0);
  if (remainingPlayers.length <= 1) {
    return finalizeDaifugoRound(state, players, finishOrder, logs);
  }

  // 8-cut clears table and keeps turn on actor (or next active if actor just finished)
  if (check.isEightCut) {
    const nextIdx = justFinished
      ? findNextActivePlayer(players, state.activePlayerIndex, false)
      : state.activePlayerIndex;
    return {
      ...state,
      players,
      activePlayerIndex: nextIdx,
      tablePlay: null,
      lastPlayerId: null,
      revolution,
      finishOrder,
      banner,
      logs: logs.slice(0, 30),
    };
  }

  const newPlay: DaifugoPlay = {
    playerId: actor.id,
    playerName: actor.name,
    cards: selected,
    effectiveStrength: check.effectiveStrength,
    count: selected.length,
    isEightCut: false,
    triggersRevolution: check.triggersRevolution,
  };

  const nextIdx = findNextActivePlayer(players, state.activePlayerIndex, true);
  if (nextIdx === -1 || players[nextIdx].id === actor.id) {
    // Everyone else passed -> clear table
    const clearedPlayers = players.map((p) => ({ ...p, passed: false }));
    const leadIdx = justFinished
      ? findNextActivePlayer(clearedPlayers, state.activePlayerIndex, false)
      : state.activePlayerIndex;
    return {
      ...state,
      players: clearedPlayers,
      activePlayerIndex: leadIdx,
      tablePlay: null,
      lastPlayerId: null,
      revolution,
      finishOrder,
      banner,
      logs: ['場が流れました', ...logs].slice(0, 30),
    };
  }

  return {
    ...state,
    players,
    activePlayerIndex: nextIdx,
    tablePlay: newPlay,
    lastPlayerId: actor.id,
    revolution,
    finishOrder,
    banner,
    logs: logs.slice(0, 30),
  };
}

export function passDaifugoTurn(
  state: DaifugoGameState,
  playerId: string
): DaifugoGameState {
  if (state.phase !== 'playing' || !state.tablePlay) return state;
  const actor = state.players[state.activePlayerIndex];
  if (!actor || actor.id !== playerId) return state;

  let logs = [`${actor.name} がパス`, ...state.logs];
  const players = state.players.map((p, idx) =>
    idx === state.activePlayerIndex
      ? {
          ...p,
          passed: true,
          isThinking: false,
          speech: p.isCpu ? 'パスで…' : undefined,
          speechId: Date.now() + idx,
        }
      : { ...p, isThinking: false }
  );

  // Check if all other unfinished players have passed (or only lastPlayer remains unpassed)
  const unpassed = players.filter(
    (p) => p.finishRank === null && p.hand.length > 0 && !p.passed
  );

  const shouldClear =
    unpassed.length === 0 ||
    (unpassed.length === 1 && unpassed[0].id === state.lastPlayerId);

  if (shouldClear) {
    const cleared = players.map((p) => ({ ...p, passed: false }));
    let nextLeader = cleared.findIndex(
      (p) => p.id === state.lastPlayerId && p.finishRank === null && p.hand.length > 0
    );
    if (nextLeader < 0) {
      nextLeader = findNextActivePlayer(cleared, state.activePlayerIndex, false);
    }
    logs = [`場が流れました！次は ${cleared[nextLeader]?.name ?? ''} の親番`, ...logs];
    return {
      ...state,
      players: cleared,
      activePlayerIndex: nextLeader >= 0 ? nextLeader : 0,
      tablePlay: null,
      lastPlayerId: null,
      logs: logs.slice(0, 30),
    };
  }

  const nextIdx = findNextActivePlayer(players, state.activePlayerIndex, true);
  return {
    ...state,
    players,
    activePlayerIndex: nextIdx >= 0 ? nextIdx : 0,
    logs: logs.slice(0, 30),
  };
}

export function decideDaifugoCpuMove(
  state: DaifugoGameState,
  player: DaifugoPlayer
): string[] | 'pass' {
  const legal = findLegalPlays(player.hand, state.tablePlay, state.revolution);
  if (legal.length === 0) return 'pass';

  const personality = player.personality ?? 'balanced';

  // Leading an empty table
  if (!state.tablePlay) {
    if (personality === 'chaos' || personality === 'bluffer') {
      const idx = Math.floor(Math.random() * Math.min(3, legal.length));
      return legal[idx].map((c) => c.id);
    }
    return legal[0].map((c) => c.id);
  }

  // Tight player may pass if only very high card (2 or Joker) beats the table and still has many cards
  if (personality === 'tight' && player.hand.length > 4) {
    const weakest = legal[0];
    const power = validateDaifugoSelection(weakest, state.tablePlay, state.revolution)
      .effectiveStrength;
    if (power >= 15 && Math.random() < 0.55) {
      return 'pass';
    }
  }

  if (personality === 'chaos' && Math.random() < 0.35) {
    const pick = legal[legal.length - 1];
    return pick.map((c) => c.id);
  }

  return legal[0].map((c) => c.id);
}

export function getDaifugoTitle(rank: number | null, totalPlayers: number): string {
  if (!rank) return '';
  if (rank === 1) return '大富豪';
  if (rank === totalPlayers) return '大貧民';
  if (rank === 2) return '富豪';
  if (rank === totalPlayers - 1) return '貧民';
  return '平民';
}

export function getPersonalityShortLabel(personality?: PersonalityType): string {
  return personality ? PERSONALITIES[personality].shortLabelJa : '';
}
