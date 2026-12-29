import type { RealtimeProviderKind } from '../types/lounge';
import { loadRealtimeConfig } from './config';
import { FirebaseRealtimeTransport } from './firebaseTransport';
import { LocalRealtimeTransport } from './localTransport';
import { SupabaseRealtimeTransport } from './supabaseTransport';
import type { RealtimeTransport } from './types';
import { WebSocketRealtimeTransport } from './websocketTransport';

export * from './config';
export * from './types';

export function createRealtimeTransport(): RealtimeTransport {
  const runtime = loadRealtimeConfig();
  const env = import.meta.env;

  const preferred =
    runtime.provider !== 'local'
      ? runtime.provider
      : ((env.VITE_REALTIME_PROVIDER as RealtimeProviderKind | undefined) ?? undefined);

  const wsUrl = runtime.wsUrl || (env.VITE_WS_URL as string | undefined);
  const supabaseUrl =
    runtime.supabaseUrl || (env.VITE_SUPABASE_URL as string | undefined);
  const supabaseKey =
    runtime.supabaseAnonKey || (env.VITE_SUPABASE_ANON_KEY as string | undefined);
  const firebaseUrl =
    runtime.firebaseDatabaseUrl ||
    (env.VITE_FIREBASE_DATABASE_URL as string | undefined);

  if ((preferred === 'websocket' || !preferred) && wsUrl) {
    return new WebSocketRealtimeTransport(wsUrl);
  }
  if ((preferred === 'supabase' || !preferred) && supabaseUrl && supabaseKey) {
    return new SupabaseRealtimeTransport(supabaseUrl, supabaseKey);
  }
  if ((preferred === 'firebase' || !preferred) && firebaseUrl) {
    return new FirebaseRealtimeTransport(firebaseUrl);
  }

  return new LocalRealtimeTransport();
}
