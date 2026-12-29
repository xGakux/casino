import React, { useEffect, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Crown,
  Download,
  KeyRound,
  Save,
  ShieldAlert,
  Trophy,
  X,
} from 'lucide-react';
import {
  fetchLeaderboard,
  isSupabaseCloudConfigured,
  type LeaderboardEntry,
  loadAccountWithPin,
  saveAccountWithPin,
  SUPABASE_VAULT_SQL,
} from '../store/cloudSave';
import type { CloudAccountRecord, PlayerProfile } from '../types/lounge';

interface CloudAccountModalProps {
  open: boolean;
  initialTab?: 'account' | 'ranking';
  profile: PlayerProfile;
  onClose: () => void;
  onAccountLinked: (record: CloudAccountRecord, isRestore: boolean) => void;
}

export const CloudAccountModal: React.FC<CloudAccountModalProps> = ({
  open,
  initialTab = 'account',
  profile,
  onClose,
  onAccountLinked,
}) => {
  const [tab, setTab] = useState<'account' | 'ranking'>(initialTab);
  const [username, setUsername] = useState(
    profile.linkedUsername || profile.name || 'PLAYER'
  );
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);

  const [rankingMode, setRankingMode] = useState<'wealth' | 'debt'>('wealth');
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardSource, setLeaderboardSource] = useState<'supabase' | 'local'>('local');
  const [showSql, setShowSql] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const cloudEnabled = isSupabaseCloudConfigured();

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setFeedback(null);
      setUsername(profile.linkedUsername || profile.name || 'PLAYER');
      fetchLeaderboard(profile).then((res) => {
        setLeaderboard(res.entries);
        setLeaderboardSource(res.mode);
      });
    }
  }, [open, initialTab, profile]);

  if (!open) return null;

  const handleSave = async () => {
    setBusy(true);
    setFeedback(null);
    const res = await saveAccountWithPin(profile, username, pin);
    setBusy(false);
    if (!res.ok || !res.record) {
      setFeedback({ type: 'error', text: res.error ?? '保存に失敗しました' });
      return;
    }
    onAccountLinked(res.record, false);
    setFeedback({
      type: 'ok',
      text:
        res.mode === 'supabase'
          ? `☁️ Supabaseクラウドに「${res.record.username}」を保存しました！以降は自動セーブされます。`
          : `💾 「${res.record.username}」（PIN保護）を保存しました！以降は自動セーブされます。`,
    });
    const lb = await fetchLeaderboard({
      ...profile,
      linkedUsername: res.record.username,
    });
    setLeaderboard(lb.entries);
  };

  const handleRestore = async () => {
    setBusy(true);
    setFeedback(null);
    const res = await loadAccountWithPin(username, pin);
    setBusy(false);
    if (!res.ok || !res.record) {
      setFeedback({ type: 'error', text: res.error ?? '復元に失敗しました' });
      return;
    }
    onAccountLinked(res.record, true);
    setFeedback({
      type: 'ok',
      text: `✅ 「${res.record.username}」を復元しました！（総資産 ${res.record.totalWealth.toLocaleString()}）`,
    });
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_VAULT_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 1800);
    } catch {
      // ignore
    }
  };

  const sortedRanking = [...leaderboard].sort((a, b) =>
    rankingMode === 'wealth'
      ? b.totalWealth - a.totalWealth
      : b.debtCount - a.debtCount || b.totalWealth - a.totalWealth
  );

  const myDisplayName = (profile.linkedUsername || profile.name || 'PLAYER').toLowerCase();

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-3">
      <div className="w-full max-w-md rounded-2xl bg-[#0a122a] border border-cyan-400/40 p-4 shadow-[0_20px_60px_rgba(0,0,0,0.85)] animate-speech-pop max-h-[88vh] flex flex-col gap-3">
        {/* Header */}
        <div className="flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Cloud className="w-5 h-5 text-cyan-400" />
            <div>
              <h3 className="text-sm font-black text-white">
                PINセーブ ＆ ラウンジランキング
              </h3>
              <p className="text-[10px] text-slate-400">
                {cloudEnabled
                  ? 'Supabase クラウドDB 接続中'
                  : 'ローカルPIN金庫モード（Supabase設定で全端末クラウド同期）'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#060a18] border border-slate-800 shrink-0">
          <button
            onClick={() => setTab('account')}
            className={`py-2 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition ${
              tab === 'account'
                ? 'bg-cyan-500/20 border border-cyan-400/50 text-cyan-200'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            名前＋4桁PIN保存
          </button>
          <button
            onClick={() => setTab('ranking')}
            className={`py-2 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition ${
              tab === 'ranking'
                ? 'bg-amber-500/20 border border-amber-400/50 text-amber-200'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            ランキング
          </button>
        </div>

        {tab === 'account' ? (
          <div className="overflow-y-auto no-scrollbar flex flex-col gap-3">
            {profile.linkedUsername && (
              <div className="rounded-xl bg-emerald-950/50 border border-emerald-400/40 px-3 py-2 flex items-center justify-between text-[11px] text-emerald-200">
                <span>
                  ✅ 連携中: <strong>{profile.linkedUsername}</strong>（自動セーブON）
                </span>
                <span className="text-[10px] text-emerald-300/80">
                  総資産 {(profile.chips + profile.vaultChips).toLocaleString()}
                </span>
              </div>
            )}

            <div className="rounded-xl bg-[#060a18] border border-slate-800 p-3 flex flex-col gap-2.5">
              <label className="text-[10px] font-bold text-cyan-300">
                プレイヤー名（メアド不要）
                <input
                  type="text"
                  maxLength={16}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="例: GAKU"
                  className="mt-1 w-full bg-[#0d152e] border border-slate-700 focus:border-cyan-400 rounded-lg px-3 py-2 text-sm font-bold text-white outline-none"
                />
              </label>

              <label className="text-[10px] font-bold text-cyan-300">
                暗証番号（数字4桁 PIN）
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="例: 1234"
                  className="mt-1 w-full bg-[#0d152e] border border-slate-700 focus:border-cyan-400 rounded-lg px-3 py-2 text-base font-mono tracking-[0.4em] text-white outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSave}
                  className="py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 disabled:opacity-50 text-white font-black text-xs flex items-center justify-center gap-1.5 active:scale-95 transition"
                >
                  <Save className="w-3.5 h-3.5" />
                  このデータで保存
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRestore}
                  className="py-2.5 rounded-xl bg-indigo-500/25 hover:bg-indigo-500/35 disabled:opacity-50 border border-indigo-400/50 text-indigo-200 font-black text-xs flex items-center justify-center gap-1.5 active:scale-95 transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  PINでデータ復元
                </button>
              </div>

              {feedback && (
                <div
                  className={`rounded-lg px-3 py-2 text-[11px] font-bold ${
                    feedback.type === 'ok'
                      ? 'bg-emerald-500/15 border border-emerald-400/40 text-emerald-200'
                      : 'bg-rose-500/15 border border-rose-400/40 text-rose-200'
                  }`}
                >
                  {feedback.text}
                </div>
              )}
            </div>

            {/* Supabase Setup Helper */}
            <div className="rounded-xl bg-[#070b1a] border border-slate-800 p-2.5">
              <button
                type="button"
                onClick={() => setShowSql((v) => !v)}
                className="w-full flex items-center justify-between text-[11px] font-bold text-slate-300"
              >
                <span>別スマホ間クラウド同期（Supabase無料テーブルSQL）</span>
                <span className="text-cyan-400">{showSql ? '閉じる' : '表示'}</span>
              </button>
              {showSql && (
                <div className="mt-2 flex flex-col gap-1.5">
                  <p className="text-[10px] text-slate-400">
                    ロビー右上の「接続設定」でSupabase URLとAnon Keyを入れ、SupabaseのSQL Editorで以下を1回実行すると全端末クラウド同期＋グローバルランキングが有効になります。
                  </p>
                  <pre className="p-2 rounded-lg bg-slate-950 border border-slate-800 text-[9px] text-cyan-200 overflow-x-auto max-h-32">
                    {SUPABASE_VAULT_SQL}
                  </pre>
                  <button
                    type="button"
                    onClick={handleCopySql}
                    className="self-end px-2.5 py-1 rounded-md bg-cyan-500/20 border border-cyan-400/40 text-[10px] font-bold text-cyan-200 flex items-center gap-1"
                  >
                    {copiedSql ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    {copiedSql ? 'コピー済' : 'SQLをコピー'}
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="overflow-y-auto no-scrollbar flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-1.5">
                <button
                  onClick={() => setRankingMode('wealth')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black border transition flex items-center gap-1 ${
                    rankingMode === 'wealth'
                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  <Crown className="w-3 h-3" />
                  総資産ランキング
                </button>
                <button
                  onClick={() => setRankingMode('debt')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black border transition flex items-center gap-1 ${
                    rankingMode === 'debt'
                      ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  <ShieldAlert className="w-3 h-3" />
                  借金王ランキング
                </button>
              </div>
              <span className="text-[9px] text-slate-500">
                {leaderboardSource === 'supabase' ? '☁️ GLOBAL' : 'LOCAL + RIVALS'}
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              {sortedRanking.map((entry, idx) => {
                const isMe = entry.username.toLowerCase() === myDisplayName;
                return (
                  <div
                    key={`${entry.username}-${idx}`}
                    className={`rounded-xl px-3 py-2 border flex items-center justify-between gap-2 ${
                      isMe
                        ? 'bg-cyan-500/15 border-cyan-400/60'
                        : 'bg-[#060a18] border-slate-800/90'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg text-xs font-black flex items-center justify-center shrink-0 ${
                          idx === 0
                            ? 'bg-amber-400 text-slate-950'
                            : idx === 1
                            ? 'bg-slate-300 text-slate-950'
                            : idx === 2
                            ? 'bg-amber-700 text-white'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-black text-white truncate flex items-center gap-1">
                          {entry.username}
                          {isMe && (
                            <span className="text-[8px] px-1 py-0.5 rounded bg-cyan-400 text-slate-950">
                              YOU
                            </span>
                          )}
                        </p>
                        <p className="text-[9px] text-slate-400 tabular-nums">
                          手持ち {entry.chips.toLocaleString()} / 金庫{' '}
                          {entry.vaultChips.toLocaleString()}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      {rankingMode === 'wealth' ? (
                        <>
                          <p className="text-sm font-black tabular-nums text-amber-300">
                            {entry.totalWealth.toLocaleString()}
                          </p>
                          <p className="text-[9px] text-slate-500">勝利 {entry.handsWon}</p>
                        </>
                      ) : (
                        <>
                          <p className="text-sm font-black tabular-nums text-rose-400">
                            借金 ×{entry.debtCount}
                          </p>
                          <p className="text-[9px] text-slate-500">
                            資産 {entry.totalWealth.toLocaleString()}
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
