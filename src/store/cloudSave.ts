import { loadRealtimeConfig } from '../realtime/config';
import type { CloudAccountRecord, PlayerProfile } from '../types/lounge';

const LOCAL_CLOUD_DB_KEY = 'neon_lounge_cloud_accounts_v1';

export const SUPABASE_VAULT_SQL = `-- Run once in Supabase SQL Editor to enable cross-device PIN cloud save & rankings
create table if not exists public.player_vaults (
  username text primary key,
  pin_hash text not null,
  chips integer not null default 10000,
  vault_chips integer not null default 0,
  total_wealth integer not null default 10000,
  debt_count integer not null default 0,
  total_debt integer not null default 0,
  hands_played integer not null default 0,
  hands_won integer not null default 0,
  biggest_pot integer not null default 0,
  history jsonb not null default '[]'::jsonb,
  updated_at bigint not null default 0
);

alter table public.player_vaults enable row level security;
create policy "public_read_vaults" on public.player_vaults for select using (true);
create policy "public_upsert_vaults" on public.player_vaults for insert with check (true);
create policy "public_update_vaults" on public.player_vaults for update using (true);`;

function getSupabaseCredentials(): { url: string; anonKey: string } | null {
  const runtime = loadRealtimeConfig();
  const env = import.meta.env;
  const url = (runtime.supabaseUrl || (env.VITE_SUPABASE_URL as string | undefined) || '').replace(
    /\/$/,
    ''
  );
  const anonKey =
    runtime.supabaseAnonKey || (env.VITE_SUPABASE_ANON_KEY as string | undefined) || '';
  if (url && anonKey) {
    return { url, anonKey };
  }
  return null;
}

export function isSupabaseCloudConfigured(): boolean {
  return getSupabaseCredentials() !== null;
}

export async function hashPin(username: string, pin: string): Promise<string> {
  const normalized = `${username.trim().toLowerCase()}::${pin.trim()}::neon-lounge-v1`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(normalized);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Simple deterministic fallback for non-secure contexts
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv-${(hash >>> 0).toString(16)}`;
}

function loadLocalDb(): Record<string, CloudAccountRecord> {
  try {
    const raw = localStorage.getItem(LOCAL_CLOUD_DB_KEY);
    if (raw) {
      return JSON.parse(raw) as Record<string, CloudAccountRecord>;
    }
  } catch {
    // ignore
  }
  return {};
}

function saveLocalDb(db: Record<string, CloudAccountRecord>): void {
  try {
    localStorage.setItem(LOCAL_CLOUD_DB_KEY, JSON.stringify(db));
  } catch {
    // ignore
  }
}

export function profileToCloudRecord(
  profile: PlayerProfile,
  username: string,
  pinHash: string
): CloudAccountRecord {
  return {
    username: username.trim(),
    pinHash,
    chips: profile.chips,
    vaultChips: profile.vaultChips,
    totalWealth: profile.chips + profile.vaultChips,
    debtCount: profile.debtCount,
    totalDebt: profile.totalDebt,
    handsPlayed: profile.handsPlayed,
    handsWon: profile.handsWon,
    biggestPot: profile.biggestPot,
    history: profile.history.slice(-40),
    updatedAt: Date.now(),
  };
}

export interface CloudSaveResult {
  ok: boolean;
  mode: 'supabase' | 'local';
  record?: CloudAccountRecord;
  error?: string;
}

/**
 * Registers or updates a player's chips/vault record using Username + 4-digit PIN.
 */
export async function saveAccountWithPin(
  profile: PlayerProfile,
  username: string,
  pinOrHash: string,
  alreadyHashed = false
): Promise<CloudSaveResult> {
  const cleanName = username.trim();
  if (cleanName.length < 1 || cleanName.length > 16) {
    return { ok: false, mode: 'local', error: '名前は1〜16文字で入力してください' };
  }
  if (!alreadyHashed && !/^\d{4}$/.test(pinOrHash)) {
    return { ok: false, mode: 'local', error: 'PINは数字4桁で入力してください' };
  }

  const pinHash = alreadyHashed ? pinOrHash : await hashPin(cleanName, pinOrHash);
  const record = profileToCloudRecord(profile, cleanName, pinHash);

  const supa = getSupabaseCredentials();
  if (supa) {
    try {
      // Verify existing account PIN before overwriting
      const checkRes = await fetch(
        `${supa.url}/rest/v1/player_vaults?username=eq.${encodeURIComponent(cleanName)}&select=username,pin_hash`,
        {
          headers: {
            apikey: supa.anonKey,
            Authorization: `Bearer ${supa.anonKey}`,
          },
        }
      );
      if (checkRes.ok) {
        const rows = (await checkRes.json()) as { username: string; pin_hash: string }[];
        if (rows.length > 0 && rows[0].pin_hash !== pinHash) {
          return {
            ok: false,
            mode: 'supabase',
            error: 'この名前は別のPINで登録されています。PINを確認してください。',
          };
        }
      }

      const upsertRes = await fetch(`${supa.url}/rest/v1/player_vaults`, {
        method: 'POST',
        headers: {
          apikey: supa.anonKey,
          Authorization: `Bearer ${supa.anonKey}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates',
        },
        body: JSON.stringify({
          username: record.username,
          pin_hash: record.pinHash,
          chips: record.chips,
          vault_chips: record.vaultChips,
          total_wealth: record.totalWealth,
          debt_count: record.debtCount,
          total_debt: record.totalDebt,
          hands_played: record.handsPlayed,
          hands_won: record.handsWon,
          biggest_pot: record.biggestPot,
          history: record.history,
          updated_at: record.updatedAt,
        }),
      });

      if (upsertRes.ok) {
        // Also mirror locally
        const db = loadLocalDb();
        db[cleanName.toLowerCase()] = record;
        saveLocalDb(db);
        return { ok: true, mode: 'supabase', record };
      }
    } catch {
      // Fallback to local if network/table unavailable
    }
  }

  // Local multi-account database
  const db = loadLocalDb();
  const key = cleanName.toLowerCase();
  const existing = db[key];
  if (existing && existing.pinHash !== pinHash) {
    return {
      ok: false,
      mode: 'local',
      error: 'この名前は別の4桁PINで保護されています。正しいPINを入力してください。',
    };
  }

  db[key] = record;
  saveLocalDb(db);
  return { ok: true, mode: 'local', record };
}

/**
 * Loads a saved player's chips/vault record using Username + 4-digit PIN.
 */
export async function loadAccountWithPin(
  username: string,
  pin: string
): Promise<CloudSaveResult> {
  const cleanName = username.trim();
  if (!cleanName) {
    return { ok: false, mode: 'local', error: '名前を入力してください' };
  }
  if (!/^\d{4}$/.test(pin)) {
    return { ok: false, mode: 'local', error: '4桁の数字PINを入力してください' };
  }

  const pinHash = await hashPin(cleanName, pin);
  const supa = getSupabaseCredentials();

  if (supa) {
    try {
      const res = await fetch(
        `${supa.url}/rest/v1/player_vaults?username=eq.${encodeURIComponent(cleanName)}&select=*`,
        {
          headers: {
            apikey: supa.anonKey,
            Authorization: `Bearer ${supa.anonKey}`,
          },
        }
      );
      if (res.ok) {
        const rows = (await res.json()) as Array<{
          username: string;
          pin_hash: string;
          chips: number;
          vault_chips: number;
          total_wealth: number;
          debt_count: number;
          total_debt: number;
          hands_played: number;
          hands_won: number;
          biggest_pot: number;
          history: CloudAccountRecord['history'];
          updated_at: number;
        }>;
        if (rows.length === 0) {
          return { ok: false, mode: 'supabase', error: 'アカウントが見つかりません' };
        }
        const row = rows[0];
        if (row.pin_hash !== pinHash) {
          return { ok: false, mode: 'supabase', error: '4桁PINが正しくありません' };
        }
        const record: CloudAccountRecord = {
          username: row.username,
          pinHash: row.pin_hash,
          chips: row.chips,
          vaultChips: row.vault_chips,
          totalWealth: row.total_wealth,
          debtCount: row.debt_count,
          totalDebt: row.total_debt,
          handsPlayed: row.hands_played,
          handsWon: row.hands_won,
          biggestPot: row.biggest_pot,
          history: Array.isArray(row.history) ? row.history : [],
          updatedAt: row.updated_at,
        };
        return { ok: true, mode: 'supabase', record };
      }
    } catch {
      // Fallback to local
    }
  }

  const db = loadLocalDb();
  const existing = db[cleanName.toLowerCase()];
  if (!existing) {
    return {
      ok: false,
      mode: 'local',
      error: '保存されたデータが見つかりません（先に「保存・登録」を行ってください）',
    };
  }
  if (existing.pinHash !== pinHash) {
    return { ok: false, mode: 'local', error: '4桁PINが一致しません' };
  }
  return { ok: true, mode: 'local', record: existing };
}

export interface LeaderboardEntry {
  username: string;
  totalWealth: number;
  vaultChips: number;
  chips: number;
  debtCount: number;
  handsWon: number;
  isNpcSeed?: boolean;
}

const LOUNGE_RIVAL_SEEDS: LeaderboardEntry[] = [
  {
    username: 'VIP・カイザー',
    totalWealth: 85000,
    vaultChips: 65000,
    chips: 20000,
    debtCount: 0,
    handsWon: 42,
    isNpcSeed: true,
  },
  {
    username: 'クイーン・レイナ',
    totalWealth: 54000,
    vaultChips: 34000,
    chips: 20000,
    debtCount: 0,
    handsWon: 28,
    isNpcSeed: true,
  },
  {
    username: 'ブラフ魔・ジン',
    totalWealth: 31500,
    vaultChips: 11500,
    chips: 20000,
    debtCount: 2,
    handsWon: 19,
    isNpcSeed: true,
  },
  {
    username: 'カオス・ミオ',
    totalWealth: 12000,
    vaultChips: 0,
    chips: 12000,
    debtCount: 5,
    handsWon: 11,
    isNpcSeed: true,
  },
];

export async function fetchLeaderboard(
  currentProfile?: PlayerProfile
): Promise<{ mode: 'supabase' | 'local'; entries: LeaderboardEntry[] }> {
  const supa = getSupabaseCredentials();
  if (supa) {
    try {
      const res = await fetch(
        `${supa.url}/rest/v1/player_vaults?select=username,total_wealth,vault_chips,chips,debt_count,hands_won&order=total_wealth.desc&limit=30`,
        {
          headers: {
            apikey: supa.anonKey,
            Authorization: `Bearer ${supa.anonKey}`,
          },
        }
      );
      if (res.ok) {
        const rows = (await res.json()) as Array<{
          username: string;
          total_wealth: number;
          vault_chips: number;
          chips: number;
          debt_count: number;
          hands_won: number;
        }>;
        const entries: LeaderboardEntry[] = rows.map((r) => ({
          username: r.username,
          totalWealth: r.total_wealth,
          vaultChips: r.vault_chips,
          chips: r.chips,
          debtCount: r.debt_count,
          handsWon: r.hands_won,
        }));
        return { mode: 'supabase', entries };
      }
    } catch {
      // fall through
    }
  }

  const db = loadLocalDb();
  const map = new Map<string, LeaderboardEntry>();
  for (const seed of LOUNGE_RIVAL_SEEDS) {
    map.set(seed.username.toLowerCase(), seed);
  }
  for (const rec of Object.values(db)) {
    map.set(rec.username.toLowerCase(), {
      username: rec.username,
      totalWealth: rec.totalWealth,
      vaultChips: rec.vaultChips,
      chips: rec.chips,
      debtCount: rec.debtCount,
      handsWon: rec.handsWon,
    });
  }
  if (currentProfile) {
    const name = currentProfile.linkedUsername || currentProfile.name || 'PLAYER';
    map.set(name.toLowerCase(), {
      username: name,
      totalWealth: currentProfile.chips + currentProfile.vaultChips,
      vaultChips: currentProfile.vaultChips,
      chips: currentProfile.chips,
      debtCount: currentProfile.debtCount,
      handsWon: currentProfile.handsWon,
    });
  }

  const entries = Array.from(map.values()).sort(
    (a, b) => b.totalWealth - a.totalWealth
  );
  return { mode: 'local', entries };
}
