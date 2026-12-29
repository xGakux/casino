import React, { useState } from 'react';
import { Check, Radio, Server, Wifi, X } from 'lucide-react';
import {
  loadRealtimeConfig,
  type RealtimeRuntimeConfig,
  saveRealtimeConfig,
} from '../realtime/config';
import type { RealtimeProviderKind } from '../types/lounge';

interface RealtimeSettingsModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const PROVIDERS: { id: RealtimeProviderKind; label: string; desc: string }[] = [
  {
    id: 'local',
    label: 'ローカル同期（デフォルト）',
    desc: 'バックエンド不要。ソロ対戦＆同一ブラウザの別タブ同期に対応。',
  },
  {
    id: 'supabase',
    label: 'Supabase Realtime',
    desc: '無料枠で別スマホ同士のリアルタイム部屋同期が可能。',
  },
  {
    id: 'websocket',
    label: 'カスタム WebSocket',
    desc: '自前の WebSocket リレーサーバー URL を指定して接続。',
  },
  {
    id: 'firebase',
    label: 'Firebase Realtime DB',
    desc: 'Firebase RTDB の URL を指定して同期。',
  },
];

export const RealtimeSettingsModal: React.FC<RealtimeSettingsModalProps> = ({
  open,
  onClose,
  onSaved,
}) => {
  const [cfg, setCfg] = useState<RealtimeRuntimeConfig>(() => loadRealtimeConfig());

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveRealtimeConfig(cfg);
    onSaved();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-3">
      <form
        onSubmit={handleSave}
        className="w-full max-w-md rounded-2xl bg-[#0a122a] border border-cyan-400/40 p-4 shadow-[0_20px_60px_rgba(0,0,0,0.85)] animate-speech-pop flex flex-col gap-3"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Radio className="w-5 h-5 text-cyan-400" />
            <div>
              <h3 className="text-sm font-black text-white">マルチプレイ通信設定</h3>
              <p className="text-[10px] text-slate-400">
                別スマホ同士で ?room=XXXX を同期するための接続先を選択
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {PROVIDERS.map((p) => {
            const active = cfg.provider === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setCfg((prev) => ({ ...prev, provider: p.id }))}
                className={`rounded-xl p-2.5 text-left border transition ${
                  active
                    ? 'bg-cyan-500/15 border-cyan-400 text-white'
                    : 'bg-[#060a18] border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-black">
                  <Wifi className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="truncate">{p.label}</span>
                </div>
                <p className="text-[9px] text-slate-400 mt-1 leading-snug">{p.desc}</p>
              </button>
            );
          })}
        </div>

        {cfg.provider === 'supabase' && (
          <div className="flex flex-col gap-2 bg-[#060a18] rounded-xl p-3 border border-slate-800">
            <label className="text-[10px] font-bold text-cyan-300">
              Supabase Project URL
              <input
                type="url"
                value={cfg.supabaseUrl}
                onChange={(e) =>
                  setCfg((prev) => ({ ...prev, supabaseUrl: e.target.value.trim() }))
                }
                placeholder="https://xxxxx.supabase.co"
                className="mt-1 w-full bg-[#0d152e] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
              />
            </label>
            <label className="text-[10px] font-bold text-cyan-300">
              Supabase Anon Key
              <input
                type="password"
                value={cfg.supabaseAnonKey}
                onChange={(e) =>
                  setCfg((prev) => ({
                    ...prev,
                    supabaseAnonKey: e.target.value.trim(),
                  }))
                }
                placeholder="eyJhbGciOi..."
                className="mt-1 w-full bg-[#0d152e] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
              />
            </label>
          </div>
        )}

        {cfg.provider === 'websocket' && (
          <div className="bg-[#060a18] rounded-xl p-3 border border-slate-800">
            <label className="text-[10px] font-bold text-cyan-300 flex items-center gap-1">
              <Server className="w-3 h-3" />
              WebSocket URL
            </label>
            <input
              type="url"
              value={cfg.wsUrl}
              onChange={(e) =>
                setCfg((prev) => ({ ...prev, wsUrl: e.target.value.trim() }))
              }
              placeholder="wss://your-server.example.com/rooms"
              className="mt-1 w-full bg-[#0d152e] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
            />
          </div>
        )}

        {cfg.provider === 'firebase' && (
          <div className="bg-[#060a18] rounded-xl p-3 border border-slate-800">
            <label className="text-[10px] font-bold text-cyan-300">
              Firebase Realtime Database URL
            </label>
            <input
              type="url"
              value={cfg.firebaseDatabaseUrl}
              onChange={(e) =>
                setCfg((prev) => ({
                  ...prev,
                  firebaseDatabaseUrl: e.target.value.trim(),
                }))
              }
              placeholder="https://your-project-default-rtdb.firebaseio.com"
              className="mt-1 w-full bg-[#0d152e] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
            />
          </div>
        )}

        <button
          type="submit"
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-black text-xs flex items-center justify-center gap-1.5 active:scale-95 transition"
        >
          <Check className="w-4 h-4" />
          保存して接続を切り替え
        </button>
      </form>
    </div>
  );
};
