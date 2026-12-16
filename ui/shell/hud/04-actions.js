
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

  /* ---------- ナビゲーション補助ボタン（ホーム / iCloud / DL / プライベート） ---------- */
  $("h-home").addEventListener("click", function () { rpc("nav.start"); });
  $("h-priv").addEventListener("click", function () {
    toast("プライベートウィンドウは準備中です");
  });
  $("h-cloud").addEventListener("click", function () {
    var pop = $("h-pop");
    if (!pop.hidden) { closeMenus(); return; }
    closeMenus();
    pop.innerHTML = "";
    var t = document.createElement("div");
    t.className = "pop-title";
    t.textContent = "iCloud タブ";
    pop.appendChild(t);
    var lw = document.createElement("div");
    lw.className = "pop-list";
    pop.appendChild(lw);
    [["TOSHIB's iPhone", "(4) The Verge × Elon — YouTube"], ["iPad", "StudyStream | Study Together"]].forEach(function (row) {
      var r = document.createElement("button");
      r.type = "button";
      r.className = "pop-row";
      var ic = document.createElement("span");
      ic.className = "ext-ic";
      ic.style.background = "#5b8def";
      ic.textContent = row[0].charAt(0);
      var nm = document.createElement("span");
      nm.className = "ext-name";
      nm.textContent = row[0] + " — " + row[1];
      r.append(ic, nm);
      r.addEventListener("click", function () { closeMenus(); toast("iCloud タブはこのデバイスでは利用できません"); });
      lw.appendChild(r);
    });
    var r = $("h-cloud").getBoundingClientRect();
    pop.style.left = Math.max(8, r.left) + "px";
    pop.style.top = (r.bottom + 6) + "px";
    pop.hidden = false;
    $("h-scrim").hidden = false;
    hudEl.classList.add("menu-open");
    if (pop.animate) pop.animate(
      [{ opacity: 0, transform: "translateY(-4px) scale(.97)" }, { opacity: 1, transform: "translateY(0) scale(1)" }],
      { duration: 150, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" });
  });
  $("h-dl").addEventListener("click", function () {
    var pop = $("h-pop");
    if (!pop.hidden) { closeMenus(); return; }
    closeMenus();
    pop.innerHTML = "";
    var t = document.createElement("div");
    t.className = "pop-title";
    t.textContent = "ダウンロード";
    pop.appendChild(t);
    var e = document.createElement("div");
    e.className = "pop-empty";
    e.textContent = "ダウンロードはまだありません";
    pop.appendChild(e);
    var r = $("h-dl").getBoundingClientRect();
    pop.style.left = Math.max(8, Math.min(window.innerWidth - 276, r.right - 268)) + "px";
    pop.style.top = (r.bottom + 6) + "px";
    pop.hidden = false;
    $("h-scrim").hidden = false;
    hudEl.classList.add("menu-open");
  });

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
    return Math.floor(m / 60) + " 時間" + (m % 60 ? (m % 60) + " 分" : "");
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
