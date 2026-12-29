import type { RealtimeProviderKind } from '../types/lounge';
import { FirebaseRealtimeTransport } from './firebaseTransport';
import { LocalRealtimeTransport } from './localTransport';
import { SupabaseRealtimeTransport } from './supabaseTransport';
import type { RealtimeTransport } from './types';
import { WebSocketRealtimeTransport } from './websocketTransport';

export * from './types';

export function createRealtimeTransport(): RealtimeTransport {
  const env = import.meta.env;
  const preferred = (env.VITE_REALTIME_PROVIDER as RealtimeProviderKind | undefined) ?? undefined;

  const wsUrl = env.VITE_WS_URL as string | undefined;
  const supabaseUrl = env.VITE_SUPABASE_URL as string | undefined;
  const supabaseKey = env.VITE_SUPABASE_ANON_KEY as string | undefined;
  const firebaseUrl = env.VITE_FIREBASE_DATABASE_URL as string | undefined;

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
