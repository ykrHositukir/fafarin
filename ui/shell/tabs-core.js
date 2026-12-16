/* tabs-core.js — Fafarin 共用タブエンジン（実ファビコン / タブ生成 / 切替 / ナビ）
   ネイティブ接続時: tabs-native.js へ委譲（Rust エンジンと IPC 同期）
   未接続時（単体開発）: iframe モード（従来動作） */
(function () {
  "use strict";
  const COLORS = ["#e0534b", "#d97f2f", "#4e9d58", "#3f78c8", "#8a63d2", "#2f9e9e", "#c9527e"];
  function favColor(seed) {
    let h = 0;
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
    return COLORS[h % COLORS.length];
  }
  function hostOf(url) {
    try { return new URL(url).host.replace(/^www\./, ""); } catch (e) { return ""; }
  }
  function faviconOf(url) {
    const h = hostOf(url);
    return h ? "https://www.google.com/s2/favicons?domain=" + encodeURIComponent(h) + "&sz=64" : "";
  }
  function normalize(input) {
    const q = (input || "").trim();
    if (!q) return null;
    if (/^https?:\/\//i.test(q)) return q;
    if (/^[\w-]+(\.[\w-]+)+(:\d+)?(\/\S*)?$/.test(q)) return "https://" + q;
    return "https://www.google.com/search?q=" + encodeURIComponent(q);
  }
  function toast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 1700);
  }
  const STAR = '<svg viewBox="0 0 20 20"><path d="M10 3.4l2.1 4.4 4.8.7-3.5 3.4.8 4.8L10 14.5l-4.2 2.2.8-4.8-3.5-3.4 4.8-.7z"/></svg>';
  function makeFav(t, isStart) {
    const s = document.createElement("span");
    s.className = "t-fav";
    if (isStart) { s.classList.add("t-star"); s.innerHTML = STAR; return s; }
    const img = document.createElement("img");
    img.onerror = () => {
      const f = document.createElement("span");
      f.className = "t-fav-letter";
      f.textContent = (t.title || "•").trim().charAt(0).toUpperCase() || "•";
      f.style.background = favColor(hostOf(t.url) || t.title);
      s.replaceChildren(f);
    };
    /* 実ファビコン優先（エンジンが取得）→ ホスト別フォールバック */
    img.src = t.icon || faviconOf(t.url);
    s.appendChild(img);
    return s;
  }
  function mount(cfg) {
    if (window.fafarinNative && window.fafarin && window.TabsNative) {
      return window.TabsNative.mount(cfg, { makeFav, toast });
    }
    return mountIframe(cfg);
  }
  function mountIframe(cfg) {
    const list = cfg.list, view = cfg.iframe, tabs = [];
    let active = null;
    const isStart = (t) => t.url === cfg.startSrc;
    const disp = (t) => isStart(t) ? "スタートページ" : t.title;
    const setCount = () => { if (cfg.onCount) cfg.onCount(tabs.length); };
    function syncInput() {
      if (!cfg.urlInput) return;
      cfg.urlInput.value = !active || isStart(active) ? "" : (hostOf(active.url) || active.url);
    }
    function setActive(t) {
      if (active) { if (active.row) active.row.classList.remove("active"); active.active = false; }
      active = t; t.active = true; if (t.row) t.row.classList.add("active");
      syncInput();
      if (cfg.onActive) cfg.onActive(t);
      if (cfg.onTabs) cfg.onTabs(tabs, [], active);
    }
    function makeRow(t) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "tab" + (t.active ? " active" : "");
      b.title = disp(t);
      const ti = document.createElement("span");
      ti.className = "t-title";
      ti.textContent = disp(t);
      const x = document.createElement("span");
      x.className = "t-close";
      x.innerHTML = '<svg viewBox="0 0 10 10"><path d="M2.2 2.2l5.6 5.6M7.8 2.2L2.2 7.8"/></svg>';
      b.append(makeFav(t, isStart(t)), ti, x);
      return b;
    }
    function refreshRow(t) {
      t.row.title = disp(t);
      t.row.querySelector(".t-fav").replaceWith(makeFav(t, isStart(t)));
      t.row.querySelector(".t-title").textContent = disp(t);
    }
    function activate(t) {
      setActive(t);
      try { view.src = t.url; } catch (e) {}
    }
    function create(opts) {
      const t = { title: (opts && opts.title) || "スタートページ", url: (opts && opts.url) || cfg.startSrc, active: false };
      if (list) {
        t.row = makeRow(t);
        t.row.addEventListener("click", (e) => {
          if (e.target.closest(".t-close")) { close(t); return; }
          if (t !== active) activate(t);
        });
        list.appendChild(t.row);
      }
      tabs.push(t);
      setCount();
      if (cfg.onTabs) cfg.onTabs(tabs, [], active);
      return t;
    }
    function close(t) {
      if (tabs.length <= 1) { toast("最後のタブは閉じられません"); return; }
      const i = tabs.indexOf(t), was = active === t;
      tabs.splice(i, 1);
      if (t.row) t.row.remove();
      if (was) activate(tabs[Math.max(0, i - 1)]);
      setCount();
      if (cfg.onTabs) cfg.onTabs(tabs, [], active);
    }
    function navigate(input) {
      const url = normalize(input);
      if (!url) return null;
      if (!active) create();
      active.url = url;
      active.title = hostOf(url) || url;
      refreshRow(active);
      try { view.src = url; } catch (e) {}
      syncInput();
      return url;
    }
    function reload() {
      try { view.contentWindow.location.reload(); }
      catch (e) {}
    }
    function step(dir) {
      try {
        const w = view.contentWindow;
        if (dir < 0) w.history.back(); else w.history.forward();
      } catch (e) { toast(dir < 0 ? "戻る履歴がありません" : "進む履歴がありません"); }
      if (window.fafarin) window.fafarin.invoke(dir < 0 ? "nav.back" : "nav.forward", {}).catch(() => {});
    }
    setActive(create({}));
    try { view.src = cfg.startSrc; } catch (e) {}
    window.addEventListener("message", (e) => {
      const d = e.data;
      if (!d || d.fafarin !== "navigate") return;
      if (typeof d.input === "string" && d.input) navigate(d.input);
      else if (typeof d.url === "string" && d.url) navigate(d.url);
    });
    return { create, activate, close, navigate, reload,
      back: () => step(-1), fwd: () => step(1),
      all: () => tabs.slice(), activeTab: () => active, count: () => tabs.length };
  }
  window.TabsCore = { mount, normalize, toast, favColor, faviconOf, hostOf, makeFav };
})();
