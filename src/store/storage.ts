import type { PlayerProfile, RoomConfig } from '../types/lounge';

const PROFILE_KEY = 'neon_lounge_player_profile_v1';
const ROOM_CONFIG_KEY = 'neon_lounge_room_config_v1';

export const DEFAULT_INITIAL_CHIPS = 10000;

export const DEFAULT_ROOM_CONFIG: RoomConfig = {
  initialStack: DEFAULT_INITIAL_CHIPS,
  startingSmallBlind: 50,
  startingBigBlind: 100,
  handsPerBlindLevel: 5,
};

function generateShortId(prefix: string, length: number): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return prefix ? `${prefix}-${out}` : out;
}

export function generateRoomCode(): string {
  return generateShortId('', 6);
}

export function getRoomIdFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('room');
  if (!raw) return null;
  const clean = raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  return clean.length >= 2 ? clean.slice(0, 16) : null;
}

export function setRoomIdInUrl(roomId: string): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  url.searchParams.set('room', roomId);
  window.history.replaceState({}, '', url.toString());
}

export function buildInviteUrl(roomId: string): string {
  if (typeof window === 'undefined') return `?room=${roomId}`;
  const url = new URL(window.location.href);
  url.searchParams.set('room', roomId);
  return url.toString();
}

export function loadPlayerProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      if (parsed && typeof parsed.id === 'string') {
        return {
          id: parsed.id,
          name: typeof parsed.name === 'string' ? parsed.name : '',
          chips: typeof parsed.chips === 'number' && Number.isFinite(parsed.chips)
            ? Math.max(0, Math.floor(parsed.chips))
            : DEFAULT_INITIAL_CHIPS,
          initialChips:
            typeof parsed.initialChips === 'number'
              ? parsed.initialChips
              : DEFAULT_INITIAL_CHIPS,
          debtCount: typeof parsed.debtCount === 'number' ? parsed.debtCount : 0,
          totalDebt: typeof parsed.totalDebt === 'number' ? parsed.totalDebt : 0,
          handsPlayed: typeof parsed.handsPlayed === 'number' ? parsed.handsPlayed : 0,
          handsWon: typeof parsed.handsWon === 'number' ? parsed.handsWon : 0,
          biggestPot: typeof parsed.biggestPot === 'number' ? parsed.biggestPot : 0,
        };
      }
    }
  } catch {
    // ignore storage read failure
  }

  const fresh: PlayerProfile = {
    id: generateShortId('P', 8),
    name: '',
    chips: DEFAULT_INITIAL_CHIPS,
    initialChips: DEFAULT_INITIAL_CHIPS,
    debtCount: 0,
    totalDebt: 0,
    handsPlayed: 0,
    handsWon: 0,
    biggestPot: 0,
  };
  savePlayerProfile(fresh);
  return fresh;
}

export function savePlayerProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore quota error
  }
}

export function loadRoomConfig(): RoomConfig {
  try {
    const raw = localStorage.getItem(ROOM_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RoomConfig>;
      return {
        initialStack: parsed.initialStack ?? DEFAULT_ROOM_CONFIG.initialStack,
        startingSmallBlind:
          parsed.startingSmallBlind ?? DEFAULT_ROOM_CONFIG.startingSmallBlind,
        startingBigBlind:
          parsed.startingBigBlind ?? DEFAULT_ROOM_CONFIG.startingBigBlind,
        handsPerBlindLevel:
          parsed.handsPerBlindLevel ?? DEFAULT_ROOM_CONFIG.handsPerBlindLevel,
      };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_ROOM_CONFIG };
}

export function saveRoomConfig(config: RoomConfig): void {
  try {
    localStorage.setItem(ROOM_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // ignore
  }
}
