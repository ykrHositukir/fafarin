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
          const p = pending.get(req.id);
          pending.delete(req.id);
          if (!p) return;
          /* Rust 側 (deliver) は JSON を文字列ではなくオブジェクトリテラル
             として評価して渡してくることがある。オブジェクトに対して
             JSON.parse() すると SyntaxError になり、応答が永遠に resolve
             せずタブが描画されないバグの原因だったため、両形式を受け付ける。 */
          let res = null;
          try { res = typeof raw === "string" ? JSON.parse(raw) : raw; }
          catch (e) { p.reject(new Error("不正な RPC 応答: " + e)); return; }
          if (!res || typeof res !== "object") {
            p.reject(new Error("不正な RPC 応答ペイロード"));
            return;
          }
          if (res.error) p.reject(new Error(res.error.message || "RPC error"));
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
      "theme.list": ["vivaldi", "safari", "original"],
      "tabs.list": [],
      "settings.get": {
        ui_theme: "safari", default_search_engine: "google",
        toolbar: "safari2", scheme: "system", startup: "fafarin",
        start_background: null
      },
      "ext.list": [],
      "blocker.stats": {
        enabled: true, exclusions: [], tabOff: false,
        total: 1337, bytes: 187648000, timeSavedMs: 534800, host: ""
      },
      "weather.current": {
        city: "津市", temp: 14.2,
        description: "晴れ・風 2.5 m/s",
        pop: 16, humidity: 65,
        sunrise: "07:04", sunset: "16:49"
      }
    };
    return stubs[method] ?? null;
  }

  window.fafarin = { invoke };
})();
