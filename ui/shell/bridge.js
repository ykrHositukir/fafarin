/*
 * bridge.js — Rust ⇄ UI の JSON-RPC ブリッジ（設計書 第2章）
 *
 * CEF の CefMessageRouterBrowserSide と対になるフロント側ラッパ。
 *   const engines = await fafarin.invoke("search.listEngines");
 *
 * CEF 未接続時はスタブが応答し、UI 単体開発が可能。
 */

(function () {
  "use strict";

  let nextId = 1;
  const pending = new Map();

  function invoke(method, params = {}) {
    const req = { id: nextId++, method, params };
    return new Promise((resolve, reject) => {
      if (typeof window.cefQuery !== "function") {
        resolve(stubResponse(method));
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
      "tabs.list": [],
      "blocker.stats": { blocked: 1337, trackers: 89, domains: 42 },
      "weather.current": { temp: 18.4, description: "晴れ・風 3 m/s", city: "Tokyo" },
      "extensions.installed": ["ad-blocker", "yt-auto-skip"]
    };
    return stubs[method] ?? null;
  }

  window.fafarin = { invoke };
})();
