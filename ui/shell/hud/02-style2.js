
  /* ---------- スタイル 2/2（タブ / Safari 1 下段 / メニュー / ポップ / トースト） ----------
     タブ仕様（ユーザー指定）:
       - 上タブの縦幅は 1/2（20px）
       - 開いていないタブにも薄い丸い背景を付け、タブ同士の頂点をより薄い線で結ぶ
       - アクティブタブは左右の端を丸める（真四角にしない）
       - レイアウト 2 モード: 選択タブを大きく（big）/ 全部均等（equal） */
  var style2 = document.createElement("style");
  style2.textContent =
    /* タブ群（Safari 2: 検索バー横 / Safari 1: 下段）
       高さはタブバー段（--tabbar-h）に追従 → 二重/三重スタック時に段が伸びる */
    ".tabs { flex: 1 1 auto; min-width: 56px; height: 100%; display: flex; align-items: center;" +
    "  flex-wrap: wrap; align-content: center; row-gap: 3px; gap: 4px; margin-left: 4px;" +
    "  overflow: hidden; }" +
    ".tab { position: relative; flex: 1 1 0; min-width: 0; height: 22px; margin-top: 2px;" +
    "  display: flex; align-items: center; gap: 6px; padding: 0 22px 0 9px;" +
    "  border-radius: 9px; color: #4c4c4c; font-size: 12px; font-weight: 510;" +
    "  background: rgba(255,255,255,.30);" +
    "  box-shadow: inset 0 0 0 .5px rgba(255,255,255,.55);" +
    "  transition: background .14s, color .14s, transform .18s cubic-bezier(.34,1.56,.64,1), flex-basis .12s; }" +
    ".hud[data-scheme='dark'] .tab { color: #cfcfd4; background: rgba(255,255,255,.10); box-shadow: inset 0 0 0 .5px rgba(255,255,255,.14); }" +
    ".tab:hover { background: rgba(255,255,255,.44); }" +
    ".hud[data-scheme='dark'] .tab:hover { background: rgba(255,255,255,.16); }" +
    ".tab:active { transform: scale(.985); }" +

    /* アクティブタブ: 左右の端を丸めた濃い背景（真四角にしない） */
    ".tab.active { background: rgba(255,255,255,.74); border-radius: 10px;" +
    "  box-shadow: 0 .5px 2px rgba(0,0,0,.09), inset 0 0 0 .5px rgba(255,255,255,.9); }" +
    ".hud[data-scheme='dark'] .tab.active { background: rgba(110,110,115,.48); box-shadow: 0 .5px 2px rgba(0,0,0,.3), inset 0 0 0 .5px rgba(255,255,255,.2); color: #f2f2f5; }" +

    /* タブ同士の頂点（上端）をより薄い線で結ぶ（アクティブも含む） */
    ".tab + .tab::after { content: ''; position: absolute; top: 1px; left: -9.5px; width: 17px; height: 1px;" +
    "  background: rgba(0,0,0,.09); pointer-events: none; }" +
    ".hud[data-scheme='dark'] .tab + .tab::after { background: rgba(255,255,255,.13); }" +

    /* ピン留め: 閉じるボタンを隠し、ピン字形を表示 */
    ".t-pin { flex: none; width: 13px; height: 13px; display: none; align-items: center; justify-content: center; color: #0a84ff; opacity: .85; }" +
    ".t-pin svg { width: 11px; height: 11px; stroke-width: 1.6; }" +
    ".tab.pinned .t-pin { display: inline-flex; }" +
    ".tab.pinned .t-close { display: none; }" +
    ".t-gdot { flex: none; width: 7px; height: 7px; border-radius: 50%; display: none; box-shadow: inset 0 0 0 .5px rgba(0,0,0,.14); }" +
    ".tab.gtab .t-gdot { display: inline-block; }" +

    ".t-fav { flex: none; width: 14px; height: 14px; display: inline-flex; align-items: center; justify-content: center; }" +
    ".t-fav img { width: 14px; height: 14px; border-radius: 4px; object-fit: contain; }" +
    ".t-fav.t-star { color: inherit; } .t-fav.t-star svg { width: 12px; height: 12px; stroke-width: 1.4; }" +
    ".t-fav-letter { width: 13px; height: 13px; border-radius: 4px; display: inline-flex; align-items: center; justify-content: center; color: #fff; font-size: 8px; font-weight: 700; box-shadow: inset 0 0 0 .5px rgba(0,0,0,.12); }" +
    ".t-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }" +
    /* ミュート表示（Safari 互換: タブにスピーカー字形・クリックで解除） */
    ".t-audio { flex: none; width: 14px; height: 14px; display: none; align-items: center; justify-content: center; color: #0a84ff; }" +
    ".t-audio svg { width: 11px; height: 11px; stroke-width: 1.5; }" +
    ".tab.muted .t-audio { display: inline-flex; }" +
    /* 閉じるボタンはフロー外（絶対配置）→ ホバーでタイトルが動かない */
    ".t-close { position: absolute; right: 4px; top: 50%; transform: translateY(-50%);" +
    "  width: 15px; height: 15px; border-radius: 5px; display: none; align-items: center; justify-content: center;" +
    "  color: #86868b; background: rgba(120,120,128,.28); box-shadow: inset 0 0 0 .5px rgba(255,255,255,.35); }" +
    ".t-close svg { width: 8px; height: 8px; stroke-width: 1.6; }" +
    ".tab:hover .t-close { display: inline-flex; } .t-close:hover { background: rgba(0,0,0,.14); color: #1d1d1f; }" +
    ".hud[data-scheme='dark'] .t-close { background: rgba(255,255,255,.16); } .hud[data-scheme='dark'] .t-close:hover { background: rgba(255,255,255,.3); color: #fff; }" +
    ".hud[data-scheme='dark'] .t-close:hover { background: rgba(255,255,255,.16); color: #fff; }" +

    /* レイアウト 2 モード（JS が px 幅を割当てる前のフォールバック） */
    ".tabs[data-layout='equal'] .tab { flex: 1 1 0; }" +
    /* タブ再構築（追加・削除）中はアニメ無効 → 全タブが縮んで見えるバグ防止 */
    ".tabs.no-anim .tab { transition: none !important; }" +

    /* Safari 1: 下段タブバー */
    ".hud[data-mode='safari1'] .tabs { flex: none; height: 100%; margin: 0; }" +
    ".hud[data-mode='safari1'] .tab { flex: 1 1 0; border-radius: 0; margin: 0; padding: 0 24px 0 12px; font-size: 12px; color: #86868b; background: none; box-shadow: none; height: 100%; }" +
    ".hud[data-mode='safari1'] .tab .t-fav { display: none; }" +
    ".hud[data-mode='safari1'] .tab:hover { background: none; color: #4c4c4c; }" +
    ".hud[data-mode='safari1'] .tab.active { background: none; box-shadow: none; color: #1d1d1f; font-weight: 600; }" +
    ".hud[data-scheme='dark'] .hud[data-mode='safari1'] .tab.active { color: #f2f2f5; }" +
    ".hud[data-mode='safari1'] .tab.active { border-radius: 0; }" +
    ".hud[data-mode='safari1'] .tab + .tab::after { display: none; }" +
    ".hud[data-mode='safari1'] .pill { flex: 0 1 620px; margin-left: auto; margin-right: auto; }" +

    /* 右端ボタン群 */
    ".grp { margin-left: auto; padding: 3.5px; gap: 4px; } .grp button { width: 24px; height: 24px; min-width: 24px; }" +

    /* ===== Mac 風メニュー / ポップオーバー / トースト ===== */
    ".scrim { position: fixed; inset: 0; pointer-events: auto; z-index: 1; }" +
    ".menu { position: fixed; z-index: 2; min-width: 190px; max-width: 330px; padding: 4px; border-radius: 10px;" +
    "  background: rgba(246,246,248,.86); -webkit-backdrop-filter: blur(40px) saturate(1.8); backdrop-filter: blur(40px) saturate(1.8);" +
    "  box-shadow: 0 0 0 .5px rgba(0,0,0,.12), 0 2px 8px rgba(0,0,0,.16), 0 12px 34px rgba(0,0,0,.26);" +
    "  transform-origin: top left; pointer-events: auto; }" +
    ".hud[data-scheme='dark'] .menu { background: rgba(40,40,44,.88); box-shadow: 0 0 0 .5px rgba(255,255,255,.16), 0 2px 8px rgba(0,0,0,.4), 0 12px 34px rgba(0,0,0,.5); }" +
    ".menu-item { display: flex; align-items: center; gap: 10px; width: 100%; height: 26px; padding: 0 10px; border-radius: 6px; font-size: 13px; color: inherit; text-align: left; transition: background .08s, color .08s; }" +
    ".menu-item .mi-key { margin-left: auto; padding-left: 18px; color: #86868b; font-size: 12px; }" +
    ".menu-item:hover:not(.disabled) { background: #0a84ff; color: #fff; }" +
    ".menu-item:hover:not(.disabled) .mi-key { color: rgba(255,255,255,.85); }" +
    ".menu-item:active:not(.disabled) { transform: scale(.985); }" +
    ".menu-item.disabled { color: #86868b; opacity: .55; }" +
    ".menu-sep { height: 1px; margin: 4px 8px; background: rgba(0,0,0,.12); }" +
    ".hud[data-scheme='dark'] .menu-sep { background: rgba(255,255,255,.14); }" +
    ".mi-ic { flex: none; width: 15px; height: 15px; display: inline-flex; }" +
    ".mi-ic svg { width: 15px; height: 15px; stroke-width: 1.5; }" +
    ".mi-check { margin-left: auto; font-size: 12px; color: #0a84ff; }" +
    ".menu-item:hover:not(.disabled) .mi-check { color: #fff; }" +
    ".pop { position: fixed; z-index: 2; width: 268px; max-height: 380px; padding: 10px; border-radius: 12px;" +
    "  background: rgba(246,246,248,.86); -webkit-backdrop-filter: blur(40px) saturate(1.8); backdrop-filter: blur(40px) saturate(1.8);" +
    "  box-shadow: 0 0 0 .5px rgba(0,0,0,.12), 0 2px 8px rgba(0,0,0,.16), 0 12px 34px rgba(0,0,0,.26);" +
    "  display: flex; flex-direction: column; overflow: hidden; pointer-events: auto; transform-origin: top right; }" +
    ".hud[data-scheme='dark'] .pop { background: rgba(40,40,44,.88); box-shadow: 0 0 0 .5px rgba(255,255,255,.16), 0 12px 34px rgba(0,0,0,.5); }" +
    ".pop[hidden], .menu[hidden], .scrim[hidden] { display: none; }" +
    ".pop-title { font-size: 12px; font-weight: 600; padding: 2px 6px 8px; }" +
    ".pop-list { overflow-y: auto; }" +
    ".pop-row { display: flex; align-items: center; gap: 8px; padding: 6px; border-radius: 8px; transition: background .1s; }" +
    ".pop-row:hover { background: rgba(120,120,128,.14); }" +
    ".ext-ic { flex: none; width: 22px; height: 22px; border-radius: 6px; display: grid; place-items: center; color: #fff; font-size: 10px; font-weight: 700; overflow: hidden; }" +
    ".ext-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12.5px; }" +
    ".pop-empty { padding: 8px 6px 10px; font-size: 12px; color: #86868b; }" +
    ".pop-foot { border-top: 1px solid rgba(0,0,0,.12); margin-top: 8px; padding-top: 8px; display: flex; flex-direction: column; gap: 2px; }" +
    ".hud[data-scheme='dark'] .pop-foot { border-top-color: rgba(255,255,255,.14); }" +
    ".pop-link { height: 28px; display: flex; align-items: center; padding: 0 6px; border-radius: 6px; font-size: 12.5px; text-align: left; transition: background .1s, color .1s; }" +
    ".pop-link:hover { background: #0a84ff; color: #fff; }" +
    ".switch { position: relative; flex: none; width: 34px; height: 20px; border-radius: 10px; background: rgba(120,120,128,.32); transition: background .18s; }" +
    ".switch::after { content: ''; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.25); transition: left .2s cubic-bezier(.34,1.56,.64,1); }" +
    ".switch.on { background: #0a84ff; } .switch.on::after { left: 16px; } .switch:active::after { width: 19px; }" +
    ".toast { position: fixed; left: 50%; top: 62px; transform: translateX(-50%); z-index: 3; pointer-events: none;" +
    "  padding: 7px 16px; border-radius: 18px; font-size: 12px; max-width: 70vw; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" +
    "  background: rgba(24,24,28,.94); color: #f2f2f5; border: 1px solid rgba(255,255,255,.16);" +
    "  box-shadow: 0 8px 24px rgba(0,0,0,.4); opacity: 0; transition: opacity .18s; }" +
    ".hud[data-mode='safari1'] .toast { top: 94px; }" +
    ".toast.show { opacity: 1; }" +
    /* 起動アニメ: 上から「ビュイン」落ちてくる + フェードイン */
    ".hud-tb.boot { will-change: transform, opacity; }" +
    "@media (prefers-reduced-motion: reduce) { .hud-tb.boot { animation: none !important; } }";
  root.appendChild(style2);