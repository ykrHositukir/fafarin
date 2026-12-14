# Fafarin Browser

**Rust + CEF (Chromium Embedded Framework) 製のカスタマイズ指向ブラウザ** — Windows 11 向け。

> 詳細設計は `docs/ARCHITECTURE.md`、および別途配布の技術設計書 PDF（全15章）を参照してください。

## 特長

| 領域 | 内容 |
|---|---|
| レンダリング | CEF による Chromium 描画エンジン（Chrome 拡張機能の互換性を確保） |
| UI テーマ | **Safari 26 系 Liquid Glass** / **Vivaldi 風** / **完全オリジナル** の 3 種 + `theme.json` による宣言的カスタマイズ |
| UI 切替 | 初回起動ウィザードで Safari UI / Vivaldi UI / オリジナル UI を選択。設定から上タブ ⇄ サイドタブを切替可能 |
| スタートページ | Home / メモ / Chrome拡張機能 / Fafarin拡張機能 の 4 タブ + 時計・スタートダイヤル・天気・付箋などのウィジェット。ペンアイコンで編集モード、HUD はドラッグ移動可 |
| 拡張機能 | Chrome 拡張 (Manifest V3) 互換 + 独自 `fafarin.*` API（`.fext` パッケージ: ZIP + Ed25519 署名）＋ 内蔵ストア |
| 広告ブロック | EasyList 構文互換のフィルタエンジン（`fafarin-blocker`） |
| YouTube 広告スキップ | DOM 監視 + 通信遮断の併用（`fafarin-extensions` 同梱拡張） |
| 検索 | 既定 Google、虫眼鏡アイコンから Bing / DuckDuckGo / Brave / Wikipedia / YouTube / Amazon / AI 検索へ切替 |
| 同期 | Google アカウント連携によるプロファイル同期（`fafarin-sync`） |
| アニメーション | Web Animations API + スプリング物理による全操作のモーション（motion トークンは theme.json で統制） |

## アーキテクチャ（Cargo ワークスペース / 7 クレート）

```text
fafarin/
├── crates/
│   ├── fafarin-app/         # アプリ本体・起動シーケンス
│   ├── fafarin-cef/         # CEF ラッパ（サブプロセス・リソースバンドル）
│   ├── fafarin-shell/       # fafarin:// WebUI ホスト（スキームハンドラ）
│   ├── fafarin-extensions/  # MV3 互換 + fafarin.* API + .fext パッケージ
│   ├── fafarin-blocker/     # EasyList 互換フィルタエンジン
│   ├── fafarin-search/      # 検索エンジンレジストリ（既定 Google）
│   └── fafarin-sync/        # Google 連携プロファイル同期
├── ui/                      # WebUI（HTML/CSS/JS）
│   ├── shell/               # ブラウザ UI シェル（Liquid Glass）
│   ├── start/               # スタートページ（4 タブ + ウィジェット）
│   └── themes/              # safari26 / vivaldi / original の theme.json
├── scripts/                 # fetch-cef.ps1 / package-ui.ps1 / build-windows.ps1
└── installer/               # NSIS インストーラ (fafarin.nsi)
```

## ビルド（Windows 11）

```powershell
# 1. 前提: Rust (MSVC) + Visual Studio 2022 Build Tools + CMake + Node.js
./scripts/fetch-cef.ps1          # CEF バイナリ配布物を third_party/cef へ取得
./scripts/package-ui.ps1         # ui/ を ui_bundle/ へパッケージ
cargo run --release -p fafarin-app

# 2. インストーラ作成（NSIS 3.x）
./scripts/build-windows.ps1
makensis installer/fafarin.nsi
```

## ロードマップ

- **M1** ワークスペース骨格 + CEF 起動（本リポジトリ）
- **M2** fafarin:// スキームハンドラ + WebUI シェル描画
- **M3** タブ・履歴・ブックマーク（Profile 層）
- **M4** 拡張機能ローダ（MV3 互換 + .fext）+ 広告ブロッカー
- **M5** 3 テーマ + UI エディタ + スタートページウィジェット
- **M6** 同期 + インストーラ + 自動更新

## ライセンス

MIT OR Apache-2.0（コード）。CEF / Chromium の各ライセンス条項に従います。
