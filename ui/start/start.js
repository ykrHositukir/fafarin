/*
 * start.js — スタートページ配線（設計書 第8章）
 * タブ切替 / 時計 / 編集モード / 付箋追加 / ダイヤル追加
 */

(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  // ---- 4 タブ切替 ----
  $$(".start-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      $$(".start-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      $$(".panel").forEach((p) => p.classList.remove("active"));
      document.querySelector(`#panel-${tab.dataset.panel}`).classList.add("active");
    });
  });

  // ---- 時計（1 秒間隔で更新） ----
  function tickClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    document.querySelector("#clock-time").textContent = `${hh}:${mm}`;
    document.querySelector("#clock-date").textContent =
      now.toLocaleDateString("ja-JP", {
        year: "numeric", month: "long", day: "numeric", weekday: "long"
      });
  }
  tickClock();
  setInterval(tickClock, 1000);

  // ---- 天気（bridge 経由で取得、未接続時は表示のみ） ----
  window.fafarin?.invoke?.("weather.current").then((w) => {
    if (!w) return;
    document.querySelector(".weather-temp").textContent = `${Math.round(w.temp)}°`;
    document.querySelector(".weather-desc").textContent = w.description;
  }).catch(() => {});

  // ---- スタートダイヤル: 遷移 + 追加 ----
  $$(".dial-item").forEach((item) => {
    item.addEventListener("click", () => {
      if (!item.dataset.url) return;
      window.fafarin?.invoke?.("tabs.navigate", { input: item.dataset.url });
    });
  });
  document.querySelector("#dial-add")?.addEventListener("click", async () => {
    const url = prompt("追加するサイトの URL:");
    if (!url) return;
    await window.fafarin?.invoke?.("dial.add", { url });
    const item = document.createElement("button");
    item.className = "dial-item";
    item.dataset.url = url;
    item.textContent = url.replace(/^https?:\/\//, "")[0]?.toUpperCase() ?? "?";
    document.querySelector("#dial-grid").insertBefore(
      item, document.querySelector("#dial-add")
    );
    item.addEventListener("click", () =>
      window.fafarin?.invoke?.("tabs.navigate", { input: url })
    );
  });

  // ---- 編集モード（ペンアイコン。ウィジェット追加バーを表示） ----
  const editBar = document.querySelector("#edit-bar");
  document.querySelector("#edit-toggle").addEventListener("click", () => {
    document.body.classList.toggle("editing");
    editBar.hidden = !document.body.classList.contains("editing");
  });
  document.querySelector("#edit-done").addEventListener("click", () => {
    document.body.classList.remove("editing");
    editBar.hidden = true;
    // レイアウトを保存（再起動後も復元: 第8章）
    window.fafarin?.invoke?.("start.saveLayout", { dom: true });
  });

  // ---- 編集バーからウィジェット追加 ----
  editBar?.addEventListener("click", (e) => {
    const kind = e.target?.dataset?.add;
    if (!kind) return;
    window.fafarin?.invoke?.("start.addWidget", { kind });
  });

  // ---- 付箋追加（メモタブ） ----
  document.querySelector("#sticky-add")?.addEventListener("click", () => {
    const memoPanel = document.querySelector("#panel-memo");
    const note = document.createElement("div");
    note.className = "sticky glass";
    note.contentEditable = "true";
    note.dataset.widget = "sticky";
    note.textContent = "新しい付箋";
    memoPanel.insertBefore(
      note,
      document.querySelector("#sticky-add")
    );
  });
})();
