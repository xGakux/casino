import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  Cloud,
  Coins,
  Copy,
  Crown,
  KeyRound,
  Landmark,
  Link2,
  Play,
  RefreshCw,
  Settings2,
  ShieldAlert,
  Sliders,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Wifi,
} from 'lucide-react';
import {
  DAIFUGO_RULE_META,
  type DaifugoRulesConfig,
} from '../games/daifugo/engine';
import { GAME_LIST, GAME_REGISTRY } from '../games/registry';
import type { ConnectionStatus } from '../realtime';
import {
  buildInviteUrl,
  DEFAULT_INITIAL_CHIPS,
  MAX_TABLE_CHIPS,
} from '../store/storage';
import type {
  CloudAccountRecord,
  GameId,
  PlayerProfile,
  RoomConfig,
} from '../types/lounge';
import { CloudAccountModal } from './CloudAccountModal';
import { GameRulesModal } from './GameRulesModal';
import { RealtimeSettingsModal } from './RealtimeSettingsModal';
import { VaultModal } from './VaultModal';

interface LobbyScreenProps {
  profile: PlayerProfile;
  roomId: string;
  roomConfig: RoomConfig;
  daifugoRules: DaifugoRulesConfig;
  transportLabel: string;
  connectionStatus: ConnectionStatus;
  connectedPeerCount: number;
  selectedGame: GameId;
  onSelectGame: (game: GameId) => void;
  onUpdateName: (name: string) => void;
  onUpdateConfig: (config: RoomConfig) => void;
  onUpdateDaifugoRules: (rules: DaifugoRulesConfig) => void;
  onRegenerateRoom: () => void;
  onJoinRoomCode: (code: string) => void;
  onDepositToVault: (amount: number) => void;
  onWithdrawFromVault: (amount: number) => void;
  onRepayDebt: (amount: number) => void;
  onAccountLinked: (record: CloudAccountRecord, isRestore: boolean) => void;
  onDebtRebuy: () => void;
  onRealtimeConfigChanged: () => void;
  onEnterGame: (game: GameId) => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  profile,
  roomId,
  roomConfig,
  daifugoRules,
  transportLabel,
  connectionStatus,
  connectedPeerCount,
  selectedGame,
  onSelectGame,
  onUpdateName,
  onUpdateConfig,
  onUpdateDaifugoRules,
  onRegenerateRoom,
  onJoinRoomCode,
  onDepositToVault,
  onWithdrawFromVault,
  onRepayDebt,
  onAccountLinked,
  onDebtRebuy,
  onRealtimeConfigChanged,
  onEnterGame,
}) => {
  const [nameInput, setNameInput] = useState(profile.name || 'PLAYER');
  const [copied, setCopied] = useState(false);
  const [joinInput, setJoinInput] = useState('');
  const [showRoomJoin, setShowRoomJoin] = useState(false);
  const [realtimeModalOpen, setRealtimeModalOpen] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [cloudModal, setCloudModal] = useState<{
    open: boolean;
    tab: 'account' | 'ranking';
  }>({ open: false, tab: 'account' });

  useEffect(() => {
    if (profile.name) {
      setNameInput(profile.name);
    }
  }, [profile.name]);

  const inviteUrl = buildInviteUrl(roomId);
  const currentGameDef = GAME_REGISTRY[selectedGame];
  const totalWealth = profile.chips + profile.vaultChips;
  const capPercent = Math.min(100, Math.round((profile.chips / MAX_TABLE_CHIPS) * 100));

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
      <div className="w-full max-w-md flex flex-col gap-3.5">
        {/* Top Brand Header */}
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 shrink-0 rounded-xl bg-gradient-to-br from-cyan-400 via-indigo-500 to-fuchsia-500 p-[1.5px] shadow-[0_0_20px_rgba(34,211,238,0.35)]">
              <div className="w-full h-full rounded-[10px] bg-[#080d20] flex items-center justify-center text-lg font-black text-cyan-300">
                ♠
              </div>
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-black tracking-[0.14em] bg-gradient-to-r from-cyan-300 via-white to-fuchsia-300 bg-clip-text text-transparent">
                NEON LOUNGE
              </h1>
              <p className="text-[10px] text-slate-400 tracking-wider truncate">
                6-GAME SHARED BANKROLL CASINO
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

        {/* Shared Bankroll + VIP Vault + PIN Save Card */}
        <section className="relative overflow-hidden rounded-2xl bg-[#0c132b]/90 border border-cyan-400/25 p-4 shadow-[0_12px_36px_rgba(0,0,0,0.5)]">
          <div className="pointer-events-none absolute -right-12 -top-12 w-36 h-36 rounded-full bg-cyan-500/10 blur-2xl" />
          <div className="pointer-events-none absolute -left-10 -bottom-10 w-36 h-36 rounded-full bg-fuchsia-500/10 blur-2xl" />

          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 mb-1">
                <label className="text-[10px] uppercase tracking-widest text-cyan-300/80 font-bold">
                  PLAYER NAME
                </label>
                {profile.linkedUsername && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-[9px] font-black text-emerald-300">
                    <Cloud className="w-2.5 h-2.5" />
                    PIN保存済
                  </span>
                )}
              </div>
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

            <div className="text-right shrink-0">
              <span className="text-[10px] uppercase tracking-widest text-amber-300/80 font-bold block mb-1">
                総資産（手持ち＋金庫）
              </span>
              <div className="flex items-center justify-end gap-1.5">
                <Coins className="w-5 h-5 text-amber-400" />
                <span
                  className={`text-2xl font-black tabular-nums ${
                    totalWealth <= 0 ? 'text-rose-400' : 'text-amber-300'
                  }`}
                >
                  {totalWealth.toLocaleString()}
                </span>
              </div>
              {(profile.debtCount > 0 || profile.totalDebt > 0) && (
                <div className="mt-1 flex items-center justify-end gap-1">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-[10px] font-bold text-rose-300 tabular-nums">
                    <ShieldAlert className="w-3 h-3" />
                    借金 {(profile.totalDebt || profile.debtCount * DEFAULT_INITIAL_CHIPS).toLocaleString()}
                  </span>
                  <button
                    onClick={() => setVaultOpen(true)}
                    className="px-2 py-0.5 rounded-full bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/50 text-[10px] font-black text-emerald-200 active:scale-95 transition"
                  >
                    返済
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Active Table Stack vs VIP Vault Bar */}
          <div className="rounded-xl bg-[#060a18]/90 border border-slate-800 p-2.5 mb-3">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="font-bold text-cyan-200 tabular-nums">
                手持ち: <strong>{profile.chips.toLocaleString()}</strong> /{' '}
                {MAX_TABLE_CHIPS.toLocaleString()}
              </span>
              <span className="font-black text-amber-300 tabular-nums flex items-center gap-1">
                <Landmark className="w-3.5 h-3.5" />
                金庫: {profile.vaultChips.toLocaleString()}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-400 to-amber-400 transition-all"
                style={{ width: `${capPercent}%` }}
              />
            </div>
            <p className="text-[9px] text-slate-400 mt-1">
              公平性ルール：手持ちが 20,000 を超えると超過分は自動で VIP金庫 へ預けられます
            </p>
          </div>

          {/* Action Trio: VIP Vault / PIN Save / Ranking */}
          <div className="grid grid-cols-3 gap-1.5 mb-3">
            <button
              onClick={() => setVaultOpen(true)}
              className="py-2 px-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-[10px] font-black text-amber-200 flex items-center justify-center gap-1 active:scale-95 transition"
            >
              <Landmark className="w-3.5 h-3.5" />
              金庫＆グラフ
            </button>
            <button
              onClick={() => setCloudModal({ open: true, tab: 'account' })}
              className="py-2 px-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-[10px] font-black text-cyan-200 flex items-center justify-center gap-1 active:scale-95 transition"
            >
              <KeyRound className="w-3.5 h-3.5" />
              PIN保存/復元
            </button>
            <button
              onClick={() => setCloudModal({ open: true, tab: 'ranking' })}
              className="py-2 px-2 rounded-xl bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-400/40 text-[10px] font-black text-fuchsia-200 flex items-center justify-center gap-1 active:scale-95 transition"
            >
              <Trophy className="w-3.5 h-3.5" />
              ランキング
            </button>
          </div>

          {isBusted && (
            <div className="mb-3 rounded-xl bg-rose-950/60 border border-rose-500/40 p-3 flex items-center justify-between gap-2">
              <div className="text-xs text-rose-200">
                <p className="font-bold">手持ちチップが 0 です</p>
                <p className="text-[11px] text-rose-300/80">
                  {profile.vaultChips > 0
                    ? `VIP金庫から借金なしで引き出せます！`
                    : `借金ラベル付きで ${DEFAULT_INITIAL_CHIPS.toLocaleString()} 再起できます`}
                </p>
              </div>
              {profile.vaultChips > 0 ? (
                <button
                  onClick={() =>
                    onWithdrawFromVault(Math.min(profile.vaultChips, MAX_TABLE_CHIPS))
                  }
                  className="shrink-0 px-3 py-2 rounded-lg bg-gradient-to-r from-amber-400 to-cyan-400 text-xs font-black text-slate-950 shadow-lg active:scale-95 transition"
                >
                  金庫から補充
                </button>
              ) : (
                <button
                  onClick={onDebtRebuy}
                  className="shrink-0 px-3 py-2 rounded-lg bg-gradient-to-r from-rose-500 to-amber-500 text-xs font-black text-white shadow-lg active:scale-95 transition"
                >
                  借金リスタート
                </button>
              )}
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
              <div className="min-w-0">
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
              <div className="flex flex-col items-end gap-1.5 shrink-0">
                {selectedGame === 'daifugo' ? (
                  <Swords className="w-6 h-6 text-amber-400" />
                ) : (
                  <Crown className="w-6 h-6 text-amber-400" />
                )}
                <button
                  onClick={() => setRulesModalOpen(true)}
                  className="px-2 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-cyan-400/40 text-[10px] font-black text-cyan-200 flex items-center gap-1 active:scale-95 transition whitespace-nowrap"
                >
                  {selectedGame === 'daifugo' ? (
                    <>
                      <Sliders className="w-3 h-3 text-amber-300" />
                      ルール確認/設定
                    </>
                  ) : (
                    <>
                      <BookOpen className="w-3 h-3 text-cyan-300" />
                      ルール確認
                    </>
                  )}
                </button>
              </div>
            </div>

            {selectedGame === 'daifugo' && (
              <div className="rounded-xl bg-[#060a18]/90 border border-amber-400/25 p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black text-amber-300">
                    採用ローカルルール全12種（タップでON/OFF）
                  </span>
                  <button
                    onClick={() => setRulesModalOpen(true)}
                    className="text-[10px] text-cyan-300 hover:underline font-bold"
                  >
                    詳細＆プリセット →
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {DAIFUGO_RULE_META.map((rule) => {
                    const active = daifugoRules[rule.key];
                    return (
                      <button
                        key={rule.key}
                        type="button"
                        onClick={() => {
                          const next = { ...daifugoRules, [rule.key]: !active };
                          if (rule.key === 'jokers' && !next.jokers) {
                            next.spade3Return = false;
                          }
                          if (rule.key === 'spade3Return' && next.spade3Return) {
                            next.jokers = true;
                          }
                          onUpdateDaifugoRules(next);
                        }}
                        className={`py-1.5 px-2 rounded-lg text-[10px] font-black border transition active:scale-95 flex items-center justify-between gap-1 ${
                          active
                            ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                            : 'bg-slate-900/70 border-slate-800 text-slate-500'
                        }`}
                      >
                        <span className="truncate">{rule.shortJa}</span>
                        <span className="text-[8px]">{active ? 'ON' : 'OFF'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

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
                持ち込み {profile.chips.toLocaleString()}（上限20,000）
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

      <VaultModal
        open={vaultOpen}
        profile={profile}
        onClose={() => setVaultOpen(false)}
        onDepositToVault={onDepositToVault}
        onWithdrawFromVault={onWithdrawFromVault}
        onRepayDebt={onRepayDebt}
      />

      <CloudAccountModal
        open={cloudModal.open}
        initialTab={cloudModal.tab}
        profile={profile}
        onClose={() => setCloudModal((prev) => ({ ...prev, open: false }))}
        onAccountLinked={onAccountLinked}
      />

      <RealtimeSettingsModal
        open={realtimeModalOpen}
        onClose={() => setRealtimeModalOpen(false)}
        onSaved={onRealtimeConfigChanged}
      />

      <GameRulesModal
        open={rulesModalOpen}
        gameId={selectedGame}
        onClose={() => setRulesModalOpen(false)}
        daifugoRules={daifugoRules}
        onChangeDaifugoRules={onUpdateDaifugoRules}
      />
    </div>
  );
};
