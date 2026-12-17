
  /* ---------- DOM 構築（macOS 27 Safari 準拠レイアウト） ----------
     1 行目: トラフィックライト / サイド / 戻る進む / ホーム（カプセル） /
             中央アドレスピル（拡張アイコン=広告ブロッカー・再読込・翻訳）/
             共有・プライベート・新規タブ・タブ概要・ダウンロード（円進捗）
     2 行目: タブストリップ（選択タブ拡大 or 均等・二重/三重スタック）
     補助: セッション復元バー（"ask" モードで起動時表示） */
  var el = document.createElement("div");
  el.className = "hud";
  el.dataset.mode = "safari2";
  el.innerHTML =
    '<div class="hud-tb" id="h-tb">' +
      '<div class="tb-row main">' +
        '<div class="tl">' +
          '<button class="tl-dot tl-close" id="h-close" tabindex="-1" aria-label="閉じる">' +
            '<svg viewBox="0 0 10 10"><path d="M2.6 2.6l4.8 4.8M7.4 2.6L2.6 7.4"/></svg></button>' +
          '<button class="tl-dot tl-min" id="h-min" tabindex="-1" aria-label="最小化">' +
            '<svg viewBox="0 0 10 10"><path d="M2.2 5h5.6"/></svg></button>' +
          '<button class="tl-dot tl-zoom" id="h-zoom" tabindex="-1" aria-label="拡大/縮小">' +
            '<svg viewBox="0 0 10 10"><path d="M6.6 1.6h1.8v1.8M3.4 8.4H1.6V6.6M8.3 1.7 5.9 4.1M1.7 8.3l2.4-2.4"/></svg></button>' +
        '</div>' +
        '<button class="g" id="h-side" title="サイドバーの表示/非表示">' + GLYPHS.side + GLYPHS.chev + '</button>' +
        '<div class="g seg">' +
          '<button id="h-back" title="戻る">' + GLYPHS.back + '</button>' +
          '<i class="sep"></i>' +
          '<button id="h-fwd" title="進む">' + GLYPHS.fwd + '</button>' +
        '</div>' +
        '<div class="g"><button id="h-home" title="ホーム">' + GLYPHS.home + '</button></div>' +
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
          '<button id="h-dl" class="dln" title="ダウンロード">' + GLYPHS.dlring + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="tb-row tabbar"><div class="tabs" id="h-tabs1" data-layout="big"></div></div>' +
      '<div class="bbar" id="h-bbar"></div>' +
    '</div>' +
    '<div class="rbar" id="h-rbar" hidden></div>' +
    '<div class="fbar" id="h-fbar" hidden>' +
      '<span class="f-ic">' + GLYPHS.find + '</span>' +
      '<input id="h-find" placeholder="ページ内を検索" spellcheck="false" aria-label="ページ内を検索">' +
      '<span class="f-count" id="h-fcount"></span>' +
      '<button type="button" id="h-fprev" title="前へ（Shift+Enter）">' + GLYPHS.fwd.replace('viewBox="0 0 20 20"', 'viewBox="0 0 20 20" style="transform:rotate(180deg)"') + '</button>' +
      '<button type="button" id="h-fnext" title="次へ（Enter）">' + GLYPHS.fwd + '</button>' +
      '<button type="button" id="h-fclose" title="閉じる（Esc）">' + GLYPHS.stop + '</button>' +
    '</div>' +
    '<div class="lstat" id="h-lstat"></div>' +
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
  var PIN_GLYPH = '<svg viewBox="0 0 20 20"><path d="M10 2.8v6.4M7 9.2h6M10 9.2v7.6M6.6 16.8h6.8"/></svg>';
  function tabRow(t, small) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "tab" + (t.active ? " active" : "") + (t.pinned ? " pinned" : "") + (t.muted ? " muted" : "");
    b.title = (t.pinned ? "[ピン留め] " : "") + (t.isStart ? "スタートページ" : (t.title || ""));
    var ti = document.createElement("span");
    ti.className = "t-title";
    ti.textContent = t.isStart ? "スタートページ" : (t.title || hostOf(t.url));
    var x = document.createElement("span");
    x.className = "t-close";
    x.innerHTML = '<svg viewBox="0 0 10 10"><path d="M2.2 2.2l5.6 5.6M7.8 2.2L2.2 7.8"/></svg>';
    var pin = document.createElement("span");
    pin.className = "t-pin";
    pin.innerHTML = PIN_GLYPH;
    var aud = document.createElement("span");
    aud.className = "t-audio";
    aud.title = t.muted ? "ミュートを解除" : "タブをミュート";
    aud.innerHTML = GLYPHS.mute;
    aud.addEventListener("click", function (e) {
      e.stopPropagation();
      rpc("tabs.mute", { id: t.id, muted: !t.muted });
    });
    var gdot = document.createElement("span");
    gdot.className = "t-gdot";
    if (t.group != null) {
      b.classList.add("gtab");
      var g = null;
      for (var gi = 0; gi < (S.groups || []).length; gi++) {
        if (S.groups[gi].id === t.group) g = S.groups[gi];
      }
      if (g) gdot.style.background = g.color;
    }
    if (!small) b.appendChild(makeFav(t, !!t.isStart));
    b.appendChild(gdot);
    b.appendChild(ti);
    b.appendChild(aud);
    b.appendChild(pin);
    b.appendChild(x);
    b.addEventListener("click", function (e) {
      if (e.target.closest(".t-close")) {
        invoke("tabs.close", { id: t.id }).catch(function (err) {
          toast((err && err.message) || "このタブは閉じられません");
        });
        return;
      }
      if (!t.active) rpc("tabs.activate", { id: t.id });
    });
    /* タブ右クリック → ピン留め / グループ / 閉じる */
    b.addEventListener("contextmenu", function (e) {
      e.preventDefault();
      e.stopPropagation();
      showTabMenu(e.clientX, e.clientY, t);
    });
    return b;
  }
  function renderTabs() {
    /* 再構築中は幅アニメを無効化（追加・削除のたび全タブが縮んで見えるバグ対策） */
    ["h-tabs1"].forEach(function (id) {
      var list = $(id);
      if (!list) return;
      list.classList.add("no-anim");
      list.innerHTML = "";
      S.tabs.forEach(function (t) { list.appendChild(tabRow(t, id === "h-tabs1")); });
    });
    var a = null;
    for (var i = 0; i < S.tabs.length; i++) if (S.tabs[i].active) a = S.tabs[i];
    /* URL 欄は http(s) ページのときだけホスト表示（fafarin:// 内部ページでは空に） */
    urlInput.value = a && !a.isStart && /^https?:/i.test(a.url || "") ? (hostOf(a.url) || a.url) : "";
    $("h-back").disabled = !(a && a.canBack);
    $("h-fwd").disabled = !(a && a.canFwd);
    /* スタートページ / 設定画面では共有を無効化（本家 Safari 準拠） */
    var shareable = !!a && !a.isStart && !!a.url && a.url.indexOf("/settings/") < 0 &&
      a.url.indexOf("fafarin") !== 0;
    $("h-share").disabled = !shareable;
    if (S.ab) S.ab.host = a && !a.isStart ? hostOf(a.url) : "";
    applyLayout();
    /* 再構築のアニメ無効を描画確定後に解除 */
    setTimeout(function () {
      var l = $("h-tabs1");
      if (l) l.classList.remove("no-anim");
    }, 160);
  }