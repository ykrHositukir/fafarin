/*
 * catalog.js — ストアカタログデータ（初回リリース候補ラインナップ）
 * 本番では fafarin.extensions.list RPC で置き換わる。
 */

window.STORE_CATALOG = [
  { id: "ad-blocker-pro", icon: "🛡", name: "広告ブロック Pro", dev: "Fafarin Labs", cat: "privacy", rating: 4.9,
    desc: "EasyList 互換フィルタエンジン。要素消しと通信遮断を併用してページを壊さない。",
    perms: ["fafarin.networkIntercept", "fafarin.domFilter", "host: <all_urls>"] },
  { id: "yt-auto-skip", icon: "▶", name: "YouTube 自動広告スキップ", dev: "Fafarin Labs", cat: "video", rating: 4.8,
    desc: "広告を検知したら自動スキップし、広告サーバへの通信を遮断。CSV エクスポート対応。",
    perms: ["fafarin.domObserve", "fafarin.networkBlock", "host: youtube.com"] },
  { id: "sticky-sync", icon: "🗒", name: "付箋ノート同期", dev: "Fafarin Community", cat: "productivity", rating: 4.5,
    desc: "スタートページの付箋をデバイス間で同期。fafarin.sync API を利用。",
    perms: ["fafarin.sync", "fafarin.storage"] },
  { id: "dial-plus", icon: "◍", name: "ダイヤル+", dev: "Fafarin Community", cat: "ui", rating: 4.4,
    desc: "スタートダイヤルにフォルダ・壁紙・アクセス統計を追加。",
    perms: ["fafarin.startPage"] },
  { id: "ai-summary", icon: "✦", name: "AI ページ要約", dev: "Fafarin Labs", cat: "ai", rating: 4.7,
    desc: "開いているページを 3 行で要約。長文記事の下読みに。AI 検索と連携。",
    perms: ["fafarin.domRead", "fafarin.ai"] },
  { id: "instant-translate", icon: "文", name: "インスタント翻訳パネル", dev: "Fafarin Community", cat: "ai", rating: 4.6,
    desc: "選択テキストを即翻訳するサイドパネル。日英中韓に対応。",
    perms: ["fafarin.domRead", "fafarin.selection"] },
  { id: "dark-reader", icon: "◐", name: "ダークリーダー", dev: "Fafarin Community", cat: "ui", rating: 4.3,
    desc: "任意サイトをダークモード化。テーマ変数と連動して自然に調整。",
    perms: ["fafarin.cssInject", "host: <all_urls>"] },
  { id: "session-saver", icon: "💾", name: "タブセッション保存", dev: "Fafarin Community", cat: "productivity", rating: 4.5,
    desc: "ウィンドウのタブ一覧を名前付きで保存・復元。fafarin.tabs API を利用。",
    perms: ["fafarin.tabs", "fafarin.storage"] },
  { id: "img-batch", icon: "▤", name: "画像一括保存", dev: "Fafarin Community", cat: "dev", rating: 4.2,
    desc: "ページ内画像をサイズ・形式で絞り込み一括ダウンロード。",
    perms: ["fafarin.domRead", "fafarin.downloads"] },
  { id: "password-bolt", icon: "🔐", name: "パスワードボルト", dev: "Fafarin Labs", cat: "privacy", rating: 4.8,
    desc: "OS キーストア連携のパスワード管理。生体認証でアンロック。",
    perms: ["fafarin.credentials", "fafarin.biometric"] },
  { id: "news-ticker", icon: "📰", name: "ニュースティッカー", dev: "Fafarin Community", cat: "productivity", rating: 4.0,
    desc: "HUD に RSS ニュースを流す常時表示ウィジェット。",
    perms: ["fafarin.hud", "fafarin.fetch"] },
  { id: "css-inspect", icon: "⌗", name: "CSS インスペクタ+", dev: "Fafarin Community", cat: "dev", rating: 4.1,
    desc: "ページ要素に HOVER で CSS を表示。UI エディタでのスタイル調査に。",
    perms: ["fafarin.devtools"] }
];
