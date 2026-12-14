/* store.js — ストア描画 / 検索 / カテゴリ絞り込み / インストール状態 */

(function () {
  "use strict";

  const CATALOG = window.FAFARIN_CATALOG || [];
  const checkSvg = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="#1a73e8" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`;
  const starSvg = `<svg viewBox="0 0 24 24"><path d="M12 17.3 6.2 20.6l1.5-6.5L2.6 9.6l6.6-.6L12 3l2.8 6 6.6.6-5.1 4.5 1.5 6.5z"/></svg>`;

  let cat = "all";
  let query = "";
  const installed = new Set(JSON.parse(localStorage.getItem("fafarin.store.installed") || "[]"));

  // ブリッジ（内蔵拡張のインストール済み通知）
  window.fafarin?.invoke?.("extensions.installed").then((ids) => {
    if (Array.isArray(ids)) ids.forEach((i) => installed.add(i));
    render();
  }).catch(() => {});

  function cardHtml(ext) {
    const isInstalled = installed.has(ext.id);
    return `
      <span class="card-ico" style="background:${ext.color}">${ext.glyph}</span>
      <div class="card-name">${ext.name}
        ${ext.verified ? checkSvg : ""}
        ${ext.dev === "Fafarin Labs" ? '<span class="card-badge">内蔵</span>' : ""}
      </div>
      <div class="card-dev">${ext.dev}</div>
      <div class="card-meta">
        <span class="star">${starSvg}${ext.rating}</span>
        <span>(${ext.reviews.toLocaleString("ja-JP")})</span>
        <span>・</span><span>ユーザー ${ext.users}</span>
      </div>
      <p class="card-desc">${ext.desc}</p>
      <button class="card-btn ${isInstalled ? "done" : ""}" data-id="${ext.id}">
        ${isInstalled ? "インストール済み" : "インストール"}
      </button>
      <div class="card-note">バージョン ${ext.version} ・ 更新日 ${ext.updated}</div>`;
  }

  function makeCard(ext) {
    const el = document.createElement("article");
    el.className = "card";
    el.dataset.name = ext.name.toLowerCase();
    el.dataset.dev = ext.dev.toLowerCase();
    el.innerHTML = cardHtml(ext);
    el.querySelector(".card-btn").addEventListener("click", (e) => {
      const btn = e.currentTarget;
      if (btn.classList.contains("done")) {
        btn.textContent = "アンインストール";
        window.toast?.(`${ext.name} を削除しますか（デモでは未対応）`);
        return;
      }
      btn.textContent = "インストール中…";
      setTimeout(() => {
        installed.add(ext.id);
        localStorage.setItem("fafarin.store.installed",
          JSON.stringify([...installed]));
        btn.textContent = "インストール済み";
        btn.classList.add("done");
        window.toast?.(`${ext.name} をインストールしました`);
      }, 700);
    });
    return el;
  }

  function render() {
    const g1 = document.getElementById("cws-grid");
    const g2 = document.getElementById("cws-grid2");
    g1.innerHTML = "";
    g2.innerHTML = "";
    const q = query.trim().toLowerCase();
    const visible = CATALOG.filter((ext) => {
      const okCat = cat === "all"
        || (cat === "featured" && ext.featured)
        || (ext.cat || []).includes(cat);
      const okQ = !q
        || ext.name.toLowerCase().includes(q)
        || ext.dev.toLowerCase().includes(q)
        || ext.desc.includes(q);
      return okCat && okQ;
    });
    const featured = visible.filter((e) => e.featured);
    const rest = visible.filter((e) => !e.featured);
    featured.forEach((e) => g1.appendChild(makeCard(e)));
    rest.forEach((e) => g2.appendChild(makeCard(e)));
    if (!visible.length) {
      const p = document.createElement("p");
      p.className = "cws-empty";
      p.textContent = "該当する拡張機能が見つかりませんでした。キーワードを変えてお試しください。";
      g1.appendChild(p);
    }
  }

  // チップ絞り込み
  document.querySelectorAll(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      document.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      cat = chip.dataset.cat;
      render();
    });
  });

  // 検索
  document.getElementById("cws-q").addEventListener("input", (e) => {
    query = e.target.value;
    render();
  });

  // レール（デモ: 見た目のみ）
  document.querySelectorAll(".rail-item").forEach((r) => {
    r.addEventListener("click", () => {
      document.querySelectorAll(".rail-item").forEach((x) => x.classList.remove("on"));
      r.classList.add("on");
    });
  });
  document.getElementById("cws-gear").addEventListener("click", () =>
    window.toast?.("ストア設定（デモ）"));
  document.getElementById("cws-reviews").addEventListener("click", (e) => {
    e.preventDefault();
    window.toast?.("インストールした拡張機能にレビューを書けます");
  });
  document.getElementById("cws-dev").addEventListener("click", (e) => {
    e.preventDefault();
    window.toast?.("開発者向けガイド（デモ）");
  });

  render();
})();
