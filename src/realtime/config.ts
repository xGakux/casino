import type { RealtimeProviderKind } from '../types/lounge';

const REALTIME_CFG_KEY = 'neon_lounge_realtime_config_v1';

export interface RealtimeRuntimeConfig {
  provider: RealtimeProviderKind;
  wsUrl: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  firebaseDatabaseUrl: string;
}

export const DEFAULT_REALTIME_CONFIG: RealtimeRuntimeConfig = {
  provider: 'local',
  wsUrl: '',
  supabaseUrl: '',
  supabaseAnonKey: '',
  firebaseDatabaseUrl: '',
};

export function loadRealtimeConfig(): RealtimeRuntimeConfig {
  try {
    const raw = localStorage.getItem(REALTIME_CFG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RealtimeRuntimeConfig>;
      return {
        provider: parsed.provider ?? 'local',
        wsUrl: parsed.wsUrl ?? '',
        supabaseUrl: parsed.supabaseUrl ?? '',
        supabaseAnonKey: parsed.supabaseAnonKey ?? '',
        firebaseDatabaseUrl: parsed.firebaseDatabaseUrl ?? '',
      };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_REALTIME_CONFIG };
}

export function saveRealtimeConfig(cfg: RealtimeRuntimeConfig): void {
  try {
    localStorage.setItem(REALTIME_CFG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}
