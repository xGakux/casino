import type { PersonalityMeta, PersonalityType, PokerActionType } from '../../types/poker';

export const PERSONALITY_LIST: readonly PersonalityType[] = [
  'tight',
  'bluffer',
  'calling_station',
  'balanced',
  'chaos',
] as const;

export const PERSONALITIES: Record<PersonalityType, PersonalityMeta> = {
  tight: {
    type: 'tight',
    labelJa: '慎重派（タイト）',
    shortLabelJa: '慎重派',
    tagEn: 'TIGHT',
    descriptionJa: '強いハンド以外すぐフォールド。堅実な一撃必殺タイプ。',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
    accentColor: '#38bdf8',
  },
  bluffer: {
    type: 'bluffer',
    labelJa: 'ブラフ魔（LAG）',
    shortLabelJa: 'ブラフ魔',
    tagEn: 'BLUFFER',
    descriptionJa: '弱い手でも強気にレイズ＆オールインを仕掛ける攻撃派。',
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-400/40',
    accentColor: '#fb7185',
  },
  calling_station: {
    type: 'calling_station',
    labelJa: 'コールマシン',
    shortLabelJa: 'コール魔',
    tagEn: 'CALLER',
    descriptionJa: 'とりあえずコールしてフロップ以降を見たがる粘り腰。',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
    accentColor: '#34d399',
  },
  balanced: {
    type: 'balanced',
    labelJa: 'ポーカーAI（バランス）',
    shortLabelJa: 'AI理論派',
    tagEn: 'GTO AI',
    descriptionJa: '役確率とポットオッズを冷静に計算して最適解を選ぶ。',
    badgeClass: 'bg-violet-500/20 text-violet-300 border-violet-400/40',
    accentColor: '#a78bfa',
  },
  chaos: {
    type: 'chaos',
    labelJa: '気分屋（カオス）',
    shortLabelJa: '気分屋',
    tagEn: 'CHAOS',
    descriptionJa: '確率を無視して突然オールインする予測不能のトリックスター。',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
    accentColor: '#fbbf24',
  },
};

const CPU_NAME_POOL = [
  'レイナ',
  'カイト',
  'クロエ',
  'ジン',
  'ミライ',
  'レオ',
  'シオン',
  'ハルカ',
  'リク',
  'アリス',
  'ノア',
  'ソラ',
  'ユナ',
  'レン',
  'ヴィクター',
  'ルナ',
  'ゼノン',
  'セナ',
  'マヤ',
  'ダイヤ',
  'エマ',
  'タクト',
  'アイリス',
  'カイザー',
  'ミオ',
  'ジョーカー',
  'クレア',
  'ケンジ',
  'ナナ',
  'アルト',
];

const CPU_AVATARS = [
  '🦊',
  '🐺',
  '🦁',
  '🐆',
  '🦉',
  '🦅',
  '🐉',
  '🦋',
  '🎭',
  '👑',
  '⚡',
  '💎',
  '♠️',
  '🃏',
  '🌙',
  '🔥',
];

const SPEECH_LINES: Record<PersonalityType, Record<PokerActionType | 'win' | 'bust', string[]>> = {
  tight: {
    fold: ['そこは降ります', '無理はしない', '次を待とう', 'ここは見送りだ'],
    check: ['チェックで様子見', '静観しよう', 'パスだ'],
    call: ['この手なら乗る', 'ついていこう', '悪くない、コール'],
    raise: ['勝負所だ、レイズ', '堅実に積むよ', '自信があるんだ'],
    allin: ['覚悟は決まった…ALL-IN！', 'ここが勝機、全額だ！'],
    win: ['堅実さが勝る', '計算通りの勝利だ'],
    bust: ['見誤ったか…無念だ'],
  },
  bluffer: {
    fold: ['チッ、今回は譲るよ', 'つまらないな、降りだ'],
    check: ['チェックだ、どう出る？', '罠を張っておくか'],
    call: ['ふっ、乗ってやるよ', 'それで脅したつもり？'],
    raise: ['降りなよ？レイズだ！', '倍プッシュといこうか', 'ビビったのか？'],
    allin: ['オールインだ！受けられるか？', '全部ぶち込むぜ！'],
    win: ['ハハッ、見事に引っかかったな！', '俺のペースだな'],
    bust: ['クソッ、読み切られたか！'],
  },
  calling_station: {
    fold: ['さすがにキツいか…', 'うーん、降りるよ'],
    check: ['チェック！次見よう', 'タダなら見るぜ'],
    call: ['乗った！', 'とりあえず見るよ', 'コール一択！', 'まだ降りないぜ'],
    raise: ['おっ、いい手だ！レイズ！', 'たまには攻めるよ！'],
    allin: ['こうなったら全部乗るぜ！', 'コール魂のALL-IN！'],
    win: ['やっぱり見て正解だった！', '粘り勝ちだぜ！'],
    bust: ['コールしすぎたかぁ〜！'],
  },
  balanced: {
    fold: ['期待値マイナス。フォールド', 'ここは降りが正解だ', 'オッズが合わない'],
    check: ['チェック。情報収集だ', 'レンジ保護でチェック'],
    call: ['ポットオッズ適合。コール', 'EVプラス、乗ろう'],
    raise: ['適正サイズでレイズ', 'バリューを取りに行く', '期待値最大化だ'],
    allin: ['勝率優勢。ALL-INする', '最適解はALL-INだ'],
    win: ['確率通りの収束だ', '理論通りだね'],
    bust: ['下振れを引いたか…撤退する'],
  },
  chaos: {
    fold: ['やーめた！', '飽きたから降り！', '気分じゃないな'],
    check: ['ちぇーっく♪', 'ふわっとパス！'],
    call: ['ノリでコール！', '面白そうだから乗る！', 'いけいけー！'],
    raise: ['気分でレイズ！', '祭りだ祭りだ！', 'ドカンと行こうぜ！'],
    allin: ['直感でオールイン！！', 'うおおお全ツッパ！！', '神に祈れ！ALL-IN！'],
    win: ['なんか勝っちゃった☆', '運も実力のうちー！'],
    bust: ['派手に散ったぜ！またな！'],
  },
};

export function pickRandomPersonality(exclude?: PersonalityType): PersonalityType {
  const pool = exclude
    ? PERSONALITY_LIST.filter((p) => p !== exclude)
    : [...PERSONALITY_LIST];
  return pool[Math.floor(Math.random() * pool.length)];
}

export function generateCpuIdentity(
  counter: number,
  existingNames: Set<string>,
  preferredPersonality?: PersonalityType,
  excludePersonality?: PersonalityType
): {
  name: string;
  personality: PersonalityType;
  avatar: string;
  accentColor: string;
} {
  const personality = preferredPersonality ?? pickRandomPersonality(excludePersonality);
  const meta = PERSONALITIES[personality];

  const availableNames = CPU_NAME_POOL.filter((n) => !existingNames.has(n));
  let name: string;
  if (availableNames.length > 0) {
    name = availableNames[Math.floor(Math.random() * availableNames.length)];
  } else {
    const base = CPU_NAME_POOL[counter % CPU_NAME_POOL.length];
    name = `${base}#${counter + 1}`;
  }

  const avatar = CPU_AVATARS[counter % CPU_AVATARS.length];
  return {
    name,
    personality,
    avatar,
    accentColor: meta.accentColor,
  };
}

export function pickCpuSpeech(
  personality: PersonalityType,
  event: PokerActionType | 'win' | 'bust'
): string {
  const lines = SPEECH_LINES[personality][event];
  return lines[Math.floor(Math.random() * lines.length)];
}
