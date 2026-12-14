/* catalog.js — ストアの拡張機能カタログ（実在の定番拡張機能に準拠した現実的なデータ） */

window.FAFARIN_CATALOG = [
  {
    id: "fafarin-blocker", name: "Fafarin 広告ブロッカー", dev: "Fafarin Labs", verified: true,
    rating: 4.8, reviews: 12438, users: "100 万以上", featured: true, cat: ["block", "privacy"],
    version: "1.2.0", updated: "2025年11月28日", glyph: "FB", color: "linear-gradient(145deg,#7b5aff,#5236d9)",
    desc: "ページを開く前に広告・トラッカーを遮断する Fafarin の内蔵ブロッカー。統計パネルでブロック数を確認できます。",
  },
  {
    id: "fafarin-ytskip", name: "Fafarin YouTube スキップ", dev: "Fafarin Labs", verified: true,
    rating: 4.6, reviews: 3281, users: "45 万以上", featured: true, cat: ["prod"],
    version: "0.9.3", updated: "2025年11月14日", glyph: "▶", color: "linear-gradient(145deg,#ff4b3e,#c21d18)",
    desc: "動画の「スキップ」ボタンを自動で押す Fafarin 内蔵のユーティリティ。",
  },
  {
    id: "ublock", name: "uBlock Origin", dev: "Raymond Hill (gorhill)", verified: true,
    rating: 4.7, reviews: 48120, users: "3,800 万以上", featured: true, cat: ["block", "privacy"],
    version: "1.63.2", updated: "2025年12月2日", glyph: "U", color: "linear-gradient(145deg,#8a3f5c,#5c1f35)",
    desc: "CPU・メモリの消費を抑えながら、広告とトラッカーを効率的にブロックする定番拡張機能。",
  },
  {
    id: "darkreader", name: "Dark Reader", dev: "Alexander Shutau", verified: true,
    rating: 4.5, reviews: 21402, users: "600 万以上", featured: true, cat: ["custom"],
    version: "4.9.107", updated: "2025年11月30日", glyph: "DR", color: "linear-gradient(145deg,#2a3b4d,#0e1a24)",
    desc: "対応していないサイトにもダークモードを適用。明るさ・コントラスト・色味をサイトごとに調整できます。",
  },
  {
    id: "gtranslate", name: "Google 翻訳", dev: "translate.google.com", verified: true,
    rating: 4.4, reviews: 41220, users: "2,400 万以上", featured: true, cat: ["prod"],
    version: "2.7.10", updated: "2025年10月21日", glyph: "翻", color: "linear-gradient(145deg,#4a72f5,#2b52d0)",
    desc: "選択したテキストや表示中のページ全体を、ワンクリックで日本語に翻訳します。",
  },
  {
    id: "bitwarden", name: "Bitwarden パスワード管理", dev: "Bitwarden Inc.", verified: true,
    rating: 4.8, reviews: 18300, users: "300 万以上", featured: true, cat: ["privacy"],
    version: "2025.11.1", updated: "2025年12月5日", glyph: "B", color: "linear-gradient(145deg,#1d4fd7,#12308c)",
    desc: "オープンソースのパスワード管理ツール。すべての端末でパスワードを安全に同期します。",
  },
  {
    id: "momentum", name: "Momentum", dev: "momentumdash.com", verified: true,
    rating: 4.6, reviews: 9850, users: "300 万以上", featured: false, cat: ["prod", "custom"],
    version: "9.4.2", updated: "2025年11月19日", glyph: "M", color: "linear-gradient(145deg,#4a90d9,#1f5f9e)",
    desc: "新しいタブを、写真・TODO・集中のためのひとことと一緒に置き換える人気のダッシュボード。",
  },
  {
    id: "tampermonkey", name: "Tampermonkey", dev: "Jan Biniok", verified: true,
    rating: 4.7, reviews: 32940, users: "1,000 万以上", featured: false, cat: ["dev"],
    version: "5.3.3", updated: "2025年11月8日", glyph: "TM", color: "linear-gradient(145deg,#2c3e50,#17212b)",
    desc: "ユーザースクリプト（Userscripts）を管理する定番マネージャー。サイトごとの自動化に。",
  },
  {
    id: "videospeed", name: "Video Speed Controller", dev: "igrigorik", verified: false,
    rating: 4.7, reviews: 7240, users: "100 万以上", featured: false, cat: ["prod"],
    version: "0.7.3", updated: "2025年9月30日", glyph: "x1", color: "linear-gradient(145deg,#c94f3d,#8f2f22)",
    desc: "HTML5 動画に 0.1〜4 倍の再生速度コントロールを追加。ショートカット操作に対応。",
  },
  {
    id: "jsonfmt", name: "JSON Formatter", dev: "callumlocke.com", verified: false,
    rating: 4.6, reviews: 5610, users: "100 万以上", featured: false, cat: ["dev"],
    version: "0.8.5", updated: "2025年8月12日", glyph: "{}", color: "linear-gradient(145deg,#e0a63c,#b57b1a)",
    desc: "API の JSON レスポンスを折りたたみツリー形式で見やすく整形して表示します。",
  },
  {
    id: "colorzilla", name: "ColorZilla", dev: "colorzilla.com", verified: false,
    rating: 4.4, reviews: 11020, users: "400 万以上", featured: false, cat: ["dev", "custom"],
    version: "4.0.2", updated: "2025年10月3日", glyph: "🎨", color: "linear-gradient(145deg,#c55be0,#8f2fa8)",
    desc: "ページ上の色をスポイトで取得し、グラデーション生成やカラー履歴管理もできる定番ツール。",
  },
  {
    id: "stylus", name: "Stylus", dev: "stylus-team", verified: true,
    rating: 4.7, reviews: 6930, users: "80 万以上", featured: false, cat: ["custom", "dev"],
    version: "1.6.4", updated: "2025年11月25日", glyph: "S", color: "linear-gradient(145deg,#3aa76d,#206b43)",
    desc: "サイトごとのカスタム CSS を管理。好きなデザインに書き換えるためのユーザースタイル拡張。",
  },
  {
    id: "grammarly", name: "Grammarly: 英文校正", dev: "grammarly.com", verified: true,
    rating: 4.5, reviews: 38760, users: "4,000 万以上", featured: false, cat: ["prod"],
    version: "14.1128.0", updated: "2025年12月1日", glyph: "Gr", color: "linear-gradient(145deg,#28c08f,#0e8a5f)",
    desc: "メールやドキュメントの英文のスペル・表現をリアルタイムでチェックし改善を提案します。",
  },
  {
    id: "awesome-shot", name: "Awesome Screenshot & 記録", dev: "awesome-screenshot.com", verified: false,
    rating: 4.6, reviews: 15240, users: "300 万以上", featured: false, cat: ["prod"],
    version: "6.5.1", updated: "2025年10月28日", glyph: "A", color: "linear-gradient(145deg,#4a72f5,#7b5aff)",
    desc: "範囲・全画面・要素単位のスクリーンショットと画面録画。注釈付けもすぐにできます。",
  },
];
