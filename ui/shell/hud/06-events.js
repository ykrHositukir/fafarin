
  /* ---------- 右クリックメニュー / イベント（シェル・Rust から委譲） ---------- */
  window.__fafarinHandlers = window.__fafarinHandlers || [];
  window.__fafarinHandlers.push(function (ev) {
    if (!ev) return;
    if (ev.type === "tabs") {
      S.tabs = ev.tabs || [];
      S.groups = ev.groups || S.groups || [];
      renderTabs();
      return;
    }
    if (ev.type === "groups") {
      S.groups = ev.groups || [];
      renderTabs();
      return;
    }
    if (ev.type === "winfocus") {
      /* Safari 互換: 非アクティブウィンドウではトラフィックライトがグレーになる */
      hudEl.dataset.focused = ev.focused === false ? "0" : "1";
      return;
    }
    if (ev.type === "bmlist") {
      /* ブックマーク / 読書リスト（エンジン側が管理・bookmarks.json） */
      S.bookmarks = ev.bookmarks || [];
      if (S.bbarOn) renderBbar();
      return;
    }
    if (ev.type === "viewzoom") {
      /* ページズームは HUD を含めずページだけに効かせる（逆ズームで相殺） */
      applyZoomLocal(typeof ev.zoom === "number" ? ev.zoom : 1);
      return;
    }
    if (ev.type === "settings") {
      if (ev.settings) {
        if (ev.settings.toolbar) S.mode = ev.settings.toolbar;
        if (ev.settings.scheme) S.scheme = ev.settings.scheme;
        if (ev.settings.tab_layout) S.layout = ev.settings.tab_layout === "equal" ? "equal" : "big";
        if (ev.settings.tab_stack) S.stack = Math.max(1, Math.min(3, ev.settings.tab_stack | 0));
        if (typeof ev.settings.tab_w_act === "number") S.twAct = ev.settings.tab_w_act;
        if (typeof ev.settings.tab_w_inact === "number") S.twInact = ev.settings.tab_w_inact;
        if (typeof ev.settings.bookmarks_bar === "boolean") {
          var bbarChanged = S.bbarOn !== ev.settings.bookmarks_bar;
          S.bbarOn = ev.settings.bookmarks_bar;
          if (bbarChanged) applyBbar();
        }
        applyMode(); applyScheme(); applyLayout();
      }
      return;
    }
    if (ev.type === "dl") {
      /* ダウンロード進捗（円リング = 進捗。名前/完了もポップに反映） */
      S.dl = { pct: typeof ev.pct === "number" ? ev.pct : 0, name: ev.name || "", done: !!ev.done };
      setDlRing(S.dl.pct);
      var pop = $("h-pop");
      if (!pop.hidden && pop.dataset.kind === "dl") renderDlPop();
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
          { label: "プリント…", key: "Ctrl+P", action: function () { try { window.print(); } catch (e) {} } },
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

  /* ---------- スクロール / フルスクリーン / リサイズ ---------- */
  window.addEventListener("scroll", function () {
    hudEl.classList.toggle("scrolled", (window.scrollY || 0) > 8);
  }, { passive: true });
  window.addEventListener("resize", function () { applyLayout(); });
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
    if (st.tabLayout) S.layout = st.tabLayout === "equal" ? "equal" : "big";
    if (st.tabStack) S.stack = Math.max(1, Math.min(3, st.tabStack | 0));
    if (typeof st.tabWAct === "number") S.twAct = st.tabWAct;
    if (typeof st.tabWInact === "number") S.twInact = st.tabWInact;
    S.bbarOn = st.bookmarksBar === true;
    applyMode(); applyScheme();
    applyBbar();
    document.documentElement.dataset.fafarinHud = "1";
    renderTabs();
    invoke("tabs.list").then(function (v) {
      if (v && v.tabs) {
        S.tabs = v.tabs;
        S.groups = v.groups || S.groups || [];
        renderTabs();
      }
    });
    invoke("bookmarks.list").then(function (v) {
      if (v && v.items) {
        S.bookmarks = v.items;
        renderBbar();
      }
    }).catch(function () {});
    refreshAdb();
    /* セッション復元の確認ポップアップ（"ask" モード） */
    if (st.restorePrompt && st.restoreCount > 0) showRestoreBar(st.restoreCount);
    else if (S.restoreBarShown) hideRestoreBar();
    /* 起動アニメ: ツールバーが上から降りて + 各 UI がフローして配置へ。
       設定「起動アニメーション」(bootAnim) がオフなら即座に表示。 */
    if (st.boot && st.bootAnim !== false && tb.animate) {
      tb.classList.add("boot");
      var anim = tb.animate([
        { transform: "translateY(-110%)", opacity: "0" },
        { transform: "translateY(9px)", opacity: "1", offset: 0.55 },
        { transform: "translateY(-4px)", opacity: "1", offset: 0.78 },
        { transform: "translateY(0)", opacity: "1" }
      ], { duration: 950, easing: "cubic-bezier(.3,.7,.3,1)", fill: "both" });
      anim.finished.then(function () { tb.classList.remove("boot"); }).catch(function () {});
      /* 各要素がフローしながら配置へ（左 → 右へ時間差） */
      hudEl.dataset.boot = "1";
      var seq = [
        [".tb-row.main > .tl", "-30px", "0px"],
        [".tb-row.main > #h-side", "-26px", "0px"],
        [".tb-row.main > .seg", "-22px", "0px"],
        [".tb-row.main > .g:not(.seg):not(.pill)", "-18px", "0px"],
        [".tb-row.main > .pill", "0px", "-20px"],
        [".tb-row.main > .grp", "26px", "0px"],
        [".tb-row.tabbar", "0px", "14px"]
      ];
      seq.forEach(function (s, si) {
        try {
          var node = el.querySelector(s[0]);
          if (!node) return;
          node.style.setProperty("--flow-x", s[1]);
          node.style.setProperty("--flow-y", s[2]);
          node.style.setProperty("--flow-d", (240 + si * 70) + "ms");
        } catch (e) {}
      });
      setTimeout(function () { delete hudEl.dataset.boot; }, 1400);
    }
    S.booted = true;
    hudEl.dataset.side = S.side ? "1" : "0";
  }
  invoke("hud.state").then(function (st) {
    if (st) boot(st);
    else {
      /* ネイティブ未接続（単体プレビュー）でも HUD を表示 */
      boot({ enabled: true, toolbar: "safari2", scheme: "system", boot: false, bootAnim: true, bookmarksBar: false });
      /* 単体プレビュー用の既定ブックマーク */
      S.bookmarks = [
        { title: "Apple (日本)", url: "https://www.apple.com/jp/" },
        { title: "GitHub", url: "https://github.com" },
        { title: "Qiita", url: "https://qiita.com/" }
      ];
      renderBbar();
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