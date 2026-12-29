import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Landmark } from 'lucide-react';
import { BaccaratTable } from './components/baccarat/BaccaratTable';
import { BlackjackTable } from './components/blackjack/BlackjackTable';
import { ChinchiroTable } from './components/chinchiro/ChinchiroTable';
import { DaifugoTable } from './components/daifugo/DaifugoTable';
import { DiceTable } from './components/dice/DiceTable';
import { LobbyScreen } from './components/LobbyScreen';
import { PokerTable } from './components/poker/PokerTable';
import { RouletteTable } from './components/roulette/RouletteTable';
import {
  type DaifugoRulesConfig,
  loadDaifugoRules,
  saveDaifugoRules,
} from './games/daifugo/engine';
import {
  type ConnectionStatus,
  createRealtimeTransport,
  type RealtimeTransport,
} from './realtime';
import { saveAccountWithPin } from './store/cloudSave';
import {
  appendBalanceHistory,
  applyAutoVaultCap,
  DEFAULT_INITIAL_CHIPS,
  generateRoomCode,
  getRoomIdFromUrl,
  loadActiveView,
  loadPlayerProfile,
  loadRoomConfig,
  MAX_TABLE_CHIPS,
  repayDebtFromBankroll,
  saveActiveView,
  savePlayerProfile,
  saveRoomConfig,
  setRoomIdInUrl,
} from './store/storage';
import type {
  CloudAccountRecord,
  GameId,
  PlayerProfile,
  RoomConfig,
  RoomState,
} from './types/lounge';

type AppView = 'lobby' | GameId;

export const App: React.FC = () => {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadPlayerProfile());
  const [roomConfig, setRoomConfig] = useState<RoomConfig>(() => loadRoomConfig());
  const [daifugoRules, setDaifugoRules] = useState<DaifugoRulesConfig>(() =>
    loadDaifugoRules()
  );
  const [roomId, setRoomId] = useState<string>(() => {
    const fromUrl = getRoomIdFromUrl();
    const initial = fromUrl ?? generateRoomCode();
    setRoomIdInUrl(initial);
    return initial;
  });

  const [selectedGame, setSelectedGame] = useState<GameId>('poker');
  const [view, setView] = useState<AppView>(() => loadActiveView());
  const [diceSubMode, setDiceSubMode] = useState<'chinchiro' | 'sicbo'>('chinchiro');
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>('disconnected');
  const [connectedPeers, setConnectedPeers] = useState<string[]>([]);
  const [transportVersion, setTransportVersion] = useState(0);
  const [autoVaultToast, setAutoVaultToast] = useState<{
    id: number;
    text: string;
    tone?: 'vault' | 'debt_clear';
  } | null>(null);

  const transportRef = useRef<RealtimeTransport | null>(null);
  const revisionRef = useRef<number>(1);
  const lastCloudSyncRef = useRef<string>('');

  const transport = useMemo(() => {
    const t = createRealtimeTransport();
    transportRef.current = t;
    return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transportVersion]);

  useEffect(() => {
    savePlayerProfile(profile);
  }, [profile]);

  // Background auto-save to PIN account whenever wealth/stats change
  useEffect(() => {
    if (!profile.linkedUsername || !profile.pinHash) return;
    const sig = `${profile.linkedUsername}:${profile.chips}:${profile.vaultChips}:${profile.debtCount}:${profile.handsPlayed}`;
    if (sig === lastCloudSyncRef.current) return;
    lastCloudSyncRef.current = sig;

    const timer = window.setTimeout(() => {
      saveAccountWithPin(
        profile,
        profile.linkedUsername!,
        profile.pinHash!,
        true
      ).catch(() => undefined);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [profile]);

  useEffect(() => {
    saveRoomConfig(roomConfig);
  }, [roomConfig]);

  useEffect(() => {
    saveDaifugoRules(daifugoRules);
  }, [daifugoRules]);

  useEffect(() => {
    saveActiveView(view);
  }, [view]);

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

  const showToast = useCallback(
    (text: string, tone: 'vault' | 'debt_clear' = 'vault') => {
      const id = Date.now();
      setAutoVaultToast({ id, text, tone });
      window.setTimeout(() => {
        setAutoVaultToast((prev) => (prev?.id === id ? null : prev));
      }, 3200);
    },
    []
  );

  const triggerAutoVaultToast = useCallback(
    (amount: number) => {
      if (amount <= 0) return;
      showToast(
        `20,000超過分 +${amount.toLocaleString()} をVIP金庫へ自動預入！`,
        'vault'
      );
    },
    [showToast]
  );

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

  const handleDepositToVault = useCallback((amount: number) => {
    setProfile((prev) => {
      const move = Math.min(prev.chips, Math.max(0, Math.floor(amount)));
      if (move <= 0) return prev;
      const chips = prev.chips - move;
      const vaultChips = prev.vaultChips + move;
      return {
        ...prev,
        chips,
        vaultChips,
        history: appendBalanceHistory(prev.history, chips, vaultChips, 'vault'),
      };
    });
  }, []);

  const handleWithdrawFromVault = useCallback((amount: number) => {
    setProfile((prev) => {
      const room = Math.max(0, MAX_TABLE_CHIPS - prev.chips);
      const move = Math.min(prev.vaultChips, room, Math.max(0, Math.floor(amount)));
      if (move <= 0) return prev;
      const chips = prev.chips + move;
      const vaultChips = prev.vaultChips - move;
      return {
        ...prev,
        chips,
        vaultChips,
        history: appendBalanceHistory(prev.history, chips, vaultChips, 'vault'),
      };
    });
  }, []);

  const handleRepayDebt = useCallback(
    (amount: number) => {
      let paid = 0;
      let cleared = false;
      setProfile((prev) => {
        const res = repayDebtFromBankroll({
          chips: prev.chips,
          vaultChips: prev.vaultChips,
          totalDebt: prev.totalDebt,
          debtCount: prev.debtCount,
          amount,
        });
        paid = res.repaid;
        cleared = res.fullyPaidOff;
        if (res.repaid <= 0) return prev;
        return {
          ...prev,
          chips: res.chips,
          vaultChips: res.vaultChips,
          totalDebt: res.totalDebt,
          debtCount: res.debtCount,
          history: appendBalanceHistory(
            prev.history,
            res.chips,
            res.vaultChips,
            'vault'
          ),
        };
      });

      if (cleared) {
        showToast('🎉 借金完済！！無借金プレイヤーへ復帰しました！', 'debt_clear');
      } else if (paid > 0) {
        showToast(`💸 借金を ${paid.toLocaleString()} チップ返済しました！`, 'debt_clear');
      }
    },
    [showToast]
  );

  const handleLobbyDebtRebuy = useCallback(() => {
    setProfile((prev) => {
      const chips = DEFAULT_INITIAL_CHIPS;
      return {
        ...prev,
        chips,
        debtCount: prev.debtCount + 1,
        totalDebt: prev.totalDebt + DEFAULT_INITIAL_CHIPS,
        history: appendBalanceHistory(prev.history, chips, prev.vaultChips, 'rebuy'),
      };
    });
  }, []);

  const handleAccountLinked = useCallback(
    (record: CloudAccountRecord, isRestore: boolean) => {
      if (isRestore) {
        const capped = applyAutoVaultCap(record.chips, record.vaultChips);
        setProfile((prev) => ({
          ...prev,
          name: record.username,
          linkedUsername: record.username,
          pinHash: record.pinHash,
          cloudSyncedAt: record.updatedAt,
          chips: capped.chips,
          vaultChips: capped.vaultChips,
          debtCount: record.debtCount,
          totalDebt: record.totalDebt,
          handsPlayed: record.handsPlayed,
          handsWon: record.handsWon,
          biggestPot: record.biggestPot,
          history:
            record.history.length > 0
              ? record.history
              : appendBalanceHistory([], capped.chips, capped.vaultChips, 'init'),
        }));
      } else {
        setProfile((prev) => ({
          ...prev,
          name: record.username,
          linkedUsername: record.username,
          pinHash: record.pinHash,
          cloudSyncedAt: record.updatedAt,
        }));
      }
    },
    []
  );

  const handleSyncBankroll = useCallback(
    (update: {
      chips: number;
      vaultDelta?: number;
      debtDelta?: number;
      debtAmountAdded?: number;
      handCompleted?: boolean;
      handWon?: boolean;
      wonPot?: number;
      source?: GameId | 'vault' | 'rebuy';
    }) => {
      let toastAmount = 0;
      setProfile((prev) => {
        const baseVault = Math.max(0, prev.vaultChips + (update.vaultDelta ?? 0));
        const capped = applyAutoVaultCap(update.chips, baseVault);
        const totalSwept =
          Math.max(0, update.vaultDelta ?? 0) + capped.autoDeposited;
        if (totalSwept > 0 && update.source !== 'vault') {
          toastAmount = totalSwept;
        }
        const shouldRecordHistory =
          Boolean(update.handCompleted) ||
          totalSwept > 0 ||
          (update.debtDelta ?? 0) > 0 ||
          update.source === 'vault';

        return {
          ...prev,
          chips: capped.chips,
          vaultChips: capped.vaultChips,
          debtCount: prev.debtCount + (update.debtDelta ?? 0),
          totalDebt: prev.totalDebt + (update.debtAmountAdded ?? 0),
          handsPlayed: prev.handsPlayed + (update.handCompleted ? 1 : 0),
          handsWon: prev.handsWon + (update.handWon ? 1 : 0),
          biggestPot: Math.max(prev.biggestPot, update.wonPot ?? 0),
          history: shouldRecordHistory
            ? appendBalanceHistory(
                prev.history,
                capped.chips,
                capped.vaultChips,
                update.source ?? selectedGame
              )
            : prev.history,
        };
      });

      if (toastAmount > 0) {
        triggerAutoVaultToast(toastAmount);
      }
    },
    [selectedGame, triggerAutoVaultToast]
  );

  const toastBanner = autoVaultToast ? (
    <div
      key={autoVaultToast.id}
      className="pointer-events-none fixed top-14 inset-x-0 z-50 flex justify-center px-4"
    >
      <div
        className={`animate-speech-pop flex items-center gap-2 px-4 py-2 rounded-2xl text-slate-950 font-black text-xs border border-white ${
          autoVaultToast.tone === 'debt_clear'
            ? 'bg-gradient-to-r from-emerald-400 via-cyan-300 to-amber-300 shadow-[0_10px_30px_rgba(16,185,129,0.55)]'
            : 'bg-gradient-to-r from-amber-500/95 via-yellow-400/95 to-cyan-400/95 shadow-[0_10px_30px_rgba(251,191,36,0.55)]'
        }`}
      >
        <Landmark className="w-4 h-4 shrink-0" />
        <span>{autoVaultToast.text}</span>
      </div>
    </div>
  ) : null;

  if (view === 'poker') {
    return (
      <>
        {toastBanner}
        <PokerTable
          profile={profile}
          roomId={roomId}
          roomConfig={roomConfig}
          onExitToLobby={() => setView('lobby')}
          onSyncBankroll={handleSyncBankroll}
        />
      </>
    );
  }

  if (view === 'daifugo') {
    return (
      <>
        {toastBanner}
        <DaifugoTable
          profile={profile}
          rules={daifugoRules}
          onChangeRules={setDaifugoRules}
          onExitToLobby={() => setView('lobby')}
          onSyncBankroll={handleSyncBankroll}
        />
      </>
    );
  }

  if (view === 'blackjack') {
    return (
      <>
        {toastBanner}
        <BlackjackTable
          profile={profile}
          onExitToLobby={() => setView('lobby')}
          onSyncBankroll={handleSyncBankroll}
        />
      </>
    );
  }

  if (view === 'baccarat') {
    return (
      <>
        {toastBanner}
        <BaccaratTable
          profile={profile}
          onExitToLobby={() => setView('lobby')}
          onSyncBankroll={handleSyncBankroll}
        />
      </>
    );
  }

  if (view === 'roulette') {
    return (
      <>
        {toastBanner}
        <RouletteTable
          profile={profile}
          onExitToLobby={() => setView('lobby')}
          onSyncBankroll={handleSyncBankroll}
        />
      </>
    );
  }

  if (view === 'dice') {
    return (
      <>
        {toastBanner}
        {diceSubMode === 'chinchiro' ? (
          <ChinchiroTable
            profile={profile}
            onExitToLobby={() => setView('lobby')}
            onSwitchToSicBo={() => setDiceSubMode('sicbo')}
            onSyncBankroll={handleSyncBankroll}
          />
        ) : (
          <DiceTable
            profile={profile}
            onExitToLobby={() => setView('lobby')}
            onSwitchToChinchiro={() => setDiceSubMode('chinchiro')}
            onSyncBankroll={handleSyncBankroll}
          />
        )}
      </>
    );
  }

  return (
    <>
      {toastBanner}
      <LobbyScreen
        profile={profile}
        roomId={roomId}
        roomConfig={roomConfig}
        daifugoRules={daifugoRules}
        transportLabel={transport.label}
        connectionStatus={connectionStatus}
        connectedPeerCount={Math.max(1, connectedPeers.length)}
        selectedGame={selectedGame}
        onSelectGame={setSelectedGame}
        onUpdateName={handleUpdateName}
        onUpdateConfig={setRoomConfig}
        onUpdateDaifugoRules={setDaifugoRules}
        onRegenerateRoom={handleRegenerateRoom}
        onJoinRoomCode={handleJoinRoomCode}
        onDepositToVault={handleDepositToVault}
        onWithdrawFromVault={handleWithdrawFromVault}
        onRepayDebt={handleRepayDebt}
        onAccountLinked={handleAccountLinked}
        onDebtRebuy={handleLobbyDebtRebuy}
        onRealtimeConfigChanged={() => setTransportVersion((v) => v + 1)}
        onEnterGame={(game) => setView(game)}
      />
    </>
  );
};

export default App;
