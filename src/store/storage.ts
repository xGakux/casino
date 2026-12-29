import {
  type BalanceHistoryPoint,
  MAX_TABLE_CHIPS,
  type PlayerProfile,
  type RoomConfig,
} from '../types/lounge';

const PROFILE_KEY = 'neon_lounge_player_profile_v1';
const ROOM_CONFIG_KEY = 'neon_lounge_room_config_v1';

export const DEFAULT_INITIAL_CHIPS = 10000;
export { MAX_TABLE_CHIPS };

export const DEFAULT_ROOM_CONFIG: RoomConfig = {
  initialStack: DEFAULT_INITIAL_CHIPS,
  startingSmallBlind: 50,
  startingBigBlind: 100,
  handsPerBlindLevel: 5,
};

/**
 * Automatically sweeps any active chips exceeding MAX_TABLE_CHIPS (20,000) into the VIP Vault
 * so poker tables remain fair and profits are safely banked.
 */
export function applyAutoVaultCap(
  chips: number,
  vaultChips: number
): {
  chips: number;
  vaultChips: number;
  autoDeposited: number;
} {
  const safeChips = Math.max(0, Math.floor(chips));
  const safeVault = Math.max(0, Math.floor(vaultChips));
  if (safeChips <= MAX_TABLE_CHIPS) {
    return { chips: safeChips, vaultChips: safeVault, autoDeposited: 0 };
  }
  const autoDeposited = safeChips - MAX_TABLE_CHIPS;
  return {
    chips: MAX_TABLE_CHIPS,
    vaultChips: safeVault + autoDeposited,
    autoDeposited,
  };
}

export function appendBalanceHistory(
  history: BalanceHistoryPoint[],
  chips: number,
  vaultChips: number,
  source: BalanceHistoryPoint['source']
): BalanceHistoryPoint[] {
  const totalWealth = chips + vaultChips;
  const prev = history[history.length - 1];
  const delta = prev ? totalWealth - prev.totalWealth : 0;

  if (prev && prev.totalWealth === totalWealth && prev.chips === chips) {
    return history;
  }

  const nextPoint: BalanceHistoryPoint = {
    timestamp: Date.now(),
    totalWealth,
    chips,
    vaultChips,
    source,
    delta,
  };
  return [...history, nextPoint].slice(-40);
}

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
  if (url.searchParams.get('room') === roomId) return;
  url.searchParams.set('room', roomId);
  window.history.replaceState({}, '', url.toString());
}

/**
 * Repays outstanding debt using VIP Vault chips first, then active chips if needed.
 * Automatically decrements debtCount proportionally (1 unit per 10,000 debt) and clears debt to 0 on full payoff.
 */
export function repayDebtFromBankroll(params: {
  chips: number;
  vaultChips: number;
  totalDebt: number;
  debtCount: number;
  amount: number;
}): {
  chips: number;
  vaultChips: number;
  totalDebt: number;
  debtCount: number;
  repaid: number;
  fullyPaidOff: boolean;
} {
  const effectiveDebt =
    params.totalDebt > 0
      ? params.totalDebt
      : params.debtCount * DEFAULT_INITIAL_CHIPS;
  if (effectiveDebt <= 0) {
    return {
      chips: params.chips,
      vaultChips: params.vaultChips,
      totalDebt: 0,
      debtCount: 0,
      repaid: 0,
      fullyPaidOff: false,
    };
  }

  const totalAvailable = Math.max(0, params.chips) + Math.max(0, params.vaultChips);
  const repaid = Math.min(
    effectiveDebt,
    totalAvailable,
    Math.max(0, Math.floor(params.amount))
  );
  if (repaid <= 0) {
    return {
      chips: params.chips,
      vaultChips: params.vaultChips,
      totalDebt: effectiveDebt,
      debtCount: params.debtCount,
      repaid: 0,
      fullyPaidOff: false,
    };
  }

  // Pay from VIP Vault first so player keeps active table chips when possible
  const fromVault = Math.min(params.vaultChips, repaid);
  const fromChips = repaid - fromVault;

  const nextVault = params.vaultChips - fromVault;
  const nextChips = params.chips - fromChips;
  const nextDebt = effectiveDebt - repaid;
  const nextDebtCount =
    nextDebt <= 0 ? 0 : Math.max(1, Math.ceil(nextDebt / DEFAULT_INITIAL_CHIPS));

  return {
    chips: nextChips,
    vaultChips: nextVault,
    totalDebt: nextDebt,
    debtCount: nextDebtCount,
    repaid,
    fullyPaidOff: nextDebt === 0,
  };
}

const VALID_VIEWS = new Set([
  'lobby',
  'poker',
  'daifugo',
  'blackjack',
  'baccarat',
  'roulette',
  'dice',
]);
const VIEW_STORAGE_KEY = 'neon_lounge_active_view_v1';

export type StoredView =
  | 'lobby'
  | 'poker'
  | 'daifugo'
  | 'blackjack'
  | 'baccarat'
  | 'roulette'
  | 'dice';

export function loadActiveView(): StoredView {
  if (typeof window === 'undefined') return 'lobby';
  const params = new URLSearchParams(window.location.search);
  const fromUrl = params.get('view');
  if (fromUrl && VALID_VIEWS.has(fromUrl)) {
    return fromUrl as StoredView;
  }
  try {
    const saved = sessionStorage.getItem(VIEW_STORAGE_KEY);
    if (saved && VALID_VIEWS.has(saved)) {
      return saved as StoredView;
    }
  } catch {
    // ignore
  }
  return 'lobby';
}

export function saveActiveView(view: StoredView): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(VIEW_STORAGE_KEY, view);
  } catch {
    // ignore
  }
  const url = new URL(window.location.href);
  const current = url.searchParams.get('view');
  if (view === 'lobby') {
    if (current !== null) {
      url.searchParams.delete('view');
      window.history.replaceState({}, '', url.toString());
    }
  } else if (current !== view) {
    url.searchParams.set('view', view);
    window.history.replaceState({}, '', url.toString());
  }
}

export function buildInviteUrl(roomId: string): string {
  if (typeof window === 'undefined') return `?room=${roomId}`;
  const url = new URL(window.location.href);
  url.searchParams.set('room', roomId);
  url.searchParams.delete('view');
  return url.toString();
}

export function loadPlayerProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      if (parsed && typeof parsed.id === 'string') {
        const rawChips =
          typeof parsed.chips === 'number' && Number.isFinite(parsed.chips)
            ? Math.max(0, Math.floor(parsed.chips))
            : DEFAULT_INITIAL_CHIPS;
        const rawVault =
          typeof parsed.vaultChips === 'number' && Number.isFinite(parsed.vaultChips)
            ? Math.max(0, Math.floor(parsed.vaultChips))
            : 0;
        const capped = applyAutoVaultCap(rawChips, rawVault);
        const existingHistory = Array.isArray(parsed.history) ? parsed.history : [];
        const history =
          existingHistory.length > 0
            ? existingHistory
            : [
                {
                  timestamp: Date.now(),
                  totalWealth: capped.chips + capped.vaultChips,
                  chips: capped.chips,
                  vaultChips: capped.vaultChips,
                  source: 'init' as const,
                  delta: 0,
                },
              ];

        return {
          id: parsed.id,
          name: typeof parsed.name === 'string' ? parsed.name : '',
          chips: capped.chips,
          vaultChips: capped.vaultChips,
          initialChips:
            typeof parsed.initialChips === 'number'
              ? parsed.initialChips
              : DEFAULT_INITIAL_CHIPS,
          debtCount: typeof parsed.debtCount === 'number' ? parsed.debtCount : 0,
          totalDebt: typeof parsed.totalDebt === 'number' ? parsed.totalDebt : 0,
          handsPlayed: typeof parsed.handsPlayed === 'number' ? parsed.handsPlayed : 0,
          handsWon: typeof parsed.handsWon === 'number' ? parsed.handsWon : 0,
          biggestPot: typeof parsed.biggestPot === 'number' ? parsed.biggestPot : 0,
          linkedUsername:
            typeof parsed.linkedUsername === 'string'
              ? parsed.linkedUsername
              : undefined,
          pinHash: typeof parsed.pinHash === 'string' ? parsed.pinHash : undefined,
          cloudSyncedAt:
            typeof parsed.cloudSyncedAt === 'number' ? parsed.cloudSyncedAt : undefined,
          history,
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
    vaultChips: 0,
    initialChips: DEFAULT_INITIAL_CHIPS,
    debtCount: 0,
    totalDebt: 0,
    handsPlayed: 0,
    handsWon: 0,
    biggestPot: 0,
    history: [
      {
        timestamp: Date.now(),
        totalWealth: DEFAULT_INITIAL_CHIPS,
        chips: DEFAULT_INITIAL_CHIPS,
        vaultChips: 0,
        source: 'init',
        delta: 0,
      },
    ],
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
