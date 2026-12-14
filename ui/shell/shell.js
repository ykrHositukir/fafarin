/*
 * shell.js — シェル配線コア（メニュー / エンジン切替 / テーマ切替 / URL バー）
 * タブ・ナビ・ステータスバーは tabs.js、HUD ドラッグは hud.js、テーマ適用は theme.js
 */

(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);
  const view = $("#view");
  const PROD = location.protocol === "fafarin:";
  window.FAFARIN_DEV = !PROD;

  // 開発環境（file:// / http）では相対パスでスタートページを読む
  // （?r= は開発時のブラウザキャッシュ回避。本番 fafarin:// では不使用）
  window.DEV_BUST = () => `?r=${Date.now().toString(36)}`;
  if (!PROD) view.src = `../start/index.html${window.DEV_BUST()}`;

  // ---- トースト通知（全操作のフィードバック） ----
  let toastEl = null;
  window.toast = function (text) {
    if (toastEl) toastEl.remove();
    toastEl = document.createElement("div");
    toastEl.className = "toast glass-strong";
    toastEl.textContent = text;
    document.body.appendChild(toastEl);
    window.Motion.small(toastEl, [
      { opacity: 0, transform: "translate(-50%, 12px)" },
      { opacity: 1, transform: "translate(-50%, 0)" }
    ]);
    setTimeout(() => {
      if (!toastEl) return;
      window.Motion.small(toastEl, [{ opacity: 1 }, { opacity: 0 }]).onfinish =
        () => toastEl?.remove();
    }, 2200);
  };

  // ---- メニュー共通（位置はトリガーボタンに追従） ----
  window.toggleMenu = function (menu, trigger) {
    const wasHidden = menu.hidden;
    document.querySelectorAll(".menu").forEach((m) => (m.hidden = true));
    if (!wasHidden) return;
    const win = $("#window").getBoundingClientRect();
    const r = trigger.getBoundingClientRect();
    menu.style.left = `${Math.min(r.left - win.left, win.width - 240)}px`;
    menu.style.top = `${r.bottom - win.top + 6}px`;
    menu.hidden = false;
    window.Motion.small(menu, [
      { opacity: 0, transform: "translateY(-6px) scale(0.97)" },
      { opacity: 1, transform: "translateY(0) scale(1)" }
    ]);
  };
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".menu") && !e.target.closest("#engine-toggle") &&
        !e.target.closest("#btn-themes")) {
      document.querySelectorAll(".menu").forEach((m) => (m.hidden = true));
    }
  });

  // ---- 検索エンジン切替メニュー（虫眼鏡アイコン、既定 Google） ----
  const ENGINE_LABEL = { google: "Google", bing: "Bing", duckduckgo: "DuckDuckGo",
    brave: "Brave Search", wikipedia: "Wikipedia", youtube: "YouTube",
    amazon: "Amazon", ai: "AI 検索" };
  const engineMenu = $("#engine-menu");
  const urlInput = $("#url-input");

  async function initEngines() {
    const engines = await window.fafarin.invoke("search.listEngines");
    const current = await window.fafarin.invoke("search.defaultEngine");
    engineMenu.innerHTML = "";
    for (const id of engines) {
      const b = document.createElement("button");
      b.innerHTML = `<span>${ENGINE_LABEL[id] || id}</span><span class="sel">${id === current ? "✓" : ""}</span>`;
      b.addEventListener("click", async () => {
        await window.fafarin.invoke("search.setDefault", { engine: id });
        initEngines();
        urlInput.placeholder = `${ENGINE_LABEL[id] || id} で検索、または URL を入力`;
        window.toast(`検索エンジン: ${ENGINE_LABEL[id] || id}`);
      });
      engineMenu.appendChild(b);
    }
  }
  $("#engine-toggle").addEventListener("click", () =>
    window.toggleMenu(engineMenu, $("#engine-toggle")));

  // ---- テーマ切替メニュー（Safari 26 / Vivaldi / オリジナル） ----
  const themeMenu = $("#theme-menu");
  function buildThemeMenu() {
    const cur = window.FafarinTheme.current();
    themeMenu.innerHTML = "";
    for (const id of window.FafarinTheme.names) {
      const b = document.createElement("button");
      b.innerHTML = `<span>${window.FafarinTheme.display[id]}</span><span class="sel">${id === cur ? "✓" : ""}</span>`;
      b.addEventListener("click", async () => {
        themeMenu.hidden = true;
        try {
          await window.FafarinTheme.load(id);
          try { await view.contentWindow.FafarinTheme?.load(id); } catch (e) {}
          window.toast(`テーマ: ${window.FafarinTheme.display[id]}`);
        } catch (e) {
          window.toast("テーマの読み込みに失敗しました");
        }
      });
      themeMenu.appendChild(b);
    }
  }
  $("#btn-themes").addEventListener("click", () => {
    buildThemeMenu();
    window.toggleMenu(themeMenu, $("#btn-themes"));
  });

  // ---- ストアボタン ----
  window.openStore = function () {
    view.src = PROD ? "fafarin://extensions/store.html" : "../extensions/store.html";
    window.toast("Fafarin ストア");
  };

  // ---- URL バー: Enter で遷移（判定は Rust 側 classify_input と同一規則） ----
  urlInput.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const input = urlInput.value.trim();
    if (!input) return;
    window.fafarin.invoke("tabs.navigate", { input });
    if (!PROD) window.toast(`「${input}」→ M3 で実際のページ表示に接続`);
  });

  // ---- 起動 ----
  window.FafarinTheme.init().then(buildThemeMenu);
  initEngines();
})();
