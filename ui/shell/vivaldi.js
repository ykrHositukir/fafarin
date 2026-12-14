/* vivaldi.js — Vivaldi シェルの挙動
   タブ（左端バー） / パネル / Fafarin メニュー / ステータスバー */

(function () {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const UI = window.FafarinUI;
  const view = $("#view");
  const html = document.documentElement;
  const params = new URLSearchParams(location.search);
  const ui = params.get("ui") === "original" ? "original" : "vivaldi";
  html.dataset.ui = ui;
  const isDev = !location.protocol.startsWith("fafarin");
  const bust = () => (isDev ? "&r=" + Date.now().toString(36) : "");
  const START = "../start/index.html?ui=" + ui;

  if (isDev) view.src = view.getAttribute("src") + bust();

  function showStart() {
    view.src = START + bust();
    $("#sb-link").textContent = "";
    $("#url-input").value = "";
  }

  function showHost(url) {
    try { $("#url-input").value = new URL(url).hostname; }
    catch (e) { $("#url-input").value = url; }
  }

  // ---- タブ ----
  const TABS = [
    { id: 1, title: "スタートページ", mark: "F", color: "#7b5aff", active: true },
    { id: 2, title: "Rails のデバッグ入門 - Qiita", mark: "Q", color: "#55c500", url: "https://qiita.com" },
    { id: 3, title: "fafarin/ui · GitHub", mark: "G", color: "#2f2f34", url: "https://github.com" },
    { id: 4, title: "Lo-Fi Beats - YouTube", mark: "▶", color: "#ff0033", url: "https://youtube.com" },
  ];
  const tabs = UI.makeTabs("#tabs", TABS);
  const closed = [];

  UI.wireTabs(tabs, {
    onActivate(row) {
      const t = TABS.find((x) => String(x.id) === row.dataset.tab);
      if (t && t.url) {
        view.src = t.url;
        $("#sb-link").textContent = t.url;
        showHost(t.url);
      } else showStart();
    },
    onClose(row) {
      closed.unshift({
        title: tabs.title(row),
        mark: row.querySelector(".fav").textContent,
        color: row.querySelector(".fav").style.background,
      });
      window.fafarin?.invoke?.("tabs.close", { tab: row.dataset.tab }).catch(() => {});
    },
  });

  function newTab() {
    const row = tabs.add({ title: "新しいタブ", mark: "F", color: "#7b5aff" });
    tabs.activate(row);
    showStart();
    window.fafarin?.invoke?.("tabs.new", {}).catch(() => {});
  }
  $("#tab-new").addEventListener("click", newTab);

  // ---- ナビゲーション / アドレス ----
  UI.nav("btn-back", "back");
  UI.nav("btn-fwd", "fwd");
  UI.nav("btn-reload", "reload");
  UI.wireAddress("#url-input", (url) => {
    $("#sb-link").textContent = url;
    showHost(url);
  });

  // ---- パネル ----
  const panel = $("#panel");
  const pTitle = $("#panel-title");
  const pBody = $("#panel-body");
  let curPanel = null;

  function closePanel() {
    panel.hidden = true;
    curPanel = null;
    document.querySelectorAll(".panelstrip [data-panel]").forEach((b) => b.classList.remove("on"));
  }
  function openPanel(key, body, title) {
    pTitle.textContent = title;
    pBody.className = "panel-body";
    pBody.innerHTML = body;
    panel.hidden = false;
    curPanel = key;
    document.querySelectorAll(".panelstrip [data-panel]").forEach(
      (b) => b.classList.toggle("on", b.dataset.panel === key));
    window.Motion?.small(panel, [
      { opacity: .4, transform: "translateX(-6px)" },
      { opacity: 1, transform: "translateX(0)" },
    ]);
  }

  document.querySelectorAll(".panelstrip [data-panel]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.panel;
      if (curPanel === key) return closePanel();
      const def = window.VivaldiPanels[key];
      if (def) openPanel(key, def.html, def.title);
    });
  });
  $("#panel-x").addEventListener("click", closePanel);

  // ---- 閉じたタブ（ゴミ箱） ----
  $("#btn-trash").addEventListener("click", () => {
    if (curPanel === "__trash") return closePanel();
    const list = closed.length
      ? closed.map((c, i) =>
          `<button class="p-item" data-i="${i}">` +
          `<span class="fav" style="background:${c.color}">${c.mark}</span>` +
          `<span class="p-grow">${c.title}</span></button>`).join("")
      : `<div class="p-empty">閉じたタブはありません</div>`;
    openPanel("__trash", list, "閉じたタブ");
  });
  pBody.addEventListener("click", (e) => {
    const dlBtn = e.target.closest("[data-dl-open], [data-dl-link]");
    if (dlBtn) {
      if (dlBtn.hasAttribute("data-dl-open")) {
        window.fafarin?.invoke?.("downloads.openFolder").catch(() => {});
        window.toast("保存先フォルダを開きます");
      } else {
        window.toast("ダウンロードリンクをコピーしました");
      }
      return;
    }
    const item = e.target.closest("[data-i]");
    if (!item) return;
    const c = closed.splice(Number(item.dataset.i), 1)[0];
    const row = tabs.add(c);
    tabs.activate(row);
    showStart();
    closePanel();
  });

  // ---- Web パネル追加 ----
  $("#btn-webpanel").addEventListener("click", () => {
    if (curPanel === "__wpadd") return closePanel();
    openPanel("__wpadd",
      `<form class="wp-form" id="wp-form">` +
      `<input id="wp-url" placeholder="URL を追加" spellcheck="false">` +
      `<button type="submit">追加</button></form>`,
      "Web パネルを追加");
    $("#wp-url").focus();
    $("#wp-form").addEventListener("submit", (e) => {
      e.preventDefault();
      let u = $("#wp-url").value.trim();
      if (!u) return;
      if (!/^https?:\/\//.test(u)) u = "https://" + u;
      const host = (() => { try { return new URL(u).hostname; } catch (err) { return u; } })();
      const b = document.createElement("button");
      b.title = host;
      b.innerHTML = `<span class="fav" style="background:#3b3b45">${host[0].toUpperCase()}</span>`;
      b.addEventListener("click", () => {
        pTitle.textContent = host;
        pBody.className = "panel-body wp-open";
        pBody.innerHTML = `<iframe src="${u}"></iframe>`;
        panel.hidden = false;
        curPanel = "__wp" + host;
        document.querySelectorAll(".panelstrip [data-panel]").forEach((x) => x.classList.remove("on"));
      });
      $("#btn-webpanel").insertAdjacentElement("beforebegin", b);
      closePanel();
      window.toast("Web パネルを追加しました");
    });
  });

  // ---- Fafarin（Vivaldi）メニュー ----
  const menu = $("#vmenu");
  function openStore() {
    view.src = location.protocol === "fafarin:" ? "fafarin://extensions/store.html"
      : "../extensions/store.html" + bust().replace("&", "?");
  }
  function buildMenu() {
    menu.innerHTML = "";
    const items = [
      ["新しいタブ", "Ctrl T", () => newTab()],
      null,
      ["ブックマーク", "Ctrl B", () => $('[data-panel="bookmarks"]').click()],
      ["履歴", "Ctrl H", () => $('[data-panel="history"]').click()],
      ["ダウンロード", "Ctrl J", () => $('[data-panel="downloads"]').click()],
      ["閉じたタブ", "", () => $("#btn-trash").click()],
      null,
      ["拡張機能", "", openStore],
      ["Safari テーマ", "", () => location.replace("safari.html?ui=safari")],
      ["Vivaldi テーマ", "", () => location.replace("vivaldi.html?ui=vivaldi")],
      null,
      ["終了", "Alt F4", () => window.fafarin?.invoke?.("app.quit", {}).catch(() => {})],
    ];
    items.forEach((it) => {
      if (!it) {
        const s = document.createElement("div");
        s.className = "sep";
        menu.appendChild(s);
        return;
      }
      const b = document.createElement("button");
      const ico = document.createElement("span");
      ico.className = "mi-ico";
      const label = document.createElement("span");
      label.textContent = it[0];
      const key = document.createElement("span");
      key.className = "mi-key";
      key.textContent = it[1];
      b.append(ico, label, key);
      b.addEventListener("click", () => { menu.hidden = true; it[2](); });
      menu.appendChild(b);
    });
  }
  $("#btn-menu").addEventListener("click", (e) => {
    if (!menu.hidden) { menu.hidden = true; return; }
    buildMenu();
    const r = e.currentTarget.getBoundingClientRect();
    menu.style.left = r.left + "px";
    menu.style.top = r.bottom + 2 + "px";
    menu.hidden = false;
    window.Motion?.small(menu, [
      { opacity: 0, transform: "translateY(-4px)" },
      { opacity: 1, transform: "translateY(0)" },
    ]);
  });
  document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest("#vmenu") && !e.target.closest("#btn-menu")) menu.hidden = true;
  });

  $("#btn-store").addEventListener("click", openStore);
  $("#btn-profile").addEventListener("click", () => window.toast("プロフィール: 既定"));

  // ---- Windows キャプション ----
  $("#cap-min").addEventListener("click", () => window.fafarin?.invoke?.("window.minimize", {}).catch(() => {}));
  $("#cap-max").addEventListener("click", () => window.fafarin?.invoke?.("window.toggleMaximize", {}).catch(() => {}));
  $("#cap-close").addEventListener("click", () => window.fafarin?.invoke?.("window.close", {}).catch(() => {}));

  // ---- ステータスバー ----
  let zoom = 1;
  const zoomLabel = $("#sb-zoom-label");
  function setZoom(z) {
    zoom = Math.min(1.5, Math.max(0.5, Math.round(z * 10) / 10));
    view.style.zoom = zoom;
    zoomLabel.textContent = Math.round(zoom * 100) + "%";
  }
  $("#sb-zoom-in").addEventListener("click", () => setZoom(zoom + 0.1));
  $("#sb-zoom-out").addEventListener("click", () => setZoom(zoom - 0.1));
  $("#sb-mute").addEventListener("click", () => {
    const b = $("#sb-mute");
    b.classList.toggle("on");
    window.fafarin?.invoke?.("tabs.muteAll", { mute: b.classList.contains("on") }).catch(() => {});
  });
  window.fafarin?.invoke?.("blocker.stats").then((s) => {
    if (s) $("#sb-blocked").textContent = "ブロック " + s.blocked;
  }).catch(() => {});
})();
