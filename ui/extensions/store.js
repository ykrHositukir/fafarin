/*
 * store.js — ストア配線（検索 / カテゴリ / 詳細モーダル / インストール）
 * カタログは catalog.js、本番では fafarin.extensions.* RPC に接続。
 */

(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);
  const CATALOG = window.STORE_CATALOG || [];
  const PROD = location.protocol === "fafarin:";

  const LS_INSTALLED = "fafarin.storeInstalled";
  const installed = new Set(JSON.parse(localStorage.getItem(LS_INSTALLED) || "[]"));
  let filter = { cat: "all", q: "" };

  /** テキストを HTML エスケープ（<all_urls> 等がタグ扱いされるのを防ぐ） */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  // ---- テーマ適用（shell と共通） ----
  window.FafarinTheme?.init();

  function visible() {
    return CATALOG.filter((e) =>
      (filter.cat === "all" || e.cat === filter.cat) &&
      (!filter.q || (e.name + e.desc).toLowerCase().includes(filter.q.toLowerCase())));
  }

  function stars(r) {
    return "★".repeat(Math.round(r)) + "☆".repeat(5 - Math.round(r));
  }

  function installBtn(ext) {
    if (installed.has(ext.id)) {
      return `<button class="install-btn done" data-id="${esc(ext.id)}">追加済み</button>`;
    }
    return `<button class="install-btn" data-id="${esc(ext.id)}">インストール</button>`;
  }

  function render() {
    const grid = $("#store-grid");
    grid.innerHTML = "";
    const list = visible();
    $("#store-empty").hidden = list.length > 0;
    for (const ext of list) {
      const card = document.createElement("article");
      card.className = "ext-card glass";
      card.innerHTML = `
        <div class="row-top">
          <div class="ext-icon">${esc(ext.icon)}</div>
          <div><h3>${esc(ext.name)}</h3><p class="ext-dev">${esc(ext.dev)}</p></div>
        </div>
        <p class="ext-desc">${esc(ext.desc)}</p>
        <div class="ext-foot">
          <span class="ext-rating">${stars(ext.rating)} ${ext.rating}</span>
          ${installBtn(ext)}
        </div>`;
      card.addEventListener("click", (e) => {
        if (e.target.closest(".install-btn")) return;
        openModal(ext);
      });
      grid.appendChild(card);
    }
  }

  // ---- インストール（進捗 → 完了。本番は .fext 取得 + Ed25519 署名検証） ----
  async function install(id, btn) {
    const ext = CATALOG.find((e) => e.id === id);
    if (installed.has(id) || !ext || btn.classList.contains("busy")) return;
    btn.classList.add("busy");
    if (PROD) {
      try { await window.fafarin.invoke("extensions.install", { id }); }
      catch (e) { btn.classList.remove("busy"); return; }
    } else {
      await new Promise((r) => setTimeout(r, 700));
    }
    installed.add(id);
    localStorage.setItem(LS_INSTALLED, JSON.stringify([...installed]));
    btn.classList.remove("busy");
    btn.classList.add("done");
    btn.textContent = "追加済み";
    window.Motion?.medium(btn, [{ transform: "scale(0.9)" }, { transform: "scale(1)" }]);
  }

  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".install-btn");
    if (btn) install(btn.dataset.id, btn);
  });

  // ---- 詳細モーダル ----
  let modalExt = null;
  function openModal(ext) {
    modalExt = ext;
    $("#modal-icon").textContent = ext.icon;
    $("#modal-name").textContent = ext.name;
    $("#modal-dev").textContent = `${ext.dev} ・ ${stars(ext.rating)} ${ext.rating}`;
    $("#modal-desc").textContent = ext.desc;
    const permList = $("#modal-perms");
    permList.innerHTML = "";
    for (const p of ext.perms) {
      const li = document.createElement("li");
      li.textContent = p;
      permList.appendChild(li);
    }
    const ib = $("#modal-install");
    ib.className = "install-btn";
    ib.dataset.id = ext.id;
    ib.textContent = installed.has(ext.id) ? "追加済み" : "インストール";
    if (installed.has(ext.id)) ib.classList.add("done");
    $("#modal-mask").hidden = false;
    window.Motion?.medium($("#modal"), [
      { opacity: 0, transform: "translateY(14px) scale(0.96)" },
      { opacity: 1, transform: "translateY(0) scale(1)" }
    ]);
  }
  function closeModal() { $("#modal-mask").hidden = true; }
  $("#modal-close").addEventListener("click", closeModal);
  $("#modal-mask").addEventListener("click", (e) => {
    if (e.target === $("#modal-mask")) closeModal();
  });
  $("#modal-install").addEventListener("click", () => {
    if (modalExt) install(modalExt.id, $("#modal-install"));
  });

  // ---- 検索 / カテゴリ ----
  $("#store-search").addEventListener("input", (e) => {
    filter.q = e.target.value.trim();
    render();
  });
  $("#store-cats").addEventListener("click", (e) => {
    const b = e.target.closest(".cat");
    if (!b) return;
    document.querySelectorAll(".cat").forEach((c) => c.classList.remove("active"));
    b.classList.add("active");
    filter.cat = b.dataset.cat;
    window.Motion?.micro($("#store-grid"), [{ opacity: 0.4 }, { opacity: 1 }]);
    render();
  });

  // ---- 押下フィードバック ----
  document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest("button");
    if (b) window.Motion?.micro(b, [{ transform: "scale(0.94)" }, { transform: "scale(1)" }]);
  }, true);

  render();
})();
