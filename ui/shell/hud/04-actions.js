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
      /* ドラッグ開始に伴うテキスト選択（青ハイライト）を抑止する */
      e.preventDefault();
      try { if (window.getSelection) window.getSelection().removeAllRanges(); } catch (err) {}
      rpc("window.drag");
    }
  });
  el.addEventListener("contextmenu", function (e) {
    /* ツールバー / ページ内の右クリック: 既定メニューを抑止し、
       空き領域では Safari 風のアプリメニューを出す */
    e.preventDefault();
    e.stopPropagation();
    var t = e.target;
    if (t === tb || (t.closest && (t.closest(".tb-row") || t.closest(".bbar")) && !t.closest("input, .tab, button, form"))) {
      showAppMenu(e.clientX, e.clientY);
    }
  });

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
    /* タブグループの追加先: 既存グループ + 新規作成 */
    var groupItems = [{ label: "新しいグループ…", action: function () {
      var a = null;
      for (var i2 = 0; i2 < S.tabs.length; i2++) if (S.tabs[i2].active) a = S.tabs[i2];
      if (a) rpc("groups.create", { tabId: a.id, name: "" });
    } }];
    (S.groups || []).forEach(function (g) {
      groupItems.push({ label: "「" + g.name + "」",
        icon: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="4.6" fill="' + (g.color || "#0a84ff") + '" stroke="none"/></svg>',
        action: function () {
          var a2 = null;
          for (var i3 = 0; i3 < S.tabs.length; i3++) if (S.tabs[i3].active) a2 = S.tabs[i3];
          if (a2) rpc("tabs.setGroup", { id: a2.id, group: g.id });
        } });
    });
    showMenu(r.right - 230, r.bottom + 6, [
      { label: "読書リストに追加", action: function () {
          var a = null;
          for (var i4 = 0; i4 < S.tabs.length; i4++) if (S.tabs[i4].active) a = S.tabs[i4];
          if (a && !a.isStart && a.url) {
            invoke("reading.add", { title: a.title || "", url: a.url })
              .then(function () { toast("読書リストに追加しました"); })
              .catch(function (err) { toast((err && err.message) || "追加できませんでした"); });
          } else toast(MAC_ONLY);
        } },
      { label: "ブックマークに追加…", key: "Ctrl+D", action: function () { addBookmarkForActive(); } },
      { label: "タブグループの追加先…", action: function () {
          var r2 = $("h-share").getBoundingClientRect();
          showMenu(r2.right - 230, r2.bottom + 6, groupItems);
        } },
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

  /* ---------- ナビゲーション補助ボタン（ホーム / プライベート） ---------- */
  $("h-home").addEventListener("click", function () { rpc("nav.start"); });
  $("h-priv").addEventListener("click", function () {
    toast("プライベートウィンドウは準備中です");
  });

  /* ---------- ダウンロード（円リング進捗 + ポップアップ） ---------- */
  var RING_LEN = 2 * Math.PI * 8.2;
  function setDlRing(pct) {
    /* HUD は Shadow DOM 内 → document ではなく el 配下を探す */
    var btn = $("h-dl");
    if (!btn) return;
    var f = btn.querySelector(".rf");
    if (!f) return;
    var p = Math.max(0, Math.min(1, pct || 0));
    f.style.strokeDashoffset = (RING_LEN * (1 - p)).toFixed(1);
    btn.classList.toggle("done", p >= 1);
  }
  setDlRing(0);
  function renderDlPop() {
    var pop = $("h-pop");
    pop.innerHTML = "";
    pop.dataset.kind = "dl";
    var t = document.createElement("div");
    t.className = "pop-title";
    t.textContent = "ダウンロード";
    pop.appendChild(t);
    if (S.dl && (S.dl.name || S.dl.pct > 0)) {
      var row = document.createElement("div");
      row.className = "pop-row";
      var ic = document.createElement("span");
      ic.className = "ext-ic";
      ic.style.background = "#0a84ff";
      ic.textContent = "↓";
      var nm = document.createElement("span");
      nm.className = "ext-name";
      nm.textContent = (S.dl.name || "ファイル") +
        (S.dl.done ? " — 完了" : " — " + Math.round((S.dl.pct || 0) * 100) + "%");
      row.append(ic, nm);
      pop.appendChild(row);
    } else {
      var e = document.createElement("div");
      e.className = "pop-empty";
      e.textContent = "ダウンロードはまだありません";
      pop.appendChild(e);
    }
  }
  $("h-dl").addEventListener("click", function () {
    var pop = $("h-pop");
    if (!pop.hidden) { closeMenus(); return; }
    closeMenus();
    renderDlPop();
    var r = $("h-dl").getBoundingClientRect();
    pop.style.left = Math.max(8, Math.min(window.innerWidth - 276, r.right - 268)) + "px";
    pop.style.top = (r.bottom + 6) + "px";
    pop.hidden = false;
    $("h-scrim").hidden = false;
    hudEl.classList.add("menu-open");
  });

  /* ---------- セッション復元バー（"ask" モード・上からポップアップ） ---------- */
  function showRestoreBar(count) {
    var bar = $("h-rbar");
    if (!bar) return;
    S.restoreBarShown = true;
    bar.innerHTML = "";
    var msg = document.createElement("span");
    msg.className = "rb-msg";
    msg.textContent = "前回終了時のタブ " + count + " 個を復元しますか？";
    var ok = document.createElement("button");
    ok.type = "button";
    ok.className = "rb-ok";
    ok.textContent = "復元する";
    ok.addEventListener("click", function () {
      bar.hidden = true;
      rpc("session.restore");
    });
    var no = document.createElement("button");
    no.type = "button";
    no.className = "rb-no";
    no.textContent = "復元しない";
    no.addEventListener("click", function () {
      bar.hidden = true;
      rpc("session.dismiss");
    });
    bar.append(msg, ok, no);
    bar.hidden = false;
    if (bar.animate) bar.animate(
      [{ opacity: 0, transform: "translate(-50%,-10px)" }, { opacity: 1, transform: "translate(-50%,0)" }],
      { duration: 240, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" });
  }
  function hideRestoreBar() {
    var bar = $("h-rbar");
    if (bar) bar.hidden = true;
  }

  /* ---------- タブ右クリックメニュー（ピン留め / 複製 / ミュート / グループ / 閉じる） ---------- */
  function showTabMenu(x, y, t) {
    var items = [];
    items.push({
      label: t.pinned ? "ピン留めを解除" : "タブをピン留め",
      action: function () { rpc("tabs.pin", { id: t.id, pinned: !t.pinned }); }
    });
    if (!t.isStart) {
      items.push({ label: "タブを複製", action: function () { rpc("tabs.duplicate", { id: t.id }); } });
      items.push({ label: t.muted ? "タブのミュートを解除" : "タブをミュート",
        action: function () { rpc("tabs.mute", { id: t.id, muted: !t.muted }); } });
    }
    var groups = S.groups || [];
    var sub = [];
    sub.push({
      label: "新しいグループに追加",
      action: function () { rpc("groups.create", { tabId: t.id, name: "" }); }
    });
    groups.forEach(function (g) {
      if (t.group === g.id) {
        sub.push({
          label: "「" + g.name + "」から外す",
          check: true,
          action: function () { rpc("tabs.setGroup", { id: t.id, group: null }); }
        });
      } else {
        sub.push({
          label: "「" + g.name + "」へ追加",
          icon: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="4.6" fill="' + (g.color || "#0a84ff") + '" stroke="none"/></svg>',
          action: function () { rpc("tabs.setGroup", { id: t.id, group: g.id }); }
        });
      }
    });
    sub.forEach(function (it, ix) {
      if (ix === 1) items.push({ sep: true });
      items.push(it);
    });
    items.push({ sep: true });
    items.push({
      label: t.pinned ? "ピン留め中のため閉じません" : "タブを閉じる",
      disabled: !!t.pinned,
      action: function () {
        invoke("tabs.close", { id: t.id }).catch(function (err) {
          toast((err && err.message) || "このタブは閉じられません");
        });
      }
    });
    showMenu(x, y, items);
  }

  /* ---------- タブレイアウトエンジン ----------
     big  : 選択タブがStrip の 55% 前後（右側寄り・左端を縮めて入り切らせる）
     equal: 全部均等（入りきらない時は全タブが小さくなる）
     stack: 1〜3 段（大きさを変えずに 二重/三重タブで入り切らせる）
     ドラッグ: 選択タブの端 → 選択タブ幅を変更 / 非選択の端 → 非選択全部の幅を変更 */
  var TAB_H = 22, ROW_GAP = 3;
  function applyLayout() {
    var strip = $("h-tabs1");
    if (!strip) return;
    strip.dataset.layout = S.layout === "equal" ? "equal" : "big";
    var tabs = strip.querySelectorAll(".tab");
    var n = tabs.length;
    if (!n) return;
    var W = strip.clientWidth || strip.getBoundingClientRect().width;
    if (!W) { setTimeout(applyLayout, 60); return; }
    var gap = 4;
    var actEl = strip.querySelector(".tab.active");
    var actIdx = actEl ? Array.prototype.indexOf.call(tabs, actEl) : -1;
    var i = actIdx >= 0 ? n - 1 : n;
    /* 丸め誤差で折り返しが発生しないよう 1px の余白を残す */
    var avail = W - (n - 1) * gap - 1;
    var actW = 0, inactW = 0, rows = 1;
    var dragged = S.twAct > 0 || S.twInact > 0;

    if (S.layout === "big" && actEl) {
      /* 理想: 選択 55% / 非選択は残りを等分（最小幅を下回ったら選択側を縮める） */
      inactW = i > 0 ? Math.min(Math.max(avail * 0.45 / i, 34), 150) : 0;
      actW = avail - inactW * i;
      if (actW < 90) {
        actW = Math.max(64, Math.min(avail * 0.6, avail - 34 * i));
        inactW = i > 0 ? (avail - actW) / i : 0;
        if (inactW < 20 && i > 0) { inactW = Math.max(20, (avail - actW) / i); }
      }
      /* ドラッグ確定幅があれば優先（選択タブ or 非選択全体のいずれか一方） */
      if (S.twAct > 0) {
        actW = Math.max(64, Math.min(S.twAct, avail - 24 * i));
        inactW = i > 0 ? (avail - actW) / i : 0;
      } else if (S.twInact > 0 && i > 0) {
        inactW = Math.max(24, Math.min(S.twInact, (avail - 64) / i));
        actW = Math.max(64, avail - inactW * i);
      }
      /* 非選択タブが狭すぎる（72px 未満）なら、大きさを変えずに段組み（二重/三重） */
      if (!dragged && i > 0 && inactW < 72 && S.stack > 1) {
        rows = Math.min(S.stack, Math.ceil(n / Math.max(1, Math.floor(W / 110))));
        if (rows < 2) rows = 1;
      }
    } else {
      /* 全部均等: 全体が小さくなってでも入り切らせる。最小幅でも入りきらない時だけ段組み */
      if (n * 44 > avail && S.stack > 1) {
        rows = Math.min(S.stack, Math.ceil(n / Math.max(1, Math.floor(W / 110))));
        if (rows < 2) rows = 1;
      }
    }

    if (rows > 1) {
      /* 二重/三重タブ: 段で分ける。big では選択タブの段だけ選択タブを広く */
      var perRow = Math.ceil(n / rows);
      tabs.forEach(function (el2, k) {
        var r = Math.floor(k / perRow);
        var inRow = Math.min(perRow, n - r * perRow);
        var w;
        if (S.layout === "big" && el2 === actEl) {
          var others = inRow - 1;
          w = others > 0 ? Math.min(avail * 0.55, avail - 96 * others) : avail;
          if (others > 0 && (avail - w) / others < 44) w = avail - 44 * others;
        } else if (S.layout === "big" && actIdx >= 0 && Math.floor(actIdx / perRow) === r) {
          /* 選択タブと同じ段: 選択タブの残りを等分（actEl 側と同じ式で整合させる） */
          var others2 = inRow - 1;
          var aInRow = others2 > 0 ? Math.min(avail * 0.55, avail - 96 * others2) : avail;
          if (others2 > 0 && (avail - aInRow) / others2 < 44) aInRow = avail - 44 * others2;
          w = others2 > 0 ? (avail - aInRow) / others2 : 0;
        } else {
          w = avail / inRow;
        }
        el2.style.flex = "0 0 " + w.toFixed(1) + "px";
      });
    } else if (S.layout === "big" && actEl) {
      tabs.forEach(function (el2) {
        el2.style.flex = el2 === actEl ? "0 0 " + actW.toFixed(1) + "px" : "0 0 " + inactW.toFixed(1) + "px";
      });
    } else {
      /* equal: CSS の flex:1 1 0 で全部が均等に縮む。ユーザー幅があれば px 適用 */
      if (S.twInact > 0 && S.layout === "equal") {
        var w2 = Math.max(34, Math.min(S.twInact, W - 12));
        tabs.forEach(function (el2) { el2.style.flex = "0 0 " + w2.toFixed(1) + "px"; });
        rows = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(W / (w2 + gap)))));
      } else {
        tabs.forEach(function (el2) { el2.style.flex = ""; });
      }
    }

    /* タブバー段の高さ（単段 32px / 複数段は行数 × 幅）と HUD 全高を更新 */
    var tabbarH = rows > 1 ? rows * TAB_H + (rows - 1) * ROW_GAP + 14 : 32;
    hudEl.style.setProperty("--tabbar-h", tabbarH + "px");
    try {
      document.documentElement.style.setProperty("--fafarin-hud-h", (52 + tabbarH) + "px");
    } catch (e) {}
  }

  /* 端ドラッグでタブ幅を変更（big モードのみ） */
  (function tabEdgeDrag() {
    var strip = $("h-tabs1");
    if (!strip) return;
    var drag = null;
    function nearEdge(e) {
      var t = e.target.closest ? e.target.closest(".tab") : null;
      if (!t || S.layout !== "big") return null;
      var r = t.getBoundingClientRect();
      if (e.clientX - r.left <= 5) return { t: t, edge: "L" };
      if (r.right - e.clientX <= 5) return { t: t, edge: "R" };
      return null;
    }
    strip.addEventListener("pointermove", function (e) {
      if (drag) return;
      var h = nearEdge(e);
      strip.style.cursor = h ? "ew-resize" : "";
    });
    strip.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      var h = nearEdge(e);
      if (!h) return;
      e.preventDefault();
      var tabs = strip.querySelectorAll(".tab");
      var n = tabs.length;
      var actEl = strip.querySelector(".tab.active");
      var i = actEl ? n - 1 : n;
      var W = strip.clientWidth;
      var avail = W - (n - 1) * 4;
      var onAct = h.t === actEl;
      drag = {
        x: e.clientX, onAct: onAct, i: i, avail: avail,
        act: S.twAct > 0 ? S.twAct : (actEl ? actEl.getBoundingClientRect().width : 0),
        inact: S.twInact > 0 ? S.twInact :
          (i > 0 ? (avail - (actEl ? actEl.getBoundingClientRect().width : 0)) / i : 0)
      };
      try { strip.setPointerCapture(e.pointerId); } catch (e2) {}
    });
    strip.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x;
      if (drag.onAct) {
        S.twAct = Math.max(64, Math.min(drag.act + dx, drag.avail - 24 * drag.i));
        S.twInact = 0;
      } else {
        S.twInact = Math.max(24, Math.min(drag.inact + dx / Math.max(1, drag.i), drag.avail * 0.7));
        S.twAct = 0;
      }
      applyLayout();
    });
    ["pointerup", "pointercancel"].forEach(function (ev) {
      strip.addEventListener(ev, function () {
        if (!drag) return;
        drag = null;
        /* 決めた幅を設定へ永続化（もう一方は自動に戻る） */
        invoke("settings.set", { patch: { tab_w_act: S.twAct, tab_w_inact: S.twInact } })
          .catch(function () {});
      });
    });
  })();

  /* ---------- 広告ブロッカー（🛡️ ポップアップ + 長押し恒久除外） ---------- */
  function fmtBytes(b) {
    if (!b || b <= 0) return "0 MB";
    if (b < 1024 * 1024) return Math.round(b / 1024) + " KB";
    if (b < 1024 * 1024 * 1024) return (b / (1024 * 1024)).toFixed(1).replace(".0", "") + " MB";
    return (b / (1024 * 1024 * 1024)).toFixed(2) + " GB";
  }
  function fmtTime(ms) {
    if (!ms || ms <= 0) return "0 秒";
    var s = Math.round(ms / 1000);
    if (s < 60) return s + " 秒";
    var m = Math.floor(s / 60);
    if (m < 60) return m + " 分" + (s % 60 ? (s % 60) + " 秒" : "");
    return Math.floor(m / 60) + " 時間" + (m % 60 ? m % 60 + " 分" : "");
  }
  function activeHost() {
    var a = null;
    for (var i = 0; i < S.tabs.length; i++) if (S.tabs[i].active) a = S.tabs[i];
    return a && !a.isStart && a.url ? hostOf(a.url) : "";
  }
  function abRow(cap, val) {
    var d = document.createElement("div");
    d.style.cssText = "display:flex;align-items:baseline;justify-content:space-between;gap:10px;padding:3px 6px";
    var a = document.createElement("span");
    a.style.cssText = "font-size:11.5px;color:#86868b";
    a.textContent = cap;
    var b = document.createElement("b");
    b.style.cssText = "font-size:13px;font-weight:600;font-variant-numeric:tabular-nums";
    b.textContent = val;
    d.append(a, b);
    return d;
  }
  function refreshAdb() {
    return invoke("blocker.stats").then(function (v) {
      if (!v) return v;
      S.ab.enabled = !!v.enabled;
      S.ab.total = v.total || 0;
      S.ab.bytes = v.bytes || 0;
      S.ab.timeSavedMs = v.timeSavedMs || 0;
      S.ab.host = v.host || "";
      S.ab.tabOff = !!v.tabOff;
      S.ab.exclusions = v.exclusions || [];
      S.ab.loaded = true;
      var pop = $("h-pop");
      if (!pop.hidden && pop.dataset.kind === "adblock") renderAdblockPop();
      return v;
    }).catch(function () {});
  }
  function renderAdblockPop() {
    var pop = $("h-pop");
    pop.innerHTML = "";
    pop.dataset.kind = "adblock";
    var t = document.createElement("div");
    t.className = "pop-title";
    t.style.cssText = "display:flex;align-items:center;justify-content:space-between;padding:2px 6px 8px";
    var tl = document.createElement("span");
    tl.textContent = "広告ブロッカー";
    var sw = document.createElement("button");
    sw.type = "button";
    sw.className = "switch" + (S.ab.enabled ? " on" : "");
    sw.setAttribute("aria-label", "広告ブロッカーのオン/オフ");
    sw.addEventListener("click", function () {
      var on = !sw.classList.contains("on");
      invoke("blocker.setEnabled", { enabled: on }).then(function () {
        toast(on ? "広告ブロッカーをオンにしました（サイト除外を解消）" : "広告ブロッカーをオフにしました");
        refreshAdb();
      });
    });
    t.append(tl, sw);
    pop.appendChild(t);

    var host2 = S.ab.host || activeHost();
    if (host2) {
      var site = document.createElement("div");
      site.className = "pop-row";
      var ic = document.createElement("span");
      ic.className = "ext-ic";
      ic.style.background = favColor(host2);
      ic.textContent = host2.charAt(0).toUpperCase();
      var nm = document.createElement("span");
      nm.className = "ext-name";
      nm.textContent = host2;
      var excluded = (S.ab.exclusions || []).indexOf(host2) >= 0;
      var st2 = document.createElement("span");
      st2.style.cssText = "font-size:11px;color:#86868b;flex:none";
      st2.textContent = excluded ? "常にオフ" : (S.ab.tabOff ? "このタブのみオフ" : "ブロック中");
      site.append(ic, nm, st2);
      pop.appendChild(site);
      if (S.ab.enabled && !excluded) {
        var act = document.createElement("button");
        act.type = "button";
        act.className = "pop-link";
        act.textContent = S.ab.tabOff ? "このタブでブロックを再開" : "このタブではブロックしない（一時）";
        act.addEventListener("click", function () {
          var off = !S.ab.tabOff;
          invoke("blocker.setTab", { off: off }).then(function () {
            toast(off ? "このタブでは広告をブロックしません（タブを閉じると元に戻る）" : "このタブで広告ブロックを再開しました");
            refreshAdb();
          });
        });
        pop.appendChild(act);
      }
    }

    var stats = document.createElement("div");
    stats.style.cssText = "border-top:1px solid rgba(0,0,0,.12);margin-top:8px;padding-top:6px";
    stats.appendChild(abRow("ブロックした広告（累計）", String(S.ab.total).replace(/\B(?=(\d{3})+(?!\d))/g, ",") + " 個"));
    stats.appendChild(abRow("解放されたメモリ（推定）", fmtBytes(S.ab.bytes)));
    stats.appendChild(abRow("節約された時間（推定）", fmtTime(S.ab.timeSavedMs)));
    pop.appendChild(stats);

    var foot = document.createElement("div");
    foot.className = "pop-foot";
    var hint = document.createElement("div");
    hint.style.cssText = "font-size:11px;color:#86868b;padding:0 6px 2px";
    hint.textContent = "ヒント: シールドを長押しすると、このサイトの広告ブロックを常にオフにできます。";
    foot.appendChild(hint);
    pop.appendChild(foot);
  }
  /* 長押し → 恒久除外（蓄積リングエフェクト）。短押し → ポップアップ */
  var lpDoneAt = 0;
  (function shieldLongPress() {
    var btn = $("h-shield"), raf = 0, t0 = 0;
    function stop(done) {
      cancelAnimationFrame(raf);
      btn.classList.remove("pressing");
      if (done) {
        btn.classList.add("done");
        setTimeout(function () { btn.classList.remove("done"); btn.style.removeProperty("--p"); }, 650);
      } else {
        btn.style.removeProperty("--p");
      }
    }
    btn.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      t0 = Date.now();
      btn.classList.add("pressing");
      var tick = function () {
        var p = Math.min(100, ((Date.now() - t0) / 650) * 100);
        btn.style.setProperty("--p", p.toFixed(1));
        if (p >= 100) {
          stop(true);
          lpDoneAt = Date.now();
          var host2 = activeHost();
          if (!host2) { toast("除外できるサイトがありません"); return; }
          invoke("blocker.excludeSite", { host: host2 }).then(function () {
            toast(host2 + " の広告ブロックを常にオフにしました（オンに切り替えるまで有効）");
            refreshAdb();
          });
          return;
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) {
      btn.addEventListener(ev, function () { if (btn.classList.contains("pressing")) stop(false); });
    });
  })();
  $("h-shield").addEventListener("click", function () {
    if (Date.now() - lpDoneAt < 800) return; /* 長押し直後のクリックは無視 */
    var pop = $("h-pop");
    if (!pop.hidden) { closeMenus(); return; }
    closeMenus();
    renderAdblockPop();
    var r = $("h-shield").getBoundingClientRect();
    pop.style.left = Math.max(8, Math.min(window.innerWidth - 276, r.right - 268)) + "px";
    pop.style.top = (r.bottom + 8) + "px";
    pop.hidden = false;
    $("h-scrim").hidden = false;
    hudEl.classList.add("menu-open");
    refreshAdb();
    if (pop.animate) pop.animate(
      [{ opacity: 0, transform: "translateY(-4px) scale(.97)" }, { opacity: 1, transform: "translateY(0) scale(1)" }],
      { duration: 150, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" });
  });
  $("h-scrim").addEventListener("pointerdown", closeMenus);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !$("h-fbar").hidden) { closeFind(); return; }
    if (e.key === "Escape") closeMenus();
  });

  /* ================================================================
     Safari 互換機能（本家 Mac 版 Safari にある機能の追加）
     ================================================================ */

  /* ---------- ブックマーク / 読書リスト（エンジン側と共有） ---------- */
  S.bookmarks = [];
  function addBookmarkForActive() {
    var a = null;
    for (var i = 0; i < S.tabs.length; i++) if (S.tabs[i].active) a = S.tabs[i];
    if (!a || a.isStart || !a.url) { toast("このページはブックマークできません"); return; }
    invoke("bookmarks.add", { title: a.title || "", url: a.url })
      .then(function () { toast("「" + (a.title || hostOf(a.url)) + "」をブックマークに追加しました"); })
      .catch(function (err) { toast((err && err.message) || "追加できませんでした"); });
  }
  function renderBbar() {
    var bar = $("h-bbar");
    if (!bar) return;
    bar.innerHTML = "";
    var list = S.bookmarks || [];
    if (!list.length) {
      var e = document.createElement("span");
      e.className = "bb-empty";
      e.textContent = "ブックマークはまだありません（Ctrl+D で追加）";
      bar.appendChild(e);
      return;
    }
    list.forEach(function (bm) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "bb-item";
      b.title = bm.title + (bm.url ? "\n" + bm.url : "");
      var img = document.createElement("img");
      img.onerror = function () {
        var f = document.createElement("span");
        f.className = "bb-letter";
        f.textContent = (bm.title || "•").charAt(0).toUpperCase();
        f.style.background = favColor(hostOf(bm.url) || bm.title);
        img.replaceWith(f);
      };
      img.src = faviconOf(bm.url);
      var nm = document.createElement("span");
      nm.className = "bb-name";
      nm.textContent = bm.title || hostOf(bm.url);
      b.append(img, nm);
      b.addEventListener("click", function () { rpc("nav.url", { input: bm.url }); });
      b.addEventListener("contextmenu", function (ev) {
        ev.preventDefault();
        showMenu(ev.clientX, ev.clientY, [
          { label: "新しいタブで開く", action: function () { rpc("tabs.create", { url: bm.url }); } },
          { sep: true },
          { label: "ブックマークから削除", action: function () {
              invoke("bookmarks.remove", { url: bm.url }).catch(function () {});
            } }
        ]);
      });
      bar.appendChild(b);
    });
  }
  function applyBbar() {
    hudEl.dataset.bbar = S.bbarOn ? "1" : "0";
    renderBbar();
    applyLayout();
  }

  /* ---------- アプリメニュー（ツールバー空き領域の右クリック・Safari のメニューバー相当） ---------- */
  function showAppMenu(x, y) {
    var a = null;
    for (var i = 0; i < S.tabs.length; i++) if (S.tabs[i].active) a = S.tabs[i];
    var zoomPct = Math.round(((a && a.zoom ? a.zoom : 1) * 100));
    showMenu(x, y, [
      { label: "新しいタブ", key: "Ctrl+T", action: function () { rpc("tabs.create"); } },
      { label: "閉じたタブを開く", key: "Ctrl+Shift+T", action: function () { rpc("tabs.reopen"); } },
      { sep: true },
      { label: "ページ内を検索…", key: "Ctrl+F", icon: GLYPHS.find, action: function () { openFind(); } },
      { label: "プリント…", key: "Ctrl+P", icon: GLYPHS.print, action: function () { try { window.print(); } catch (e) {} } },
      { sep: true },
      { label: "拡大", key: "Ctrl+ +", icon: GLYPHS.zin, action: function () { zoomBy(0.1); } },
      { label: "縮小", key: "Ctrl+ −", icon: GLYPHS.zout, action: function () { zoomBy(-0.1); } },
      { label: "実際のサイズ", key: "Ctrl+0", action: function () { zoomTo(1); } },
      { sep: true },
      { label: S.bbarOn ? "ブックマークバーを隠す" : "ブックマークバーを表示", key: "Ctrl+Shift+B",
        action: function () { toggleBbar(); } },
      { label: "フルスクリーン", key: "F11", icon: GLYPHS.fs, action: function () { rpc("window.fullscreen"); } },
      { sep: true },
      { label: "Web インスペクタを表示", icon: GLYPHS.dev, action: function () { rpc("dev.open"); } },
      { label: "ページのソースを表示", icon: GLYPHS.src, action: function () { rpc("dev.source"); } },
      { sep: true },
      { label: "設定…", icon: GLYPHS.gear, action: function () { rpc("nav.url", { input: "fafarin://localhost/settings/index.html" }); } }
    ]);
  }

  /* ---------- 戻る / 進む の長押し・右クリック履歴メニュー ---------- */
  function showHistoryMenu(btn, dir) {
    invoke("nav.history", { dir: dir }).then(function (v) {
      var items = (v && v.items || []).map(function (it) {
        return { label: it.title || hostOf(it.url), icon: GLYPHS.clock,
          action: function () { rpc("nav.url", { input: it.url }); } };
      });
      if (!items.length) {
        items = [{ label: dir === "fwd" ? "進む先の履歴はありません" : "戻る履歴はありません", disabled: true }];
      }
      var r = btn.getBoundingClientRect();
      showMenu(r.left, r.bottom + 6, items);
    }).catch(function () {});
  }
  [["h-back", "back"], ["h-fwd", "fwd"]].forEach(function (pair) {
    var btn = $(pair[0]);
    if (!btn) return;
    btn.addEventListener("contextmenu", function (e) {
      e.preventDefault();
      e.stopPropagation();
      showHistoryMenu(btn, pair[1]);
    });
    /* 長押し（420ms）でも履歴メニュー */
    var lpT = 0;
    btn.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      lpT = setTimeout(function () { showHistoryMenu(btn, pair[1]); }, 420);
    });
    ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) {
      btn.addEventListener(ev, function () { clearTimeout(lpT); });
    });
  });

  /* ---------- 再読み込みボタン右クリック: 再読み込み / 停止 ---------- */
  $("h-reload").addEventListener("contextmenu", function (e) {
    e.preventDefault();
    e.stopPropagation();
    var r = $("h-reload").getBoundingClientRect();
    showMenu(r.left - 40, r.bottom + 6, [
      { label: "ページを再読み込み", key: "Ctrl+R", icon: GLYPHS.reload, action: function () { rpc("nav.reload"); } },
      { label: "読み込みを停止", key: "Esc", icon: GLYPHS.stop, action: function () { rpc("nav.stop"); } }
    ]);
  });

  /* ---------- ページズーム（Ctrl + / − / 0・タブ単位で永続化） ---------- */
  function zoomBy(delta) {
    var a = null;
    for (var i = 0; i < S.tabs.length; i++) if (S.tabs[i].active) a = S.tabs[i];
    var cur = (a && a.zoom) || 1;
    var next = Math.max(0.25, Math.min(5, Math.round((cur + delta) * 20) / 20));
    zoomTo(next);
  }
  function zoomTo(z) {
    rpc("page.zoom", { pct: z * 100 });
    applyZoomLocal(z);
    toast(Math.round(z * 100) + "%", 900);
  }
  function applyZoomLocal(z) {
    try {
      document.documentElement.style.zoom = String(z);
      /* HUD 自体はズームの影響を受けないよう逆ズームで相殺 */
      host.style.zoom = z > 0 ? String(1 / z) : "";
    } catch (e) {}
  }

  /* ---------- ページ内検索（Ctrl+F・CSS Custom Highlight API） ---------- */
  var findState = { matches: [], idx: 0, ranges: [] };
  function openFind() {
    var bar = $("h-fbar");
    if (!bar) return;
    bar.hidden = false;
    var inp = $("h-find");
    inp.focus();
    inp.select();
    if (bar.animate) bar.animate(
      [{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "translateY(0)" }],
      { duration: 160, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" });
  }
  function closeFind() {
    var bar = $("h-fbar");
    if (bar) bar.hidden = true;
    clearFindMarks();
    var inp = $("h-find");
    if (inp) inp.value = "";
    $("h-fcount").textContent = "";
    try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) {}
  }
  function clearFindMarks() {
    try {
      if (window.CSS && CSS.highlights) {
        CSS.highlights.delete("fafarin-find");
        CSS.highlights.delete("fafarin-find-cur");
      }
    } catch (e) {}
    findState.matches = []; findState.idx = 0;
  }
  function collectTextNodes(rootNode) {
    var walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        var p = n.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        if (p.closest && p.closest("#fafarin-hud-host")) return NodeFilter.FILTER_REJECT;
        var tag = p.tagName || "";
        if (tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT") return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var out = [], n;
    while ((n = walker.nextNode())) out.push(n);
    return out;
  }
  function runFind(q) {
    clearFindMarks();
    if (!q || q.length < 1) { $("h-fcount").textContent = ""; return; }
    var ql = q.toLowerCase();
    var nodes = collectTextNodes(document.body || document.documentElement);
    var ranges = [];
    for (var i = 0; i < nodes.length && ranges.length < 500; i++) {
      var text = nodes[i].nodeValue;
      var low = text.toLowerCase();
      var pos = 0;
      while (ranges.length < 500) {
        var at = low.indexOf(ql, pos);
        if (at < 0) break;
        var r = document.createRange();
        r.setStart(nodes[i], at);
        r.setEnd(nodes[i], at + ql.length);
        ranges.push(r);
        pos = at + ql.length;
      }
    }
    findState.matches = ranges;
    findState.idx = ranges.length ? 0 : -1;
    updateFindCount();
    if (ranges.length && window.CSS && CSS.highlights) {
      try {
        var hl = new Highlight.apply(null, ranges);
        CSS.highlights.set("fafarin-find", hl);
        var cur = new Highlight(ranges[0]);
        CSS.highlights.set("fafarin-find-cur", cur);
      } catch (e) {}
    }
  }
  function updateFindCount() {
    var c = $("h-fcount");
    var n = findState.matches.length;
    c.textContent = n ? (findState.idx + 1) + " / " + n : (findState.idx === -1 && n === 0 ? "0 件" : "");
  }
  function findNext(back) {
    var n = findState.matches.length;
    if (!n) return;
    findState.idx = (findState.idx + (back ? -1 : 1) + n) % n;
    updateFindCount();
    if (window.CSS && CSS.highlights) {
      try { CSS.highlights.set("fafarin-find-cur", new Highlight(findState.matches[findState.idx])); } catch (e) {}
    }
    try {
      var r = findState.matches[findState.idx].getBoundingClientRect();
      if (r.top < 90 || r.bottom > window.innerHeight - 40) {
        window.scrollBy({ top: r.top - window.innerHeight / 2, behavior: "smooth" });
      }
    } catch (e) {}
  }
  var findT = 0;
  $("h-find").addEventListener("input", function () {
    clearTimeout(findT);
    var v = this.value;
    findT = setTimeout(function () { runFind(v); }, 180);
  });
  $("h-find").addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); findNext(e.shiftKey); }
  });
  $("h-fnext").addEventListener("click", function () { findNext(false); });
  $("h-fprev").addEventListener("click", function () { findNext(true); });
  $("h-fclose").addEventListener("click", closeFind);
  /* 検索ハイライトのスタイル（::highlight() はドキュメント側に置く必要がある） */
  var findStyle = document.createElement("style");
  findStyle.textContent =
    "::highlight(fafarin-find) { background: rgba(255,214,10,.45); color: inherit; }" +
    "::highlight(fafarin-find-cur) { background: rgba(255,159,10,.85); color: #fff; }";
  try { document.head.appendChild(findStyle); } catch (e) { root.appendChild(findStyle); }

  /* ---------- リンクホバー ステータスバー（左下に URL） ---------- */
  var lstatT = 0;
  document.addEventListener("mouseover", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    var el2 = $("h-lstat");
    if (!el2) return;
    if (a && a.href && !a.href.startsWith("javascript:")) {
      el2.textContent = a.href;
      el2.classList.add("show");
      clearTimeout(lstatT);
    } else {
      clearTimeout(lstatT);
      lstatT = setTimeout(function () { el2.classList.remove("show"); }, 120);
    }
  }, true);

  /* ---------- キーボードショートカット（Safari 互換・Windows キー表記） ---------- */
  document.addEventListener("keydown", function (e) {
    var mod = e.ctrlKey || e.metaKey;
    if (!mod) {
      if (e.key === "F11") { e.preventDefault(); rpc("window.fullscreen"); }
      return;
    }
    var k = e.key.toLowerCase();
    if (k === "f" && !e.shiftKey) { e.preventDefault(); openFind(); }
    else if (k === "p" && !e.shiftKey) { e.preventDefault(); try { window.print(); } catch (err) {} }
    else if (k === "d" && !e.shiftKey) { e.preventDefault(); addBookmarkForActive(); }
    else if (k === "t" && e.shiftKey) { e.preventDefault(); rpc("tabs.reopen"); }
    else if (k === "t" && !e.shiftKey) { e.preventDefault(); rpc("tabs.create"); }
    else if (k === "w" && !e.shiftKey) { e.preventDefault(); rpc("tabs.close"); }
    else if (k === "r" && !e.shiftKey) { e.preventDefault(); rpc("nav.reload"); }
    else if (k === "l" && !e.shiftKey) { e.preventDefault(); urlInput.focus(); }
    else if (k === "b" && e.shiftKey) { e.preventDefault(); toggleBbar(); }
    else if (k === "+" || k === "=") { e.preventDefault(); zoomBy(0.1); }
    else if (k === "-" || k === "_") { e.preventDefault(); zoomBy(-0.1); }
    else if (k === "0") { e.preventDefault(); zoomTo(1); }
  });

  /* ---------- ブックマークバー表示切替（設定へ永続化） ---------- */
  function toggleBbar() {
    S.bbarOn = !S.bbarOn;
    applyBbar();
    invoke("settings.set", { patch: { bookmarks_bar: S.bbarOn } }).catch(function () {});
    toast(S.bbarOn ? "ブックマークバーを表示しました" : "ブックマークバーを隠しました");
  }