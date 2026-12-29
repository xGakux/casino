import type { RealtimeProviderKind, RoomState } from '../types/lounge';

export type RoomEnvelope =
  | { type: 'STATE_SYNC'; roomId: string; senderId: string; state: RoomState }
  | { type: 'REQUEST_STATE'; roomId: string; senderId: string }
  | {
      type: 'PLAYER_ACTION';
      roomId: string;
      senderId: string;
      action: Record<string, unknown>;
    };

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface RealtimeTransport {
  readonly provider: RealtimeProviderKind;
  readonly label: string;
  connect(roomId: string, clientId: string): Promise<void>;
  disconnect(): void;
  publishState(state: RoomState): void;
  sendAction(action: Record<string, unknown>): void;
  onMessage(handler: (envelope: RoomEnvelope) => void): () => void;
  onStatusChange(handler: (status: ConnectionStatus) => void): () => void;
}
