
  /* ---------- DOM 構築（macOS 27 Safari 準拠レイアウト） ----------
     1 行目: トラフィックライト / サイド / 戻る進む / ホーム / クラウド+DL /
             中央アドレスピル（拡張アイコン=広告ブロッカー・再読込・翻訳）/
             共有・プライベート・新規タブ・タブ概要
     2 行目: タブストリップ（全タブ・アクティブ強調） */
  var el = document.createElement("div");
  el.className = "hud";
  el.dataset.mode = "safari2";
  el.innerHTML =
    '<div class="hud-tb" id="h-tb">' +
      '<div class="tb-row main">' +
        '<div class="tl">' +
          '<button class="tl-dot tl-close" id="h-close" tabindex="-1" aria-label="閉じる"></button>' +
          '<button class="tl-dot tl-min" id="h-min" tabindex="-1" aria-label="最小化"></button>' +
          '<button class="tl-dot tl-zoom" id="h-zoom" tabindex="-1" aria-label="拡大/縮小"></button>' +
        '</div>' +
        '<button class="g" id="h-side" title="サイドバーの表示/非表示">' + GLYPHS.side + GLYPHS.chev + '</button>' +
        '<div class="g seg">' +
          '<button id="h-back" title="戻る">' + GLYPHS.back + '</button>' +
          '<i class="sep"></i>' +
          '<button id="h-fwd" title="進む">' + GLYPHS.fwd + '</button>' +
        '</div>' +
        '<button class="icon" id="h-home" title="ホーム">' + GLYPHS.home + '</button>' +
        '<div class="g seg">' +
          '<button id="h-cloud" title="iCloud タブ">' + GLYPHS.cloud + '</button>' +
          '<i class="sep"></i>' +
          '<button id="h-dl" title="ダウンロード">' + GLYPHS.dl + '</button>' +
        '</div>' +
        '<form class="g pill" id="h-addr" autocomplete="off">' +
          GLYPHS.mag +
          '<input id="h-url" spellcheck="false" placeholder="検索またはウェブサイト名を入力" aria-label="アドレスと検索">' +
          '<button type="button" class="mini press" id="h-shield" title="広告ブロッカー（長押しでこのサイトを常にオフ）">' +
            '<span class="ring"></span>' + GLYPHS.shield + '</button>' +
          '<button type="button" class="mini" id="h-reload" title="再読み込み">' + GLYPHS.reload + '</button>' +
          '<button type="button" class="mini" id="h-tr" title="ページを翻訳">' + GLYPHS.tr + '</button>' +
        '</form>' +
        '<div class="g grp">' +
          '<button id="h-share" title="共有">' + GLYPHS.share + '</button>' +
          '<button id="h-priv" title="プライベートウィンドウ">' + GLYPHS.priv + '</button>' +
          '<button id="h-newtab" title="新しいタブ">' + GLYPHS.plus + '</button>' +
          '<button id="h-overview" title="タブの概要">' + GLYPHS.ov + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="tb-row tabbar"><div class="tabs" id="h-tabs1"></div></div>' +
    '</div>' +
    '<div class="scrim" id="h-scrim" hidden></div>' +
    '<nav class="menu" id="h-menu" hidden></nav>' +
    '<div class="pop" id="h-pop" hidden></div>' +
    '<div class="toast" id="h-toast"></div>';
  root.appendChild(el);
  (document.documentElement || document).appendChild(host);

  var $ = function (id) { return el.querySelector("#" + id); };
  var hudEl = el, tb = $("h-tb"), urlInput = $("h-url");

  /* ---------- 表示ユーティリティ ---------- */
  var toastT = 0;
  function toast(msg, ms) {
    var t = $("h-toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.remove("show"); }, ms || 1700);
  }
  function closeMenus() {
    $("h-menu").hidden = true;
    $("h-menu").innerHTML = "";
    $("h-pop").hidden = true;
    $("h-scrim").hidden = true;
    hudEl.classList.remove("menu-open");
  }
  function showMenu(x, y, items) {
    var m = $("h-menu");
    m.innerHTML = "";
    items.forEach(function (it) {
      if (it.sep) {
        var sp = document.createElement("div");
        sp.className = "menu-sep";
        m.appendChild(sp);
        return;
      }
      var b = document.createElement("button");
      b.type = "button";
      b.className = "menu-item" + (it.disabled ? " disabled" : "");
      var lab = document.createElement("span");
      lab.textContent = it.label;
      b.appendChild(lab);
      if (it.icon) {
        var ic = document.createElement("span");
        ic.className = "mi-ic";
        ic.innerHTML = it.icon;
        b.insertBefore(ic, lab);
      }
      if (it.key) {
        var k = document.createElement("span");
        k.className = "mi-key";
        k.textContent = it.key;
        b.appendChild(k);
      }
      if (it.check) {
        var c = document.createElement("span");
        c.className = "mi-check";
        c.textContent = "✓";
        b.appendChild(c);
      }
      if (!it.disabled && it.action) {
        b.addEventListener("click", function () { closeMenus(); it.action(); });
      }
      m.appendChild(b);
    });
    m.style.left = "0px"; m.style.top = "0px"; m.style.visibility = "hidden";
    m.hidden = false;
    $("h-scrim").hidden = false;
    hudEl.classList.add("menu-open");
    requestAnimationFrame(function () {
      var mw = m.offsetWidth, mh = m.offsetHeight;
      var nx = x, ny = y;
      if (nx + mw > window.innerWidth - 8) nx = Math.max(8, window.innerWidth - mw - 8);
      if (ny + mh > window.innerHeight - 8) ny = Math.max(8, window.innerHeight - mh - 8);
      m.style.left = nx + "px"; m.style.top = ny + "px"; m.style.visibility = "";
      if (m.animate) m.animate(
        [{ opacity: 0, transform: "scale(.96) translateY(-3px)" }, { opacity: 1, transform: "scale(1) translateY(0)" }],
        { duration: 130, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" });
    });
  }

  /* ---------- タブ描画 ---------- */
  function tabRow(t, small) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "tab" + (t.active ? " active" : "");
    b.title = t.isStart ? "スタートページ" : (t.title || "");
    var ti = document.createElement("span");
    ti.className = "t-title";
    ti.textContent = t.isStart ? "スタートページ" : (t.title || hostOf(t.url));
    var x = document.createElement("span");
    x.className = "t-close";
    x.innerHTML = '<svg viewBox="0 0 10 10"><path d="M2.2 2.2l5.6 5.6M7.8 2.2L2.2 7.8"/></svg>';
    if (!small) b.appendChild(makeFav(t, !!t.isStart));
    b.appendChild(ti);
    b.appendChild(x);
    b.addEventListener("click", function (e) {
      if (e.target.closest(".t-close")) { rpc("tabs.close", { id: t.id }); return; }
      if (!t.active) rpc("tabs.activate", { id: t.id });
    });
    return b;
  }
  function renderTabs() {
    ["h-tabs1"].forEach(function (id) {
      var list = $(id);
      if (!list) return;
      list.innerHTML = "";
      S.tabs.forEach(function (t) { list.appendChild(tabRow(t, id === "h-tabs1")); });
    });
    var a = null;
    for (var i = 0; i < S.tabs.length; i++) if (S.tabs[i].active) a = S.tabs[i];
    urlInput.value = a && !a.isStart ? (hostOf(a.url) || a.url) : "";
    $("h-back").disabled = !(a && a.canBack);
    $("h-fwd").disabled = !(a && a.canFwd);
    /* スタートページ / 設定画面では共有を無効化（本家 Safari 準拠） */
    var shareable = !!a && !a.isStart && !!a.url && a.url.indexOf("/settings/") < 0 &&
      a.url.indexOf("fafarin") !== 0;
    $("h-share").disabled = !shareable;
    if (S.ab) S.ab.host = a && !a.isStart ? hostOf(a.url) : "";
  }
