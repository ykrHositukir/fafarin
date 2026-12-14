/* safari.js — Safari 26 shell 制御（サイドタブ / ピル / オーバービュー / ウィンドウ制御） */

(function () {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const view = $("#view");
  const START = "../start/index.html?ui=safari";

  const Tabs = TabsCore.mount({
    list: $("#tabs"),
    iframe: view,
    urlInput: $("#url-input"),
    startSrc: START,
    onCount: (n) => { $("#tab-count").textContent = n + " 個のタブ"; }
  });

  /* ── アドレスピル ── */
  const input = $("#url-input");
  $("#addr").addEventListener("submit", (e) => {
    e.preventDefault();
    if (Tabs.navigate(input.value)) input.blur();
    else input.focus();
  });
  input.addEventListener("focus", () => input.select());

  /* ── ナビゲーション ── */
  $("#btn-back").addEventListener("click", () => Tabs.back());
  $("#btn-fwd").addEventListener("click", () => Tabs.fwd());
  $("#btn-reload").addEventListener("click", () => Tabs.reload());
  $("#btn-newtab").addEventListener("click", () => Tabs.create());
  $("#tab-new").addEventListener("click", () => Tabs.create());

  /* ── サイドバー（既定 ON = サイドタブ） ── */
  const side = $("#side");
  const btnSide = $("#btn-side");
  btnSide.addEventListener("click", () => {
    side.hidden = !side.hidden;
    btnSide.classList.toggle("on", !side.hidden);
  });

  /* iCloud 行 */
  $("#icloud-row").addEventListener("click", () => {
    TabsCore.toast("iCloud タブは iPhone と同期すると表示されます");
  });

  /* ── タブオーバービュー ── */
  const ov = $("#overview");
  function renderOverview() {
    ov.innerHTML = "";
    Tabs.all().forEach((t) => {
      const card = document.createElement("button");
      card.className = "ov-card";
      const shot = document.createElement("span");
      shot.className = "ov-shot";
      shot.textContent = (t.title || "・").charAt(0);
      const name = document.createElement("span");
      name.className = "ov-name";
      name.textContent = t.title;
      card.append(shot, name);
      card.addEventListener("click", () => { ov.hidden = true; Tabs.activate(t); });
      ov.appendChild(card);
    });
  }
  $("#btn-overview").addEventListener("click", () => {
    renderOverview();
    ov.hidden = !ov.hidden;
  });
  ov.addEventListener("click", (e) => { if (e.target === ov) ov.hidden = true; });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") ov.hidden = true; });

  /* ── ウィンドウ制御 → Rust ── */
  const rpc = (m) => { if (window.fafarin) window.fafarin.invoke(m, {}).catch(() => {}); };
  $("#win-close").addEventListener("click", () => rpc("window.close"));
  $("#win-min").addEventListener("click", () => rpc("window.minimize"));
  $("#win-zoom").addEventListener("click", () => rpc("window.toggleMaximize"));

  /* ── 共有 ── */
  $("#btn-share").addEventListener("click", () => TabsCore.toast("共有メニューは準備中です"));
})();
