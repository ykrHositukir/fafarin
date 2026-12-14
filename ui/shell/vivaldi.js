/* vivaldi.js — Vivaldi shell 制御
   （旧 vivaldi.html が参照していた panels.js / vivaldi.js が存在しなかった不具合を統合修正） */

(function () {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const view = $("#view");
  const START = "../start/index.html?ui=vivaldi";

  const Tabs = TabsCore.mount({
    list: $("#tabs"),
    iframe: view,
    urlInput: $("#url-input"),
    startSrc: START,
    onCount: (n) => { $("#tab-count").textContent = String(n); }
  });

  /* ── アドレスバー ── */
  const input = $("#url-input");
  $("#addr").addEventListener("submit", (e) => {
    e.preventDefault();
    if (Tabs.navigate(input.value)) input.blur();
    else input.focus();
  });
  input.addEventListener("focus", () => input.select());

  $("#btn-back").addEventListener("click", () => Tabs.back());
  $("#btn-fwd").addEventListener("click", () => Tabs.fwd());
  $("#btn-reload").addEventListener("click", () => Tabs.reload());
  $("#btn-home").addEventListener("click", () => Tabs.navigate(START));
  $("#vt-new").addEventListener("click", () => Tabs.create());
  $("#btn-trash").addEventListener("click", () => TabsCore.toast("閉じたタブを復元します"));

  /* ブックマーク星 */
  const star = $("#btn-bookmark");
  star.addEventListener("click", () => {
    const on = star.classList.toggle("marked");
    TabsCore.toast(on ? "ブックマークに追加しました" : "ブックマークから削除しました");
  });

  /* ── V メニュー ── */
  const menu = $("#menu");
  function setTheme(t) { location.href = "index.html?ui=" + t; }
  const MENU = [
    ["新しいタブ", "T", () => Tabs.create()],
    ["新しいウィンドウ", "N", () => TabsCore.toast("新しいウィンドウは準備中です")],
    null,
    ["ブックマーク", "B", () => openPanel("bookmarks")],
    ["履歴", "H", () => openPanel("history")],
    ["ダウンロード", "J", () => openPanel("downloads")],
    ["メモ", "", () => openPanel("notes")],
    null,
    ["テーマ: Safari 26", "", () => setTheme("safari")],
    ["テーマ: Vivaldi", "", () => setTheme("vivaldi")],
    null,
    ["設定", "", () => TabsCore.toast("設定は準備中です")]
  ];
  function renderMenu() {
    menu.innerHTML = "";
    MENU.forEach((item) => {
      if (!item) {
        const sep = document.createElement("div");
        sep.className = "menu-sep";
        menu.appendChild(sep);
        return;
      }
      const [label, key, fn] = item;
      const b = document.createElement("button");
      b.className = "menu-item";
      const span = document.createElement("span");
      span.textContent = label;
      b.appendChild(span);
      if (key) {
        const k = document.createElement("span");
        k.className = "menu-key";
        k.textContent = key;
        b.appendChild(k);
      }
      b.addEventListener("click", () => { menu.hidden = true; fn(); });
      menu.appendChild(b);
    });
  }
  $("#btn-menu").addEventListener("click", (e) => {
    e.stopPropagation();
    renderMenu();
    menu.hidden = !menu.hidden;
  });
  document.addEventListener("click", (e) => {
    if (!menu.hidden && !e.target.closest(".menu")) menu.hidden = true;
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") menu.hidden = true; });

  /* ── パネルストリップ ── */
  const PANELS = {
    bookmarks: { title: "ブックマーク", rows: [["GitHub"], ["YouTube"], ["Gmail"], ["MDN Web Docs"], ["はてなブックマーク"]] },
    history: { title: "履歴", rows: [["Fafarin をインストール", "10:24"], ["Safari 26 の新機能まとめ - Qiita", "10:02"], ["git push の取り消し方法 - GitHub Docs", "9:41"]] },
    downloads: { title: "ダウンロード", rows: [["fafarin-setup.exe", "48.2 MB"]] },
    notes: { title: "メモ", hint: "クイックメモ。ここに書いた内容は自動保存されます。" },
    mail: { title: "メール", hint: "Fafarin Mail は準備中です。" },
    calendar: { title: "カレンダー", hint: "Fafarin Calendar は準備中です。" }
  };
  const panel = $("#panel");
  let curPanel = null;
  function openPanel(key) {
    const data = PANELS[key];
    if (!data) return;
    if (curPanel === key && !panel.hidden) { closePanel(); return; }
    curPanel = key;
    $("#panel-title").textContent = data.title;
    const body = $("#panel-body");
    body.innerHTML = "";
    if (data.hint) {
      const p = document.createElement("p");
      p.className = "p-hint";
      p.textContent = data.hint;
      body.appendChild(p);
    }
    (data.rows || []).forEach(([name, sub]) => {
      const b = document.createElement("button");
      b.className = "p-row";
      const dot = document.createElement("span");
      dot.className = "p-dot";
      const t = document.createElement("span");
      t.textContent = name;
      b.append(dot, t);
      if (sub) {
        const s = document.createElement("span");
        s.className = "p-sub";
        s.textContent = sub;
        b.appendChild(s);
      }
      body.appendChild(b);
    });
    panel.hidden = false;
    document.querySelectorAll(".ps-btn").forEach((b) =>
      b.classList.toggle("on", b.dataset.panel === key));
  }
  function closePanel() {
    panel.hidden = true;
    curPanel = null;
    document.querySelectorAll(".ps-btn").forEach((b) => b.classList.remove("on"));
  }
  document.querySelectorAll(".ps-btn[data-panel]").forEach((b) =>
    b.addEventListener("click", () => openPanel(b.dataset.panel)));
  $("#panel-x").addEventListener("click", closePanel);
  $("#btn-webpanel").addEventListener("click", () => TabsCore.toast("Web パネル追加は準備中です"));

  /* ── 拡張 / プロフィール ── */
  $("#btn-ext").addEventListener("click", () => TabsCore.toast("拡張機能ストアはスタートページから開けます"));
  $("#btn-profile").addEventListener("click", () => TabsCore.toast("プロフィール: 既定"));

  /* ── ウィンドウ制御 → Rust ── */
  const rpc = (m) => { if (window.fafarin) window.fafarin.invoke(m, {}).catch(() => {}); };
  $("#cap-min").addEventListener("click", () => rpc("window.minimize"));
  $("#cap-max").addEventListener("click", () => rpc("window.toggleMaximize"));
  $("#cap-close").addEventListener("click", () => rpc("window.close"));

  /* ── ステータスバー ── */
  let zoom = 100;
  const zl = $("#sb-zoom");
  function applyZoom() {
    zl.textContent = zoom + "%";
    view.style.zoom = zoom + "%";
  }
  $("#sb-zoom-in").addEventListener("click", () => { zoom = Math.min(200, zoom + 10); applyZoom(); });
  $("#sb-zoom-out").addEventListener("click", () => { zoom = Math.max(50, zoom - 10); applyZoom(); });
  const mute = $("#sb-mute");
  mute.addEventListener("click", () => {
    const on = mute.classList.toggle("muted");
    TabsCore.toast(on ? "タブの音声をミュートしました" : "ミュートを解除しました");
  });
  $("#sb-blocked").addEventListener("click", () => TabsCore.toast("ブロッカー統計を開きます"));

  if (window.fafarin) {
    window.fafarin.invoke("blocker.stats", {}).then((s) => {
      if (s && s.blocked != null) {
        $("#sb-blocked span").textContent = "ブロック " + s.blocked.toLocaleString("ja-JP");
      }
    }).catch(() => {});
  }
})();
