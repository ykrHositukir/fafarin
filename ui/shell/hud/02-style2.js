
  /* ---------- スタイル 2/2（タブ / Safari 1 下段 / メニュー / ポップ / トースト / 起動アニメ） ---------- */
  var style2 = document.createElement("style");
  style2.textContent =
    /* タブ群（Safari 2: 検索バー横 / Safari 1: 下段） */
    ".tabs { flex: 1 1 auto; min-width: 56px; height: 40px; display: flex; align-items: stretch; gap: 4px; margin-left: 4px; }" +
    ".tab { position: relative; flex: 1 1 0; min-width: 0; display: flex; align-items: center; gap: 6px; padding: 0 10px; border-radius: 10px; color: #4c4c4c; font-size: 12.5px; font-weight: 510; transition: background .14s, color .14s, transform .18s cubic-bezier(.34,1.56,.64,1); }" +
    ".hud[data-scheme='dark'] .tab { color: #cfcfd4; }" +
    ".tab:hover { background: rgba(0,0,0,.05); } .hud[data-scheme='dark'] .tab:hover { background: rgba(255,255,255,.08); }" +
    ".tab:active { transform: scale(.985); }" +
    ".tab.active { background: rgba(255,255,255,.72); box-shadow: 0 .5px 2px rgba(0,0,0,.09), inset 0 0 0 .5px rgba(255,255,255,.9); }" +
    ".hud[data-scheme='dark'] .tab.active { background: rgba(110,110,115,.45); box-shadow: 0 .5px 2px rgba(0,0,0,.3), inset 0 0 0 .5px rgba(255,255,255,.2); color: #f2f2f5; }" +
    ".tab + .tab::before { content: ''; position: absolute; left: -3px; top: 50%; width: 1px; height: 20px; margin-top: -10px; background: rgba(0,0,0,.14); }" +
    ".hud[data-scheme='dark'] .tab + .tab::before { background: rgba(255,255,255,.18); }" +
    ".tab.active::before { display: none; }" +
    ".t-fav { flex: none; width: 16px; height: 16px; display: inline-flex; align-items: center; justify-content: center; }" +
    ".t-fav img { width: 16px; height: 16px; border-radius: 4px; object-fit: contain; }" +
    ".t-fav.t-star { color: inherit; } .t-fav.t-star svg { width: 14px; height: 14px; stroke-width: 1.4; }" +
    ".t-fav-letter { width: 15px; height: 15px; border-radius: 4px; display: inline-flex; align-items: center; justify-content: center; color: #fff; font-size: 8.5px; font-weight: 700; box-shadow: inset 0 0 0 .5px rgba(0,0,0,.12); }" +
    ".t-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }" +
    ".t-close { flex: none; width: 16px; height: 16px; border-radius: 4px; display: none; align-items: center; justify-content: center; color: #86868b; }" +
    ".t-close svg { width: 8px; height: 8px; stroke-width: 1.6; }" +
    ".tab:hover .t-close { display: inline-flex; } .t-close:hover { background: rgba(0,0,0,.1); color: #1d1d1f; }" +
    ".hud[data-scheme='dark'] .t-close:hover { background: rgba(255,255,255,.16); color: #fff; }" +

    /* Safari 1: 下段タブバー */
    ".hud[data-mode='safari1'] .tabs { flex: none; height: 100%; margin: 0; }" +
    ".hud[data-mode='safari1'] .tab { flex: 1 1 0; border-radius: 0; padding: 0 12px; font-size: 12px; color: #86868b; }" +
    ".hud[data-mode='safari1'] .tab .t-fav { display: none; }" +
    ".hud[data-mode='safari1'] .tab:hover { background: none; color: #4c4c4c; }" +
    ".hud[data-mode='safari1'] .tab.active { background: none; box-shadow: none; color: #1d1d1f; font-weight: 600; }" +
    ".hud[data-scheme='dark'] .hud[data-mode='safari1'] .tab.active { color: #f2f2f5; }" +
    ".hud[data-mode='safari1'] .tab + .tab::before { left: 0; height: 16px; margin-top: -8px; }" +
    ".hud[data-mode='safari1'] .pill { flex: 0 1 520px; margin-left: auto; margin-right: auto; }" +

    /* 右端ボタン群 */
    ".grp { margin-left: auto; padding: 4px; gap: 4px; } .grp button { width: 28px; }" +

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
