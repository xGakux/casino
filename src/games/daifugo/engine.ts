import type { PersonalityType, Rank, Suit } from '../../types/poker';
import { generateCpuIdentity, PERSONALITIES } from '../poker/cpuProfiles';
import { RANKS, shuffleCards, SUITS, suitToSymbol } from '../poker/deck';

export interface DaifugoRulesConfig {
  /** 同数字4枚出し（または4枚階段）で強さ反転 */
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
  /** 同じマークで3枚以上の連番（階段）出し */
  stairs: boolean;
  /** 最強札（2/ジョーカー/革命時3/8切り8）での上がり禁止 */
  forbiddenFinish: boolean;
  /** 前回の大富豪が1位を逃すと即最下位に転落 */
  miyakoOchi: boolean;
  /** 次ラウンド開始時に大富豪⇔大貧民(2枚)・富豪⇔貧民(1枚)でカード交換 */
  cardExchange: boolean;
  /** 7を出すと出した枚数ぶん最弱カードを次の人へ渡す */
  sevenPass: boolean;
  /** 10を出すと出した枚数ぶん最弱カードを捨てられる */
  tenDiscard: boolean;
}

export const DEFAULT_DAIFUGO_RULES: DaifugoRulesConfig = {
  revolution: true,
  eightCut: true,
  jokers: true,
  spade3Return: true,
  elevenBack: true,
  suitBind: true,
  stairs: true,
  forbiddenFinish: true,
  miyakoOchi: true,
  cardExchange: true,
  sevenPass: true,
  tenDiscard: true,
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
    descJa: '同数字4枚以上（または4枚以上の階段）を出すと強さが反転。再発動で革命返し。',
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
    descJa: '1デッキにつき2枚のジョーカーを使用。単騎最強＆ペア・階段のワイルドカード。',
  },
  {
    key: 'spade3Return',
    labelJa: 'スペ3返し',
    shortJa: '♠3返し',
    descJa: 'ジョーカー単騎に対して「♠3」を出すと勝利し、場を流せます。',
  },
  {
    key: 'stairs',
    labelJa: '階段（3枚以上連番）',
    shortJa: '階段',
    descJa: '同じマークで3枚以上の連番（例：♠4・♠5・♠6、ジョーカー補完可）を出せます。',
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
    descJa: '同じマークが2回連続で出ると、場が流れるまで同じマークしか出せなくなります。',
  },
  {
    key: 'forbiddenFinish',
    labelJa: '反則上がり（禁止上がり）',
    shortJa: '反則上がり',
    descJa: '最強札（2・ジョーカー・革命時3・8切りの8）で上がると反則負け（最下位）になります。',
  },
  {
    key: 'miyakoOchi',
    labelJa: '都落ち',
    shortJa: '都落ち',
    descJa: '前ラウンドの大富豪（1位）以外の人が先に1位になると、前大富豪が即最下位に転落！',
  },
  {
    key: 'cardExchange',
    labelJa: 'カード交換',
    shortJa: 'カード交換',
    descJa: '次ラウンド開始時、大貧民の最強2枚⇔大富豪の最弱2枚（富豪⇔貧民1枚）を交換します。',
  },
  {
    key: 'sevenPass',
    labelJa: '7渡し',
    shortJa: '7渡し',
    descJa: '7を含むカードを出すと、出した枚数ぶん自分の最弱カードを次のプレイヤーへ押し付けます。',
  },
  {
    key: 'tenDiscard',
    labelJa: '10捨て',
    shortJa: '10捨て',
    descJa: '10を含むカードを出すと、出した枚数ぶん自分の最弱カードを場外へ捨てられます。',
  },
];

const DAIFUGO_RULES_KEY = 'neon_lounge_daifugo_rules_v2';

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
        stairs: parsed.stairs ?? DEFAULT_DAIFUGO_RULES.stairs,
        forbiddenFinish:
          parsed.forbiddenFinish ?? DEFAULT_DAIFUGO_RULES.forbiddenFinish,
        miyakoOchi: parsed.miyakoOchi ?? DEFAULT_DAIFUGO_RULES.miyakoOchi,
        cardExchange: parsed.cardExchange ?? DEFAULT_DAIFUGO_RULES.cardExchange,
        sevenPass: parsed.sevenPass ?? DEFAULT_DAIFUGO_RULES.sevenPass,
        tenDiscard: parsed.tenDiscard ?? DEFAULT_DAIFUGO_RULES.tenDiscard,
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
  isStairs: boolean;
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
  foulLost?: boolean;
  miyakoLost?: boolean;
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
  /** Players who lost early via foul finish or Miyako-Ochi (placed at the bottom). */
  foulOrder: string[];
  /** Previous round's final ranking (index 0 = prev Daifugo, last = prev Daihinmin). */
  prevFinishOrder: string[];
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

/** Converts card rank to Daifugo power (3=3..A=14, 2=15, Joker=100). */
export function getCardPower(card: DaifugoCard, reversed: boolean): number {
  if (card.isJoker) return 100;
  const normal = card.rank === 2 ? 15 : card.rank; // 3..15
  if (!reversed) return normal;
  return 18 - normal;
}

function getNormalSeqValue(card: DaifugoCard): number {
  return card.rank === 2 ? 15 : card.rank; // 3..15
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

/**
 * Checks whether selected cards (>=3) form a valid same-suit straight (階段),
 * allowing jokers to fill gaps or extend either end.
 */
function checkStairs(
  selected: DaifugoCard[],
  reversed: boolean
): { isStairs: boolean; suit?: Suit; effectiveStrength: number; ranksCovered: number[] } {
  if (selected.length < 3) {
    return { isStairs: false, effectiveStrength: 0, ranksCovered: [] };
  }
  const nonJokers = selected.filter((c) => !c.isJoker);
  const jokerCount = selected.length - nonJokers.length;
  if (nonJokers.length === 0) {
    return { isStairs: false, effectiveStrength: 0, ranksCovered: [] };
  }

  const suit = nonJokers[0].suit as Suit;
  if (!nonJokers.every((c) => c.suit === suit)) {
    return { isStairs: false, effectiveStrength: 0, ranksCovered: [] };
  }

  const seqVals = nonJokers.map(getNormalSeqValue).sort((a, b) => a - b);
  // Duplicate ranks cannot form a straight
  if (new Set(seqVals).size !== seqVals.length) {
    return { isStairs: false, effectiveStrength: 0, ranksCovered: [] };
  }

  const minVal = seqVals[0];
  const maxVal = seqVals[seqVals.length - 1];
  const internalGaps = maxVal - minVal + 1 - seqVals.length;
  if (internalGaps > jokerCount) {
    return { isStairs: false, effectiveStrength: 0, ranksCovered: [] };
  }

  const extraJokers = jokerCount - internalGaps;
  // Place extra jokers on the stronger end (high end in normal, low end in reversed)
  let start = minVal;
  let end = maxVal;
  if (!reversed) {
    const addHigh = Math.min(extraJokers, 15 - end);
    end += addHigh;
    start -= extraJokers - addHigh;
  } else {
    const addLow = Math.min(extraJokers, start - 3);
    start -= addLow;
    end += extraJokers - addLow;
  }

  if (start < 3 || end > 15) {
    return { isStairs: false, effectiveStrength: 0, ranksCovered: [] };
  }

  const ranksCovered: number[] = [];
  for (let v = start; v <= end; v++) ranksCovered.push(v);

  // Strength comparison: normal uses lowest normal value (higher sequence wins),
  // reversed uses reversed power of highest normal value (lower sequence wins).
  const effectiveStrength = !reversed ? start : 18 - end;
  return { isStairs: true, suit, effectiveStrength, ranksCovered };
}

function extractSuitsSignature(cards: DaifugoCard[], isStairs: boolean): Suit[] {
  const nonJokers = cards.filter((c): c is DaifugoCard & { suit: Suit } => !c.isJoker);
  if (isStairs && nonJokers.length > 0) {
    return [nonJokers[0].suit];
  }
  return nonJokers.map((c) => c.suit).sort();
}

function matchesBoundSuits(
  cards: DaifugoCard[],
  boundSuits: Suit[],
  isStairs: boolean
): boolean {
  const nonJokers = cards.filter((c) => !c.isJoker);
  if (isStairs) {
    return nonJokers.length > 0 && boundSuits.length === 1 && nonJokers[0].suit === boundSuits[0];
  }
  const jokerCount = cards.length - nonJokers.length;
  const remaining = [...boundSuits];

  for (const c of nonJokers) {
    const idx = remaining.indexOf(c.suit as Suit);
    if (idx === -1) return false;
    remaining.splice(idx, 1);
  }
  return remaining.length <= jokerCount;
}

/** Checks if finishing the game with these cards violates the Forbidden Finish (反則上がり) rule. */
export function isForbiddenFinishPlay(
  cards: DaifugoCard[],
  reversed: boolean,
  rules: DaifugoRulesConfig
): boolean {
  if (!rules.forbiddenFinish) return false;
  for (const c of cards) {
    if (c.isJoker) return true;
    if (!reversed && c.rank === 15) return true; // 2 in normal mode
    if (reversed && c.rank === 3) return true; // 3 in revolution/11-back mode
    if (rules.eightCut && c.rank === 8) return true; // 8-cut finish
  }
  return false;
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
  isStairs: boolean;
  effectiveStrength: number;
  isEightCut: boolean;
  triggersRevolution: boolean;
  triggersElevenBack: boolean;
  triggersSevenPass: boolean;
  triggersTenDiscard: boolean;
  isSpade3Return: boolean;
} {
  const invalid = (reason: string) => ({
    valid: false,
    reason,
    isStairs: false,
    effectiveStrength: 0,
    isEightCut: false,
    triggersRevolution: false,
    triggersElevenBack: false,
    triggersSevenPass: false,
    triggersTenDiscard: false,
    isSpade3Return: false,
  });

  if (selected.length === 0) {
    return invalid('カードを選択してください');
  }

  const reversed = isStrengthReversed(revolution, elevenBackActive);
  const nonJokers = selected.filter((c) => !c.isJoker);

  // Determine whether same-rank set or stairs
  const isSameRank =
    nonJokers.length === 0 ||
    nonJokers.every((c) => c.rank === nonJokers[0].rank);

  const stairsResult =
    rules.stairs && !isSameRank && selected.length >= 3
      ? checkStairs(selected, reversed)
      : { isStairs: false, effectiveStrength: 0, ranksCovered: [] };

  if (!isSameRank && !stairsResult.isStairs) {
    return invalid(
      rules.stairs
        ? '同じ数字の組み合わせ、または同マーク3枚以上の階段を選んでください'
        : '同じ数字のカード（またはジョーカー）を組み合わせてください'
    );
  }

  const isStairs = stairsResult.isStairs;

  if (tablePlay) {
    if (selected.length !== tablePlay.count) {
      return invalid(`場と同じ ${tablePlay.count} 枚で出す必要があります`);
    }
    if (tablePlay.isStairs !== isStairs) {
      return invalid(
        tablePlay.isStairs
          ? '階段の場には同じ枚数の階段で出してください'
          : '通常場には同じ数字の組み合わせで出してください'
      );
    }
  }

  // Spade 3 Return against a single Joker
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
      isStairs: false,
      effectiveStrength: 101,
      isEightCut: false,
      triggersRevolution: false,
      triggersElevenBack: false,
      triggersSevenPass: false,
      triggersTenDiscard: false,
      isSpade3Return: true,
    };
  }

  // Suit Bind enforcement
  if (rules.suitBind && tablePlay && boundSuits && boundSuits.length > 0) {
    if (!matchesBoundSuits(selected, boundSuits, isStairs)) {
      const sym = boundSuits.map(suitToSymbol).join('');
      return invalid(`スート縛り中（${sym}）！同じマークで出してください`);
    }
  }

  const effectiveStrength = isStairs
    ? stairsResult.effectiveStrength
    : nonJokers.length > 0
    ? getCardPower(nonJokers[0], reversed)
    : 100;

  if (tablePlay && effectiveStrength <= tablePlay.effectiveStrength) {
    return invalid(
      reversed
        ? '強さ反転中（革命/11バック）！場より小さい数字を出してください'
        : '場のカードより強いカードを出してください'
    );
  }

  const hasRank = (r: number) =>
    isStairs
      ? stairsResult.ranksCovered.includes(r)
      : nonJokers.some((c) => c.rank === r);

  const isEightCut = rules.eightCut && hasRank(8);
  const triggersRevolution = rules.revolution && selected.length >= 4;
  const triggersElevenBack = rules.elevenBack && hasRank(11);
  const triggersSevenPass = rules.sevenPass && hasRank(7);
  const triggersTenDiscard = rules.tenDiscard && hasRank(10);

  return {
    valid: true,
    isStairs,
    effectiveStrength,
    isEightCut,
    triggersRevolution,
    triggersElevenBack,
    triggersSevenPass,
    triggersTenDiscard,
    isSpade3Return: false,
  };
}

/** Finds all legal plays for a given hand under active rules (including stairs). */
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
  const candidates: DaifugoCard[][] = [];
  const requiredCount = tablePlay?.count ?? null;

  // 1. Same-rank sets (when table is empty or non-stairs)
  if (!tablePlay || !tablePlay.isStairs) {
    const byRank = new Map<number, DaifugoCard[]>();
    for (const c of sorted) {
      if (c.isJoker) continue;
      const arr = byRank.get(c.rank) ?? [];
      arr.push(c);
      byRank.set(c.rank, arr);
    }

    for (const [, group] of byRank.entries()) {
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
  }

  // 2. Stairs (when stairs rule is ON and table is empty or stairs)
  if (rules.stairs && (!tablePlay || tablePlay.isStairs)) {
    const bySuit = new Map<Suit, DaifugoCard[]>();
    for (const c of sorted) {
      if (c.isJoker) continue;
      const suit = c.suit as Suit;
      const arr = bySuit.get(suit) ?? [];
      if (!arr.some((x) => x.rank === c.rank)) {
        arr.push(c);
      }
      bySuit.set(suit, arr);
    }

    const lengthsToTry = requiredCount ? [requiredCount] : [3, 4];
    for (const [, suitCards] of bySuit.entries()) {
      const bySeq = new Map<number, DaifugoCard>();
      for (const c of suitCards) bySeq.set(getNormalSeqValue(c), c);

      for (const len of lengthsToTry) {
        if (len < 3) continue;
        for (let start = 3; start <= 15 - len + 1; start++) {
          const combo: DaifugoCard[] = [];
          let jokersUsed = 0;
          let possible = true;
          for (let v = start; v < start + len; v++) {
            const card = bySeq.get(v);
            if (card) {
              combo.push(card);
            } else if (jokersUsed < jokers.length) {
              combo.push(jokers[jokersUsed]);
              jokersUsed++;
            } else {
              possible = false;
              break;
            }
          }
          if (
            possible &&
            combo.length === len &&
            combo.some((c) => !c.isJoker) &&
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
    }
  }

  candidates.sort((a, b) => {
    // Avoid forbidden finish if possible when hand would empty
    const aFoul =
      a.length === hand.length && isForbiddenFinishPlay(a, reversed, rules) ? 1 : 0;
    const bFoul =
      b.length === hand.length && isForbiddenFinishPlay(b, reversed, rules) ? 1 : 0;
    if (aFoul !== bFoul) return aFoul - bFoul;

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
    foulOrder: [],
    prevFinishOrder: [],
    banner: null,
    logs: ['大富豪テーブル準備完了！12種のローカルルールを自由に設定できます。'],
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

/** Removes CPU player(s) down to a minimum of 2 total players (human + 1 CPU). */
export function removeDaifugoCpu(
  state: DaifugoGameState,
  count = 1
): DaifugoGameState {
  const players = [...state.players];
  let removed = 0;

  while (removed < count && players.length > 2) {
    let idxToRemove = -1;
    for (let i = players.length - 1; i >= 0; i--) {
      if (players[i].isCpu) {
        idxToRemove = i;
        break;
      }
    }
    if (idxToRemove === -1) break;
    players.splice(idxToRemove, 1);
    removed += 1;
  }

  if (removed === 0) return state;

  const deckCount = calculateDaifugoDeckCount(players.length);
  const remainingIds = new Set(players.map((p) => p.id));
  const finishOrder = state.finishOrder.filter((id) => remainingIds.has(id));
  const foulOrder = state.foulOrder.filter((id) => remainingIds.has(id));
  const prevFinishOrder = state.prevFinishOrder.filter((id) => remainingIds.has(id));

  let activePlayerIndex = Math.min(state.activePlayerIndex, players.length - 1);
  if (
    state.phase === 'playing' &&
    players[activePlayerIndex] &&
    (players[activePlayerIndex].finishRank !== null ||
      players[activePlayerIndex].hand.length === 0)
  ) {
    const nextIdx = findNextActivePlayer(players, activePlayerIndex, false);
    if (nextIdx >= 0) activePlayerIndex = nextIdx;
  }

  const logs = [
    `CPUを ${removed} 名退出させました（計 ${players.length} 名 / ${deckCount} デッキ）`,
    ...state.logs,
  ].slice(0, 30);

  if (state.phase === 'playing') {
    const remaining = players.filter((p) => p.finishRank === null && p.hand.length > 0);
    if (remaining.length <= 1) {
      return finalizeDaifugoRound(
        { ...state, players, deckCount, prevFinishOrder },
        players,
        finishOrder,
        foulOrder,
        logs
      );
    }
  }

  return {
    ...state,
    players,
    activePlayerIndex,
    deckCount,
    finishOrder,
    foulOrder,
    prevFinishOrder,
    logs,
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
      foulLost: false,
      miyakoLost: false,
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

  let logs = [
    `--- Round #${state.roundNumber + 1} 開始 (${players.length}名 / POT ${pot.toLocaleString()}) ---`,
    ...state.logs,
  ];
  let exchangeSubtitle = '';

  // Card Exchange (大富豪⇔大貧民 2 cards, 富豪⇔貧民 1 card)
  if (
    rules.cardExchange &&
    state.prevFinishOrder.length >= 4 &&
    players.length >= 4
  ) {
    const validPrev = state.prevFinishOrder.filter((id) =>
      players.some((p) => p.id === id)
    );
    if (validPrev.length >= 4) {
      const swapCards = (winnerId: string, loserId: string, count: number) => {
        const w = players.find((p) => p.id === winnerId);
        const l = players.find((p) => p.id === loserId);
        if (!w || !l || w.hand.length < count || l.hand.length < count) return;
        const wSorted = sortHand(w.hand, false);
        const lSorted = sortHand(l.hand, false);
        const wGives = wSorted.slice(0, count); // weakest from Daifugo
        const lGives = lSorted.slice(-count); // strongest from Daihinmin
        w.hand = sortHand([...wSorted.slice(count), ...lGives], false);
        l.hand = sortHand([...lSorted.slice(0, -count), ...wGives], false);
      };

      const dfId = validPrev[0];
      const dhId = validPrev[validPrev.length - 1];
      swapCards(dfId, dhId, 2);

      const fgId = validPrev[1];
      const hmId = validPrev[validPrev.length - 2];
      if (fgId !== dhId && hmId !== dfId && fgId !== hmId) {
        swapCards(fgId, hmId, 1);
      }
      logs = ['🔄 カード交換実施（大富豪⇔大貧民2枚 / 富豪⇔貧民1枚）', ...logs];
      exchangeSubtitle = '・カード交換済';
    }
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
    foulOrder: [],
    banner: {
      id: `df-start-${Date.now()}`,
      title: `ROUND #${state.roundNumber + 1}`,
      subtitle: `${players[starter].name} からスタート（POT ${pot.toLocaleString()}${exchangeSubtitle}）`,
      accent: '#f59e0b',
    },
    logs: logs.slice(0, 30),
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
  foulOrder: string[],
  logs: string[]
): DaifugoGameState {
  // Normal finishers -> remaining player(s) -> reverse foulOrder (first foul is lowest)
  const finalOrder: string[] = [...finishOrder];
  for (const p of players) {
    if (!finalOrder.includes(p.id) && !foulOrder.includes(p.id)) {
      finalOrder.push(p.id);
    }
  }
  for (const fid of [...foulOrder].reverse()) {
    if (!finalOrder.includes(fid)) {
      finalOrder.push(fid);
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
      speech: p.miyakoLost
        ? '都落ち…無念！'
        : p.foulLost
        ? '反則上がりやっちまった！'
        : rank === 1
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
    foulOrder,
    prevFinishOrder: finalOrder,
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

  const suitsSig = extractSuitsSignature(selected, check.isStairs);

  // Check Suit Bind activation
  if (
    state.rules.suitBind &&
    !boundSuits &&
    state.tablePlay &&
    suitsSig.length > 0 &&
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

  const prevReversed = isStrengthReversed(revolution, elevenBackActive);

  if (check.triggersRevolution) {
    revolution = !revolution;
    banner = {
      id: `df-rev-${Date.now()}`,
      title: revolution ? '⚡ 革命発生！！' : '⚡ 革命返し！！',
      subtitle: `${actor.name} が${check.isStairs ? '4枚階段' : '4枚出し'}！カードの強さが反転！`,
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

  const labelText = selected.map(daifugoRankLabel).join(check.isStairs ? '-' : '・');
  logs = [
    `${actor.name} が ${check.isStairs ? '階段' : ''}[${labelText}] を出した`,
    ...logs,
  ];

  const clearsTableImmediately = check.isEightCut || check.isSpade3Return;
  if (clearsTableImmediately) {
    elevenBackActive = false;
    boundSuits = null;
  }

  const reversed = isStrengthReversed(revolution, elevenBackActive);
  let remainingHand = sortHand(
    actor.hand.filter((c) => !cardIds.includes(c.id)),
    reversed
  );

  // 10-Discard: discard N weakest cards from remaining hand
  if (check.triggersTenDiscard && remainingHand.length > 0) {
    const discardCount = Math.min(selected.length, remainingHand.length);
    const discarded = remainingHand.slice(0, discardCount);
    remainingHand = remainingHand.slice(discardCount);
    logs = [
      `🗑️ 10捨て！${actor.name} が [${discarded.map(daifugoRankLabel).join('・')}] を捨てた`,
      ...logs,
    ];
    if (!check.triggersRevolution && !check.isEightCut) {
      banner = {
        id: `df-10d-${Date.now()}`,
        title: '🗑️ 10捨て！',
        subtitle: `${actor.name} が不要カード ${discardCount} 枚を破棄！`,
        accent: '#34d399',
      };
    }
  }

  // 7-Pass: pass N weakest cards to the next active player
  let cardsToPass: DaifugoCard[] = [];
  let passTargetIdx = -1;
  if (check.triggersSevenPass && remainingHand.length > 0) {
    passTargetIdx = findNextActivePlayer(state.players, state.activePlayerIndex, false);
    if (passTargetIdx >= 0 && passTargetIdx !== state.activePlayerIndex) {
      const passCount = Math.min(selected.length, remainingHand.length);
      cardsToPass = remainingHand.slice(0, passCount);
      remainingHand = remainingHand.slice(passCount);
      logs = [
        `🎁 7渡し！${actor.name} → ${state.players[passTargetIdx].name} へ ${passCount} 枚押し付け！`,
        ...logs,
      ];
      if (!check.triggersRevolution && !check.isEightCut) {
        banner = {
          id: `df-7p-${Date.now()}`,
          title: '🎁 7渡し！',
          subtitle: `${actor.name} が ${state.players[passTargetIdx].name} へ ${passCount} 枚渡した！`,
          accent: '#fbbf24',
        };
      }
    }
  }

  const finishOrder = [...state.finishOrder];
  const foulOrder = [...state.foulOrder];
  const justEmptied = remainingHand.length === 0;
  let isFoulFinish = false;

  if (justEmptied) {
    isFoulFinish = isForbiddenFinishPlay(selected, prevReversed, state.rules);
    if (isFoulFinish) {
      foulOrder.push(actor.id);
      logs = [
        `💥 反則上がり！${actor.name} は禁じ手カードで上がったため最下位確定！`,
        ...logs,
      ];
      banner = {
        id: `df-foul-${Date.now()}`,
        title: '💥 反則上がり！！',
        subtitle: `${actor.name} は禁じ手で上がり最下位転落！`,
        accent: '#ef4444',
      };
    } else {
      finishOrder.push(actor.id);
      logs = [`🎉 ${actor.name} が ${finishOrder.length}位 で上がり！`, ...logs];
    }
  }

  // Miyako-Ochi (都落ち): if someone OTHER than prev Daifugo finishes 1st, prev Daifugo drops out immediately
  let miyakoVictimId: string | null = null;
  if (
    state.rules.miyakoOchi &&
    !isFoulFinish &&
    justEmptied &&
    finishOrder.length === 1 &&
    state.prevFinishOrder.length > 0
  ) {
    const prevDaifugoId = state.prevFinishOrder[0];
    if (
      prevDaifugoId !== actor.id &&
      !finishOrder.includes(prevDaifugoId) &&
      !foulOrder.includes(prevDaifugoId)
    ) {
      const victim = state.players.find((p) => p.id === prevDaifugoId);
      if (victim && victim.hand.length > 0) {
        miyakoVictimId = prevDaifugoId;
        foulOrder.push(prevDaifugoId);
        logs = [
          `👑 都落ち発生！！前大富豪 ${victim.name} が1位を逃し最下位に転落！`,
          ...logs,
        ];
        banner = {
          id: `df-miyako-${Date.now()}`,
          title: '👑 都落ち発生！！',
          subtitle: `前大富豪 ${victim.name} が最下位に転落！`,
          accent: '#f43f5e',
        };
      }
    }
  }

  const players = state.players.map((p, idx) => {
    if (p.id === miyakoVictimId) {
      return {
        ...p,
        hand: [],
        passed: true,
        finishRank: state.players.length,
        miyakoLost: true,
        isThinking: false,
        speech: '都落ちかよぉ…！',
        speechId: Date.now() + idx + 50,
      };
    }

    if (idx === state.activePlayerIndex) {
      return {
        ...p,
        hand: remainingHand,
        passed: false,
        finishRank: justEmptied
          ? isFoulFinish
            ? state.players.length
            : finishOrder.length
          : p.finishRank,
        foulLost: isFoulFinish ? true : p.foulLost,
        isThinking: false,
        speech: isFoulFinish
          ? 'うわっ反則上がり！'
          : check.triggersRevolution
          ? '革命だぁ！！'
          : check.isSpade3Return
          ? 'スペ3返しだ！'
          : check.isEightCut
          ? '8切りで流すぜ！'
          : check.triggersElevenBack
          ? '11バック！'
          : justEmptied
          ? '上がり！！'
          : p.isCpu
          ? 'これで行く！'
          : undefined,
        speechId: Date.now() + idx,
      };
    }

    const receivedHand =
      idx === passTargetIdx && cardsToPass.length > 0
        ? sortHand([...p.hand, ...cardsToPass], reversed)
        : sortHand(p.hand, reversed);

    return {
      ...p,
      hand: receivedHand,
      passed: clearsTableImmediately ? false : p.passed,
      isThinking: false,
    };
  });

  const remainingPlayers = players.filter(
    (p) => p.finishRank === null && p.hand.length > 0
  );
  if (remainingPlayers.length <= 1) {
    return finalizeDaifugoRound(state, players, finishOrder, foulOrder, logs);
  }

  if (clearsTableImmediately) {
    const nextIdx = justEmptied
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
      foulOrder,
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
    isStairs: check.isStairs,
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
    const leadIdx = justEmptied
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
      foulOrder,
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
    foulOrder,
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

  const reversed = isStrengthReversed(state.revolution, state.elevenBackActive);
  // Filter out forbidden-finish moves when passing is allowed
  const safeMoves = legal.filter(
    (combo) =>
      !(combo.length === player.hand.length && isForbiddenFinishPlay(combo, reversed, state.rules))
  );
  const pool = safeMoves.length > 0 ? safeMoves : state.tablePlay ? [] : legal;
  if (pool.length === 0) return 'pass';

  const personality = player.personality ?? 'balanced';

  if (!state.tablePlay) {
    if (personality === 'chaos' || personality === 'bluffer') {
      const idx = Math.floor(Math.random() * Math.min(3, pool.length));
      return pool[idx].map((c) => c.id);
    }
    return pool[0].map((c) => c.id);
  }

  if (personality === 'tight' && player.hand.length > 4) {
    const weakest = pool[0];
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
    const pick = pool[pool.length - 1];
    return pick.map((c) => c.id);
  }

  return pool[0].map((c) => c.id);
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
