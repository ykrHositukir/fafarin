/* shell.js — テーマ切替 / メニュー / トースト / 共通配線
   テーマは ?ui=vivaldi|safari|original（既定 vivaldi）。iframe のスタートページにも同期。 */

(function () {
  "use strict";

  const html = document.documentElement;
  const params = new URLSearchParams(location.search);
  const THEMES = ["vivaldi", "safari", "original"];

  let theme = params.get("ui");
  if (!THEMES.includes(theme)) theme = "vivaldi"; // 既定: Vivaldi 配置・サイドタブ

  function applyTheme(next) {
    theme = next;
    html.dataset.ui = next;
    document.title = "Fafarin";
    const view = document.querySelector("#view");
    if (view) view.src = `../start/index.html?ui=${next}${window.DEV_BUST()}`;
    try { localStorage.setItem("fafarin.theme", next); } catch (e) {}
    window.dispatchEvent(new CustomEvent("fafarin:theme", { detail: next }));
  }

  // 開発用キャッシュ回避（初期同期より先に定義する）
  window.DEV_BUST = () => location.protocol === "fafarin:" ? "" : `&r=${Date.now().toString(36)}`;

  if (params.get("ui")) {
    html.dataset.ui = theme;
  } else {
    try { theme = localStorage.getItem("fafarin.theme") || theme; } catch (e) {}
    html.dataset.ui = theme;
  }

  // 初期表示: iframe のスタートページをテーマに同期
  const bootView = document.querySelector("#view");
  if (bootView && !bootView.dataset.booted) {
    bootView.dataset.booted = "1";
    bootView.src = `../start/index.html?ui=${theme}${window.DEV_BUST()}`;
  }

  // ---- トースト ----
  const toastEl = document.querySelector("#toast");
  let toastTimer = null;
  window.toast = (msg) => {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    window.Motion?.small(toastEl, [
      { opacity: 0, transform: "translate(-50%, 8px)" },
      { opacity: 1, transform: "translate(-50%, 0)" }
    ]);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 1800);
  };

  // ---- ストアを開く ----
  window.openStore = () => {
    const view = document.querySelector("#view");
    const dev = `../extensions/store.html${window.DEV_BUST().replace("&", "?")}`;
    view.src = location.protocol === "fafarin:" ? "fafarin://extensions/store.html" : dev;
    window.toast("Fafarin ストア");
  };

  // ---- テーマ切替メニュー ----
  const themeMenu = document.querySelector("#theme-menu");
  const themeNames = { vivaldi: "Vivaldi 風", safari: "Safari 26 風", original: "Fafarin オリジナル" };
  function buildMenu(menu, items, onPick) {
    menu.innerHTML = "";
    items.forEach((it) => {
      const b = document.createElement("button");
      b.type = "button";
      b.innerHTML = `<span class="mi-ico">${it.ico}</span>${it.label}`;
      b.setAttribute("aria-checked", it.on ? "true" : "false");
      b.addEventListener("click", () => { onPick(it); menu.hidden = true; });
      menu.appendChild(b);
    });
  }
  function openMenu(menu, anchor) {
    const r = anchor.getBoundingClientRect();
    menu.style.top = `${r.bottom + 6}px`;
    menu.style.left = `${Math.min(r.left, window.innerWidth - 200)}px`;
    menu.hidden = false;
    window.Motion?.small(menu, [
      { opacity: 0, transform: "translateY(-6px)" },
      { opacity: 1, transform: "translateY(0)" }
    ]);
  }
  document.querySelector("#btn-themes").addEventListener("click", (e) => {
    buildMenu(themeMenu, THEMES.map((t) => ({
      ico: t === theme ? "✓" : "·", label: themeNames[t], key: t,
    })), (it) => { applyTheme(it.key); window.toast(`${themeNames[it.key]} テーマ`); });
    openMenu(themeMenu, e.currentTarget);
  });
  document.querySelector("#btn-menu").addEventListener("click", (e) => {
    buildMenu(themeMenu, [
      { ico: "◫", label: "新しいタブ", key: "__newtab" },
      { ico: "⤓", label: "ダウンロードパネル", key: "__dl" },
      { ico: "✎", label: "テーマ切替…", key: "__theme" },
    ], (it) => {
      if (it.key === "__newtab") document.querySelector("#tab-new").click();
      if (it.key === "__dl") document.querySelector('[data-sbv="downloads"]').click();
      if (it.key === "__theme") document.querySelector("#btn-themes").click();
    });
    openMenu(themeMenu, e.currentTarget);
  });

  // ---- 検索エンジン切替 ----
  const engineMenu = document.querySelector("#engine-menu");
  const engines = [
    ["Google", "G", "#4a72f5"], ["Bing", "B", "#0d8484"], ["DuckDuckGo", "D", "#de5833"],
    ["Brave", "Br", "#fb542b"], ["Wikipedia", "W", "#3aa76d"], ["YouTube", "▶", "#e33"],
    ["Amazon", "A", "#ff9900"], ["AI 検索", "✦", "#7b5aff"],
  ];
  let engine = "Google";
  document.querySelector("#engine-toggle").addEventListener("click", (e) => {
    buildMenu(engineMenu, engines.map(([name, ico, color]) => ({
      ico: `<span class="fav" style="background:${color}">${ico}</span>`,
      label: name,
    })), (it) => { engine = it.label; window.toast(`検索エンジン: ${engine}`); });
    openMenu(engineMenu, e.currentTarget);
  });

  // ---- アドレス入力（Enter で iframe を遷移） ----
  const urlInput = document.querySelector("#url-input");
  urlInput.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const q = urlInput.value.trim();
    if (!q) return;
    const isUrl = /^https?:\/\//.test(q) || /^[\w-]+(\.[\w-]+)+/.test(q);
    const target = isUrl ? (q.includes("://") ? q : `https://${q}`)
      : `https://www.google.com/search?q=${encodeURIComponent(q)}`;
    const view = document.querySelector("#view");
    try { view.src = target; } catch (err) {}
    document.querySelector("#sb-link").textContent = target;
    window.fafarin?.invoke?.("tabs.navigate", { input: q });
  });

  // ---- 外クリックでメニューを閉じる ----
  document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest(".menu") && !e.target.closest("#engine-toggle") &&
        !e.target.closest("#btn-themes") && !e.target.closest("#btn-menu")) {
      themeMenu.hidden = true;
      engineMenu.hidden = true;
    }
  });

  // ---- ブロック統計 ----
  window.fafarin?.invoke?.("blocker.stats").then((s) => {
    if (s) document.querySelector("#sb-blocked").textContent = `ブロック ${s.blocked}`;
  }).catch(() => {});
})();
