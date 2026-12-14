# アーキテクチャ概要

技術設計書 PDF（全 15 章）の要約。章番号は設計書に対応します。

## 1. 全体構成（第2章）

```text
+--------------------------------------------------------------+
|  Browser Process (Rust)                                      |
|  fafarin-app ── fafarin-cef (CEF wrapper)                    |
|      |                |                                      |
|      |         CefBrowser / CefClient / CefApp               |
|      +-- fafarin-shell    : fafarin:// scheme handler        |
|      +-- fafarin-extensions : MV3 host + fafarin.* API       |
|      +-- fafarin-blocker  : OnBeforeBrowse / RequestHandler  |
|      +-- fafarin-search   : 検索エンジンレジストリ           |
|      +-- fafarin-sync     : プロファイル同期                 |
+--------------------------------------------------------------+
          | JSON-RPC (CefMessageRouter)
+--------------------------------------------------------------+
|  Render Process (Chromium) … 各タブ                          |
|  UI Process (fafarin://shell) … ブラウザ UI (HTML/CSS/JS)    |
+--------------------------------------------------------------+
```

- **UI は全部 HTML/CSS/JS**。ネイティブ側は CEF ラッパと IPC のみ。
- UI ⇄ Rust は `window.fafarin.invoke(method, params)` → JSON-RPC →
  `CefMessageRouterBrowserSide::Handler`（`ui/shell/bridge.js` 参照）。
- テーマは `ui/themes/*.theme.json` を宣言的に読み込み CSS 変数へ展開
  （colors / shape / layout / motion の 4 セクション、第4章）。

## 2. Liquid Glass 実装指針（第3章・第5章）

- `backdrop-filter: blur() saturate()` の多段適用（下地 + 強調の 2 段）。
- エッジの鏡面ハイライトは `box-shadow: inset 0 1px 0 rgba(255,255,255,.55)`
  + 上下で明度差のある枠。
- 連続円角は親子の border-radius を「外半径 − 内側マージン」で揃える。
- モーションは Web Animations API + スプリング（stiffness/damping は
  theme.json の motion トークンから取得、`ui/shell/motion.js`）。

## 3. 拡張機能（第10章・第11章）

- Chrome 拡張 **MV3** を読込可能（service worker / content script / chrome.* 架橋）。
- 独自 API は `fafarin.*` 名前空間（テーマ / ウィジェット / タブ制御 / ブロッカー等）。
- パッケージ形式は `.fext`（ZIP + manifest.json + Ed25519 署名ブロック）。
- 同梱拡張: 広告ブロッカー、YouTube 自動広告スキップ（DOM 監視 + 広告通信
  ドメイン遮断の併用）、メモウィジェット、ダイヤル編集支援。

## 4. クレート役割

| クレート | 役割 |
|---|---|
| `fafarin-app` | 起動シーケンス、設定読込、ウィンドウ管理 |
| `fafarin-cef` | CEF 初期化・サブプロセス・リソースバンドルのラッパ |
| `fafarin-shell` | `fafarin://shell` `fafarin://start` のスキームハンドラ + ui_bundle |
| `fafarin-extensions` | MV3 ホスト、fafarin.* API、.fext 展開・署名検証、内蔵ストア |
| `fafarin-blocker` | EasyList 構文パーサ + リクエストフィルタ |
| `fafarin-search` | 既定 Google、虫眼鏡メニューからのエンジン切替 |
| `fafarin-sync` | Google OAuth、ブックマーク/履歴/設定の同期（暗号化ストア） |
