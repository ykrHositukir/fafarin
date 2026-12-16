/* safari.js — Safari shell 制御
   テーマ（ライト/ダーク・システム追従）/ ツールバー 2 モード（Safari 1 / Safari 2）/
   タブ / サイドバー / タブオーバービュー / 共有メニュー / 右クリック Mac メニュー /
   拡張機能ポップオーバー / ウィンドウ制御 */
(function () {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const view = $("#view");
  const START = "../start/index.html?ui=safari";
  const SETTINGS_URL = "fafarin://localhost/settings/index.html";
  const NATIVE = !!(window.fafarinNative && window.fafarin);

  /* ---- 設定（settings.get / settings イベントで反映） ---- */
  const SETTINGS = { ui_theme: "safari", toolbar: "safari2", scheme: "system" };
  function applyScheme() {
    const sys = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    const s = SETTINGS.scheme === "system" ? sys : (SETTINGS.scheme === "dark" ? "dark" : "light");
    document.documentElement.dataset.scheme = s;
  }
  function applySettings() {
    document.body.dataset.mode = SETTINGS.toolbar === "safari1" ? "safari1" : "safari2";
    applyScheme();
    if (NATIVE) setTimeout(sendGeom, 40);
  }
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyScheme);
  window.__fafarinHandlers = window.__fafarinHandlers || [];
  window.__fafarinHandlers.push((ev) => {
    if (ev && ev.type === "settings") {
      Object.assign(SETTINGS, ev.settings || {});
      applySettings();
    }
  });
  window.fafarin.invoke("settings.get").then((v) => {
    if (v) Object.assign(SETTINGS, v);
    applySettings();
  }).catch(() => { applySettings(); });

  /* ---- タブエンジン ---- */
  /* onTabs はマウント直後（side / sideView がまだ初期化される前）にも呼ばれるため
     TDZ を避ける遅延ガード付き。開かれるまで再描画は不要。 */
  let sideReady = false;
  const Tabs = TabsCore.mount({
    list: null, iframe: view, urlInput: $("#url-input"), startSrc: START,
    onTabs: () => {
      if (!sideReady) return;
      if (!side.hidden && sideView === "tabs") renderSide();
    }
  });

  /* デモ表示（?demo=N で N 枚のスタートタブ） */
  const demo = parseInt(new URLSearchParams(location.search).get("demo") || "0", 10);
  for (let i = 0; i < demo; i++) Tabs.create({});

  /* ---- ネイティブモード: iframe をプレースホルダーへ置換しコンテンツ領域を報告 ----
     geometry は「ツールバーの下・（サイドバー開時は）サイドバーの右」の矩形。
     全面を報告すると子 WebView がシェル全体を覆い、タブバー / HUD が隠れる。 */
  let sendGeom = () => {};
  if (NATIVE) {
    document.documentElement.classList.add("native");
    const ph = document.createElement("div");
    ph.id = "view";
    view.replaceWith(ph);
    sendGeom = function () {
      const el = document.getElementById("view");
      if (!el) return;
      const r = el.getBoundingClientRect();
      window.fafarin.invoke("ui.geometry",
        { x: r.left, y: r.top, w: r.width, h: r.height }).catch(() => {});
    };
    sendGeom();
    window.addEventListener("resize", () => {
      sendGeom();
      setTimeout(sendGeom, 90);
    });
    setTimeout(sendGeom, 150);
    setTimeout(sendGeom, 600);
    document.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const t = e.target;
      if (!t.closest || !t.closest("[data-drag-region]")) return;
      if (t.closest("input, button, select, textarea, a, .glass, .tab, #side, #overview, .menu, .popover")) return;
      window.fafarin.invoke("window.drag").catch(() => {});
    });
  }

  /* ---- アドレスバー ---- */
  const input = $("#url-input");
  $("#addr").addEventListener("submit", (e) => {
    e.preventDefault();
    if (Tabs.navigate(input.value)) input.blur(); else input.focus();
  });
  input.addEventListener("focus", () => input.select());

  /* ---- ナビゲーション ---- */
  $("#btn-back").addEventListener("click", () => Tabs.back());
  $("#btn-fwd").addEventListener("click", () => Tabs.fwd());
  $("#btn-reload").addEventListener("click", () => Tabs.reload());
  $("#btn-newtab").addEventListener("click", () => Tabs.create());

  /* ---- 共通ストア（ブックマーク / 読書リスト: localStorage 永続化） ---- */
  const DEF_BOOKMARKS = [
    { title: "Apple (日本)", url: "https://www.apple.com/jp/" },
    { title: "GitHub", url: "https://github.com" },
    { title: "Human Interface Guidelines", url: "https://developer.apple.com/design/" },
    { title: "Qiita", url: "https://qiita.com/" }
  ];
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  function bookmarks() { return store.get("fafarin.bookmarks", null) || DEF_BOOKMARKS.slice(); }
  function addBookmark(title, url) {
    const l = store.get("fafarin.bookmarks", null) || DEF_BOOKMARKS.slice();
    if (l.some((b) => b.url === url)) { TabsCore.toast("既にブックマークに登録されています"); return; }
    l.push({ title: title || TabsCore.hostOf(url), url });
    store.set("fafarin.bookmarks", l);
    renderSide();
    TabsCore.toast("ブックマークに追加しました");
  }
  function addReading(title, url) {
    const l = store.get("fafarin.reading", []);
    if (l.some((b) => b.url === url)) { TabsCore.toast("既に読書リストに登録されています"); return; }
    l.unshift({ title: title || TabsCore.hostOf(url), url, date: new Date().toLocaleDateString("ja-JP") });
    store.set("fafarin.reading", l);
    renderSide();
    TabsCore.toast("読書リストに追加しました");
  }

  /* ---- サイドバー（Mac Safari 形式） ---- */
  const side = $("#side"), btnSide = $("#btn-side");
  let sideView = "tabs";
  const STAR = '<svg viewBox="0 0 20 20"><path d="M10 3.4l2.1 4.4 4.8.7-3.5 3.4.8 4.8L10 14.5l-4.2 2.2.8-4.8-3.5-3.4 4.8-.7z"/></svg>';
  const SVG_PHONE = '<svg viewBox="0 0 20 20"><rect x="6.5" y="3" width="7" height="14" rx="2"/><path d="M9 14.6h2"/></svg>';
  const SVG_TABLET = '<svg viewBox="0 0 20 20"><rect x="4.5" y="3.5" width="11" height="13" rx="2"/><path d="M9 14.4h2"/></svg>';
  function hostIcon(url) {
    const s = document.createElement("span");
    s.className = "s-ico";
    const img = document.createElement("img");
    img.src = TabsCore.faviconOf(url);
    img.referrerPolicy = "no-referrer";
    img.onerror = () => {
      const f = document.createElement("span");
      f.className = "s-ico-fb";
      f.style.background = TabsCore.favColor(TabsCore.hostOf(url) || url);
      f.textContent = (TabsCore.hostOf(url) || "?").charAt(0).toUpperCase();
      s.replaceChildren(f);
    };
    s.appendChild(img);
    return s;
  }
  function starIcon() {
    const s = document.createElement("span");
    s.className = "s-ico s-star";
    s.innerHTML = STAR;
    return s;
  }
  function deviceIcon(kind) {
    const s = document.createElement("span");
    s.className = "s-ico s-dev";
    s.innerHTML = kind === "phone" ? SVG_PHONE : SVG_TABLET;
    return s;
  }
  function tabIcon(t) {
    const el = TabsCore.makeFav(t, !!t.isStart);
    el.classList.add("s-ico");
    return el;
  }
  /* ピン留め字形（srow の右端に表示） */
  function pinMark() {
    const p = document.createElement("span");
    p.className = "s-pin";
    p.innerHTML = '<svg viewBox="0 0 20 20"><path d="M10 2.8v6.4M7 9.2h6M10 9.2v7.6M6.6 16.8h6.8"/></svg>';
    return p;
  }
  /* タブ行の右クリック → ピン留め / グループ / 閉じる */
  function tabRowMenu(x, y, t) {
    if (!window.MacMenu) return;
    const inv = (m, p) => window.fafarin.invoke(m, p || {}).catch(() => {});
    const items = [
      { label: t.pinned ? "ピン留めを解除" : "タブをピン留め", action: () => inv("tabs.pin", { id: t.id, pinned: !t.pinned }) }
    ];
    const groups = Tabs.groups ? Tabs.groups() : [];
    items.push({ sep: true });
    items.push({ label: "新しいグループに追加", action: () => inv("groups.create", { tabId: t.id, name: "" }) });
    groups.forEach((g) => {
      if (t.group === g.id) {
        items.push({ label: "「" + g.name + "」から外す", action: () => inv("tabs.setGroup", { id: t.id, group: null }) });
      } else {
        items.push({ label: "「" + g.name + "」へ追加", action: () => inv("tabs.setGroup", { id: t.id, group: g.id }) });
      }
    });
    items.push({ sep: true });
    items.push({
      label: t.pinned ? "ピン留め中のため閉じません" : "タブを閉じる",
      disabled: !!t.pinned,
      action: () => inv("tabs.close", { id: t.id })
    });
    window.MacMenu.showMenu(x, y, items);
  }
  function section(cap) {
    const d = document.createElement("div");
    d.className = "side-sec";
    const s = document.createElement("span");
    s.textContent = cap;
    d.appendChild(s);
    return d;
  }
  function srow(icon, label, opts = {}) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "srow" + (opts.active ? " active" : "");
    b.appendChild(icon);
    const s = document.createElement("span");
    s.style.cssText = "flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
    s.textContent = label;
    b.appendChild(s);
    if (opts.removable) {
      const x = document.createElement("span");
      x.className = "s-x";
      x.innerHTML = '<svg viewBox="0 0 10 10"><path d="M2.2 2.2l5.6 5.6M7.8 2.2L2.2 7.8"/></svg>';
      x.addEventListener("click", (e) => { e.stopPropagation(); opts.onRemove && opts.onRemove(); });
      b.appendChild(x);
    }
    b.addEventListener("click", () => {
      if (opts.onClick) opts.onClick();
      else if (opts.url) Tabs.navigate(opts.url);
    });
    return b;
  }
  function removeBookmark(url) {
    store.set("fafarin.bookmarks", bookmarks().filter((x) => x.url !== url));
    renderSide();
  }
  function removeReading(url) {
    store.set("fafarin.reading", store.get("fafarin.reading", []).filter((x) => x.url !== url));
    renderSide();
  }
  function renderSide() {
    const body = $("#side-body");
    if (!body) return;
    body.innerHTML = "";
    const tabsArr = Tabs.all();
    if (sideView === "tabs") {
      /* タブグループ（存在すれば先に表示・色付き見出し） */
      const groups = Tabs.groups ? Tabs.groups() : [];
      groups.forEach((g) => {
        const gh = document.createElement("div");
        gh.className = "side-ghead";
        const dot = document.createElement("span");
        dot.className = "side-gdot";
        dot.style.background = g.color || "#0a84ff";
        const nm = document.createElement("span");
        nm.textContent = g.name;
        const rm = document.createElement("button");
        rm.type = "button";
        rm.textContent = "削除";
        rm.style.cssText = "margin-left:auto;font-size:10px;color:var(--side-ink);padding:2px 6px;border-radius:5px";
        rm.addEventListener("click", () => window.fafarin.invoke("groups.remove", { id: g.id }).catch(() => {}));
        gh.append(dot, nm, rm);
        body.appendChild(gh);
        tabsArr.filter((t) => t.group === g.id).forEach((t) => {
          const row = srow(tabIcon(t), t.isStart ? "スタートページ" : t.title, {
            active: !!t.active,
            onClick: () => Tabs.activate(t)
          });
          if (t.pinned) row.classList.add("pinned");
          row.appendChild(pinMark());
          row.addEventListener("contextmenu", (e) => { e.preventDefault(); tabRowMenu(e.clientX, e.clientY, t); });
          body.appendChild(row);
        });
      });
      body.appendChild(section((tabsArr.length) + " 個のタブ"));
      tabsArr.filter((t) => !t.group).forEach((t) => {
        const row = srow(tabIcon(t), t.isStart ? "スタートページ" : t.title, {
          active: !!t.active,
          onClick: () => Tabs.activate(t)
        });
        if (t.pinned) row.classList.add("pinned");
        row.appendChild(pinMark());
        row.addEventListener("contextmenu", (e) => { e.preventDefault(); tabRowMenu(e.clientX, e.clientY, t); });
        body.appendChild(row);
      });
      /* 新規グループ作成（実グループ / タブは右クリックメニューから追加） */
      const ng = document.createElement("button");
      ng.type = "button";
      ng.className = "side-empty";
      ng.textContent = "＋ 新規タブグループ";
      ng.addEventListener("click", () => window.fafarin.invoke("groups.create", { name: "" }).catch(() => {}));
      body.appendChild(ng);
      body.appendChild(section("iCloud タブ"));
      body.appendChild(srow(deviceIcon("phone"), "TOSHIB's iPhone — (4) The Verge × Elon", {
        onClick: () => TabsCore.toast("iCloud タブはこのデバイスでは利用できません")
      }));
      body.appendChild(srow(deviceIcon("tablet"), "iPad — StudyStream | Study Together", {
        onClick: () => TabsCore.toast("iCloud タブはこのデバイスでは利用できません")
      }));
      body.appendChild(section("ブックマーク"));
      bookmarks().forEach((bm) => {
        body.appendChild(srow(hostIcon(bm.url), bm.title, {
          url: bm.url, removable: true, onRemove: () => removeBookmark(bm.url)
        }));
      });
      body.appendChild(section("リーディングリスト"));
      const rl = store.get("fafarin.reading", []);
      if (!rl.length) {
        const e = document.createElement("div");
        e.className = "side-empty";
        e.textContent = "項目がありません（ページ上で共有 → 読書リストに追加）";
        body.appendChild(e);
      }
      rl.forEach((r) => {
        body.appendChild(srow(hostIcon(r.url), r.title, {
          url: r.url, removable: true, onRemove: () => removeReading(r.url)
        }));
      });
      body.appendChild(section("あなたと共有"));
      body.appendChild(srow(hostIcon("https://www.apple.com/jp/"), "Apple — ウェブはハイスピード。", {
        onClick: () => TabsCore.toast("共有されたタブはこのデバイスでは利用できません")
      }));
    } else if (sideView === "bookmarks") {
      bookmarks().forEach((bm) => {
        body.appendChild(srow(hostIcon(bm.url), bm.title, {
          url: bm.url, removable: true, onRemove: () => removeBookmark(bm.url)
        }));
      });
      const add = document.createElement("button");
      add.type = "button";
      add.className = "side-empty";
      add.textContent = "＋ 現在のページをブックマーク";
      add.addEventListener("click", () => {
        const a = Tabs.activeTab();
        if (a && !a.isStart) addBookmark(a.title, a.url);
        else TabsCore.toast("スタートページはブックマークできません");
      });
      body.appendChild(add);
    } else {
      const rl = store.get("fafarin.reading", []);
      if (!rl.length) {
        const e = document.createElement("div");
        e.className = "side-empty";
        e.textContent = "リーディングリストは空です。ページ上で共有 → 読書リストに追加";
        body.appendChild(e);
      }
      rl.forEach((r) => {
        body.appendChild(srow(hostIcon(r.url), r.title, {
          url: r.url, removable: true, onRemove: () => removeReading(r.url)
        }));
      });
    }
  }
  btnSide.addEventListener("click", () => {
    side.hidden = !side.hidden;
    btnSide.classList.toggle("on", !side.hidden);
    document.documentElement.classList.toggle("side-open", NATIVE && !side.hidden);
    if (!side.hidden) renderSide();
    if (NATIVE) {
      sendGeom();
      setTimeout(sendGeom, 260);
    }
  });
  document.querySelectorAll(".side-segbtn").forEach((b) => {
    b.addEventListener("click", () => {
      sideView = b.dataset.view;
      document.querySelectorAll(".side-segbtn").forEach((x) => x.classList.toggle("active", x === b));
      renderSide();
    });
  });
  $("#btn-settings").addEventListener("click", () => Tabs.navigate(SETTINGS_URL));

  /* ---- タブオーバービュー（サムネイルカード + 新規タブカード） ---- */
  const ov = $("#overview");
  function hostColor(url) { return TabsCore.favColor(TabsCore.hostOf(url) || url || "x"); }
  function renderOverview() {
    ov.innerHTML = "";
    Tabs.all().forEach((t) => {
      const isSt = t.isStart || t.url === START;
      const card = document.createElement("button");
      card.type = "button";
      card.className = "ov-card";
      const thumb = document.createElement("span");
      thumb.className = "ov-thumb";
      const c = hostColor(t.url);
      thumb.style.background =
        "linear-gradient(135deg, color-mix(in srgb, " + c + " 26%, var(--ov-card)), " +
        "color-mix(in srgb, " + c + " 12%, var(--ov-card)))";
      const big = document.createElement("img");
      big.src = t.icon || TabsCore.faviconOf(t.url);
      big.referrerPolicy = "no-referrer";
      big.alt = "";
      big.onerror = () => {
        const f = document.createElement("span");
        f.className = "ov-thumb-letter";
        f.textContent = isSt ? "☆" : (t.title || TabsCore.hostOf(t.url) || "?").trim().charAt(0).toUpperCase();
        thumb.replaceChildren(f);
      };
      thumb.appendChild(big);
      const head = document.createElement("span");
      head.className = "ov-head";
      head.appendChild(TabsCore.makeFav(t, isSt));
      const name = document.createElement("span");
      name.className = "ov-name";
      name.textContent = isSt ? "スタートページ" : t.title;
      head.appendChild(name);
      const x = document.createElement("span");
      x.className = "ov-x";
      x.innerHTML = '<svg viewBox="0 0 10 10"><path d="M2.2 2.2l5.6 5.6M7.8 2.2L2.2 7.8"/></svg>';
      x.addEventListener("click", (e) => { e.stopPropagation(); Tabs.close(t); setTimeout(renderOverview, 150); });
      head.appendChild(x);
      card.append(thumb, head);
      card.addEventListener("click", () => { setOverview(false); Tabs.activate(t); });
      ov.appendChild(card);
    });
    const plus = document.createElement("button");
    plus.type = "button";
    plus.className = "ov-new";
    plus.title = "新しいタブ";
    plus.innerHTML = '<svg viewBox="0 0 20 20"><path d="M10 4.4v11.2M4.4 10h11.2"/></svg>';
    plus.addEventListener("click", () => { setOverview(false); Tabs.create(); });
    ov.appendChild(plus);
  }
  function setOverview(show) {
    ov.hidden = !show;
    /* オーバーレイ表示中は子 WebView を隠す（子 WebView は常に前面のため） */
    if (NATIVE) window.fafarin.invoke("ui.overlay", { visible: !show }).catch(() => {});
    if (show && window.Motion) {
      window.Motion.small(ov, [
        { opacity: 0, transform: "scale(.985)" },
        { opacity: 1, transform: "scale(1)" }
      ]);
    }
  }
  $("#btn-overview").addEventListener("click", () => {
    renderOverview();
    setOverview(ov.hidden);
  });
  ov.addEventListener("click", (e) => { if (e.target === ov) setOverview(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !ov.hidden) setOverview(false); });

  /* ---- 拡張機能ポップオーバー（パズルボタン直下） ---- */
  const extpop = $("#extpop");
  function renderExtPop() {
    extpop.innerHTML = "";
    const title = document.createElement("div");
    title.className = "pop-title";
    title.textContent = "拡張機能";
    extpop.appendChild(title);
    const listWrap = document.createElement("div");
    listWrap.className = "pop-list";
    extpop.appendChild(listWrap);
    const foot = document.createElement("div");
    foot.className = "pop-foot";
    const l1 = document.createElement("button");
    l1.type = "button";
    l1.className = "pop-link";
    l1.textContent = "Chrome ウェブストアを開く…";
    l1.addEventListener("click", () => { extpop.hidden = true; Tabs.navigate("https://chromewebstore.google.com/"); });
    const l2 = document.createElement("button");
    l2.type = "button";
    l2.className = "pop-link";
    l2.textContent = "拡張機能を管理…";
    l2.addEventListener("click", () => { extpop.hidden = true; Tabs.navigate(SETTINGS_URL + "#extensions"); });
    foot.append(l1, l2);
    extpop.appendChild(foot);
    window.fafarin.invoke("ext.list").then((list) => {
      const arr = Array.isArray(list) ? list : [];
      if (!arr.length) {
        const e = document.createElement("div");
        e.className = "pop-empty";
        e.textContent = "拡張機能はインストールされていません";
        listWrap.appendChild(e);
      }
      arr.forEach((ex) => {
        const r = document.createElement("div");
        r.className = "pop-row";
        const ic = document.createElement("span");
        ic.className = "ext-ic";
        ic.style.background = TabsCore.favColor(ex.id || "?");
        ic.textContent = (ex.name || "?").charAt(0).toUpperCase();
        if (ex.icon) {
          const im = document.createElement("img");
          im.src = ex.icon;
          im.style.cssText = "width:22px;height:22px;object-fit:contain";
          im.onerror = () => { im.replaceWith(document.createTextNode((ex.name || "?").charAt(0).toUpperCase())); };
          ic.replaceChildren(im);
        }
        const nm = document.createElement("span");
        nm.className = "ext-name";
        nm.textContent = ex.name || ex.id;
        nm.title = (ex.name || ex.id) + " " + (ex.version || "");
        const sw = document.createElement("button");
        sw.type = "button";
        sw.className = "switch" + (ex.enabled ? " on" : "");
        sw.setAttribute("aria-label", "有効化 / 無効化");
        sw.addEventListener("click", () => {
          const on = !sw.classList.contains("on");
          sw.classList.toggle("on", on);
          window.fafarin.invoke("ext.setEnabled", { id: ex.id, enabled: on }).catch(() => {});
        });
        r.append(ic, nm, sw);
        listWrap.appendChild(r);
      });
    }).catch(() => {
      const e = document.createElement("div");
      e.className = "pop-empty";
      e.textContent = "拡張機能リストを取得できません";
      listWrap.appendChild(e);
    });
  }
  $("#btn-ext").addEventListener("click", () => {
    if (!extpop.hidden) { extpop.hidden = true; return; }
    renderExtPop();
    const r = $("#btn-ext").getBoundingClientRect();
    extpop.style.left = Math.max(8, Math.min(window.innerWidth - 276, r.right - 268)) + "px";
    extpop.style.top = (r.bottom + 6) + "px";
    extpop.hidden = false;
    if (window.Motion) {
      window.Motion.micro(extpop, [
        { opacity: 0, transform: "translateY(-4px) scale(.97)" },
        { opacity: 1, transform: "translateY(0) scale(1)" }
      ]);
    }
  });
  document.addEventListener("pointerdown", (e) => {
    if (!extpop.hidden && !e.target.closest("#extpop, #btn-ext")) extpop.hidden = true;
  });

  /* ---- 共有メニュー（画像2: Mac Safari の共有項目と同じ並び） ---- */
  const MAC_ONLY = "この機能は macOS でのみ利用できます";
  /* スタートページ / 設定画面では共有を無効化（本家 Safari 準拠・グレーアウト） */
  function isStartUrl(u) {
    return !u || /\/start\/index\.html/.test(u) || /^fafarin:/.test(u) || u.indexOf("fafarin") === 0;
  }
  function updateShareDisabled() {
    const t = Tabs.activeTab();
    const url = t && t.url ? String(t.url) : "";
    $("#btn-share").disabled = !t || isStartUrl(url) || /\/settings\//.test(url);
  }
  updateShareDisabled();
  new MutationObserver(updateShareDisabled)
    .observe($("#tabs"), { childList: true, subtree: true, attributes: true });
  $("#btn-share").addEventListener("click", () => {
    const t = Tabs.activeTab() || { title: "", url: "", isStart: true };
    const hasPage = !t.isStart && !!t.url;
    const r = $("#btn-share").getBoundingClientRect();
    MacMenu.showMenu(r.right - 230, r.bottom + 6, [
      { label: "読書リストに追加", action: () => hasPage ? addReading(t.title, t.url) : TabsCore.toast("スタートページは追加できません") },
      { label: "ブックマークに追加…", key: "⌘D", action: () => hasPage ? addBookmark(t.title, t.url) : TabsCore.toast("スタートページは追加できません") },
      { label: "タブグループの追加先…", action: () => TabsCore.toast("タブグループは準備中です") },
      { label: "新規ウィンドウで開く", action: () => hasPage ? window.fafarin.invoke("ctx.action", { action: "newtab", url: t.url }).catch(() => {}) : Tabs.create() },
      { label: "Dock に追加", action: () => TabsCore.toast(MAC_ONLY) },
      { label: "AirDrop", action: () => TabsCore.toast(MAC_ONLY) },
      { sep: true },
      { label: "このページをメールで送信", action: () => TabsCore.toast(MAC_ONLY) },
      { label: "このページのリンクをメール…", action: () => TabsCore.toast(MAC_ONLY) },
      { label: "メッセージ", action: () => TabsCore.toast(MAC_ONLY) },
      { label: "メモ", action: () => TabsCore.toast(MAC_ONLY) },
      { sep: true },
      { label: "プライバシー", action: () => TabsCore.toast("過去 30 日間で 84 個のトラッカーを防ぎました") },
      { label: "コピー", action: () => { if (hasPage && navigator.clipboard) navigator.clipboard.writeText(t.url).catch(() => {}); } }
    ]);
  });

  /* ---- 右クリックメニュー（コンテンツ側から ctxmenu イベント、Mac Safari と同じ項目） ---- */
  window.__fafarinHandlers.push((ev) => {
    if (!ev || ev.type !== "ctxmenu") return;
    const t = Tabs.activeTab() || {};
    const hasPage = !t.isStart && !!t.url;
    let items;
    if (ev.href) {
      items = [
        { label: "リンクを新しいタブで開く", action: () => window.fafarin.invoke("ctx.action", { action: "newtab", url: ev.href }).catch(() => {}) },
        { label: "リンクを新しいウィンドウで開く", action: () => window.fafarin.invoke("ctx.action", { action: "newtab", url: ev.href }).catch(() => {}) },
        { sep: true },
        { label: "読書リストに追加", action: () => addReading(TabsCore.hostOf(ev.href), ev.href) },
        { label: "リンクをブックマークに追加…", action: () => addBookmark(TabsCore.hostOf(ev.href), ev.href) },
        { sep: true },
        { label: "リンクをコピー", action: () => { if (navigator.clipboard) navigator.clipboard.writeText(ev.href).catch(() => {}); } },
        { label: "共有…", action: () => TabsCore.toast(MAC_ONLY) }
      ];
    } else if (ev.src) {
      items = [
        { label: "画像を新しいタブで開く", action: () => window.fafarin.invoke("ctx.action", { action: "newtab", url: ev.src }).catch(() => {}) },
        { label: "画像を“ダウンロード”に保存", action: () => TabsCore.toast("画像の保存は準備中です") },
        { sep: true },
        { label: "画像をコピー", action: () => window.fafarin.invoke("ctx.action", { action: "img.copy", url: ev.src }).catch(() => {}) },
        { label: "画像のアドレスをコピー", action: () => { if (navigator.clipboard) navigator.clipboard.writeText(ev.src).catch(() => {}); } }
      ];
    } else {
      items = [
        { label: "戻る", disabled: !t.canBack, action: () => Tabs.back() },
        { label: "進む", disabled: !t.canFwd, action: () => Tabs.fwd() },
        { label: "再読み込み", action: () => Tabs.reload() },
        { sep: true },
        { label: "読書リストに追加", disabled: !hasPage, action: () => addReading(t.title, t.url) },
        { label: "ブックマークに追加…", key: "⌘D", disabled: !hasPage, action: () => addBookmark(t.title, t.url) },
        { label: "新規ウィンドウで開く", disabled: !hasPage, action: () => window.fafarin.invoke("ctx.action", { action: "newtab", url: t.url }).catch(() => {}) },
        { sep: true },
        { label: "プリント…", key: "⌘P", action: () => TabsCore.toast("プリントは準備中です") },
        { label: "プライバシー", action: () => TabsCore.toast("過去 30 日間で 84 個のトラッカーを防ぎました") }
      ];
      if (ev.text) {
        items.push(
          { sep: true },
          { label: "コピー", action: () => { if (navigator.clipboard) navigator.clipboard.writeText(ev.text).catch(() => {}); } },
          { label: "Google で検索", action: () => window.fafarin.invoke("ctx.action", { action: "sel.search", text: ev.text }).catch(() => {}) },
          { label: "メモに追加", disabled: true }
        );
      } else {
        items.push(
          { sep: true },
          { label: "ページのアドレスをコピー", disabled: !hasPage, action: () => { if (hasPage && navigator.clipboard) navigator.clipboard.writeText(t.url).catch(() => {}); } }
        );
      }
    }
    MacMenu.showMenu(ev.x, ev.y, items);
  });

  /* ---- ウィンドウ制御 / その他 ---- */
  const rpc = (m) => { if (window.fafarin) window.fafarin.invoke(m, {}).catch(() => {}); };
  $("#win-close").addEventListener("click", () => rpc("window.close"));
  $("#win-min").addEventListener("click", () => rpc("window.minimize"));
  $("#win-zoom").addEventListener("click", () => rpc("window.toggleMaximize"));

  /* シェル UI 上での右クリックは無効化（コンテンツ側の Mac メニューと統一） */
  document.addEventListener("contextmenu", (e) => e.preventDefault());

  /* サイドバーが開いた状態で起動した場合（プレビュー等）の初回描画 */
  sideReady = true;
  if (!side.hidden && sideView === "tabs") renderSide();
})();
