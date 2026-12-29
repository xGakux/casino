import type { PersonalityType, Rank, Suit } from '../../types/poker';
import { generateCpuIdentity, PERSONALITIES } from '../poker/cpuProfiles';
import { RANKS, shuffleCards, SUITS, suitToSymbol } from '../poker/deck';

export interface DaifugoRulesConfig {
  /** 同数字4枚出しで強さ反転 */
  revolution: boolean;
  /** 8を出すと強制的に場を流して親継続 */
  eightCut: boolean;
  /** ジョーカー（最強単騎＆ワイルドカード）あり */
  jokers: boolean;
  /** ジョーカー単騎に ♠3 で勝って場を流せる */
  spade3Return: boolean;
  /** J(11)を出すと場が流れるまで一時革命 */
  elevenBack: boolean;
  /** 同じマークが2回続くと場が流れるまでスート縛り発生 */
  suitBind: boolean;
}

export const DEFAULT_DAIFUGO_RULES: DaifugoRulesConfig = {
  revolution: true,
  eightCut: true,
  jokers: true,
  spade3Return: true,
  elevenBack: false,
  suitBind: false,
};

export const DAIFUGO_RULE_META: {
  key: keyof DaifugoRulesConfig;
  labelJa: string;
  shortJa: string;
  descJa: string;
}[] = [
  {
    key: 'revolution',
    labelJa: '革命（4枚出し）',
    shortJa: '革命',
    descJa: '同じ数字を4枚以上出すとカードの強さが反転（3最強・2最弱）。もう一度4枚で革命返し。',
  },
  {
    key: 'eightCut',
    labelJa: '8切り',
    shortJa: '8切り',
    descJa: '8を含むカードを出すと強制的に場を流し、自分の親番から続けられます。',
  },
  {
    key: 'jokers',
    labelJa: 'ジョーカーあり',
    shortJa: 'ジョーカー',
    descJa: '1デッキにつき2枚のジョーカーを使用。単騎最強＆ペア等のワイルドカードになります。',
  },
  {
    key: 'spade3Return',
    labelJa: 'スペ3返し',
    shortJa: '♠3返し',
    descJa: 'ジョーカー単騎に対して「♠3」を出すと勝利し、場を流せます。',
  },
  {
    key: 'elevenBack',
    labelJa: '11バック（Jバック）',
    shortJa: '11バック',
    descJa: 'J（11）を出すと、その場が流れるまでの間だけカードの強さが一時反転します。',
  },
  {
    key: 'suitBind',
    labelJa: 'スート縛り',
    shortJa: '縛り',
    descJa: '同じマークのカードが2回連続で出ると、場が流れるまで同じマークしか出せなくなります。',
  },
];

const DAIFUGO_RULES_KEY = 'neon_lounge_daifugo_rules_v1';

export function loadDaifugoRules(): DaifugoRulesConfig {
  try {
    const raw = localStorage.getItem(DAIFUGO_RULES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DaifugoRulesConfig>;
      return {
        revolution: parsed.revolution ?? DEFAULT_DAIFUGO_RULES.revolution,
        eightCut: parsed.eightCut ?? DEFAULT_DAIFUGO_RULES.eightCut,
        jokers: parsed.jokers ?? DEFAULT_DAIFUGO_RULES.jokers,
        spade3Return: parsed.spade3Return ?? DEFAULT_DAIFUGO_RULES.spade3Return,
        elevenBack: parsed.elevenBack ?? DEFAULT_DAIFUGO_RULES.elevenBack,
        suitBind: parsed.suitBind ?? DEFAULT_DAIFUGO_RULES.suitBind,
      };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_DAIFUGO_RULES };
}

export function saveDaifugoRules(rules: DaifugoRulesConfig): void {
  try {
    localStorage.setItem(DAIFUGO_RULES_KEY, JSON.stringify(rules));
  } catch {
    // ignore
  }
}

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
  isPureJokerSingle: boolean;
  suitsSignature: Suit[];
  isEightCut: boolean;
  triggersRevolution: boolean;
  triggersElevenBack: boolean;
  isSpade3Return: boolean;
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
  finishRank: number | null;
  wonChips: number;
  speech?: string;
  speechId?: number;
  isThinking: boolean;
}

export interface DaifugoGameState {
  roundNumber: number;
  phase: 'idle' | 'playing' | 'finished';
  rules: DaifugoRulesConfig;
  players: DaifugoPlayer[];
  activePlayerIndex: number;
  tablePlay: DaifugoPlay | null;
  lastPlayerId: string | null;
  revolution: boolean;
  elevenBackActive: boolean;
  boundSuits: Suit[] | null;
  deckCount: number;
  ante: number;
  pot: number;
  finishOrder: string[];
  banner: { id: string; title: string; subtitle: string; accent: string } | null;
  logs: string[];
  cpuCounter: number;
}

export function isStrengthReversed(
  revolution: boolean,
  elevenBackActive: boolean
): boolean {
  return revolution !== elevenBackActive;
}

/** Converts standard playing card rank to Daifugo power (3=3..A=14, 2=15, Joker=100). */
export function getCardPower(card: DaifugoCard, reversed: boolean): number {
  if (card.isJoker) return 100;
  const normal = card.rank === 2 ? 15 : card.rank; // 3..15
  if (!reversed) return normal;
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

export function sortHand(hand: DaifugoCard[], reversed: boolean): DaifugoCard[] {
  return [...hand].sort((a, b) => {
    const diff = getCardPower(a, reversed) - getCardPower(b, reversed);
    if (diff !== 0) return diff;
    return a.suit.localeCompare(b.suit);
  });
}

export function calculateDaifugoDeckCount(playerCount: number): number {
  return Math.max(1, Math.ceil((playerCount * 9) / 52));
}

function createDaifugoDeck(deckCount: number, includeJokers: boolean): DaifugoCard[] {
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
    if (includeJokers) {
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
  }
  return shuffleCards(cards);
}

function extractSuitsSignature(cards: DaifugoCard[]): Suit[] {
  return cards
    .filter((c): c is DaifugoCard & { suit: Suit } => !c.isJoker)
    .map((c) => c.suit)
    .sort();
}

function matchesBoundSuits(cards: DaifugoCard[], boundSuits: Suit[]): boolean {
  const nonJokers = cards.filter((c) => !c.isJoker);
  const jokerCount = cards.length - nonJokers.length;
  const remaining = [...boundSuits];

  for (const c of nonJokers) {
    const idx = remaining.indexOf(c.suit as Suit);
    if (idx === -1) return false;
    remaining.splice(idx, 1);
  }
  return remaining.length <= jokerCount;
}

/** Validates whether selected cards form a legal Daifugo play under the active rules. */
export function validateDaifugoSelection(
  selected: DaifugoCard[],
  tablePlay: DaifugoPlay | null,
  revolution: boolean,
  rules: DaifugoRulesConfig = DEFAULT_DAIFUGO_RULES,
  elevenBackActive = false,
  boundSuits: Suit[] | null = null
): {
  valid: boolean;
  reason?: string;
  effectiveStrength: number;
  isEightCut: boolean;
  triggersRevolution: boolean;
  triggersElevenBack: boolean;
  isSpade3Return: boolean;
} {
  const invalid = (reason: string) => ({
    valid: false,
    reason,
    effectiveStrength: 0,
    isEightCut: false,
    triggersRevolution: false,
    triggersElevenBack: false,
    isSpade3Return: false,
  });

  if (selected.length === 0) {
    return invalid('カードを選択してください');
  }

  const nonJokers = selected.filter((c) => !c.isJoker);
  if (nonJokers.length > 0) {
    const baseRank = nonJokers[0].rank;
    if (!nonJokers.every((c) => c.rank === baseRank)) {
      return invalid('同じ数字のカード（またはジョーカー）を組み合わせてください');
    }
  }

  if (tablePlay && selected.length !== tablePlay.count) {
    return invalid(`場と同じ ${tablePlay.count} 枚で出す必要があります`);
  }

  // Check Spade 3 Return against a single Joker
  const isSpade3Single =
    selected.length === 1 &&
    !selected[0].isJoker &&
    selected[0].suit === 'spades' &&
    selected[0].rank === 3;

  if (
    rules.spade3Return &&
    tablePlay &&
    tablePlay.isPureJokerSingle &&
    isSpade3Single
  ) {
    return {
      valid: true,
      effectiveStrength: 101,
      isEightCut: false,
      triggersRevolution: false,
      triggersElevenBack: false,
      isSpade3Return: true,
    };
  }

  // Suit Bind check (if active on current table)
  if (rules.suitBind && tablePlay && boundSuits && boundSuits.length > 0) {
    if (!matchesBoundSuits(selected, boundSuits)) {
      const sym = boundSuits.map(suitToSymbol).join('');
      return invalid(`スート縛り中（${sym}）！同じマークで出してください`);
    }
  }

  const reversed = isStrengthReversed(revolution, elevenBackActive);
  const effectiveStrength =
    nonJokers.length > 0 ? getCardPower(nonJokers[0], reversed) : 100;

  if (tablePlay && effectiveStrength <= tablePlay.effectiveStrength) {
    return invalid(
      reversed
        ? '強さ反転中（革命/11バック）！場より小さい数字を出してください'
        : '場のカードより強いカードを出してください'
    );
  }

  const isEightCut = rules.eightCut && nonJokers.some((c) => c.rank === 8);
  const triggersRevolution = rules.revolution && selected.length >= 4;
  const triggersElevenBack =
    rules.elevenBack && nonJokers.some((c) => c.rank === 11);

  return {
    valid: true,
    effectiveStrength,
    isEightCut,
    triggersRevolution,
    triggersElevenBack,
    isSpade3Return: false,
  };
}

/** Finds all legal plays for a given hand under active rules (sorted weakest-first). */
export function findLegalPlays(
  hand: DaifugoCard[],
  tablePlay: DaifugoPlay | null,
  revolution: boolean,
  rules: DaifugoRulesConfig = DEFAULT_DAIFUGO_RULES,
  elevenBackActive = false,
  boundSuits: Suit[] | null = null
): DaifugoCard[][] {
  const reversed = isStrengthReversed(revolution, elevenBackActive);
  const sorted = sortHand(hand, reversed);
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
    // If suitBind is active, prefer ordering matching suits first
    const orderedGroup = boundSuits
      ? [...group].sort((a, b) => {
          const aMatch = boundSuits.includes(a.suit as Suit) ? 0 : 1;
          const bMatch = boundSuits.includes(b.suit as Suit) ? 0 : 1;
          return aMatch - bMatch;
        })
      : group;

    const maxLen = orderedGroup.length + jokers.length;
    const minLen = requiredCount ?? 1;
    const endLen = requiredCount ?? Math.min(4, maxLen);

    for (let len = minLen; len <= endLen; len++) {
      if (len > maxLen) continue;
      const takeNatural = Math.min(orderedGroup.length, len);
      const needJokers = len - takeNatural;
      const combo = [
        ...orderedGroup.slice(0, takeNatural),
        ...jokers.slice(0, needJokers),
      ];
      if (
        validateDaifugoSelection(
          combo,
          tablePlay,
          revolution,
          rules,
          elevenBackActive,
          boundSuits
        ).valid
      ) {
        candidates.push(combo);
      }
    }
  }

  if (jokers.length > 0) {
    const jokerCount = requiredCount ?? 1;
    if (jokers.length >= jokerCount) {
      const combo = jokers.slice(0, jokerCount);
      if (
        validateDaifugoSelection(
          combo,
          tablePlay,
          revolution,
          rules,
          elevenBackActive,
          boundSuits
        ).valid
      ) {
        candidates.push(combo);
      }
    }
  }

  candidates.sort((a, b) => {
    const va = validateDaifugoSelection(
      a,
      tablePlay,
      revolution,
      rules,
      elevenBackActive,
      boundSuits
    );
    const vb = validateDaifugoSelection(
      b,
      tablePlay,
      revolution,
      rules,
      elevenBackActive,
      boundSuits
    );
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
  rules?: DaifugoRulesConfig;
}): DaifugoGameState {
  const cpuCount = params.initialCpuCount ?? 3;
  const rules = params.rules ?? loadDaifugoRules();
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
    rules,
    players,
    activePlayerIndex: 0,
    tablePlay: null,
    lastPlayerId: null,
    revolution: false,
    elevenBackActive: false,
    boundSuits: null,
    deckCount: calculateDaifugoDeckCount(players.length),
    ante: params.ante ?? 500,
    pot: 0,
    finishOrder: [],
    banner: null,
    logs: ['大富豪テーブル準備完了！ローカルルールはいつでも変更できます。'],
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
  anteOverride?: number,
  rulesOverride?: DaifugoRulesConfig
): DaifugoGameState {
  const ante = anteOverride ?? state.ante;
  const rules = rulesOverride ?? state.rules;
  const deckCount = calculateDaifugoDeckCount(state.players.length);
  const deck = createDaifugoDeck(deckCount, rules.jokers);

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

  let starter = players.findIndex((p) =>
    p.hand.some((c) => !c.isJoker && c.suit === 'diamonds' && c.rank === 3)
  );
  if (starter < 0) starter = 0;

  return {
    ...state,
    roundNumber: state.roundNumber + 1,
    phase: 'playing',
    rules,
    players,
    activePlayerIndex: starter,
    tablePlay: null,
    lastPlayerId: null,
    revolution: false,
    elevenBackActive: false,
    boundSuits: null,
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
    elevenBackActive: false,
    boundSuits: null,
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
  const check = validateDaifugoSelection(
    selected,
    state.tablePlay,
    state.revolution,
    state.rules,
    state.elevenBackActive,
    state.boundSuits
  );
  if (!check.valid) return state;

  let revolution = state.revolution;
  let elevenBackActive = state.elevenBackActive;
  let boundSuits = state.boundSuits;
  let banner = state.banner;
  let logs = [...state.logs];

  const suitsSig = extractSuitsSignature(selected);

  // Check Suit Bind activation (same exact non-joker suit signature twice in a row)
  if (
    state.rules.suitBind &&
    !boundSuits &&
    state.tablePlay &&
    suitsSig.length === selected.length &&
    state.tablePlay.suitsSignature.length === suitsSig.length &&
    suitsSig.every((s, idx) => s === state.tablePlay!.suitsSignature[idx])
  ) {
    boundSuits = suitsSig;
    const sym = suitsSig.map(suitToSymbol).join('');
    banner = {
      id: `df-bind-${Date.now()}`,
      title: `🔒 スート縛り (${sym})`,
      subtitle: `場が流れるまで ${sym} のみ出せます！`,
      accent: '#38bdf8',
    };
    logs = [`🔒 スート縛り発生 (${sym})！`, ...logs];
  }

  if (check.triggersRevolution) {
    revolution = !revolution;
    banner = {
      id: `df-rev-${Date.now()}`,
      title: revolution ? '⚡ 革命発生！！' : '⚡ 革命返し！！',
      subtitle: `${actor.name} が4枚出し！カードの強さが反転！`,
      accent: '#f43f5e',
    };
    logs = [`⚡ ${actor.name} が革命を起こした！`, ...logs];
  } else if (check.isSpade3Return) {
    banner = {
      id: `df-s3-${Date.now()}`,
      title: '♠️ スペ3返し！！',
      subtitle: `${actor.name} がジョーカーを撃破して場を流した！`,
      accent: '#22d3ee',
    };
    logs = [`♠️ ${actor.name} がスペ3返しで場を流した！`, ...logs];
  } else if (check.isEightCut) {
    banner = {
      id: `df-8cut-${Date.now()}`,
      title: '✂️ 8切り！',
      subtitle: `${actor.name} が場を流した！`,
      accent: '#22d3ee',
    };
    logs = [`✂️ ${actor.name} が8切りで場を流した！`, ...logs];
  } else if (check.triggersElevenBack && !elevenBackActive) {
    elevenBackActive = true;
    banner = {
      id: `df-11b-${Date.now()}`,
      title: '🔄 11バック発動！',
      subtitle: '場が流れるまでカードの強さが反転！',
      accent: '#a855f7',
    };
    logs = [`🔄 ${actor.name} が11バックを発動！`, ...logs];
  }

  const labelText = selected.map(daifugoRankLabel).join('・');
  logs = [`${actor.name} が [${labelText}] を出した`, ...logs];

  const clearsTableImmediately = check.isEightCut || check.isSpade3Return;
  if (clearsTableImmediately) {
    elevenBackActive = false;
    boundSuits = null;
  }

  const reversed = isStrengthReversed(revolution, elevenBackActive);

  const finishOrder = [...state.finishOrder];
  const remainingHand = sortHand(
    actor.hand.filter((c) => !cardIds.includes(c.id)),
    reversed
  );
  const justFinished = remainingHand.length === 0;
  if (justFinished) {
    finishOrder.push(actor.id);
    logs = [`🎉 ${actor.name} が ${finishOrder.length}位 で上がり！`, ...logs];
  }

  const players = state.players.map((p, idx) => {
    const handSorted =
      idx === state.activePlayerIndex ? remainingHand : sortHand(p.hand, reversed);
    if (idx === state.activePlayerIndex) {
      return {
        ...p,
        hand: handSorted,
        passed: false,
        finishRank: justFinished ? finishOrder.length : p.finishRank,
        isThinking: false,
        speech: check.triggersRevolution
          ? '革命だぁ！！'
          : check.isSpade3Return
          ? 'スペ3返しだ！'
          : check.isEightCut
          ? '8切りで流すぜ！'
          : check.triggersElevenBack
          ? '11バック！'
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
      passed: clearsTableImmediately ? false : p.passed,
      isThinking: false,
    };
  });

  const remainingPlayers = players.filter(
    (p) => p.finishRank === null && p.hand.length > 0
  );
  if (remainingPlayers.length <= 1) {
    return finalizeDaifugoRound(state, players, finishOrder, logs);
  }

  if (clearsTableImmediately) {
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
      elevenBackActive: false,
      boundSuits: null,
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
    isPureJokerSingle: selected.length === 1 && selected[0].isJoker,
    suitsSignature: suitsSig,
    isEightCut: false,
    triggersRevolution: check.triggersRevolution,
    triggersElevenBack: check.triggersElevenBack,
    isSpade3Return: false,
  };

  const nextIdx = findNextActivePlayer(players, state.activePlayerIndex, true);
  if (nextIdx === -1 || players[nextIdx].id === actor.id) {
    const clearedPlayers = players.map((p) => ({
      ...p,
      passed: false,
      hand: sortHand(p.hand, revolution),
    }));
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
      elevenBackActive: false,
      boundSuits: null,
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
    elevenBackActive,
    boundSuits,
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

  const unpassed = players.filter(
    (p) => p.finishRank === null && p.hand.length > 0 && !p.passed
  );

  const shouldClear =
    unpassed.length === 0 ||
    (unpassed.length === 1 && unpassed[0].id === state.lastPlayerId);

  if (shouldClear) {
    const cleared = players.map((p) => ({
      ...p,
      passed: false,
      hand: sortHand(p.hand, state.revolution),
    }));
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
      elevenBackActive: false,
      boundSuits: null,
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
  const legal = findLegalPlays(
    player.hand,
    state.tablePlay,
    state.revolution,
    state.rules,
    state.elevenBackActive,
    state.boundSuits
  );
  if (legal.length === 0) return 'pass';

  const personality = player.personality ?? 'balanced';

  if (!state.tablePlay) {
    if (personality === 'chaos' || personality === 'bluffer') {
      const idx = Math.floor(Math.random() * Math.min(3, legal.length));
      return legal[idx].map((c) => c.id);
    }
    return legal[0].map((c) => c.id);
  }

  if (personality === 'tight' && player.hand.length > 4) {
    const weakest = legal[0];
    const power = validateDaifugoSelection(
      weakest,
      state.tablePlay,
      state.revolution,
      state.rules,
      state.elevenBackActive,
      state.boundSuits
    ).effectiveStrength;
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
