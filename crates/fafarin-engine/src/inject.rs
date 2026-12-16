//! UI へ注入する初期スクリプト。
//!
//! SHIM_CORE : cefQuery シム（bridge.js の JSON-RPC を window.ipc に橋渡し）
//! SHELL_SHIM: SHIM_CORE + ネイティブモードフラグ
//! CONTENT_SCRIPT: SHIM_CORE + タイトル / 実ファビコン抽出 +
//!                 右クリック捕获（Mac 風コンテキストメニュー用・子 Webview 用） +
//!                 ページ内 HUD（Liquid Glass・ui/shell/hud/00-06 を結合埋込）
//!
//! HUD を `<script src>` ではなく初期スクリプトへ直接埋め込む理由:
//! GitHub など CSP script-src が厳格なページでは外部スクリプト読込が
//! 拒否されて HUD が消えるため。AddScriptToExecuteOnDocumentCreated 経由の
//! 初期スクリプトはページ CSP に阻まれず、全ページで確実に動作する。
//! HUD はサイズのため 00-head〜06-events の 7 パートに分割し、ここで結合する。

pub const SHIM_CORE: &str = r#"(function () {
  if (window.__fafarinShim) return;
  window.__fafarinShim = true;
  var cbs = {};
  window.cefQuery = function (o) {
    try {
      var raw = typeof o.request === "string" ? o.request : JSON.stringify(o.request);
      var id = 0;
      try { var req = JSON.parse(raw); if (req && req.id != null) id = req.id; } catch (e) {}
      cbs[id] = o;
      window.ipc.postMessage(JSON.stringify({ t: "rpc", id: id, body: raw }));
    } catch (e) { if (o.onFailure) try { o.onFailure(1, String(e)); } catch (e2) {} }
  };
  window.__fafarinDeliver = function (id, raw) {
    var o = cbs[id];
    if (!o) return;
    delete cbs[id];
    if (o.onSuccess) { try { o.onSuccess(raw); } catch (e) {} }
  };
  window.__fafarinEvent = function (ev) {
    var hs = window.__fafarinHandlers || [];
    for (var i = 0; i < hs.length; i++) { try { hs[i](ev); } catch (e) {} }
  };
})();
"#;

pub const SHELL_SHIM: &str = concat!(
    r#"(function () { if (window.__fafarinShell) return; window.__fafarinShell = true; window.fafarinNative = true; })();"#,
    "\n",
    // SHIM_CORE をそのまま埋め込む
    r#"(function () {
  if (window.__fafarinShim) return;
  window.__fafarinShim = true;
  var cbs = {};
  window.cefQuery = function (o) {
    try {
      var raw = typeof o.request === "string" ? o.request : JSON.stringify(o.request);
      var id = 0;
      try { var req = JSON.parse(raw); if (req && req.id != null) id = req.id; } catch (e) {}
      cbs[id] = o;
      window.ipc.postMessage(JSON.stringify({ t: "rpc", id: id, body: raw }));
    } catch (e) { if (o.onFailure) try { o.onFailure(1, String(e)); } catch (e2) {} }
  };
  window.__fafarinDeliver = function (id, raw) {
    var o = cbs[id];
    if (!o) return;
    delete cbs[id];
    if (o.onSuccess) { try { o.onSuccess(raw); } catch (e) {} }
  };
  window.__fafarinEvent = function (ev) {
    var hs = window.__fafarinHandlers || [];
    for (var i = 0; i < hs.length; i++) { try { hs[i](ev); } catch (e) {} }
  };
})();
"#
);

pub const CONTENT_SCRIPT: &str = concat!(
    r#"(function () {
  if (window.__fafarinShim) return;
  window.__fafarinShim = true;
  /* ネイティブ実行フラグ（トップフレームのみ。シェル iframe のプレビューでは
     立たないため、スタートページはこれで「デスクトップ透け半透明」を判定する） */
  try { if (window.top === window && window.ipc) window.fafarinNative = true; } catch (e) {}
  var cbs = {};
  window.cefQuery = function (o) {
    try {
      var raw = typeof o.request === "string" ? o.request : JSON.stringify(o.request);
      var id = 0;
      try { var req = JSON.parse(raw); if (req && req.id != null) id = req.id; } catch (e) {}
      cbs[id] = o;
      window.ipc.postMessage(JSON.stringify({ t: "rpc", id: id, body: raw }));
    } catch (e) { if (o.onFailure) try { o.onFailure(1, String(e)); } catch (e2) {} }
  };
  window.__fafarinDeliver = function (id, raw) {
    var o = cbs[id];
    if (!o) return;
    delete cbs[id];
    if (o.onSuccess) { try { o.onSuccess(raw); } catch (e) {} }
  };
  window.__fafarinEvent = function (ev) {
    var hs = window.__fafarinHandlers || [];
    for (var i = 0; i < hs.length; i++) { try { hs[i](ev); } catch (e) {} }
  };
  /* ---- 右クリック捕获: Chromium 既定メニューを抑止しページ内 HUD の Mac 風
     メニューへ委譲する。テキスト欄（編集系メニューが必要な場所）は既定の
     ままにする。 ---- */
  document.addEventListener("contextmenu", function (e) {
    try {
      var t = e.target;
      var editable = false;
      try {
        editable = !!t && (t.isContentEditable ||
          /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ""));
      } catch (e2) { editable = false; }
      if (editable) return;
      e.preventDefault();
      var a = null, img = null;
      try {
        if (t && t.closest) { a = t.closest("a[href]"); img = t.closest("img"); }
      } catch (e3) {}
      var sel = "";
      try { sel = String(window.getSelection ? window.getSelection() : "").slice(0, 300); } catch (e4) {}
      window.ipc.postMessage(JSON.stringify({
        t: "ctx", x: e.clientX, y: e.clientY,
        href: a && a.href ? a.href : "",
        src: img && img.src ? img.src : "",
        text: sel
      }));
    } catch (err) {}
  }, true);
  function pickIcon() {
    try {
      var links = document.querySelectorAll('link[rel~="icon"],link[rel="apple-touch-icon"]');
      var best = null, bestSize = -1;
      for (var i = 0; i < links.length; i++) {
        var s = links[i].getAttribute("sizes") || "";
        var m = s === "any" ? 1000 : 16;
        if (s && s !== "any") {
          var parts = s.split(/\s+/);
          for (var j = 0; j < parts.length; j++) {
            var v = parseInt(parts[j], 10);
            if (v > m) m = v;
          }
        }
        if (m >= bestSize) { bestSize = m; best = links[i]; }
      }
      return best && best.href ? best.href : "";
    } catch (e) { return ""; }
  }
  function grab() {
    try {
      if (window.top !== window) return;
      window.ipc.postMessage(JSON.stringify({
        t: "page",
        title: document.title || "",
        icon: pickIcon(),
        url: location.href
      }));
    } catch (e) {}
  }
  window.__fafarinGrab = grab;
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { setTimeout(grab, 250); });
  } else { setTimeout(grab, 250); }
  window.addEventListener("load", function () { setTimeout(grab, 0); setTimeout(grab, 1200); });
})();
"#,
    // ページ内 HUD（Liquid Glass ツールバー / 翻訳 / メニュー / 起動アニメ）
    // 7 パートを結合して 1 つのスクリプトにする（単体ファイルは不完全）
    include_str!("../../../ui/shell/hud/00-head.js"),
    include_str!("../../../ui/shell/hud/01-style1.js"),
    include_str!("../../../ui/shell/hud/02-style2.js"),
    include_str!("../../../ui/shell/hud/03-ui.js"),
    include_str!("../../../ui/shell/hud/04-actions.js"),
    include_str!("../../../ui/shell/hud/05-translate.js"),
    include_str!("../../../ui/shell/hud/06-events.js")
);

/// 広告ブロックスクリプト（ページロード完了後にエンジン判断で注入）。
///
/// 高精度セレクタに一致する広告コンテナを display:none で隠し、個数と
/// 推定解放バイト数（要素の面積 ×4 + 種別ベース値）を数えて
/// `blocker.report` RPC でエンジンへ返す。テキスト量の多い要素は誤爆
/// 防止のためスキップする。注入はページロード完了後の 1 回のみ
///（エンジンが active タブ / サイト除外 / 一時オフを判定する）。
pub const AD_BLOCK_JS: &str = r#"(function () {
  if (window.__fafarinAdBlock) return;
  window.__fafarinAdBlock = true;
  var SEL = [
    'iframe[src*="googlesyndication"]',
    'iframe[src*="doubleclick.net"]',
    'iframe[src*="/google_ads"]',
    'iframe[id^="google_ads"]',
    'iframe[id^="aswift_"]',
    'ins.adsbygoogle',
    '[id^="google_ads_"]',
    '[id^="div-gpt-ad"]',
    '[id^="taboola-"]',
    '[class^="taboola-"]',
    '[id^="outbrain-"]',
    '.OUTBRAIN',
    '[data-ad-client]',
    '[data-ad-slot]',
    '.adsbygoogle',
    '.ad-slot',
    '.ad-unit',
    '.ad-banner',
    '.ad-box',
    '.ad-container',
    '.ad-wrapper',
    '.advertisement',
    '.advert',
    '[class*="-ad-"][class*="container"]'
  ].join(",");
  var n = 0, bytes = 0, sentN = 0, sentB = 0;
  function est(el) {
    try {
      var r = el.getBoundingClientRect();
      var area = Math.max(0, (r.width || 0) * (r.height || 0));
      var tag = (el.tagName || "").toLowerCase();
      var base = (tag === "iframe" || tag === "ins" || tag === "img" ||
                  tag === "embed" || tag === "object") ? 950000 : 140000;
      return Math.min(area * 4, 6000000) + base;
    } catch (e) { return 140000; }
  }
  function words(el) {
    try { return (el.innerText || "").trim().split(/\s+/).length; } catch (e) { return 0; }
  }
  function hide(el) {
    if (!el || el.__fafarinAd) return;
    if (words(el) > 40) return;
    try {
      el.__fafarinAd = true;
      el.style.setProperty("display", "none", "important");
      n++; bytes += est(el);
    } catch (e) {}
  }
  function sweep(root) {
    try {
      var list = (root || document).querySelectorAll(SEL);
      for (var i = 0; i < list.length; i++) hide(list[i]);
    } catch (e) {}
  }
  function send() {
    var dn = n - sentN, db = bytes - sentB;
    if (dn <= 0 && db <= 0) return;
    sentN = n; sentB = bytes;
    try {
      window.cefQuery({
        request: JSON.stringify({
          id: -(Date.now()), method: "blocker.report",
          params: { n: dn, bytes: db, host: location.host || "" }
        }),
        onSuccess: function () {}, onFailure: function () {}
      });
    } catch (e) {}
  }
  sweep(document);
  var mo = null;
  try {
    mo = new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var added = muts[i].addedNodes || [];
        for (var j = 0; j < added.length; j++) {
          var nd = added[j];
          if (nd.nodeType !== 1) continue;
          try {
            if (nd.matches && nd.matches(SEL)) hide(nd);
            else if (nd.querySelectorAll) sweep(nd);
          } catch (e2) {}
        }
      }
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}
  setTimeout(send, 2500);
  setTimeout(function () { send(); try { if (mo) mo.disconnect(); } catch (e) {} }, 8000);
  window.addEventListener("pagehide", send);
})();
"#;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn raw_strings_are_closed() {
        // E0748 再発防止: 各スクリプトが期待どおりの内容を含むこと
        assert!(SHIM_CORE.contains("window.cefQuery"));
        assert!(SHELL_SHIM.contains("fafarinNative"));
        assert!(CONTENT_SCRIPT.contains("__fafarinGrab"));
    }

    #[test]
    fn content_script_captures_context_menu() {
        assert!(CONTENT_SCRIPT.contains("contextmenu"));
        assert!(CONTENT_SCRIPT.contains("\"ctx\""));
        assert!(CONTENT_SCRIPT.contains("preventDefault"));
    }

    #[test]
    fn content_script_embeds_in_page_hud() {
        // ページ内 HUD（Liquid Glass）がコンパイル時に埋め込まれていること
        assert!(CONTENT_SCRIPT.contains("fafarin-hud-host"));
        assert!(CONTENT_SCRIPT.contains("hud.state"));
        assert!(CONTENT_SCRIPT.contains("translatePage"));
        // IIFE が閉じている（末尾がパート 6 のクロージャ）
        assert!(CONTENT_SCRIPT.trim_end().ends_with("})();"));
        // iframe 内では発火しない（トップフレーム限定）
        assert!(CONTENT_SCRIPT.contains("window.top"));
    }

    #[test]
    fn ad_block_script_shape() {
        // 広告ブロックスクリプトの契約: レポート RPC / 差分送信 / IIFE 閉鎖
        assert!(AD_BLOCK_JS.contains("blocker.report"));
        assert!(AD_BLOCK_JS.contains("__fafarinAdBlock"));
        assert!(AD_BLOCK_JS.trim_end().ends_with("})();"));
        assert!(AD_BLOCK_JS.contains("googlesyndication"));
    }

    #[test]
    fn content_script_sets_native_flag_top_frame_only() {
        assert!(CONTENT_SCRIPT.contains("window.fafarinNative = true"));
        assert!(CONTENT_SCRIPT.contains("window.top === window"));
    }
}
