import type { RoomState } from '../types/lounge';
import type { ConnectionStatus, RealtimeTransport, RoomEnvelope } from './types';

/**
 * Lightweight Supabase Realtime Broadcast adapter (zero extra SDK bundle required).
 * Activated when VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are provided.
 */
export class SupabaseRealtimeTransport implements RealtimeTransport {
  readonly provider = 'supabase' as const;
  readonly label = 'Supabase Realtime';

  private ws: WebSocket | null = null;
  private heartbeatTimer: number | null = null;
  private refCounter = 1;
  private roomId = '';
  private clientId = '';
  private messageListeners = new Set<(env: RoomEnvelope) => void>();
  private statusListeners = new Set<(status: ConnectionStatus) => void>();

  constructor(
    private readonly supabaseUrl: string,
    private readonly anonKey: string
  ) {}

  private get topic(): string {
    return `realtime:neon-lounge-${this.roomId}`;
  }

  async connect(roomId: string, clientId: string): Promise<void> {
    this.disconnect();
    this.roomId = roomId;
    this.clientId = clientId;
    this.emitStatus('connecting');

    const wsBase = this.supabaseUrl
      .replace(/^https:/i, 'wss:')
      .replace(/^http:/i, 'ws:')
      .replace(/\/$/, '');
    const url = `${wsBase}/realtime/v1/websocket?apikey=${encodeURIComponent(this.anonKey)}&vsn=1.0.0`;

    return new Promise((resolve) => {
      try {
        const ws = new WebSocket(url);
        this.ws = ws;

        ws.onopen = () => {
          this.sendPhoenix(this.topic, 'phx_join', {
            config: { broadcast: { self: false } },
          });
          this.heartbeatTimer = window.setInterval(() => {
            this.sendPhoenix('phoenix', 'heartbeat', {});
          }, 25000);
          this.emitStatus('connected');
          resolve();
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(String(event.data)) as {
              event?: string;
              payload?: { payload?: RoomEnvelope };
            };
            if (msg.event === 'broadcast' && msg.payload?.payload) {
              const env = msg.payload.payload;
              if (env.senderId !== this.clientId) {
                for (const cb of this.messageListeners) cb(env);
              }
            }
          } catch {
            // ignore
          }
        };

        ws.onerror = () => {
          this.emitStatus('error');
          resolve();
        };

        ws.onclose = () => {
          this.emitStatus('disconnected');
        };
      } catch {
        this.emitStatus('error');
        resolve();
      }
    });
  }

  disconnect(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.emitStatus('disconnected');
  }

  publishState(state: RoomState): void {
    this.broadcast({
      type: 'STATE_SYNC',
      roomId: this.roomId,
      senderId: this.clientId,
      state,
    });
  }

  sendAction(action: Record<string, unknown>): void {
    this.broadcast({
      type: 'PLAYER_ACTION',
      roomId: this.roomId,
      senderId: this.clientId,
      action,
    });
  }

  onMessage(handler: (envelope: RoomEnvelope) => void): () => void {
    this.messageListeners.add(handler);
    return () => this.messageListeners.delete(handler);
  }

  onStatusChange(handler: (status: ConnectionStatus) => void): () => void {
    this.statusListeners.add(handler);
    return () => this.statusListeners.delete(handler);
  }

  private broadcast(envelope: RoomEnvelope): void {
    this.sendPhoenix(this.topic, 'broadcast', {
      type: 'broadcast',
      event: 'lounge_event',
      payload: envelope,
    });
  }

  private sendPhoenix(topic: string, event: string, payload: Record<string, unknown>): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({
        topic,
        event,
        payload,
        ref: String(this.refCounter++),
      })
    );
  }

  private emitStatus(status: ConnectionStatus): void {
    for (const cb of this.statusListeners) cb(status);
  }
}
