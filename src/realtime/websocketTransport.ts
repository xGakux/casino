import type { RoomState } from '../types/lounge';
import type { ConnectionStatus, RealtimeTransport, RoomEnvelope } from './types';

/**
 * WebSocket transport activated when VITE_WS_URL is configured.
 * Connects to `${wsBaseUrl}?room=${roomId}&client=${clientId}`.
 */
export class WebSocketRealtimeTransport implements RealtimeTransport {
  readonly provider = 'websocket' as const;
  readonly label = 'WebSocket マルチプレイ';

  private ws: WebSocket | null = null;
  private roomId = '';
  private clientId = '';
  private messageListeners = new Set<(env: RoomEnvelope) => void>();
  private statusListeners = new Set<(status: ConnectionStatus) => void>();

  constructor(private readonly baseUrl: string) {}

  async connect(roomId: string, clientId: string): Promise<void> {
    this.disconnect();
    this.roomId = roomId;
    this.clientId = clientId;
    this.emitStatus('connecting');

    const sep = this.baseUrl.includes('?') ? '&' : '?';
    const url = `${this.baseUrl}${sep}room=${encodeURIComponent(roomId)}&client=${encodeURIComponent(clientId)}`;

    return new Promise((resolve) => {
      try {
        const ws = new WebSocket(url);
        this.ws = ws;

        ws.onopen = () => {
          this.emitStatus('connected');
          this.sendRaw({ type: 'REQUEST_STATE', roomId, senderId: clientId });
          resolve();
        };
        ws.onmessage = (event) => {
          try {
            const env = JSON.parse(String(event.data)) as RoomEnvelope;
            if (env.senderId === this.clientId) return;
            for (const cb of this.messageListeners) cb(env);
          } catch {
            // ignore malformed message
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
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.emitStatus('disconnected');
  }

  publishState(state: RoomState): void {
    this.sendRaw({
      type: 'STATE_SYNC',
      roomId: this.roomId,
      senderId: this.clientId,
      state,
    });
  }

  sendAction(action: Record<string, unknown>): void {
    this.sendRaw({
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

  private sendRaw(envelope: RoomEnvelope): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(envelope));
    }
  }

  private emitStatus(status: ConnectionStatus): void {
    for (const cb of this.statusListeners) cb(status);
  }
}
