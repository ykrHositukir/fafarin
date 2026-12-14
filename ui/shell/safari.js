/* safari.js — Safari 26 シェルの挙動
   縦タブ（サイドバー）が既定。iCloud タブ・タブ概要・共有も Safari 準拠。 */

(function () {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const UI = window.FafarinUI;
  const view = $("#view");
  const addrInput = $("#url-input");
  const addrLock = $("#addr-lock");
  const isDev = !location.protocol.startsWith("fafarin");
  const bust = () => "&r=" + Date.now().toString(36);
  const START = "../start/index.html?ui=safari" + (isDev ? bust() : "");

  if (isDev) view.src = view.getAttribute("src") + bust();

  // ---- タブ（サイドバー・縦タブ） ----
  const TABS = [
    { id: 1, title: "スタートページ", mark: "F", color: "#0a84ff", active: true },
    { id: 2, title: "Rails のデバッグ入門 - Qiita", mark: "Q", color: "#55c500", url: "https://qiita.com" },
    { id: 3, title: "fafarin/ui · GitHub", mark: "G", color: "#2f2f34", url: "https://github.com" },
    { id: 4, title: "Lo-Fi Beats - YouTube", mark: "▶", color: "#ff0033", url: "https://youtube.com" },
  ];
  const tabs = UI.makeTabs("#tabs", TABS);

  function showStart() {
    view.src = START;
    addrInput.value = "スタートページ";
    addrLock.hidden = true;
  }
  function showSite(url) {
    view.src = url;
    try { addrInput.value = new URL(url).hostname; } catch (e) { addrInput.value = url; }
    addrLock.hidden = !/^https:/i.test(url);
  }

  UI.wireTabs(tabs, {
    onActivate(row) {
      const t = TABS.find((x) => String(x.id) === row.dataset.tab);
      if (t && t.url) showSite(t.url); else showStart();
    },
  });

  // iCloud タブ: クリックするとこのデバイスで開く（Safari と同じ挙動）
  const icloud = UI.makeTabs("#tabs-icloud", [
    { title: "Apple", mark: "A", color: "#7d7d85", url: "https://apple.com" },
    { title: "Yahoo! JAPAN - ニュース", mark: "Y", color: "#6001d2", url: "https://www.yahoo.co.jp" },
  ]);
  UI.wireTabs(icloud, {
    onActivate(row) {
      const url = icloud.title(row).includes("Apple")
        ? "https://apple.com" : "https://www.yahoo.co.jp";
      const row2 = tabs.add({
        title: icloud.title(row),
        mark: row.querySelector(".fav").textContent,
        color: "#0a84ff",
      });
      tabs.activate(row2);
      showSite(url);
    },
  });

  // ---- 新しいタブ ----
  function newTab() {
    const row = tabs.add({ title: "新しいタブ", mark: "F", color: "#0a84ff" });
    tabs.activate(row);
    showStart();
    window.fafarin?.invoke?.("tabs.new", {}).catch(() => {});
  }
  $("#btn-newtab").addEventListener("click", newTab);
  $("#tab-new").addEventListener("click", newTab);

  // ---- ナビゲーション / アドレス ----
  UI.nav("btn-back", "back");
  UI.nav("btn-fwd", "fwd");
  UI.nav("btn-reload", "reload");
  UI.wireAddress("#url-input", showSite);

  // ---- サイドバー表示切替 ----
  $("#btn-sidebar").addEventListener("click", () => {
    $("#window").classList.toggle("sb-hidden");
  });

  // ---- 共有（URL をコピー） ----
  $("#btn-share").addEventListener("click", async () => {
    const url = $("#view").src;
    try {
      await navigator.clipboard.writeText(url);
      window.toast("ページのURLをコピーしました");
    } catch (e) { window.toast(url); }
  });

  // ---- トラフィックライト（CEF が処理できない場合は何もしない） ----
  $("#window").addEventListener("click", (e) => {
    const tl = e.target.closest(".tl");
    if (!tl) return;
    const m = tl.classList.contains("tl-close") ? "window.close"
      : tl.classList.contains("tl-min") ? "window.minimize"
      : "window.toggleMaximize";
    window.fafarin?.invoke?.(m, {}).catch(() => {});
  });

  // ---- タブの概要 ----
  const ov = $("#overview");
  function buildOverview() {
    ov.innerHTML = "";
    const cards = document.createElement("div");
    cards.className = "ov-cards";
    tabs.list.querySelectorAll(".tab").forEach((row) => {
      const fav = row.querySelector(".fav");
      const c = document.createElement("button");
      c.type = "button";
      c.className = "ov-card";
      const f = document.createElement("span");
      f.className = "fav";
      f.style.background = fav.style.background;
      f.textContent = fav.textContent;
      const n = document.createElement("span");
      n.className = "ov-name";
      n.textContent = tabs.title(row);
      c.append(f, n);
      c.addEventListener("click", (ev) => {
        ev.stopPropagation();
        tabs.activate(row);
        const t = TABS.find((x) => String(x.id) === row.dataset.tab);
        if (t && t.url) showSite(t.url); else showStart();
        ov.hidden = true;
      });
      cards.appendChild(c);
    });
    ov.appendChild(cards);
  }
  $("#btn-overview").addEventListener("click", () => {
    buildOverview();
    ov.hidden = false;
  });
  ov.addEventListener("click", (e) => { if (e.target === ov) ov.hidden = true; });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !ov.hidden) ov.hidden = true;
  });
})();
