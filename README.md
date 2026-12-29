# NEON LOUNGE — Multi-Card Casino (m HOLD'EM Style SPA / PWA)

スマホ縦画面でのプレイに最適化した、m HOLD'EM風のスタイリッシュなマルチトランプゲームWebアプリ（PWA対応SPA）です。
複数のトランプゲーム間で「共通のチップ残高」を引き継いで遊べるラウンジ型アーキテクチャを採用し、フェーズ1として **テキサスホールデム（ポーカー）** を完全実装しています。

## 主な機能

- **共通ロビー＆共通チップ残高**
  - ログイン不要・名前入力だけで即参加（URL `?room=ROOM_ID` で招待・参加可能）
  - 初期チップ（10,000）と戦績・借金ラベルを `localStorage` およびルーム同期ステートで保持
  - 「テキサスホールデム」と「大富豪（Coming Soon / 残高連携準備済み）」のゲーム切替タブ
- **無限CPU追加＆5人格AI＆複数デッキ自動拡張**
  - ホストはいつでも「+ CPU」から人数制限なくCPUを追加可能
  - 23人以上で自動で2デッキ（104枚）、49人以上で3デッキ…と自動拡張＆横スクロール `MEGA TABLE` に切替
  - 5種類の人格AI（慎重派 / ブラフ魔 / コールマシン / ポーカーAI / 気分屋）＋吹き出しセリフ＆思考ウェイト演出
- **テキサスホールデム完全ルール**
  - プリフロップ / フロップ / ターン / リバー / ショーダウン
  - Fold / Check / Call / Raise（スライダー＋1/2 POT・POT・ALL-INクイックボタン）
  - 正確な役判定（ハイカード〜ロイヤルフラッシュ）、サイドポット計算、ブラインド（SB/BB）自動上昇
  - CPUがBUSTすると次ハンドで別人格・別名前の新CPUが自動補充
  - プレイヤーがBUSTすると「観戦モード」または「借金ラベル付きリスタート」を選択可能
- **演出・PWA・リアルタイム通信抽象化**
  - ダークネイビー＆ネオンUI、チップ移動アニメーション、ALL-INカットイン、BUSTシェイク演出、Web Audio SE
  - デフォルトはバックエンド不要のソロ／ローカルブラウザ間同期（`BroadcastChannel`）
  - 環境変数（`.env.example` 参照）を設定することで WebSocket / Supabase Realtime / Firebase Realtime DB へ切替可能

## 技術スタック

- React 19 + TypeScript + Vite + Tailwind CSS v4 + Lucide Icons + Vitest

## ローカル起動方法

```bash
npm install
npm run dev
```

テスト・本番ビルド：

```bash
npm run test
npm run build
```
