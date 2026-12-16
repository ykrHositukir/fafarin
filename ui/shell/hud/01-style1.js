  /* ---------- スタイル 1/2（トークン / ツールバー / カプセル / ピル / タブ） ----------
     サイズ仕様（ユーザー指定）:
       - ツールバーボタン（カプセル）は従来の 6/7（36→31px、中 28→24px）
       - アドレスピルは従来の 4/3 幅（560→745px）で高さは同じ 6/7
       - 上タブは縦幅 1/2（40→20px）
       - タブバー段の高さは --tabbar-h で可変（二重/三重スタック対応） */
  var style = document.createElement("style");
  style.textContent =
    /* ===== Liquid Glass トークン ===== */
    ":host { all: initial; }" +
    "* { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'SF Pro Display', 'Segoe UI Variable Text', 'Segoe UI Variable', 'Segoe UI', 'Helvetica Neue', 'Noto Sans CJK JP', 'Meiryo', 'Yu Gothic UI', sans-serif; user-select: none; -webkit-user-select: none; }" +
    "button { border: none; background: none; color: inherit; cursor: pointer; font-family: inherit; }" +
    "input { font-family: inherit; user-select: text; }" +
    "svg { display: block; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }" +
    ".hud { position: fixed; inset: 0; pointer-events: none; color: #1d1d1f; }" +
    ".hud[data-scheme='dark'] { color: #f2f2f5; }" +

    /* ===== ツールバー（浮遊アイコン帯 — すりガラス背景は廃止。
       ツールアイコンがページの上に直接浮く。スクロール時のみ薄いベール） ===== */
    ".hud-tb { position: absolute; left: 0; right: 0; top: 0;" +
    "  height: calc(var(--tb-h, 52px) + var(--tabbar-h, 32px));" +
    "  pointer-events: auto; display: flex; flex-direction: column;" +
    "  background: transparent; box-shadow: none; transition: background .25s; }" +
    ".hud.scrolled .hud-tb, .hud.menu-open .hud-tb {" +
    "  background: linear-gradient(to bottom, rgba(255,255,255,.62), rgba(255,255,255,.30) 76%, transparent);" +
    "  -webkit-backdrop-filter: blur(18px) saturate(1.5); backdrop-filter: blur(18px) saturate(1.5);" +
    "}" +
    ".hud[data-scheme='dark'].scrolled .hud-tb, .hud[data-scheme='dark'].menu-open .hud-tb {" +
    "  background: linear-gradient(to bottom, rgba(26,26,30,.66), rgba(22,22,26,.34) 76%, transparent);" +
    "}" +
    ".tb-row { flex: none; height: var(--tb-h, 52px); display: flex; align-items: center; gap: 6px; padding: 0 10px 0 14px; }" +
    ".tb-row.tabbar { position: absolute; top: var(--tb-h, 52px); left: 0; right: 0;" +
    "  height: var(--tabbar-h, 32px); flex: none; padding: 0 10px; border-top: none; }" +
    ".hud[data-scheme='dark'] .tb-row.tabbar { border-top-color: transparent; }" +
    ".hud:not([data-mode='safari1']) .tb-row.tabbar { display: flex; }" +

    /* 浮遊アイコンボタン（背景なし・ホバーで円形ハイライト）6/7 サイズ */
    ".icon { width: 26px; height: 26px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;" +
    "  color: inherit; transition: background .12s, transform .16s cubic-bezier(.34,1.56,.64,1);" +
    "  filter: drop-shadow(0 .5px 1px rgba(255,255,255,.28)); }" +
    ".hud[data-scheme='dark'] .icon { filter: drop-shadow(0 .5px 1px rgba(0,0,0,.4)); }" +
    ".icon svg { width: 15px; height: 15px; }" +
    ".icon:hover { background: rgba(0,0,0,.065); }" +
    ".hud[data-scheme='dark'] .icon:hover { background: rgba(255,255,255,.12); }" +
    ".icon:active { transform: scale(.86); }" +
    "button:disabled { opacity: .32; pointer-events: none; }" +

    /* サイドバー開時: トラフィックライト/サイドボタンはシェル側（左帯）が描く */
    ".hud[data-side='1'] .tl, .hud[data-side='1'] #h-side, .hud[data-side='1'] #h-home { display: none; }" +

    /* トラフィックライト */
    ".tl { display: flex; gap: 9px; margin-right: 12px; flex: none; }" +
    ".tl-dot { position: relative; width: 14px; height: 14px; border-radius: 50%; box-shadow: inset 0 0 0 .5px rgba(0,0,0,.12); transition: filter .12s, transform .16s cubic-bezier(.34,1.56,.64,1); }" +
    ".tl-close { background: #ff736a; } .tl-min { background: #febc2e; } .tl-zoom { background: #19c332; }" +
    ".tl-dot::after { position: absolute; inset: 0; text-align: center; font-size: 9px; line-height: 14px; color: rgba(0,0,0,.55); opacity: 0; transition: opacity .1s; }" +
    ".tl-close::after { content: '\\2715'; } .tl-min::after { content: '\\2212'; } .tl-zoom::after { content: '\\2922'; font-size: 8px; }" +
    ".tl:hover .tl-dot::after { opacity: 1; } .tl-dot:active { filter: brightness(.8); transform: scale(.9); }" +

    /* Liquid Glass カプセル（6/7 サイズ: h31 / 中ボタン 24px / 字形 15px） */
    ".g { flex: none; height: 31px; display: inline-flex; align-items: center; border-radius: 296px;" +
    "  background: rgba(255,255,255,.52);" +
    "  box-shadow: inset 0 0 0 .5px rgba(255,255,255,.8), inset 0 1px 1px rgba(255,255,255,.45), 0 1px 2px rgba(0,0,0,.10); }" +
    ".hud[data-scheme='dark'] .g { background: rgba(255,255,255,.10); box-shadow: inset 0 0 0 .5px rgba(255,255,255,.18), inset 0 1px 1px rgba(255,255,255,.08), 0 1px 2px rgba(0,0,0,.3); }" +
    ".g button { height: 24px; min-width: 24px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; color: #4c4c4c; transition: background .12s, color .12s, transform .18s cubic-bezier(.34,1.56,.64,1); }" +
    ".hud[data-scheme='dark'] .g button { color: #cfcfd4; }" +
    ".g button:hover { background: rgba(0,0,0,.06); }" +
    ".hud[data-scheme='dark'] .g button:hover { background: rgba(255,255,255,.10); }" +
    ".g button:active { transform: scale(.84); }" +
    ".g button:disabled { opacity: .35; pointer-events: none; }" +
    ".g svg { width: 15px; height: 15px; }" +
    "#h-side { gap: 3px; padding: 0 7px; } #h-side .chev { width: 9px; height: 6px; stroke-width: 1.8; }" +
    "#h-side.on { color: #0a84ff; }" +
    ".seg { padding: 3px; gap: 6px; } .seg .sep { width: 1px; height: 17px; background: rgba(0,0,0,.14); } .hud[data-scheme='dark'] .seg .sep { background: rgba(255,255,255,.2); } .seg button { padding: 0 4px; }" +

    /* アドレスピル（幅は従来の 4/3 = 745px・高さ 6/7 = 31px・位置は中央のまま） */
    ".pill { flex: 0 1 745px; min-width: 200px; height: 31px; margin-left: auto; margin-right: auto; display: flex; align-items: center; padding: 0 4px 0 11px; gap: 6px; overflow: hidden; transition: background .15s, box-shadow .15s; }" +
    ".pill .mag { flex: none; width: 12px; height: 12px; color: #86868b; stroke-width: 1.7; }" +
    ".pill input { flex: 1; min-width: 0; height: 100%; background: transparent; border: none; outline: none; color: inherit; font-size: 13px; font-weight: 510; text-align: left; caret-color: #0a84ff; }" +
    ".pill input::placeholder { color: #86868b; font-weight: 400; }" +
    "/* 選択ハイライトは既定の青ではなく中立グレー（UI ドラッグで青くならない） */" +
    "\".pill input::selection { background: rgba(120,120,128,.32); }" +
    "\".hud[data-scheme='dark'] .pill input::selection { background: rgba(255,255,255,.28); }" +
    "\".pill input:not(:placeholder-shown) { text-align: center; }" +
    "\".pill .mini { flex: none; width: 22px; height: 22px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; color: #86868b; transition: background .12s, color .12s, transform .16s cubic-bezier(.34,1.56,.64,1); }" +
    "\".pill .mini svg { width: 12px; height: 12px; stroke-width: 1.7; }" +
    "\".pill .mini:hover { background: rgba(0,0,0,.08); color: #1d1d1f; }" +
    "\".hud[data-scheme='dark'] .pill .mini:hover { background: rgba(255,255,255,.14); color: #f2f2f5; }" +
    "\".pill .mini:active { transform: scale(.86); }" +
    "\".pill:focus-within { background: rgba(255,255,255,.9); box-shadow: inset 0 0 0 .5px rgba(255,255,255,.9), 0 0 0 3px rgba(10,132,255,.28), 0 1px 2px rgba(0,0,0,.12); }" +
    "\".hud[data-scheme='dark'] .pill:focus-within { background: rgba(58,58,62,.85); box-shadow: inset 0 0 0 .5px rgba(255,255,255,.2), 0 0 0 3px rgba(10,132,255,.35); }" +
    "\"#h-tr.busy { color: #0a84ff; animation: hudspin 1s linear infinite; }" +
    "\"@keyframes hudspin { to { transform: rotate(360deg); } }" +

    "/* ===== ダウンロードボタン（丸 + 内側に字形、円周が進捗リングになる） ===== */" +
    "\"#h-dl svg { width: 17px; height: 17px; stroke-width: 1.5; }" +
    "\"#h-dl .rb { stroke: currentColor; opacity: .30; }" +
    "\"#h-dl .rf { stroke: #0a84ff; stroke-dasharray: 51.5; stroke-dashoffset: 51.5; transition: stroke-dashoffset .25s ease, opacity .2s; }" +
    "\"#h-dl .ar { stroke: currentColor; }" +
    "\"#h-dl.done .rf { stroke: #30d158; }" +

    "/* ===== 長押し蓄積リング（広告ブロッカー恒久除外） ===== */" +
    "\".press { position: relative; }" +
    "\".press .ring { position: absolute; inset: -4px; border-radius: 50%; pointer-events: none;" +
    "\"  background: conic-gradient(#0a84ff calc(var(--p, 0) * 1%), rgba(10,132,255,.14) 0);" +
    "\"  -webkit-mask: radial-gradient(closest-side, transparent calc(100% - 3.2px), #000 calc(100% - 3.2px));" +
    "\"  mask: radial-gradient(closest-side, transparent calc(100% - 3.2px), #000 calc(100% - 3.2px));" +
    "\"  opacity: 0; transition: opacity .12s; filter: drop-shadow(0 0 3px rgba(10,132,255,.6)); }" +
    "\".press.pressing .ring { opacity: 1; }" +
    "\".press.pressing { color: #0a84ff; transform: scale(.9); }" +
    "\".press.done .ring { background: conic-gradient(#30d158 100%, rgba(48,209,88,.2) 0); opacity: 1; }" +

    "/* ===== セッション復元バー（起動時「復元しますか？」・上から降りてくる） ===== */" +
    "\".rbar { position: fixed; left: 50%; top: calc(var(--tb-h, 52px) + var(--tabbar-h, 32px) + 8px);" +
    "\"  transform: translateX(-50%); z-index: 4; pointer-events: auto;" +
    "\"  display: flex; align-items: center; gap: 10px; padding: 7px 8px 7px 14px; border-radius: 15px;" +
    "\"  background: rgba(246,246,248,.88); -webkit-backdrop-filter: blur(34px) saturate(1.7); backdrop-filter: blur(34px) saturate(1.7);" +
    "\"  box-shadow: 0 0 0 .5px rgba(0,0,0,.12), 0 2px 10px rgba(0,0,0,.18), 0 14px 38px rgba(0,0,0,.26);" +
    "\"  font-size: 12.5px; color: #1d1d1f; max-width: 78vw; }" +
    "\".rbar[hidden] { display: none; }" +
    "\".rbar .rb-msg { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }" +
    "\".rbar button { flex: none; height: 24px; padding: 0 12px; border-radius: 999px; font-size: 12px; font-weight: 510;" +
    "\"  transition: background .12s, transform .16s cubic-bezier(.34,1.56,.64,1); }" +
    "\".rbar .rb-ok { background: #0a84ff; color: #fff; } .rbar .rb-ok:hover { background: #0a7ae8; }" +
    "\".rbar .rb-no { color: #4c4c4c; } .rbar .rb-no:hover { background: rgba(0,0,0,.07); }" +
    "\".rbar button:active { transform: scale(.94); }" +
    "\".hud[data-scheme='dark'] .rbar { background: rgba(40,40,44,.9); color: #f2f2f5; box-shadow: 0 0 0 .5px rgba(255,255,255,.16), 0 2px 10px rgba(0,0,0,.4), 0 14px 38px rgba(0,0,0,.5); }" +
    "\".hud[data-scheme='dark'] .rbar .rb-no { color: #cfcfd4; }";
  root.appendChild(style);