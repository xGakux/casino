# NEON LOUNGE — 4-Game Shared Bankroll Casino (m HOLD'EM Style PWA)

スマホ縦画面でのプレイに最適化した、m HOLD'EM風のスタイリッシュなマルチトランプ・カジノWebアプリ（PWA対応SPA）です。
**全4種類のゲームで「共通のチップ残高」を引き継いで**遊べます。

## 収録ゲーム（すべてプレイ可能・共通チップ連携）

1. **テキサスホールデム（TEXAS HOLD'EM）**
   - 無限CPU追加（23人以上で自動で2デッキ〜拡張＋横スクロール `MEGA TABLE`）
   - 5人格CPU（慎重派 / ブラフ魔 / コールマシン / ポーカーAI / 気分屋）＋吹き出しセリフ
   - ALL-INランアウト時のリアルタイム勝率（%）表示、ワンタップ役一覧モーダル
   - 正確な役判定・サイドポット計算・ブラインド自動上昇・CPU破産時の別人格自動補充・プレイヤー観戦＆借金リスタート
2. **大富豪（DAIFUGO / MILLIONAIRE）**
   - 革命（4枚出し）・8切り・ジョーカー（ワイルド対応）・パス・場流し
   - 無限CPU追加＆複数デッキ自動拡張、5人格CPU流用、順位配当で共通チップ獲得
3. **ブラックジャック（BLACKJACK 21）**
   - 本格6デッキシュー・HIT / STAND / DOUBLE DOWN / SPLIT・ナチュラルBJ 2.5倍配当
4. **バカラ（ROYAL BACCARAT）**
   - 8デッキシュー・公式3枚目ドロールール完全準拠・PLAYER / BANKER / TIE 同時ベット・大路（ロードマップ）履歴

## マルチプレイ・VIP金庫・PINセーブ・PWA

- **20,000超過分 自動VIP金庫（AUTO VAULT）**：テーブル持ち込み上限を 20,000 チップに設定し、超過した利益を自動でVIP金庫へ退避（ポーカーでのチップ格差を防止＆破産時も金庫から借金なしで復帰可能＋総資産推移グラフ付き）
- **名前＋4桁PINクラウドセーブ＆ランキング**：メアド不要で名前＋4桁PINにチップ＆金庫残高を自動セーブ、別端末復元、総資産ランキング＆借金王ランキング対応（Supabase連携時はグローバル同期）
- ログイン不要・URL `?room=ROOM_ID` で招待・参加可能
- ロビーの「接続設定」から **ローカル同期 / Supabase Realtime / WebSocket / Firebase Realtime DB** を切替可能
- `netlify.toml` / `vercel.json` 同梱（GitHub連携でそのまま1クリック公開＆スマホ「ホーム画面に追加」でPWA化可能）

## ローカル起動・テスト・ビルド

```bash
npm install
npm run dev
npm run test
npm run build
```
