import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BaccaratTable } from './components/baccarat/BaccaratTable';
import { BlackjackTable } from './components/blackjack/BlackjackTable';
import { DaifugoTable } from './components/daifugo/DaifugoTable';
import { LobbyScreen } from './components/LobbyScreen';
import { PokerTable } from './components/poker/PokerTable';
import {
  type ConnectionStatus,
  createRealtimeTransport,
  type RealtimeTransport,
} from './realtime';
import {
  DEFAULT_INITIAL_CHIPS,
  generateRoomCode,
  getRoomIdFromUrl,
  loadPlayerProfile,
  loadRoomConfig,
  savePlayerProfile,
  saveRoomConfig,
  setRoomIdInUrl,
} from './store/storage';
import type { GameId, PlayerProfile, RoomConfig, RoomState } from './types/lounge';

type AppView = 'lobby' | GameId;

export const App: React.FC = () => {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadPlayerProfile());
  const [roomConfig, setRoomConfig] = useState<RoomConfig>(() => loadRoomConfig());
  const [roomId, setRoomId] = useState<string>(() => {
    const fromUrl = getRoomIdFromUrl();
    const initial = fromUrl ?? generateRoomCode();
    setRoomIdInUrl(initial);
    return initial;
  });

  const [selectedGame, setSelectedGame] = useState<GameId>('poker');
  const [view, setView] = useState<AppView>('lobby');
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>('disconnected');
  const [connectedPeers, setConnectedPeers] = useState<string[]>([]);
  const [transportVersion, setTransportVersion] = useState(0);

  const transportRef = useRef<RealtimeTransport | null>(null);
  const revisionRef = useRef<number>(1);

  const transport = useMemo(() => {
    const t = createRealtimeTransport();
    transportRef.current = t;
    return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transportVersion]);

  useEffect(() => {
    savePlayerProfile(profile);
  }, [profile]);

  useEffect(() => {
    saveRoomConfig(roomConfig);
  }, [roomConfig]);

  useEffect(() => {
    setRoomIdInUrl(roomId);
    const unsubStatus = transport.onStatusChange(setConnectionStatus);
    const unsubMessage = transport.onMessage((env) => {
      if (env.type === 'STATE_SYNC') {
        const peerIds = env.state.members.map((m) => m.id);
        setConnectedPeers(Array.from(new Set([profile.id, ...peerIds])));
      } else if (env.type === 'REQUEST_STATE') {
        publishCurrentRoomState();
      }
    });

    transport.connect(roomId, profile.id).then(() => {
      publishCurrentRoomState();
    });

    return () => {
      unsubStatus();
      unsubMessage();
      transport.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, transport]);

  const publishCurrentRoomState = useCallback(() => {
    revisionRef.current += 1;
    const roomState: RoomState = {
      roomId,
      hostId: profile.id,
      activeGame: selectedGame,
      config: roomConfig,
      members: [
        {
          id: profile.id,
          name: profile.name || 'PLAYER',
          chips: profile.chips,
          isHost: true,
          isCpu: false,
          debtCount: profile.debtCount,
          status: profile.chips > 0 ? 'active' : 'busted',
        },
      ],
      updatedAt: Date.now(),
      revision: revisionRef.current,
    };
    transport.publishState(roomState);
  }, [profile, roomConfig, roomId, selectedGame, transport]);

  useEffect(() => {
    if (connectionStatus === 'connected') {
      publishCurrentRoomState();
    }
  }, [
    connectionStatus,
    profile.chips,
    profile.name,
    selectedGame,
    publishCurrentRoomState,
  ]);

  const handleUpdateName = useCallback((name: string) => {
    setProfile((prev) => ({ ...prev, name }));
  }, []);

  const handleRegenerateRoom = useCallback(() => {
    const nextCode = generateRoomCode();
    setRoomId(nextCode);
    setConnectedPeers([]);
  }, []);

  const handleJoinRoomCode = useCallback((code: string) => {
    setRoomId(code);
    setConnectedPeers([]);
  }, []);

  const handleLobbyDebtRebuy = useCallback(() => {
    setProfile((prev) => ({
      ...prev,
      chips: DEFAULT_INITIAL_CHIPS,
      debtCount: prev.debtCount + 1,
      totalDebt: prev.totalDebt + DEFAULT_INITIAL_CHIPS,
    }));
  }, []);

  const handleSyncBankroll = useCallback(
    (update: {
      chips: number;
      debtDelta?: number;
      debtAmountAdded?: number;
      handCompleted?: boolean;
      handWon?: boolean;
      wonPot?: number;
    }) => {
      setProfile((prev) => ({
        ...prev,
        chips: Math.max(0, Math.floor(update.chips)),
        debtCount: prev.debtCount + (update.debtDelta ?? 0),
        totalDebt: prev.totalDebt + (update.debtAmountAdded ?? 0),
        handsPlayed: prev.handsPlayed + (update.handCompleted ? 1 : 0),
        handsWon: prev.handsWon + (update.handWon ? 1 : 0),
        biggestPot: Math.max(prev.biggestPot, update.wonPot ?? 0),
      }));
    },
    []
  );

  if (view === 'poker') {
    return (
      <PokerTable
        profile={profile}
        roomId={roomId}
        roomConfig={roomConfig}
        onExitToLobby={() => setView('lobby')}
        onSyncBankroll={handleSyncBankroll}
      />
    );
  }

  if (view === 'daifugo') {
    return (
      <DaifugoTable
        profile={profile}
        onExitToLobby={() => setView('lobby')}
        onSyncBankroll={handleSyncBankroll}
      />
    );
  }

  if (view === 'blackjack') {
    return (
      <BlackjackTable
        profile={profile}
        onExitToLobby={() => setView('lobby')}
        onSyncBankroll={handleSyncBankroll}
      />
    );
  }

  if (view === 'baccarat') {
    return (
      <BaccaratTable
        profile={profile}
        onExitToLobby={() => setView('lobby')}
        onSyncBankroll={handleSyncBankroll}
      />
    );
  }

  return (
    <LobbyScreen
      profile={profile}
      roomId={roomId}
      roomConfig={roomConfig}
      transportLabel={transport.label}
      connectionStatus={connectionStatus}
      connectedPeerCount={Math.max(1, connectedPeers.length)}
      selectedGame={selectedGame}
      onSelectGame={setSelectedGame}
      onUpdateName={handleUpdateName}
      onUpdateConfig={setRoomConfig}
      onRegenerateRoom={handleRegenerateRoom}
      onJoinRoomCode={handleJoinRoomCode}
      onDebtRebuy={handleLobbyDebtRebuy}
      onRealtimeConfigChanged={() => setTransportVersion((v) => v + 1)}
      onEnterGame={(game) => setView(game)}
    />
  );
};

export default App;
