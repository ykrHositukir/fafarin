
  /* ---------- スキーム / モード ---------- */
  function applyScheme() {
    var sys = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    hudEl.dataset.scheme = S.scheme === "system" ? sys : (S.scheme === "dark" ? "dark" : "light");
  }
  function applyMode() {
    hudEl.dataset.mode = S.mode === "safari1" ? "safari1" : "safari2";
  }

  /* ---------- ナビゲーション ---------- */
  function normalize(input) {
    var q = (input || "").trim();
    if (!q) return null;
    if (/^https?:\/\//i.test(q)) return q;
    if (/^[\w-]+(\.[\w-]+)+(:\d+)?(\/\S*)?$/.test(q)) return "https://" + q;
    return "https://www.google.com/search?q=" + encodeURIComponent(q);
  }
  $("h-addr").addEventListener("submit", function (e) {
    e.preventDefault();
    var u = normalize(urlInput.value);
    if (u) rpc("nav.url", { input: u });
    else urlInput.focus();
    urlInput.blur();
  });
  urlInput.addEventListener("focus", function () { urlInput.select(); });
  $("h-back").addEventListener("click", function () { rpc("nav.back"); });
  $("h-fwd").addEventListener("click", function () { rpc("nav.forward"); });
  $("h-reload").addEventListener("click", function () { rpc("nav.reload"); });
  $("h-newtab").addEventListener("click", function () { rpc("tabs.create"); });
  $("h-close").addEventListener("click", function () { rpc("window.close"); });
  $("h-min").addEventListener("click", function () { rpc("window.minimize"); });
  $("h-zoom").addEventListener("click", function () { rpc("window.toggleMaximize"); });
  $("h-side").addEventListener("click", function () {
    /* サイドバーはシェルが描く → シェルへトグル要求（geom イベントで HUD 状態が戻る） */
    rpc("ui.side");
    $("h-side").classList.toggle("on");
  });

  /* ---------- ドラッグ領域 ---------- */
  tb.addEventListener("pointerdown", function (e) {
    if (e.button !== 0) return;
    var t = e.target;
    if (t.closest && t.closest("input, button, select, textarea, a, .menu, .pop, .tab, .t-close")) return;
    /* ページのスクロール余白ではなく HUD 帯の空きスペースのみドラッグ */
    if (t === tb || t.closest(".tb-row") === t.parentElement) {
      rpc("window.drag");
    }
  });
  el.addEventListener("contextmenu", function (e) { e.preventDefault(); e.stopPropagation(); });

  /* ---------- タブ概要（シェル側へ要求） ---------- */
  $("h-overview").addEventListener("click", function () { rpc("ui.overview", { show: true }); });

  /* ---------- 共有メニュー ---------- */
  var MAC_ONLY = "この機能は macOS でのみ利用できます";
  $("h-share").addEventListener("click", function () {
    var t = null;
    for (var i = 0; i < S.tabs.length; i++) if (S.tabs[i].active) t = S.tabs[i];
    t = t || { title: "", url: "", isStart: true };
    var hasPage = !t.isStart && !!t.url;
    var r = $("h-share").getBoundingClientRect();
    showMenu(r.right - 230, r.bottom + 6, [
      { label: "読書リストに追加", action: function () { toast("読書リストに追加しました"); } },
      { label: "ブックマークに追加…", key: "⌘D", action: function () { toast("ブックマークに追加しました"); } },
      { label: "タブグループの追加先…", action: function () { toast("タブグループは準備中です"); } },
      { label: "新規ウィンドウで開く", action: function () { if (hasPage) rpc("tabs.create", { url: t.url }); } },
      { label: "Dock に追加", action: function () { toast(MAC_ONLY); } },
      { label: "AirDrop", action: function () { toast(MAC_ONLY); } },
      { sep: true },
      { label: "このページを翻訳…", icon: GLYPHS.tr, action: function () { var r2 = $("h-share").getBoundingClientRect(); translateMenu(r2.right - 190, r2.bottom + 6); } },
      { sep: true },
      { label: "プライバシー", action: function () { toast("過去 30 日間で 84 個のトラッカーを防ぎました"); } },
      { label: "コピー", action: function () { if (hasPage && navigator.clipboard) navigator.clipboard.writeText(t.url).catch(function () {}); } }
    ]);
  });

  /* ---------- 拡張機能ポップオーバー ---------- */
  $("h-ext").addEventListener("click", function () {
    var pop = $("h-pop");
    if (!pop.hidden) { closeMenus(); return; }
    closeMenus();
    pop.innerHTML = "";
    var title = document.createElement("div");
    title.className = "pop-title";
    title.textContent = "拡張機能";
    pop.appendChild(title);
    var lw = document.createElement("div");
    lw.className = "pop-list";
    pop.appendChild(lw);
    var foot = document.createElement("div");
    foot.className = "pop-foot";
    var l1 = document.createElement("button");
    l1.type = "button"; l1.className = "pop-link";
    l1.textContent = "Chrome ウェブストアを開く…";
    l1.addEventListener("click", function () { closeMenus(); rpc("nav.url", { input: "https://chromewebstore.google.com/" }); });
    var l2 = document.createElement("button");
    l2.type = "button"; l2.className = "pop-link";
    l2.textContent = "拡張機能を管理…";
    l2.addEventListener("click", function () { closeMenus(); rpc("nav.url", { input: "fafarin://localhost/settings/index.html#extensions" }); });
    foot.append(l1, l2);
    pop.appendChild(foot);
    invoke("ext.list").then(function (list) {
      var arr = Array.isArray(list) ? list : [];
      if (!arr.length) {
        var e2 = document.createElement("div");
        e2.className = "pop-empty";
        e2.textContent = "拡張機能はインストールされていません";
        lw.appendChild(e2);
      }
      arr.forEach(function (ex) {
        var r = document.createElement("div");
        r.className = "pop-row";
        var ic = document.createElement("span");
        ic.className = "ext-ic";
        ic.style.background = favColor(ex.id || "?");
        ic.textContent = (ex.name || "?").charAt(0).toUpperCase();
        if (ex.icon) {
          var im = document.createElement("img");
          im.src = ex.icon;
          im.style.cssText = "width:22px;height:22px;object-fit:contain";
          im.onerror = function () { im.replaceWith(document.createTextNode((ex.name || "?").charAt(0).toUpperCase())); };
          ic.replaceChildren(im);
        }
        var nm = document.createElement("span");
        nm.className = "ext-name";
        nm.textContent = ex.name || ex.id;
        var sw = document.createElement("button");
        sw.type = "button";
        sw.className = "switch" + (ex.enabled ? " on" : "");
        sw.addEventListener("click", function () {
          sw.classList.toggle("on");
          rpc("ext.setEnabled", { id: ex.id, enabled: sw.classList.contains("on") });
        });
        r.append(ic, nm, sw);
        lw.appendChild(r);
      });
    });
    var r = $("h-ext").getBoundingClientRect();
    pop.style.left = Math.max(8, Math.min(window.innerWidth - 276, r.right - 268)) + "px";
    pop.style.top = (r.bottom + 6) + "px";
    pop.hidden = false;
    $("h-scrim").hidden = false;
    if (pop.animate) pop.animate(
      [{ opacity: 0, transform: "translateY(-4px) scale(.97)" }, { opacity: 1, transform: "translateY(0) scale(1)" }],
      { duration: 150, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" });
  });
  $("h-scrim").addEventListener("pointerdown", closeMenus);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeMenus();
  });
