/*
 * bridge.js — Rust ⇄ UI の JSON-RPC ブリッジ（設計書 第2章）
 *
 * CEF の CefMessageRouterBrowserSide と対になるフロント側ラッパ。
 *   const engines = await fafarin.invoke("search.listEngines");
 *   await fafarin.invoke("tabs.new", { url: "fafarin://start/index.html" });
 *
 * CEF 未接続（ブラウザで直接プレビュー等）のときはスタブが応答し、
 * UI 単体開発が可能。
 */

(function () {
  "use strict";

  let nextId = 1;
  const pending = new Map();

  function cefQueryAvailable() {
    return typeof window.cefQuery === "function";
  }

  function invoke(method, params = {}) {
    const req = { id: nextId++, method, params };
    return new Promise((resolve, reject) => {
      if (!cefQueryAvailable()) {
        resolve(stubResponse(method, params));
        return;
      }
      pending.set(req.id, { resolve, reject });
      window.cefQuery({
        request: JSON.stringify(req),
        onSuccess: (raw) => {
          const res = JSON.parse(raw);
          const p = pending.get(req.id);
          pending.delete(req.id);
          if (!p) return;
          if (res.error) p.reject(new Error(res.error.message));
          else p.resolve(res.result);
        },
        onFailure: (code, msg) => {
          pending.delete(req.id);
          reject(new Error(`RPC failed (${code}): ${msg}`));
        }
      });
    });
  }

  /** CEF 接続前の開発用スタブ */
  function stubResponse(method) {
    const stubs = {
      "search.listEngines": [
        "google", "bing", "duckduckgo", "brave",
        "wikipedia", "youtube", "amazon", "ai"
      ],
      "search.defaultEngine": "google",
      "theme.list": ["safari26", "vivaldi", "original"],
      "tabs.list": []
    };
    return stubs[method] ?? null;
  }

  window.fafarin = { invoke };
})();
