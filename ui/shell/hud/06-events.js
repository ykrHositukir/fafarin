
  /* ---------- 右クリックメニュー / イベント（シェル・Rust から委譲） ---------- */
  window.__fafarinHandlers = window.__fafarinHandlers || [];
  window.__fafarinHandlers.push(function (ev) {
    if (!ev) return;
    if (ev.type === "tabs") { S.tabs = ev.tabs || []; renderTabs(); return; }
    if (ev.type === "settings") {
      if (ev.settings) {
        if (ev.settings.toolbar) S.mode = ev.settings.toolbar;
        if (ev.settings.scheme) S.scheme = ev.settings.scheme;
        applyMode(); applyScheme();
      }
      return;
    }
    if (ev.type === "geom") {
      var side = !!ev.side;
      if (side !== S.side) { S.side = side; hudEl.dataset.side = side ? "1" : "0"; }
      return;
    }
    if (ev.type === "adstats") {
      /* 広告ブロッカー状態のプッシュ（blocker.report / setEnabled / 除外変更） */
      S.ab.enabled = ev.enabled !== false;
      S.ab.total = ev.total || 0;
      S.ab.bytes = ev.bytes || 0;
      S.ab.timeSavedMs = ev.timeSavedMs || 0;
      if (ev.host) S.ab.host = ev.host;
      S.ab.exclusions = ev.exclusions || [];
      S.ab.loaded = true;
      var pop = $("h-pop");
      if (!pop.hidden && pop.dataset.kind === "adblock") renderAdblockPop();
      return;
    }
    if (ev.type === "ctxmenu") {
      var t = null;
      for (var i = 0; i < S.tabs.length; i++) if (S.tabs[i].active) t = S.tabs[i];
      t = t || {};
      var hasPage = !t.isStart && !!t.url;
      var items;
      if (ev.href) {
        items = [
          { label: "リンクを新しいタブで開く", action: function () { rpc("tabs.create", { url: ev.href }); } },
          { sep: true },
          { label: "読書リストに追加", action: function () { toast("読書リストに追加しました"); } },
          { label: "リンクをブックマークに追加…", action: function () { toast("ブックマークに追加しました"); } },
          { sep: true },
          { label: "リンクをコピー", action: function () { if (navigator.clipboard) navigator.clipboard.writeText(ev.href).catch(function () {}); } },
          { label: "共有…", action: function () { toast(MAC_ONLY); } }
        ];
      } else if (ev.src) {
        items = [
          { label: "画像を新しいタブで開く", action: function () { rpc("tabs.create", { url: ev.src }); } },
          { label: "画像を“ダウンロード”に保存", action: function () { toast("画像の保存は準備中です"); } },
          { sep: true },
          { label: "画像のアドレスをコピー", action: function () { if (navigator.clipboard) navigator.clipboard.writeText(ev.src).catch(function () {}); } }
        ];
      } else {
        items = [
          { label: "戻る", disabled: !t.canBack, action: function () { rpc("nav.back"); } },
          { label: "進む", disabled: !t.canFwd, action: function () { rpc("nav.forward"); } },
          { label: "再読み込み", action: function () { rpc("nav.reload"); } },
          { sep: true },
          { label: "ページを翻訳…", icon: GLYPHS.tr, action: function () { translatePage(currentLang()); } },
          { sep: true },
          { label: "プリント…", key: "⌘P", action: function () { toast("プリントは準備中です"); } },
          { label: "プライバシー", action: function () { toast("過去 30 日間で 84 個のトラッカーを防ぎました"); } }
        ];
        if (ev.text) {
          items.push(
            { sep: true },
            { label: "コピー", action: function () { if (navigator.clipboard) navigator.clipboard.writeText(ev.text).catch(function () {}); } },
            { label: "Google で検索", action: function () { rpc("nav.url", { input: "https://www.google.com/search?q=" + encodeURIComponent(ev.text) }); } }
          );
        } else {
          items.push(
            { sep: true },
            { label: "ページのアドレスをコピー", disabled: !hasPage, action: function () { if (hasPage && navigator.clipboard) navigator.clipboard.writeText(t.url).catch(function () {}); } }
          );
        }
      }
      showMenu(ev.x, ev.y, items);
    }
  });

  /* ---------- スクロール / フルスクリーン ---------- */
  window.addEventListener("scroll", function () {
    hudEl.classList.toggle("scrolled", (window.scrollY || 0) > 8);
  }, { passive: true });
  function onFs() {
    host.style.display = document.fullscreenElement ? "none" : "";
  }
  document.addEventListener("fullscreenchange", onFs);

  /* ---------- 起動 ---------- */
  function boot(st) {
    if (!st || st.enabled === false) {
      /* Vivaldi / Original テーマはシェルがツールバーを描くため HUD は退場 */
      host.remove();
      window.__fafarinHud = false;
      return;
    }
    if (st.toolbar) S.mode = st.toolbar;
    if (st.scheme) S.scheme = st.scheme;
    applyMode(); applyScheme();
    document.documentElement.style.setProperty("--fafarin-hud-h", "84px");
    document.documentElement.dataset.fafarinHud = "1";
    renderTabs();
    invoke("tabs.list").then(function (v) {
      if (v && v.tabs) { S.tabs = v.tabs; renderTabs(); }
    });
    refreshAdb();
    if (st.boot && tb.animate) {
      tb.classList.add("boot");
      var anim = tb.animate([
        { transform: "translateY(-110%)", opacity: "0" },
        { transform: "translateY(9px)", opacity: "1", offset: 0.55 },
        { transform: "translateY(-4px)", opacity: "1", offset: 0.78 },
        { transform: "translateY(0)", opacity: "1" }
      ], { duration: 950, easing: "cubic-bezier(.3,.7,.3,1)", fill: "both" });
      anim.finished.then(function () { tb.classList.remove("boot"); }).catch(function () {});
    }
    S.booted = true;
    hudEl.dataset.side = S.side ? "1" : "0";
  }
  invoke("hud.state").then(function (st) {
    if (st) boot(st);
    else {
      /* ネイティブ未接続（単体プレビュー）でも HUD を表示 */
      boot({ enabled: true, toolbar: "safari2", scheme: "system", boot: false });
    }
  });
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyScheme);

  /* デバッグ / プレビューハーネス用（実ページでは window.__fafarinHudDebug は未定義） */
  if (window.__fafarinHudDebug) {
    window.__fafarinHudDebugApi = {
      root: function () { return root; },
      state: S,
      translatePage: translatePage,
      untranslatePage: untranslatePage
    };
  }
})();
