/*
 * shell.js — シェル配線（タブ / URL バー / エンジン切替 / HUD ドラッグ）
 */

(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);

  // ---- 検索エンジン切替メニュー（虫眼鏡アイコン） ----
  const engineMenu = $("#engine-menu");
  const engineToggle = $("#engine-toggle");
  const urlInput = $("#url-input");
  let engines = [];
  let currentEngine = "google";

  async function initEngines() {
    engines = await window.fafarin.invoke("search.listEngines");
    currentEngine = await window.fafarin.invoke("search.defaultEngine");
    engineMenu.innerHTML = "";
    for (const id of engines) {
      const b = document.createElement("button");
      b.textContent = id;
      b.dataset.engine = id;
      if (id === currentEngine) b.classList.add("selected");
      b.addEventListener("click", async () => {
        currentEngine = id;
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

  // ---- URL バー: Enter で遷移（bridge 経由。Rust 側が classify する） ----
  urlInput.addEventListener("keydown