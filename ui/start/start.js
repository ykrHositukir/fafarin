/*
 * start.js — スタートページ配線（設計書 第8章）
 * タブ切替 / 時計 / 天気 / ダイヤル（編集モードは start-edit.js）
 */

(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);
  const DEV = location.protocol !== "fafarin:";

  // ---- テーマ適用（shell と同じテーマを共有） ----
  window.FafarinTheme?.init();

  // ---- 4 タブ切替（Fafarin拡張機能タブは初回表示時にストアを読み込む） ----
  let storeLoaded = false;
  $$(".start-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      $$(".start-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      $$(".panel").forEach((p) => p.classList.remove("active"));
      const panel = document.querySelector(`#panel-${tab.dataset.panel}`);
      panel.classList.add("active");
      window.Motion?.small(panel, [
        { opacity: 0, transform: "translateY(8px)" },
        { opacity: 1, transform: "translateY(0)" }
      ]);
      if (tab.dataset.panel === "fafarin-ext" && !storeLoaded) {
        const frame = $("#store-view");
        const dev = frame.dataset.src.replace("fafarin://extensions/", "../extensions/");
        frame.src = DEV ? dev + `?r=${Date.now().toString(36)}` : frame.dataset.src;
        storeLoaded = true;
      }
    });
  });

  // ---- 時計（1 秒間隔で全時計を更新） ----
  function tickClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    $$(".clock-time").forEach((el) => (el.textContent = `${hh}:${mm}`));
    const date = now.toLocaleDateString("ja-JP", {
      year: "numeric", month: "long", day: "numeric", weekday: "long"
    });
    $$(".clock-date").forEach((el) => (el.textContent = date));
  }
  tickClock();
  setInterval(tickClock, 1000);
  window.tickClock = tickClock; // start-edit.js からも利用

  // ---- 天気（bridge 経由、未接続時はスタブ） ----
  window.fafarin?.invoke?.("weather.current").then((w) => {
    if (!w) return;
    $$(".weather-temp").forEach((el) => (el.textContent = `${Math.round(w.temp)}°`));
    $$(".weather-desc").forEach((el) => (el.textContent = `${w.city}・${w.description}`));
  }).catch(() => {});

  // ---- スタートダイヤル: 遷移 + 追加 ----
  function bindDial(item) {
    item.addEventListener("click", () => {
      if (!item.dataset.url) return;
      window.fafarin?.invoke?.("tabs.navigate", { input: item.dataset.url });
    });
  }
  window.bindDial = bindDial; // start-edit.js からも利用
  $$(".dial-item").forEach(bindDial);
  $("#dial-add")?.addEventListener("click", async () => {
    const url = prompt("追加するサイトの URL:");
    if (!url) return;
    await window.fafarin?.invoke?.("dial.add", { url });
    const item = document.createElement("button");
    item.className = "dial-item";
    item.dataset.url = url;
    item.textContent = url.replace(/^https?:\/\//, "")[0]?.toUpperCase() ?? "?";
    $("#dial-grid").insertBefore(item, $("#dial-add"));
    bindDial(item);
    window.Motion?.medium(item, [{ opacity: 0, transform: "scale(0.8)" }, { opacity: 1, transform: "scale(1)" }]);
  });
})();
