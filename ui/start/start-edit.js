/*
 * start-edit.js — 編集モード / ウィジェット追加 / 付箋（設計書 第8章）
 */

(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);

  const editBar = $("#edit-bar");
  $("#edit-toggle").addEventListener("click", () => {
    document.body.classList.toggle("editing");
    const on = document.body.classList.contains("editing");
    editBar.hidden = !on;
    if (on) window.Motion?.medium(editBar, [
      { opacity: 0, transform: "translate(-50%, 16px)" },
      { opacity: 1, transform: "translate(-50%, 0)" }
    ]);
  });
  $("#edit-done").addEventListener("click", () => {
    document.body.classList.remove("editing");
    editBar.hidden = true;
    window.fafarin?.invoke?.("start.saveLayout", { dom: true });
  });

  // ---- ウィジェット生成（編集バーからの追加で画面へ実追加） ----
  function makeWidget(kind) {
    const el = document.createElement("div");
    el.dataset.widget = kind;
    if (kind === "clock") {
      el.className = "clock glass";
      el.innerHTML = `<div class="clock-time">00:00</div><div class="clock-date"></div>`;
      window.tickClock?.();
    } else if (kind === "weather") {
      el.className = "weather glass";
      el.innerHTML = `<div class="weather-temp">--°</div><div class="weather-desc">取得中…</div>`;
      window.fafarin?.invoke?.("weather.current").then((w) => {
        if (w) el.innerHTML = `<div class="weather-temp">${Math.round(w.temp)}°</div>
          <div class="weather-desc">${w.city}・${w.description}</div>`;
      }).catch(() => {});
    } else if (kind === "dial") {
      el.className = "dial glass";
      el.innerHTML = `<div class="dial-title">スタートダイヤル</div>
        <div class="dial-grid"><button class="dial-item" data-url="https://www.google.com">G</button>
        <button class="dial-item dial-add">＋</button></div>`;
      el.querySelectorAll(".dial-item").forEach(window.bindDial);
    } else if (kind === "sticky") {
      el.className = "sticky glass";
      el.contentEditable = "true";
      el.textContent = "新しい付箋";
    } else if (kind === "hud") {
      // HUD はシェル側の要素。親ドキュメントへ表示指示を出す
      try {
        const hud = window.parent.document.querySelector("#hud");
        hud.style.display = "block";
        window.parent.Motion?.medium(hud, [{ opacity: 0 }, { opacity: 1 }]);
      } catch (e) {}
      return null;
    }
    return el;
  }

  editBar?.addEventListener("click", (e) => {
    const kind = e.target?.dataset?.add;
    if (!kind) return;
    window.fafarin?.invoke?.("start.addWidget", { kind });
    const el = makeWidget(kind);
    if (!el) return;
    $("#panel-home").appendChild(el);
    window.Motion?.medium(el, [
      { opacity: 0, transform: "scale(0.85)" },
      { opacity: 1, transform: "scale(1)" }
    ]);
  });

  // ---- 付箋追加（メモタブ） ----
  $("#sticky-add")?.addEventListener("click", () => {
    const note = makeWidget("sticky");
    $("#panel-memo").insertBefore(note, $("#sticky-add"));
    window.Motion?.medium(note, [{ opacity: 0, transform: "scale(0.85)" }, { opacity: 1, transform: "scale(1)" }]);
    note.focus();
  });
})();
