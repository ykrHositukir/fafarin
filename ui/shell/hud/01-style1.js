
  /* ---------- スタイル 1/2（トークン / ツールバー / カプセル / ピル / タブ） ---------- */
  var style = document.createElement("style");
  style.textContent =
    /* ===== Liquid Glass トークン ===== */
    ":host { all: initial; }" +
    "* { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, 'SF Pro Text', 'Segoe UI Variable', 'Segoe UI', 'Noto Sans CJK JP', 'Meiryo', 'Yu Gothic UI', sans-serif; }" +
    "button { border: none; background: none; color: inherit; cursor: pointer; font-family: inherit; }" +
    "input { font-family: inherit; user-select: text; }" +
    "svg { display: block; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }" +
    ".hud { position: fixed; inset: 0; pointer-events: none; color: #1d1d1f; }" +
    ".hud[data-scheme='dark'] { color: #f2f2f5; }" +

    /* ===== ツールバー（ページ上に浮くすりガラス帯） ===== */
    ".hud-tb { position: absolute; left: 0; right: 0; top: 0; height: 52px;" +
    "  pointer-events: auto; display: flex; flex-direction: column;" +
    "  background: linear-gradient(to bottom, rgba(255,255,255,.50), rgba(255,255,255,.38));" +
    "  -webkit-backdrop-filter: blur(30px) saturate(1.9); backdrop-filter: blur(30px) saturate(1.9);" +
    "  box-shadow: 0 .5px 0 rgba(0,0,0,.09), 0 10px 30px rgba(0,0,0,.12);" +
    "  transition: background .2s; }" +
    ".hud[data-scheme='dark'] .hud-tb { background: linear-gradient(to bottom, rgba(30,30,34,.62), rgba(24,24,28,.52)); box-shadow: 0 .5px 0 rgba(255,255,255,.10), 0 10px 30px rgba(0,0,0,.4); }" +
    ".hud.scrolled .hud-tb { background: linear-gradient(to bottom, rgba(255,255,255,.72), rgba(255,255,255,.62)); }" +
    ".hud[data-scheme='dark'].scrolled .hud-tb { background: linear-gradient(to bottom, rgba(38,38,42,.82), rgba(30,30,34,.74)); }" +
    ".hud[data-mode='safari1'] .hud-tb { height: 84px; }" +
    ".tb-row { flex: 1; min-height: 0; display: flex; align-items: center; gap: 8px; padding: 0 10px 0 16px; }" +
    ".tb-row.tabbar { position: absolute; top: 52px; left: 0; right: 0; height: 32px; flex: none; padding: 0 12px; border-top: .5px solid rgba(0,0,0,.07); }" +
    ".hud[data-scheme='dark'] .tb-row.tabbar { border-top-color: rgba(255,255,255,.09); }" +
    ".hud:not([data-mode='safari1']) .tb-row.tabbar { display: none; }" +

    /* サイドバー開時: トラフィックライト/サイドボタンはシェル側（左帯）が描く */
    ".hud[data-side='1'] .tl, .hud[data-side='1'] #h-side { display: none; }" +

    /* トラフィックライト */
    ".tl { display: flex; gap: 9px; margin-right: 12px; flex: none; }" +
    ".tl-dot { position: relative; width: 14px; height: 14px; border-radius: 50%; box-shadow: inset 0 0 0 .5px rgba(0,0,0,.12); transition: filter .12s, transform .16s cubic-bezier(.34,1.56,.64,1); }" +
    ".tl-close { background: #ff736a; } .tl-min { background: #febc2e; } .tl-zoom { background: #19c332; }" +
    ".tl-dot::after { position: absolute; inset: 0; text-align: center; font-size: 9px; line-height: 14px; color: rgba(0,0,0,.55); opacity: 0; transition: opacity .1s; }" +
    ".tl-close::after { content: '\\2715'; } .tl-min::after { content: '\\2212'; } .tl-zoom::after { content: '\\2922'; font-size: 8px; }" +
    ".tl:hover .tl-dot::after { opacity: 1; } .tl-dot:active { filter: brightness(.8); transform: scale(.9); }" +

    /* Liquid Glass カプセル */
    ".g { flex: none; height: 36px; display: inline-flex; align-items: center; border-radius: 296px;" +
    "  background: rgba(255,255,255,.52);" +
    "  box-shadow: inset 0 0 0 .5px rgba(255,255,255,.8), inset 0 1px 1px rgba(255,255,255,.45), 0 1px 2px rgba(0,0,0,.10); }" +
    ".hud[data-scheme='dark'] .g { background: rgba(255,255,255,.10); box-shadow: inset 0 0 0 .5px rgba(255,255,255,.18), inset 0 1px 1px rgba(255,255,255,.08), 0 1px 2px rgba(0,0,0,.3); }" +
    ".g button { height: 28px; min-width: 28px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; color: #4c4c4c; transition: background .12s, color .12s, transform .18s cubic-bezier(.34,1.56,.64,1); }" +
    ".hud[data-scheme='dark'] .g button { color: #cfcfd4; }" +
    ".g button:hover { background: rgba(0,0,0,.06); }" +
    ".hud[data-scheme='dark'] .g button:hover { background: rgba(255,255,255,.10); }" +
    ".g button:active { transform: scale(.84); }" +
    ".g button:disabled { opacity: .35; pointer-events: none; }" +
    ".g svg { width: 17px; height: 17px; }" +
    "#h-side { gap: 3px; padding: 0 9px; } #h-side .chev { width: 9px; height: 6px; stroke-width: 1.8; }" +
    "#h-side.on { color: #0a84ff; }" +
    ".seg { padding: 4px; gap: 8px; } .seg .sep { width: 1px; height: 20px; background: rgba(0,0,0,.14); } .hud[data-scheme='dark'] .seg .sep { background: rgba(255,255,255,.2); } .seg button { padding: 0 5px; }" +

    /* アドレスピル */
    ".pill { flex: 0 1 430px; min-width: 175px; height: 36px; margin-left: 6px; display: flex; align-items: center; padding: 0 5px 0 12px; gap: 6px; overflow: hidden; transition: background .15s, box-shadow .15s; }" +
    ".pill .mag { flex: none; width: 13px; height: 13px; color: #86868b; stroke-width: 1.7; }" +
    ".pill input { flex: 1; min-width: 0; height: 100%; background: transparent; border: none; outline: none; color: inherit; font-size: 13px; font-weight: 510; text-align: left; caret-color: #0a84ff; }" +
    ".pill input::placeholder { color: #86868b; font-weight: 400; }" +
    ".pill input:not(:placeholder-shown) { text-align: center; }" +
    ".pill .mini { flex: none; width: 26px; height: 26px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; color: #86868b; transition: background .12s, color .12s, transform .16s cubic-bezier(.34,1.56,.64,1); }" +
    ".pill .mini svg { width: 14px; height: 14px; stroke-width: 1.7; }" +
    ".pill .mini:hover { background: rgba(0,0,0,.08); color: #1d1d1f; }" +
    ".hud[data-scheme='dark'] .pill .mini:hover { background: rgba(255,255,255,.14); color: #f2f2f5; }" +
    ".pill .mini:active { transform: scale(.86); }" +
    ".pill:focus-within { background: rgba(255,255,255,.9); box-shadow: inset 0 0 0 .5px rgba(255,255,255,.9), 0 0 0 3px rgba(10,132,255,.28), 0 1px 2px rgba(0,0,0,.12); }" +
    ".hud[data-scheme='dark'] .pill:focus-within { background: rgba(58,58,62,.85); box-shadow: inset 0 0 0 .5px rgba(255,255,255,.2), 0 0 0 3px rgba(10,132,255,.35); }" +
    "#h-tr.busy { color: #0a84ff; animation: hudspin 1s linear infinite; }" +
    "@keyframes hudspin { to { transform: rotate(360deg); } }";
  root.appendChild(style);
