//! UI へ注入する初期スクリプト。
//!
//! SHIM_CORE : cefQuery シム（bridge.js の JSON-RPC を window.ipc に橋渡し）
//! SHELL_SHIM: SHIM_CORE + ネイティブモードフラグ
//! CONTENT_SCRIPT: SHIM_CORE + タイトル / 実ファビコン抽出（子 Webview 用）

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
"#
);
