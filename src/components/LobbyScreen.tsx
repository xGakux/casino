import React, { useState } from 'react';
import {
  Check,
  Coins,
  Copy,
  Crown,
  Link2,
  Play,
  RefreshCw,
  Settings2,
  ShieldAlert,
  Sparkles,
  Swords,
  Users,
  Wifi,
} from 'lucide-react';
import { GAME_LIST, GAME_REGISTRY } from '../games/registry';
import type { ConnectionStatus } from '../realtime';
import { buildInviteUrl, DEFAULT_INITIAL_CHIPS } from '../store/storage';
import type { GameId, PlayerProfile, RoomConfig } from '../types/lounge';
import { RealtimeSettingsModal } from './RealtimeSettingsModal';

interface LobbyScreenProps {
  profile: PlayerProfile;
  roomId: string;
  roomConfig: RoomConfig;
  transportLabel: string;
  connectionStatus: ConnectionStatus;
  connectedPeerCount: number;
  selectedGame: GameId;
  onSelectGame: (game: GameId) => void;
  onUpdateName: (name: string) => void;
  onUpdateConfig: (config: RoomConfig) => void;
  onRegenerateRoom: () => void;
  onJoinRoomCode: (code: string) => void;
  onDebtRebuy: () => void;
  onRealtimeConfigChanged: () => void;
  onEnterGame: (game: GameId) => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  profile,
  roomId,
  roomConfig,
  transportLabel,
  connectionStatus,
  connectedPeerCount,
  selectedGame,
  onSelectGame,
  onUpdateName,
  onUpdateConfig,
  onRegenerateRoom,
  onJoinRoomCode,
  onDebtRebuy,
  onRealtimeConfigChanged,
  onEnterGame,
}) => {
  const [nameInput, setNameInput] = useState(profile.name || 'PLAYER');
  const [copied, setCopied] = useState(false);
  const [joinInput, setJoinInput] = useState('');
  const [showRoomJoin, setShowRoomJoin] = useState(false);
  const [realtimeModalOpen, setRealtimeModalOpen] = useState(false);

  const inviteUrl = buildInviteUrl(roomId);
  const currentGameDef = GAME_REGISTRY[selectedGame];

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = inviteUrl;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleStartSelectedGame = () => {
    const clean = nameInput.trim() || 'PLAYER';
    onUpdateName(clean);
    onEnterGame(selectedGame);
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinInput.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (cleaned.length >= 2) {
      onJoinRoomCode(cleaned);
      setJoinInput('');
      setShowRoomJoin(false);
    }
  };

  const isBusted = profile.chips <= 0;

  return (
    <div className="min-h-dvh w-full bg-[radial-gradient(ellipse_at_top,_#14204a_0%,_#070b1b_52%,_#040610_100%)] text-slate-100 flex flex-col items-center px-4 py-5 pb-10">
      <div className="w-full max-w-md flex flex-col gap-4">
        {/* Top Brand Header */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 via-indigo-500 to-fuchsia-500 p-[1.5px] shadow-[0_0_20px_rgba(34,211,238,0.35)]">
              <div className="w-full h-full rounded-[10px] bg-[#080d20] flex items-center justify-center text-lg font-black text-cyan-300">
                ♠
              </div>
            </div>
            <div>
              <h1 className="text-lg font-black tracking-[0.14em] bg-gradient-to-r from-cyan-300 via-white to-fuchsia-300 bg-clip-text text-transparent">
                NEON LOUNGE
              </h1>
              <p className="text-[11px] text-slate-400 tracking-wider">
                4-GAME SHARED BANKROLL CASINO
              </p>
            </div>
          </div>

          <button
            onClick={() => setRealtimeModalOpen(true)}
            className="shrink-0 whitespace-nowrap flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-cyan-500/30 text-[11px] active:scale-95 transition"
            title="マルチプレイ通信設定"
          >
            <Wifi
              className={`w-3.5 h-3.5 ${
                connectionStatus === 'connected'
                  ? 'text-emerald-400'
                  : connectionStatus === 'connecting'
                  ? 'text-amber-400'
                  : 'text-rose-400'
              }`}
            />
            <span className="text-slate-200 font-bold">
              {connectedPeerCount > 1 ? `${connectedPeerCount}人接続` : '接続設定'}
            </span>
            <Settings2 className="w-3 h-3 text-cyan-400" />
          </button>
        </header>

        {/* Shared Bankroll & Profile Card */}
        <section className="relative overflow-hidden rounded-2xl bg-[#0c132b]/90 border border-cyan-400/25 p-4 shadow-[0_12px_36px_rgba(0,0,0,0.5)]">
          <div className="pointer-events-none absolute -right-12 -top-12 w-36 h-36 rounded-full bg-cyan-500/10 blur-2xl" />
          <div className="pointer-events-none absolute -left-10 -bottom-10 w-36 h-36 rounded-full bg-fuchsia-500/10 blur-2xl" />

          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex-1">
              <label className="block text-[10px] uppercase tracking-widest text-cyan-300/80 font-bold mb-1">
                PLAYER NAME（ログイン不要）
              </label>
              <input
                type="text"
                maxLength={14}
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  onUpdateName(e.target.value);
                }}
                placeholder="名前を入力..."
                className="w-full bg-[#060a18] border border-slate-700/80 focus:border-cyan-400 rounded-xl px-3 py-2 text-sm font-bold text-white outline-none transition"
              />
            </div>

            <div className="text-right">
              <span className="text-[10px] uppercase tracking-widest text-amber-300/80 font-bold block mb-1">
                全ゲーム共通チップ
              </span>
              <div className="flex items-center justify-end gap-1.5">
                <Coins className="w-5 h-5 text-amber-400" />
                <span
                  className={`text-2xl font-black tabular-nums ${
                    isBusted ? 'text-rose-400' : 'text-amber-300'
                  }`}
                >
                  {profile.chips.toLocaleString()}
                </span>
              </div>
              {profile.debtCount > 0 && (
                <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-[10px] font-bold text-rose-300">
                  <ShieldAlert className="w-3 h-3" />
                  借金ラベル ×{profile.debtCount} (計 {profile.totalDebt.toLocaleString()})
                </span>
              )}
            </div>
          </div>

          {isBusted && (
            <div className="mb-3 rounded-xl bg-rose-950/60 border border-rose-500/40 p-3 flex items-center justify-between gap-2">
              <div className="text-xs text-rose-200">
                <p className="font-bold">チップが 0 です（BUST状態）</p>
                <p className="text-[11px] text-rose-300/80">
                  借金ラベル付きで {DEFAULT_INITIAL_CHIPS.toLocaleString()} チップ再起できます
                </p>
              </div>
              <button
                onClick={onDebtRebuy}
                className="shrink-0 px-3 py-2 rounded-lg bg-gradient-to-r from-rose-500 to-amber-500 text-xs font-black text-white shadow-lg active:scale-95 transition"
              >
                借金リスタート
              </button>
            </div>
          )}

          {/* Quick Stats */}
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/80 text-center">
            <div className="bg-[#070b1a]/80 rounded-lg py-1.5">
              <p className="text-[10px] text-slate-400">総ゲーム</p>
              <p className="text-xs font-bold tabular-nums text-slate-200">
                {profile.handsPlayed}
              </p>
            </div>
            <div className="bg-[#070b1a]/80 rounded-lg py-1.5">
              <p className="text-[10px] text-slate-400">勝利数</p>
              <p className="text-xs font-bold tabular-nums text-cyan-300">
                {profile.handsWon}
              </p>
            </div>
            <div className="bg-[#070b1a]/80 rounded-lg py-1.5">
              <p className="text-[10px] text-slate-400">最大獲得</p>
              <p className="text-xs font-bold tabular-nums text-amber-300">
                {profile.biggestPot.toLocaleString()}
              </p>
            </div>
          </div>
        </section>

        {/* Room Invite Link Card */}
        <section className="rounded-2xl bg-[#0c132b]/80 border border-slate-800 p-3.5">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
              <Link2 className="w-4 h-4 text-cyan-400" />
              <span>ルーム招待リンク</span>
              <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 font-mono text-[11px]">
                ?room={roomId}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setShowRoomJoin((v) => !v)}
                className="text-[11px] text-slate-400 hover:text-cyan-300 px-2 py-1 rounded-md hover:bg-slate-800/70 transition"
              >
                別部屋へ
              </button>
              <button
                onClick={onRegenerateRoom}
                title="新しいルームIDを作成"
                className="p-1.5 rounded-md text-slate-400 hover:text-cyan-300 hover:bg-slate-800/70 transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1 truncate bg-[#060a18] border border-slate-800 rounded-xl px-3 py-2 text-[11px] font-mono text-slate-400">
              {inviteUrl}
            </div>
            <button
              onClick={handleCopyInvite}
              className={`shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition active:scale-95 ${
                copied
                  ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300'
                  : 'bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/30'
              }`}
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'コピー済' : '招待コピー'}
            </button>
          </div>

          {showRoomJoin && (
            <form onSubmit={handleJoinRoom} className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
                placeholder="ルームIDを入力 (例: AB12CD)"
                className="flex-1 bg-[#060a18] border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-mono uppercase text-white outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-indigo-500 text-xs font-bold text-white"
              >
                参加
              </button>
            </form>
          )}

          <div className="mt-2 text-[10px] text-slate-500 flex items-center justify-between">
            <span>通信: {transportLabel}</span>
            <button
              onClick={() => setRealtimeModalOpen(true)}
              className="text-cyan-400 hover:underline font-bold"
            >
              Supabase / WS設定 →
            </button>
          </div>
        </section>

        {/* 4-Game Selector Grid */}
        <section className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-[#090f24] border border-slate-800">
            {GAME_LIST.map((game) => {
              const active = selectedGame === game.id;
              return (
                <button
                  key={game.id}
                  onClick={() => onSelectGame(game.id)}
                  className={`relative rounded-xl py-2.5 px-3 text-left transition ${
                    active
                      ? 'bg-gradient-to-br from-[#16234d] to-[#0f1733] border border-cyan-400/60 shadow-[0_0_18px_rgba(34,211,238,0.2)]'
                      : 'border border-transparent hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-black text-white truncate">
                      {game.titleJa}
                    </span>
                    <span
                      className={`text-[9px] font-black px-1.5 py-0.5 rounded-full shrink-0 ${
                        game.badge === 'LIVE'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {game.badge}
                    </span>
                  </div>
                  <p className="text-[9px] text-slate-400 mt-0.5 truncate">
                    {game.titleEn}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Selected Game Detail & Launch Card */}
          <div className="rounded-2xl bg-gradient-to-b from-[#101a3b] to-[#090f22] border border-cyan-400/30 p-4 flex flex-col gap-3.5 shadow-[0_16px_40px_rgba(0,0,0,0.55)]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1 text-[10px] font-black tracking-wider text-cyan-300 bg-cyan-500/15 border border-cyan-400/30 px-2 py-0.5 rounded-full mb-1.5">
                  <Sparkles className="w-3 h-3" />
                  {currentGameDef.titleEn}
                </div>
                <h2 className="text-lg font-black text-white">
                  {currentGameDef.titleJa} テーブルへ
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {currentGameDef.subtitle}
                </p>
              </div>
              {selectedGame === 'daifugo' ? (
                <Swords className="w-7 h-7 text-amber-400 shrink-0" />
              ) : (
                <Crown className="w-7 h-7 text-amber-400 shrink-0" />
              )}
            </div>

            {selectedGame === 'poker' && (
              <div className="grid grid-cols-2 gap-2.5 bg-[#060a18]/90 rounded-xl p-3 border border-slate-800/90">
                <div>
                  <label className="text-[10px] text-slate-400 font-bold block mb-1">
                    初期ブラインド (SB/BB)
                  </label>
                  <select
                    value={`${roomConfig.startingSmallBlind}/${roomConfig.startingBigBlind}`}
                    onChange={(e) => {
                      const [sb, bb] = e.target.value.split('/').map(Number);
                      onUpdateConfig({
                        ...roomConfig,
                        startingSmallBlind: sb,
                        startingBigBlind: bb,
                      });
                    }}
                    className="w-full bg-[#0d142c] border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-bold text-slate-100 outline-none"
                  >
                    <option value="25/50">25 / 50（じっくり）</option>
                    <option value="50/100">50 / 100（標準）</option>
                    <option value="100/200">100 / 200（ハイスピード）</option>
                    <option value="250/500">250 / 500（ハイローラー）</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] text-slate-400 font-bold block mb-1">
                    ブラインド上昇間隔
                  </label>
                  <select
                    value={roomConfig.handsPerBlindLevel}
                    onChange={(e) =>
                      onUpdateConfig({
                        ...roomConfig,
                        handsPerBlindLevel: Number(e.target.value),
                      })
                    }
                    className="w-full bg-[#0d142c] border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-bold text-slate-100 outline-none"
                  >
                    <option value={3}>3ハンドごと（ターボ）</option>
                    <option value={5}>5ハンドごと（標準）</option>
                    <option value={8}>8ハンドごと（ディープ）</option>
                  </select>
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-1.5 text-[10px]">
              <span className="px-2 py-1 rounded-md bg-slate-800/80 text-amber-300 font-bold flex items-center gap-1">
                <Coins className="w-3 h-3" />
                共通チップ {profile.chips.toLocaleString()} を持ち込み
              </span>
              {currentGameDef.supportsUnlimitedCpu && (
                <span className="px-2 py-1 rounded-md bg-slate-800/80 text-slate-300 flex items-center gap-1">
                  <Users className="w-3 h-3 text-cyan-400" />
                  +CPU無限＆複数デッキ
                </span>
              )}
            </div>

            <button
              onClick={handleStartSelectedGame}
              className={`w-full py-3.5 rounded-xl bg-gradient-to-r ${currentGameDef.accentGradient} text-white font-black text-sm tracking-wider shadow-[0_0_26px_rgba(34,211,238,0.35)] hover:brightness-110 active:scale-[0.98] transition flex items-center justify-center gap-2`}
            >
              <Play className="w-4 h-4 fill-current" />
              {currentGameDef.titleJa} をプレイする
            </button>
          </div>
        </section>
      </div>

      <RealtimeSettingsModal
        open={realtimeModalOpen}
        onClose={() => setRealtimeModalOpen(false)}
        onSaved={onRealtimeConfigChanged}
      />
    </div>
  );
};
