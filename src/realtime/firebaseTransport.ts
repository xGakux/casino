import type { RoomState } from '../types/lounge';
import type { ConnectionStatus, RealtimeTransport, RoomEnvelope } from './types';

/**
 * Lightweight Firebase Realtime Database REST + EventSource transport.
 * Activated when VITE_FIREBASE_DATABASE_URL is configured.
 */
export class FirebaseRealtimeTransport implements RealtimeTransport {
  readonly provider = 'firebase' as const;
  readonly label = 'Firebase Realtime DB';

  private eventSource: EventSource | null = null;
  private roomId = '';
  private clientId = '';
  private messageListeners = new Set<(env: RoomEnvelope) => void>();
  private statusListeners = new Set<(status: ConnectionStatus) => void>();

  constructor(private readonly databaseUrl: string) {}

  private get roomEndpoint(): string {
    const clean = this.databaseUrl.replace(/\/$/, '');
    return `${clean}/rooms/${encodeURIComponent(this.roomId)}/state.json`;
  }

  async connect(roomId: string, clientId: string): Promise<void> {
    this.disconnect();
    this.roomId = roomId;
    this.clientId = clientId;
    this.emitStatus('connecting');

    try {
      const es = new EventSource(this.roomEndpoint);
      this.eventSource = es;

      es.onopen = () => this.emitStatus('connected');
      es.onerror = () => this.emitStatus('error');

      const handleUpdate = (event: MessageEvent) => {
        try {
          const parsed = JSON.parse(String(event.data)) as {
            data?: { senderId?: string; state?: RoomState };
          };
          const payload = parsed?.data;
          if (payload?.state && payload.senderId !== this.clientId) {
            const env: RoomEnvelope = {
              type: 'STATE_SYNC',
              roomId: this.roomId,
              senderId: payload.senderId ?? 'firebase',
              state: payload.state,
            };
            for (const cb of this.messageListeners) cb(env);
          }
        } catch {
          // ignore
        }
      };

      es.addEventListener('put', handleUpdate as EventListener);
      es.addEventListener('patch', handleUpdate as EventListener);
    } catch {
      this.emitStatus('error');
    }
  }

  disconnect(): void {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
    this.emitStatus('disconnected');
  }

  publishState(state: RoomState): void {
    fetch(this.roomEndpoint, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senderId: this.clientId, state }),
    }).catch(() => undefined);
  }

  sendAction(action: Record<string, unknown>): void {
    const clean = this.databaseUrl.replace(/\/$/, '');
    const actionEndpoint = `${clean}/rooms/${encodeURIComponent(this.roomId)}/actions.json`;
    fetch(actionEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'PLAYER_ACTION',
        roomId: this.roomId,
        senderId: this.clientId,
        action,
      }),
    }).catch(() => undefined);
  }

  onMessage(handler: (envelope: RoomEnvelope) => void): () => void {
    this.messageListeners.add(handler);
    return () => this.messageListeners.delete(handler);
  }

  onStatusChange(handler: (status: ConnectionStatus) => void): () => void {
    this.statusListeners.add(handler);
    return () => this.statusListeners.delete(handler);
  }

  private emitStatus(status: ConnectionStatus): void {
    for (const cb of this.statusListeners) cb(status);
  }
}
