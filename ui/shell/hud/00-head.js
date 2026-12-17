/* hud.js — Fafarin ページ内 HUD（Safari 26/27 Liquid Glass 再現）
 *
 * コンテンツ WebView の各ページ（トップフレーム）へ inject.rs の初期スクリプト
 * 経由で注入される。ページ全面を子 WebView が描き、この HUD がその上に
 * Liquid Glass で重なるため:
 *   - ツールバーの背景に Web サイトそのものが透けて見える（backdrop-filter が
 *     同一サーフェス内で効く＝本物のすりガラス）
 *   - 右クリック / 共有 / 拡張機能メニューがページ領域でも隠れない
 *   - 起動直後の第 1 ページのみ「ビュイン」ドロップ + フェードインで登場する
 *
 * Rust 側との契約:
 *   invoke("hud.state") → { enabled, toolbar: "safari1"|"safari2", scheme, boot }
 *   invoke("ui.overview", { show: true }) → 子 WebView を隠しシェルのタブ概要を開く
 *   invoke("nav.*" / "tabs.*" / "window.*") → 既存 RPC
 *   イベント (__fafarinEvent): {type:"tabs"}, {type:"settings"},
 *     {type:"geom", side: bool}, {type:"ctxmenu", x, y, href, src, text},
 *     {type:"adstats", enabled, total, bytes, timeSavedMs, host, exclusions}
 *
 * ※ このファイルは 00-06 のパートに分割されている（inject.rs が include_str! +
 *    concat! で結合して注入する。単体のファイルとしては不完全）。
 */
(function () {
  "use strict";
  /* iframe（開発モードのスタートページ等）では動かさない。ハーネスのみ解除可 */
  if (window !== window.top && !window.__fafarinHudAllowFrame) return;
  if (window.__fafarinHud) return;
  window.__fafarinHud = true;

  /* ---------- RPC（inject.rs の cefQuery シムを使用） ---------- */
  var nextId = 1;
  var pending = {};
  function invoke(method, params) {
    var req = { id: nextId++, method: method, params: params || {} };
    return new Promise(function (resolve, reject) {
      var done = false;
      var timer = setTimeout(function () {
        if (!done) { done = true; delete pending[req.id]; resolve(null); }
      }, 2500);
      pending[req.id] = function (res) {
        if (done) return;
        done = true; clearTimeout(timer);
        if (res && res.error) reject(new Error(res.error.message || "rpc error"));
        else resolve(res ? res.result : null);
      };
      try {
        window.cefQuery({
          request: JSON.stringify(req),
          onSuccess: function (raw) {
            var v = null;
            try { v = typeof raw === "string" ? JSON.parse(raw) : raw; } catch (e) {}
            if (pending[req.id]) pending[req.id](v);
          },
          onFailure: function () { if (pending[req.id]) pending[req.id](null); }
        });
      } catch (e) { pending[req.id](null); }
    });
  }
  var rpc = function (m, p) { invoke(m, p).catch(function () {}); };

  /* ---------- 小道具 ---------- */
  function hostOf(url) {
    try { return new URL(url).host.replace(/^www\./, ""); } catch (e) { return ""; }
  }
  function faviconOf(url) {
    var h = hostOf(url);
    return h ? "https://www.google.com/s2/favicons?domain=" + encodeURIComponent(h) + "&sz=64" : "";
  }
  var COLORS = ["#e0534b", "#d97f2f", "#4e9d58", "#3f78c8", "#8a63d2", "#2f9e9e", "#c9527e"];
  function favColor(seed) {
    var h = 0;
    seed = seed || "x";
    for (var i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
    return COLORS[h % COLORS.length];
  }
  var STAR = '<svg viewBox="0 0 20 20"><path d="M10 3.4l2.1 4.4 4.8.7-3.5 3.4.8 4.8L10 14.5l-4.2 2.2.8-4.8-3.5-3.4 4.8-.7z"/></svg>';
  function makeFav(t, isStart) {
    var s = document.createElement("span");
    s.className = "t-fav";
    if (isStart) { s.classList.add("t-star"); s.innerHTML = STAR; return s; }
    var img = document.createElement("img");
    img.onerror = function () {
      var f = document.createElement("span");
      f.className = "t-fav-letter";
      f.textContent = ((t.title || "•").trim().charAt(0) || "•").toUpperCase();
      f.style.background = favColor(hostOf(t.url) || t.title);
      s.replaceChildren(f);
    };
    img.src = t.icon || faviconOf(t.url);
    s.appendChild(img);
    return s;
  }

  /* ---------- 状態 ---------- */
  var S = {
    enabled: true, mode: "safari2", scheme: "system", side: false,
    tabs: [], groups: [], booted: false, translated: false,
    /* タブレイアウト: "big"（選択タブを大きく・既定） | "equal"（全部均等） */
    layout: "big",
    /* タブ段組み 1〜3（入りきらない時 二重/三重にする） */
    stack: 1,
    /* ドラッグで決めたタブ幅 px（0 = 自動） */
    twAct: 0, twInact: 0,
    /* ダウンロード（円リング進捗・dl イベントで更新） */
    dl: { pct: 0, name: "", done: false },
    /* 広告ブロッカー（blocker.stats / adstats イベントで更新） */
    ab: { enabled: true, total: 0, bytes: 0, timeSavedMs: 0, host: "", tabOff: false, loaded: false }
  };

  /* ---------- Shadow DOM ----------
     デバッグ / スクリーンショット撮影時（__fafarinHudDebug）は open モードにして
     Playwright から直接字形を選択できるようにする（通常時は closed） */
  var host = document.createElement("div");
  host.id = "fafarin-hud-host";
  host.style.cssText =
    "position:fixed;left:0;top:0;right:0;height:0;z-index:2147483647;" +
    "pointer-events:none;all:initial";
  var root = host.attachShadow
    ? host.attachShadow({ mode: window.__fafarinHudDebug ? "open" : "closed" })
    : null;
  if (!root) return;

  var GLYPHS = {
    /* サイドバー: Safari 準拠（縦仕切りは左寄り） */
    side: '<svg viewBox="0 0 20 20"><rect x="3" y="4.5" width="14" height="11" rx="2.6"/><path d="M7.3 4.5v11"/></svg>',
    chev: '<svg class="chev" viewBox="0 0 10 6"><path d="M1.5 1.2 5 4.6l3.5-3.4"/></svg>',
    back: '<svg viewBox="0 0 20 20"><path d="M12.6 4.4 7 10l5.6 5.6"/></svg>',
    fwd: '<svg viewBox="0 0 20 20"><path d="M7.4 4.4 13 10l-5.6 5.6"/></svg>',
    mag: '<svg class="mag" viewBox="0 0 20 20"><circle cx="8.8" cy="8.8" r="5"/><path d="M12.4 12.4l3.6 3.6"/></svg>',
    reload: '<svg viewBox="0 0 20 20"><path d="M16.4 10a6.4 6.4 0 1 1-1.9-4.5"/><path d="M16.6 3.6v3.2h-3.2"/></svg>',
    /* 読み込み停止（×）— 再読み込みボタンの右クリックメニュー / Esc */
    stop: '<svg viewBox="0 0 20 20"><path d="M5.6 5.6l8.8 8.8M14.4 5.6l-8.8 8.8"/></svg>',
    /* 翻訳: Safari 本家準拠「A + 文」字形（丸枠ではなく字形そのもの） */
    tr: '<svg viewBox="0 0 20 20"><path d="M3.2 14.8 6.7 5h.5l3.5 9.8M4.6 11.4h4.9"/><path d="M11.6 16.2c2.5-.1 4-.9 4.6-2.6.2-.6.3-1.3.3-2V7.4h-4"/><path d="M12.3 9.1c.3 2 1.5 3.6 3.4 4.6M13.9 7.4l-.7-1.6"/></svg>',
    shield: '<svg viewBox="0 0 20 20"><path d="M10 2.8 4.4 4.9v5c0 3.9 2.4 6.5 5.6 7.4 3.2-.9 5.6-3.5 5.6-7.4v-5z"/></svg>',
    home: '<svg viewBox="0 0 20 20"><path d="M4 10.2 10 4.8l6 5.4"/><path d="M5.6 9.6v5.2a1.2 1.2 0 0 0 1.2 1.2h6.4a1.2 1.2 0 0 0 1.2-1.2V9.6"/></svg>',
    /* ダウンロード: 円 + 内側に字形。円周が進捗リングになる（.rf を JS で更新） */
    dlring: '<svg viewBox="0 0 20 20"><circle class="rb" cx="10" cy="10" r="8.2"/><circle class="rf" cx="10" cy="10" r="8.2" transform="rotate(-90 10 10)"/><path class="ar" d="M10 6.4v6.6M7.2 10.2l2.8 2.8 2.8-2.8"/></svg>',
    cloud: '<svg viewBox="0 0 20 20"><path d="M6.2 13.8a3.1 3.1 0 0 1-.4-6.2 4.1 4.1 0 0 1 8-.9 2.9 2.9 0 0 1 .6 5.7"/><path d="M10 16.6V9.8M7.8 11.9 10 9.7l2.2 2.2"/></svg>',
    dl: '<svg viewBox="0 0 20 20"><path d="M10 3.6v8.8M6.7 9.4l3.3 3.3 3.3-3.3"/><path d="M4.4 15.8h11.2"/></svg>',
    priv: '<svg viewBox="0 0 20 20"><path d="M12.6 4.6A6.4 6.4 0 1 0 13.4 15.4 4.9 4.9 0 0 1 12.6 4.6Z"/><path d="M14.2 5.4h3.4M14.2 8h3.4"/></svg>',
    ext: '<svg viewBox="0 0 20 20"><path d="M8.2 4.2a1.7 1.7 0 0 1 3.4 0c0 .6-.3.9-.3 1.4 0 .5.4.9.9.9h2.2c.6 0 1 .4 1 1v2c0 .5.4.9.9.9.5 0 .8-.3 1.4-.3a1.7 1.7 0 0 1 0 3.4c-.6 0-.9-.3-1.4-.3-.5 0-.9.4-.9.9v2.2c0 .6-.4 1-1 1h-2.1c-.5 0-.9-.4-.9-.9 0-.6.3-.9.3-1.4a1.7 1.7 0 0 0-3.4 0c0 .5.3.8.3 1.4 0 .5-.4.9-.9.9H5.4c-.6 0-1-.4-1-1v-2.2c0-.5.4-.9.9-.9.6 0 .9.3 1.4.3a1.7 1.7 0 0 0 0-3.4c-.5 0-.8.3-1.4.3-.5 0-.9-.4-.9-.9V7.5c0-.6.4-1 1-1h2.2c.5 0 .9-.4.9-.9 0-.5-.3-.8-.3-1.4Z"/></svg>',
    share: '<svg viewBox="0 0 20 20"><path d="M10 3.4v8.6M6.8 6.4 10 3.2l3.2 3.2"/><path d="M6.6 9.6h-.9a2 2 0 0 0-2 2v3.7a2 2 0 0 0 2 2h8.6a2 2 0 0 0 2-2v-3.7a2 2 0 0 0-2-2h-.9"/></svg>',
    plus: '<svg viewBox="0 0 20 20"><path d="M10 4.4v11.2M4.4 10h11.2"/></svg>',
    ov: '<svg viewBox="0 0 20 20"><rect x="7.4" y="3.4" width="9.2" height="9.2" rx="2.4"/><path d="M12.6 12.6v1.8a2.2 2.2 0 0 1-2.2 2.2H5.6a2.2 2.2 0 0 1-2.2-2.2V9.6a2.2 2.2 0 0 1 2.2-2.2h1.8"/></svg>',
    /* ---- Safari 互換の追加字形 ---- */
    /* 拡大 / 縮小（虫眼鏡 + or −）*/
    zin: '<svg viewBox="0 0 20 20"><circle cx="8.8" cy="8.8" r="5"/><path d="M12.4 12.4l3.6 3.6M6.8 8.8h4M8.8 6.8v4"/></svg>',
    zout: '<svg viewBox="0 0 20 20"><circle cx="8.8" cy="8.8" r="5"/><path d="M12.4 12.4l3.6 3.6M6.8 8.8h4"/></svg>',
    /* ページ内検索（Ctrl+F）: 虫眼鏡 + テキスト行 */
    find: '<svg viewBox="0 0 20 20"><circle cx="8.8" cy="8.8" r="5"/><path d="M12.4 12.4l3.6 3.6"/><path d="M5 8.8h3M10.5 8.8h.2"/></svg>',
    /* リーダー（段落整形） */
    reader: '<svg viewBox="0 0 20 20"><path d="M4 5.4h12M4 8.6h9M4 11.8h12M4 15h7"/></svg>',
    /* 履歴（時計） */
    clock: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="6.6"/><path d="M10 6.4V10l2.6 1.6"/></svg>',
    /* ブックマーク（星 / 塗り星 / 一覧） */
    star: '<svg viewBox="0 0 20 20"><path d="M10 3.4l2.1 4.4 4.8.7-3.5 3.4.8 4.8L10 14.5l-4.2 2.2.8-4.8-3.5-3.4 4.8-.7z"/></svg>',
    starf: '<svg viewBox="0 0 20 20"><path d="M10 3.4l2.1 4.4 4.8.7-3.5 3.4.8 4.8L10 14.5l-4.2 2.2.8-4.8-3.5-3.4 4.8-.7z" fill="currentColor" stroke="none"/></svg>',
    book: '<svg viewBox="0 0 20 20"><path d="M4.6 4.4h7.2M4.6 8h10.8M4.6 11.6h10.8M4.6 15.2h7.6"/></svg>',
    /* 音声 / ミュート（タブとメニュー共用） */
    audio: '<svg viewBox="0 0 20 20"><path d="M4.4 8v4h2.8L11 15.4V4.6L7.2 8z"/><path d="M13.4 7.4a3.7 3.7 0 0 1 0 5.2M15.2 5.6a6.2 6.2 0 0 1 0 8.8"/></svg>',
    mute: '<svg viewBox="0 0 20 20"><path d="M4.4 8v4h2.8L11 15.4V4.6L7.2 8z"/><path d="M13.6 8.2l3.6 3.6M17.2 8.2l-3.6 3.6"/></svg>',
    /* プリント / フルスクリーン / ソース / 開発 */
    print: '<svg viewBox="0 0 20 20"><path d="M6.4 7V3.8h7.2V7"/><rect x="3.4" y="7" width="13.2" height="6" rx="1.4"/><path d="M6.4 11.6h7.2v4.6H6.4z"/></svg>',
    fs: '<svg viewBox="0 0 20 20"><path d="M3.6 7.4V3.6h3.8M12.6 3.6h3.8v3.8M16.4 12.6v3.8h-3.8M7.4 16.4H3.6v-3.8"/></svg>',
    src: '<svg viewBox="0 0 20 20"><path d="M7.4 6.2 3.6 10l3.8 3.8M12.6 6.2l3.8 3.8-3.8 3.8"/></svg>',
    dev: '<svg viewBox="0 0 20 20"><rect x="3" y="4.4" width="14" height="11.2" rx="2"/><path d="M6.6 8.4 8.6 10l-2 1.6M10.8 11.6h2.6"/></svg>',
    /* タブ複製（重なり 2 枚） */
    dup: '<svg viewBox="0 0 20 20"><rect x="3.4" y="3.4" width="9.4" height="9.4" rx="2.2"/><path d="M7.2 16.6h7.2a2.2 2.2 0 0 0 2.2-2.2V7.2"/></svg>',
    /* 設定（歯車） */
    gear: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="2.6"/><path d="M16.2 12a1.5 1.5 0 0 1 .3 1.6l-.5.9a1.5 1.5 0 0 1-1.6.7l-1.3-.3a1.5 1.5 0 0 0-1.4.4l-.8 1.1a1.5 1.5 0 0 1-1.3 0l-.8-1.1a1.5 1.5 0 0 0-1.4-.4l-1.3.3a1.5 1.5 0 0 1-1.6-.7l-.5-.9A1.5 1.5 0 0 1 3.8 12l1-.8a1.5 1.5 0 0 0 .5-1.2 1.5 1.5 0 0 0-.5-1.2l-1-.8a1.5 1.5 0 0 1 .3-1.6l.5-.9a1.5 1.5 0 0 1 1.6-.7l1.3.3a1.5 1.5 0 0 0 1.4-.4l.8-1.1a1.5 1.5 0 0 1 1.3 0l.8 1.1a1.5 1.5 0 0 0 1.4.4l1.3-.3a1.5 1.5 0 0 1 1.6.7l.5.9a1.5 1.5 0 0 1-.3 1.6l-1 .8a1.5 1.5 0 0 0-.5 1.2 1.5 1.5 0 0 0 .5 1.2z"/></svg>'
  };
