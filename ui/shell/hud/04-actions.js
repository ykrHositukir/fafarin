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
      { label: "読書リストに追加", action: function () { toast("読書リストに追加しました"); } },
      { label: "ブックマークに追加…", key: "⌘D", action: function () { toast("ブックマークに追加しました"); } },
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

  /* ---------- タブ右クリックメニュー（ピン留め / グループ / 閉じる） ---------- */
  function showTabMenu(x, y, t) {
    var items = [];
    items.push({
      label: t.pinned ? "ピン留めを解除" : "タブをピン留め",
      action: function () { rpc("tabs.pin", { id: t.id, pinned: !t.pinned }); }
    });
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

    var host = S.ab.host || activeHost();
    if (host) {
      var site = document.createElement("div");
      site.className = "pop-row";
      var ic = document.createElement("span");
      ic.className = "ext-ic";
      ic.style.background = favColor(host);
      ic.textContent = host.charAt(0).toUpperCase();
      var nm = document.createElement("span");
      nm.className = "ext-name";
      nm.textContent = host;
      var excluded = (S.ab.exclusions || []).indexOf(host) >= 0;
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
          var host = activeHost();
          if (!host) { toast("除外できるサイトがありません"); return; }
          invoke("blocker.excludeSite", { host: host }).then(function () {
            toast(host + " の広告ブロックを常にオフにしました（オンに切り替えるまで有効）");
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
    if (e.key === "Escape") closeMenus();
  });