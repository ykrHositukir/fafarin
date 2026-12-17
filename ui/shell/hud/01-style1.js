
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

    /* トラフィックライト（Safari 本家挙動:
       ・フォーカス時 = 色付き、グループへホバーで字形を表示
       ・非フォーカス時 = 全体がグレー、ホバーで濃いグレーの字形） */
    ".tl { display: flex; gap: 9px; margin-right: 12px; flex: none; }" +
    ".tl-dot { position: relative; width: 14px; height: 14px; border-radius: 50%;" +
    "  box-shadow: inset 0 0 0 .5px rgba(0,0,0,.14), inset 0 1px .5px rgba(255,255,255,.5), inset 0 -.5px 1px rgba(0,0,0,.12);" +
    "  transition: filter .12s, transform .16s cubic-bezier(.34,1.56,.64,1), background .18s; }" +
    ".tl-close { background: linear-gradient(to bottom, #ff8a80, #ff5f52); }" +
    ".tl-min { background: linear-gradient(to bottom, #ffd479, #febc2e); }" +
    ".tl-zoom { background: linear-gradient(to bottom, #35d947, #17bf2e); }" +
    "/* 字形は丸の中に SVG で描く（× / − / 双方向矢印） */" +
    ".tl-dot svg { position: absolute; inset: 0; margin: auto; width: 8px; height: 8px;" +
    "  stroke: rgba(60,40,20,.55); stroke-width: 1.6;" +
    "  opacity: 0; transition: opacity .1s; pointer-events: none; }" +
    ".tl-zoom svg { width: 9px; height: 9px; }" +
    ".tl:hover .tl-dot svg { opacity: 1; }" +
    ".tl-dot:active { filter: brightness(.82); transform: scale(.9); }" +
    "/* 非フォーカス: Safari 同様 全体がグレー */" +
    ".hud[data-focused='0'] .tl-close, .hud[data-focused='0'] .tl-min, .hud[data-focused='0'] .tl-zoom {" +
    "  background: #d8d8dc; }" +
    ".hud[data-scheme='dark'][data-focused='0'] .tl-close, .hud[data-scheme='dark'][data-focused='0'] .tl-min, .hud[data-scheme='dark'][data-focused='0'] .tl-zoom {" +
    "  background: #56565c; box-shadow: inset 0 0 0 .5px rgba(0,0,0,.3); }" +
    ".hud[data-focused='0'] .tl-dot svg { stroke: rgba(40,40,45,.45); }" +
    ".hud[data-focused='0'] .tl:hover .tl-close { background: #e3e3e8; }" +
    ".hud[data-focused='0'] .tl:hover .tl-dot svg { stroke: rgba(40,40,45,.7); }" +

    /* Liquid Glass カプセル（6/7 サイズ: h31 / 中ボタン 24px / 字形 15px）
       Safari 26 Liquid Glass 準拠: 実際に backdrop-filter で手前のページを
       撞り、斜光のスペキュラーハイライトを重ねる */
    ".g { position: relative; flex: none; height: 31px; display: inline-flex; align-items: center; border-radius: 296px;" +
    "  background: rgba(255,255,255,.46);" +
    "  -webkit-backdrop-filter: blur(22px) saturate(1.7); backdrop-filter: blur(22px) saturate(1.7);" +
    "  box-shadow: inset 0 0 0 .5px rgba(255,255,255,.85), inset 0 1px 1.5px rgba(255,255,255,.55)," +
    "    inset 0 -.5px 1px rgba(0,0,0,.06), 0 1px 2.5px rgba(0,0,0,.12), 0 4px 12px rgba(0,0,0,.06);" +
    "  transition: box-shadow .18s, background .18s; }" +
    "/* スペキュラーハイライト（左上から斜めに入る玻璃の反射） */" +
    ".g::before { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none;" +
    "  background: linear-gradient(115deg, rgba(255,255,255,.5), rgba(255,255,255,.06) 42%, transparent 62%);" +
    "  opacity: .8; }" +
    ".g:hover { box-shadow: inset 0 0 0 .5px rgba(255,255,255,.95), inset 0 1px 1.5px rgba(255,255,255,.6)," +
    "    inset 0 -.5px 1px rgba(0,0,0,.06), 0 1px 3px rgba(0,0,0,.14), 0 6px 16px rgba(0,0,0,.08); }" +
    ".hud[data-scheme='dark'] .g { background: rgba(60,60,66,.42);" +
    "  box-shadow: inset 0 0 0 .5px rgba(255,255,255,.2), inset 0 1px 1px rgba(255,255,255,.1)," +
    "    0 1px 2.5px rgba(0,0,0,.4), 0 4px 12px rgba(0,0,0,.24); }" +
    ".hud[data-scheme='dark'] .g::before { background: linear-gradient(115deg, rgba(255,255,255,.14), transparent 46%); }" +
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
    ".pill { position: relative; flex: 0 1 745px; min-width: 200px; height: 31px; margin-left: auto; margin-right: auto; display: flex; align-items: center; padding: 0 4px 0 11px; gap: 6px; overflow: hidden; transition: background .15s, box-shadow .15s; }" +
    ".pill::before { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none;" +
    "  background: linear-gradient(115deg, rgba(255,255,255,.44), rgba(255,255,255,.05) 42%, transparent 62%); opacity: .8; }" +
    ".hud[data-scheme='dark'] .pill::before { background: linear-gradient(115deg, rgba(255,255,255,.12), transparent 46%); }" +
    ".pill > * { position: relative; }" +
    ".pill .mag { flex: none; width: 12px; height: 12px; color: #86868b; stroke-width: 1.7; }" +
    ".pill input { flex: 1; min-width: 0; height: 100%; background: transparent; border: none; outline: none; color: inherit; font-size: 13px; font-weight: 510; text-align: left; caret-color: #0a84ff; }" +
    ".pill input::placeholder { color: #86868b; font-weight: 400; }" +
    /* 選択ハイライトは既定の青ではなく中立グレー（UI ドラッグで青くならない） */
    ".pill input::selection { background: rgba(120,120,128,.32); }" +
    ".hud[data-scheme='dark'] .pill input::selection { background: rgba(255,255,255,.28); }" +
    ".pill input:not(:placeholder-shown) { text-align: center; }" +
    ".pill .mini { flex: none; width: 22px; height: 22px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; color: #86868b; transition: background .12s, color .12s, transform .16s cubic-bezier(.34,1.56,.64,1); }" +
    ".pill .mini svg { width: 12px; height: 12px; stroke-width: 1.7; }" +
    ".pill .mini:hover { background: rgba(0,0,0,.08); color: #1d1d1f; }" +
    ".hud[data-scheme='dark'] .pill .mini:hover { background: rgba(255,255,255,.14); color: #f2f2f5; }" +
    ".pill .mini:active { transform: scale(.86); }" +
    ".pill:focus-within { background: rgba(255,255,255,.9); box-shadow: inset 0 0 0 .5px rgba(255,255,255,.9), 0 0 0 3px rgba(10,132,255,.28), 0 1px 2px rgba(0,0,0,.12); }" +
    ".hud[data-scheme='dark'] .pill:focus-within { background: rgba(58,58,62,.85); box-shadow: inset 0 0 0 .5px rgba(255,255,255,.2), 0 0 0 3px rgba(10,132,255,.35); }" +
    "#h-tr.busy { color: #0a84ff; animation: hudspin 1s linear infinite; }" +
    "@keyframes hudspin { to { transform: rotate(360deg); } }" +

    /* ===== リンクホバー ステータスバー（Safari 互換・左下に URL を表示） ===== */
    ".lstat { position: fixed; left: 12px; bottom: 10px; z-index: 5; pointer-events: none;" +
    "  max-width: 62vw; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" +
    "  padding: 4px 11px; border-radius: 9px; font-size: 11.5px; color: #3c3c43;" +
    "  background: rgba(248,248,250,.88); -webkit-backdrop-filter: blur(24px) saturate(1.6); backdrop-filter: blur(24px) saturate(1.6);" +
    "  box-shadow: 0 0 0 .5px rgba(0,0,0,.12), 0 1px 4px rgba(0,0,0,.18);" +
    "  opacity: 0; transform: translateY(4px); transition: opacity .14s, transform .14s; }" +
    ".lstat.show { opacity: 1; transform: translateY(0); }" +
    ".hud[data-scheme='dark'] .lstat { background: rgba(44,44,48,.9); color: #e8e8ec; box-shadow: 0 0 0 .5px rgba(255,255,255,.16), 0 1px 4px rgba(0,0,0,.4); }" +

    /* ===== ページ内検索バー（Ctrl+F・Safari 風の浮遊ガラス） ===== */
    ".fbar { position: fixed; right: 14px; top: calc(var(--tb-h, 52px) + var(--tabbar-h, 32px) + 8px); z-index: 4;" +
    "  display: flex; align-items: center; gap: 6px; padding: 5px 6px 5px 12px; border-radius: 13px;" +
    "  background: rgba(246,246,248,.88); -webkit-backdrop-filter: blur(34px) saturate(1.7); backdrop-filter: blur(34px) saturate(1.7);" +
    "  box-shadow: 0 0 0 .5px rgba(0,0,0,.12), 0 2px 10px rgba(0,0,0,.18), 0 14px 38px rgba(0,0,0,.24);" +
    "  pointer-events: auto; }" +
    ".hud[data-scheme='dark'] .fbar { background: rgba(40,40,44,.9); box-shadow: 0 0 0 .5px rgba(255,255,255,.16), 0 2px 10px rgba(0,0,0,.4), 0 14px 38px rgba(0,0,0,.5); }" +
    ".fbar .f-ic { flex: none; width: 14px; height: 14px; color: #86868b; display: inline-flex; }" +
    ".fbar .f-ic svg { width: 14px; height: 14px; }" +
    ".fbar input { width: 196px; height: 26px; border: none; outline: none; background: transparent;" +
    "  font-size: 13px; font-weight: 500; color: inherit; caret-color: #0a84ff; user-select: text; }" +
    ".fbar .f-count { flex: none; min-width: 52px; text-align: right; font-size: 11.5px; color: #86868b; font-variant-numeric: tabular-nums; }" +
    ".fbar button { flex: none; width: 26px; height: 26px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; color: #4c4c4c; transition: background .12s, transform .16s cubic-bezier(.34,1.56,.64,1); }" +
    ".fbar button svg { width: 14px; height: 14px; }" +
    ".fbar button:hover { background: rgba(0,0,0,.07); }" +
    ".hud[data-scheme='dark'] .fbar button:hover { background: rgba(255,255,255,.12); }" +
    ".fbar button:active { transform: scale(.86); }" +
    ".fbar[hidden] { display: none; }" +

    /* ===== ブックマークバー（ツールバー下・設定 / Ctrl+Shift+B で表示） ===== */
    ".bbar { flex: none; height: 27px; display: none; align-items: center; gap: 2px; padding: 0 10px; overflow: hidden; }" +
    ".hud[data-bbar='1'] .bbar { display: flex; }" +
    ".hud[data-bbar='1'] .tb-row.tabbar { top: calc(var(--tb-h, 52px) + 27px); }" +
    ".hud[data-bbar='1'] .hud-tb { height: calc(var(--tb-h, 52px) + 27px + var(--tabbar-h, 32px)); }" +
    ".hud:not([data-mode='safari1'])[data-bbar='1'] .hud-tb { height: calc(var(--tb-h, 52px) + 27px + var(--tabbar-h, 32px)); }" +
    ".bbar .bb-item { flex: none; display: inline-flex; align-items: center; gap: 5px; height: 21px; padding: 0 9px; border-radius: 7px;" +
    "  font-size: 12px; font-weight: 500; color: #4c4c4c; max-width: 200px; overflow: hidden; transition: background .12s; }" +
    ".bbar .bb-item:hover { background: rgba(120,120,128,.16); }" +
    ".hud[data-scheme='dark'] .bbar .bb-item { color: #cfcfd4; }" +
    ".hud[data-scheme='dark'] .bbar .bb-item:hover { background: rgba(255,255,255,.14); }" +
    ".bbar .bb-item img, .bbar .bb-item .bb-letter { flex: none; width: 13px; height: 13px; border-radius: 3.5px; object-fit: contain; }" +
    ".bbar .bb-item .bb-letter { display: inline-flex; align-items: center; justify-content: center; color: #fff; font-size: 7.5px; font-weight: 700; }" +
    ".bbar .bb-item span.bb-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }" +
    ".bbar .bb-empty { font-size: 11.5px; color: #86868b; padding: 0 8px; }" +

    /* ===== 起動アニメ（UI がフローしながら配置へ移動・設定でオフ可） =====
       ツールバー全体が上から「ビュイント」降りた後、各要素がフローで配置へ吸い込まれる */
    ".hud[data-boot='1'] .tb-row.main > *, .hud[data-boot='1'] .tb-row.tabbar {" +
    "  animation: hudflow-in .66s cubic-bezier(.22,1.1,.32,1.14) both; animation-delay: var(--flow-d, 0ms); }" +
    "@keyframes hudflow-in {" +
    "  from { opacity: 0; transform: translateX(var(--flow-x, -26px)) translateY(var(--flow-y, 0)) scale(.94); }" +
    "  60% { opacity: 1; }" +
    "  to { opacity: 1; transform: translateX(0) translateY(0) scale(1); }" +
    "}" +
    "@media (prefers-reduced-motion: reduce) {" +
    "  .hud[data-boot='1'] .tb-row.main > *, .hud[data-boot='1'] .tb-row.tabbar { animation: none !important; }" +
    "}" +

    /* ===== ダウンロードボタン（丸 + 内側に字形、円周が進捗リングになる） ===== */
    "#h-dl svg { width: 17px; height: 17px; stroke-width: 1.5; }" +
    "#h-dl .rb { stroke: currentColor; opacity: .30; }" +
    "#h-dl .rf { stroke: #0a84ff; stroke-dasharray: 51.5; stroke-dashoffset: 51.5; transition: stroke-dashoffset .25s ease, opacity .2s; }" +
    "#h-dl .ar { stroke: currentColor; }" +
    "#h-dl.done .rf { stroke: #30d158; }" +

    /* ===== 長押し蓄積リング（広告ブロッカー恒久除外） ===== */
    ".press { position: relative; }" +
    ".press .ring { position: absolute; inset: -4px; border-radius: 50%; pointer-events: none;" +
    "  background: conic-gradient(#0a84ff calc(var(--p, 0) * 1%), rgba(10,132,255,.14) 0);" +
    "  -webkit-mask: radial-gradient(closest-side, transparent calc(100% - 3.2px), #000 calc(100% - 3.2px));" +
    "  mask: radial-gradient(closest-side, transparent calc(100% - 3.2px), #000 calc(100% - 3.2px));" +
    "  opacity: 0; transition: opacity .12s; filter: drop-shadow(0 0 3px rgba(10,132,255,.6)); }" +
    ".press.pressing .ring { opacity: 1; }" +
    ".press.pressing { color: #0a84ff; transform: scale(.9); }" +
    ".press.done .ring { background: conic-gradient(#30d158 100%, rgba(48,209,88,.2) 0); opacity: 1; }" +

    /* ===== セッション復元バー（起動時「復元しますか？」・上から降りてくる） ===== */
    ".rbar { position: fixed; left: 50%; top: calc(var(--tb-h, 52px) + var(--tabbar-h, 32px) + 8px);" +
    "  transform: translateX(-50%); z-index: 4; pointer-events: auto;" +
    "  display: flex; align-items: center; gap: 10px; padding: 7px 8px 7px 14px; border-radius: 15px;" +
    "  background: rgba(246,246,248,.88); -webkit-backdrop-filter: blur(34px) saturate(1.7); backdrop-filter: blur(34px) saturate(1.7);" +
    "  box-shadow: 0 0 0 .5px rgba(0,0,0,.12), 0 2px 10px rgba(0,0,0,.18), 0 14px 38px rgba(0,0,0,.26);" +
    "  font-size: 12.5px; color: #1d1d1f; max-width: 78vw; }" +
    ".rbar[hidden] { display: none; }" +
    ".rbar .rb-msg { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }" +
    ".rbar button { flex: none; height: 24px; padding: 0 12px; border-radius: 999px; font-size: 12px; font-weight: 510;" +
    "  transition: background .12s, transform .16s cubic-bezier(.34,1.56,.64,1); }" +
    ".rbar .rb-ok { background: #0a84ff; color: #fff; } .rbar .rb-ok:hover { background: #0a7ae8; }" +
    ".rbar .rb-no { color: #4c4c4c; } .rbar .rb-no:hover { background: rgba(0,0,0,.07); }" +
    ".rbar button:active { transform: scale(.94); }" +
    ".hud[data-scheme='dark'] .rbar { background: rgba(40,40,44,.9); color: #f2f2f5; box-shadow: 0 0 0 .5px rgba(255,255,255,.16), 0 2px 10px rgba(0,0,0,.4), 0 14px 38px rgba(0,0,0,.5); }" +
    ".hud[data-scheme='dark'] .rbar .rb-no { color: #cfcfd4; }";
  root.appendChild(style);