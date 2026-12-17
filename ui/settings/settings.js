/* settings.js — ブラウザ設定（macOS システム設定風）
   settings.get / settings.set RPC で Rust 側 settings.json と同期。
   テーマ変更 → Rust がシェルを再読込。ツールバー / スキーム → シェルへ settings イベント。 */
(function () {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);
  const invoke = (m, p) => window.fafarin.invoke(m, p || {});

  let S = { ui_theme: "safari", toolbar: "safari2", scheme: "system", startup: "fafarin", search_engine: "google", tab_layout: "big", session_restore: "auto", tab_stack: 1, tab_w_act: 0, tab_w_inact: 0, boot_anim: true, bookmarks_bar: false };

  function applyScheme() {
    const sys = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    document.documentElement.dataset.scheme =
      S.scheme === "system" ? sys : (S.scheme === "dark" ? "dark" : "light");
  }
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyScheme);

  /* ---- パネル切替 ---- */
  function showPane(key) {
    $$(".set-nav").forEach((b) => b.classList.toggle("active", b.dataset.pane === key));
    $$(".pane").forEach((p) => p.classList.remove("active"));
    const pane = $("#pane-" + key);
    if (pane) pane.classList.add("active");
    const h = document.querySelector(".set-main");
    if (h) h.scrollTop = 0;
  }
  $$(".set-nav").forEach((b) => b.addEventListener("click", () => showPane(b.dataset.pane)));
  if (location.hash === "#extensions") showPane("extensions");

  /* ---- セグメントコントロール ---- */
  function bindSeg(id, field, after) {
    const seg = document.getElementById(id);
    if (!seg) return;
    seg.querySelectorAll("button").forEach((b) => {
      b.addEventListener("click", () => {
        seg.querySelectorAll("button").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        S[field] = b.dataset.v;
        invoke("settings.set", { patch: { [field]: b.dataset.v } }).catch(() => {});
        if (after) after(b.dataset.v);
      });
    });
  }
  function syncSeg(id, value) {
    const seg = document.getElementById(id);
    if (!seg) return;
    seg.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.v === value));
  }
  bindSeg("seg-theme", "ui_theme");
  bindSeg("seg-toolbar", "toolbar");
  bindSeg("seg-scheme", "scheme", () => applyScheme());
  bindSeg("seg-startup", "startup");
  bindSeg("seg-tablayout", "tab_layout");
  bindSeg("seg-restore", "session_restore");
  bindSeg("seg-tabstack", "tab_stack");
  /* ブール値系は "1"/"0" 文字列で受けて bool へ詰め替える */
  bindSeg("seg-bootanim", "boot_anim_str", (v) => {
    const on = v === "1";
    S.boot_anim = on;
    invoke("settings.set", { patch: { boot_anim: on } }).catch(() => {});
  });
  bindSeg("seg-bbar", "bbar_str", (v) => {
    const on = v === "1";
    S.bookmarks_bar = on;
    invoke("settings.set", { patch: { bookmarks_bar: on } }).catch(() => {});
  });
  function syncBoolSeg(id, value) {
    const seg = document.getElementById(id);
    if (!seg) return;
    seg.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.v === (value ? "1" : "0")));
  }

  /* ---- 検索エンジン ---- */
  invoke("search.listEngines").then((list) => {
    const sel = $("#sel-engine");
    if (!sel) return;
    sel.innerHTML = "";
    (Array.isArray(list) ? list : []).forEach((e) => {
      const o = document.createElement("option");
      o.value = e;
      o.textContent = ({ google: "Google", bing: "Bing", duckduckgo: "DuckDuckGo", brave: "Brave", wikipedia: "Wikipedia", youtube: "YouTube", amazon: "Amazon", ai: "AI チャット" })[e] || e;
      sel.appendChild(o);
    });
    sel.value = S.search_engine || "google";
    sel.addEventListener("change", () => {
      S.search_engine = sel.value;
      invoke("settings.set", { patch: { search_engine: sel.value } }).catch(() => {});
    });
  }).catch(() => {});

  /* ---- 拡張機能 ---- */
  const COLORS = ["#e0534b", "#d97f2f", "#4e9d58", "#3f78c8", "#8a63d2", "#2f9e9e", "#c9527e"];
  function colorOf(s) {
    let h = 0;
    for (let i = 0; i < (s || "?").length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return COLORS[h % COLORS.length];
  }
  function renderExts(list) {
    const box = $("#ext-list");
    if (!box) return;
    box.innerHTML = "";
    const arr = Array.isArray(list) ? list : [];
    if (!arr.length) {
      const e = document.createElement("div");
      e.className = "grow";
      e.innerHTML = '<label style="color:var(--dim)">インストール済みの拡張機能はありません</label>';
      box.appendChild(e);
      return;
    }
    arr.forEach((ex) => {
      const row = document.createElement("div");
      row.className = "ext-row";
      const ic = document.createElement("span");
      ic.className = "ext-ico";
      ic.style.background = colorOf(ex.id || "?");
      ic.textContent = (ex.name || "?").charAt(0).toUpperCase();
      if (ex.icon) {
        const im = document.createElement("img");
        im.src = ex.icon;
        im.onerror = () => { im.replaceWith(document.createTextNode((ex.name || "?").charAt(0).toUpperCase())); };
        ic.replaceChildren(im);
      }
      const meta = document.createElement("div");
      meta.className = "ext-meta";
      meta.innerHTML = '<div class="ext-name"></div><div class="ext-ver"></div>';
      meta.querySelector(".ext-name").textContent = ex.name || ex.id;
      meta.querySelector(".ext-ver").textContent = "バージョン " + (ex.version || "—");
      const sw = document.createElement("button");
      sw.type = "button";
      sw.className = "switch" + (ex.enabled ? " on" : "");
      sw.setAttribute("aria-label", "有効化 / 無効化");
      sw.addEventListener("click", () => {
        const on = !sw.classList.contains("on");
        sw.classList.toggle("on", on);
        invoke("ext.setEnabled", { id: ex.id, enabled: on }).catch(() => {});
      });
      const del = document.createElement("button");
      del.type = "button";
      del.className = "ext-del";
      del.textContent = "削除";
      del.addEventListener("click", async () => {
        del.disabled = true;
        try {
          await invoke("ext.remove", { id: ex.id });
          await refreshExts();
        } catch (e) {}
        del.disabled = false;
      });
      row.append(ic, meta, sw, del);
      box.appendChild(row);
    });
  }
  async function refreshExts() {
    try {
      const list = await invoke("ext.list");
      renderExts(list);
    } catch (e) { renderExts([]); }
  }
  async function installFrom(input) {
    const v = (input || "").trim();
    if (!v) return;
    const btn = $("#ext-install");
    btn.disabled = true;
    btn.textContent = "インストール中…";
    try {
      const ext = await invoke("ext.install", { id: v });
      btn.textContent = "インストール完了";
      window.toast ? window.toast((ext && ext.name || "拡張機能") + " をインストールしました") : null;
      await refreshExts();
      setTimeout(() => { btn.textContent = "インストール"; btn.disabled = false; }, 1200);
    } catch (e) {
      btn.textContent = "インストール";
      btn.disabled = false;
      alert("インストールできませんでした: " + (e && e.message ? e.message : e));
    }
  }
  $("#ext-install").addEventListener("click", () => installFrom($("#ext-input").value));
  $("#ext-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") installFrom(e.target.value);
  });
  $("#ext-store").addEventListener("click", () => {
    /* 設定ページはコンテンツ WebView 内 → そのまま遷移 */
    invoke("tabs.navigate", { input: "https://chromewebstore.google.com/" }).catch(() => {});
    location.href = "https://chromewebstore.google.com/";
  });
  refreshExts();

  /* ---- 初期読込 ---- */
  invoke("settings.get").then((v) => {
    if (v) Object.assign(S, v);
    applyScheme();
    syncSeg("seg-theme", S.ui_theme);
    syncSeg("seg-toolbar", S.toolbar);
    syncSeg("seg-scheme", S.scheme);
    syncSeg("seg-startup", S.startup);
    syncSeg("seg-tablayout", S.tab_layout);
    syncSeg("seg-restore", S.session_restore);
    syncSeg("seg-tabstack", String(S.tab_stack || 1));
    syncBoolSeg("seg-bootanim", S.boot_anim !== false);
    syncBoolSeg("seg-bbar", S.bookmarks_bar === true);
    const sel = $("#sel-engine");
    if (sel) sel.value = S.search_engine || "google";
  }).catch(() => { applyScheme(); });
})();
