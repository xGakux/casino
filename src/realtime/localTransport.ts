import type { RoomState } from '../types/lounge';
import type { ConnectionStatus, RealtimeTransport, RoomEnvelope } from './types';

/**
 * Default zero-backend transport.
 * Runs solo immediately and also syncs across browser tabs on the same device
 * using BroadcastChannel + localStorage snapshot when the same ?room=XXXX is opened.
 */
export class LocalRealtimeTransport implements RealtimeTransport {
  readonly provider = 'local' as const;
  readonly label = 'ソロ / ローカル同期モード';

  private channel: BroadcastChannel | null = null;
  private roomId = '';
  private clientId = '';
  private messageListeners = new Set<(env: RoomEnvelope) => void>();
  private statusListeners = new Set<(status: ConnectionStatus) => void>();

  private get storageKey(): string {
    return `neon_lounge_room_snapshot_${this.roomId}`;
  }

  async connect(roomId: string, clientId: string): Promise<void> {
    this.disconnect();
    this.roomId = roomId;
    this.clientId = clientId;
    this.emitStatus('connecting');

    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(`neon-lounge-room-${roomId}`);
      this.channel.onmessage = (event: MessageEvent<RoomEnvelope>) => {
        const envelope = event.data;
        if (!envelope || envelope.senderId === this.clientId) return;
        this.emitMessage(envelope);
      };
    }

    this.emitStatus('connected');

    // Hydrate from local snapshot if another tab created the room state
    try {
      const saved = localStorage.getItem(this.storageKey);
      if (saved) {
        const state = JSON.parse(saved) as RoomState;
        this.emitMessage({
          type: 'STATE_SYNC',
          roomId,
          senderId: 'local-cache',
          state,
        });
      }
    } catch {
      // ignore invalid cache
    }

    this.channel?.postMessage({
      type: 'REQUEST_STATE',
      roomId,
      senderId: clientId,
    } satisfies RoomEnvelope);
  }

  disconnect(): void {
    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }
    this.emitStatus('disconnected');
  }

  publishState(state: RoomState): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(state));
    } catch {
      // ignore storage failure
    }
    const envelope: RoomEnvelope = {
      type: 'STATE_SYNC',
      roomId: this.roomId,
      senderId: this.clientId,
      state,
    };
    this.channel?.postMessage(envelope);
  }

  sendAction(action: Record<string, unknown>): void {
    const envelope: RoomEnvelope = {
      type: 'PLAYER_ACTION',
      roomId: this.roomId,
      senderId: this.clientId,
      action,
    };
    this.channel?.postMessage(envelope);
  }

  onMessage(handler: (envelope: RoomEnvelope) => void): () => void {
    this.messageListeners.add(handler);
    return () => this.messageListeners.delete(handler);
  }

  onStatusChange(handler: (status: ConnectionStatus) => void): () => void {
    this.statusListeners.add(handler);
    return () => this.statusListeners.delete(handler);
  }

  private emitMessage(envelope: RoomEnvelope): void {
    for (const listener of this.messageListeners) {
      listener(envelope);
    }
  }

  private emitStatus(status: ConnectionStatus): void {
    for (const listener of this.statusListeners) {
      listener(status);
    }
  }
}
