/*
 * shell.js — シェル配線（エンジン切替 / URL バー / タブ / ナビゲーション）
 * HUD ドラッグは hud.js
 */

(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);

  // ---- 検索エンジン切替メニュー（虫眼鏡アイコン、既定 Google） ----
  const engineMenu = $("#engine-menu");
  const engineToggle = $("#engine-toggle");
  const urlInput = $("#url-input");

  async function initEngines() {
    const engines = await window.fafarin.invoke("search.listEngines");
    const current = await window.fafarin.invoke("search.defaultEngine");
    engineMenu.innerHTML = "";
    for (const id of engines) {
      const b = document.createElement("button");
      b.textContent = id;
      b.dataset.engine = id;
      if (id === current) b.classList.add("selected");
      b.addEventListener("click", async () => {
        await window.fafarin.invoke("search.setDefault", { engine: id });
        engineMenu.querySelectorAll("button").forEach((x) =>
          x.classList.toggle("selected", x.dataset.engine === id)
        );
        hideMenu();
        urlInput.placeholder = `${id} で検索、または URL を入力`;
      });
      engineMenu.appendChild(b);
    }
  }

  function showMenu() {
    engineMenu.hidden = false;
    window.Motion.small(engineMenu, [
      { opacity: 0, transform: "translateY(-6px) scale(0.97)" },
      { opacity: 1, transform: "translateY(0) scale(1)" }
    ]);
  }
  function hideMenu() {
    engineMenu.hidden = true;
  }

  engineToggle.addEventListener("click", () =>
    engineMenu.hidden ? showMenu() : hideMenu()
  );
  document.addEventListener("click", (e) => {
    if (!engineMenu.hidden && !engineMenu.contains(e.target) && e.target !== engineToggle) {
      hideMenu();
    }
  });

  // ---- URL バー: Enter で遷移（Rust 側 classify_input と同じ規則で Rust が判定） ----
  urlInput.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const input = urlInput.value.trim();
    if (!input) return;
    window.fafarin.invoke("tabs.navigate", { input });
  });

  // ---- タブ切替 ----
  const tabs = document.querySelectorAll(".tab");
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      tabs.forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      window.Motion.medium(tab, [
        { transform: "scale(0.97)" },
        { transform: "scale(1)" }
      ]);
    });
  });

  $("#tab-new").addEventListener("click", () => window.fafarin.invoke("tabs.new", {}));

  // ---- 戻る / 進む / 再読み込み ----
  $("#btn-back").addEventListener("click", () => window.fafarin.invoke("nav.back"));
  $("#btn-forward").addEventListener("click", () => window.fafarin.invoke("nav.forward"));
  $("#btn-reload").addEventListener("click", () => window.fafarin.invoke("nav.reload"));

  initEngines();
})();
