/* tabs-core.js — Fafarin shell 共用タブエンジン（Safari / Vivaldi 両テーマから使用）
   行生成 / 切替 / 閉じる / URL 正規化 / iframe ナビ / toast */

(function () {
  "use strict";

  const COLORS = ["#e0534b", "#d97f2f", "#4e9d58", "#3f78c8", "#8a63d2", "#2f9e9e", "#c9527e", "#6e7b8a"];

  function favColor(seed) {
    let h = 0;
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
    return COLORS[h % COLORS.length];
  }

  function hostOf(url) {
    try { return new URL(url).host.replace(/^www\./, ""); } catch (e) { return ""; }
  }

  function normalize(input) {
    const q = (input || "").trim();
    if (!q) return null;
    if (/^https?:\/\//i.test(q)) return q;
    if (/^[\w-]+(\.[\w-]+)+(:\d+)?(\/\S*)?$/.test(q)) return "https://" + q;
    return "https://www.google.com/search?q=" + encodeURIComponent(q);
  }

  function titleFromUrl(url) {
    return hostOf(url) || url;
  }

  function toast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 1700);
  }

  function initialOf(t) {
    return (t.title || "•").trim().charAt(0).toUpperCase() || "•";
  }

  function makeRow(t) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "tab" + (t.active ? " active" : "");
    b.title = t.title;
    const fav = document.createElement("span");
    fav.className = "t-fav";
    fav.textContent = initialOf(t);
    const ti = document.createElement("span");
    ti.className = "t-title";
    ti.textContent = t.title;
    const x = document.createElement("span");
    x.className = "t-close";
    x.textContent = "×";
    b.append(fav, ti, x);
    return b;
  }

  function refreshRow(t) {
    t.row.title = t.title;
    const fav = t.row.querySelector(".t-fav");
    fav.textContent = initialOf(t);
    fav.style.background = favColor(hostOf(t.url) || t.title);
    t.row.querySelector(".t-title").textContent = t.title;
  }

  function mount(cfg) {
    const list = cfg.list;
    const view = cfg.iframe;
    const tabs = [];
    let active = null;

    function setCount() { if (cfg.onCount) cfg.onCount(tabs.length); }

    function syncInput() {
      if (!cfg.urlInput) return;
      const onStart = !active || active.url === cfg.startSrc;
      cfg.urlInput.value = onStart ? "" : (hostOf(active.url) || active.url);
    }

    function setActive(t) {
      if (active) { active.row.classList.remove("active"); active.active = false; }
      active = t;
      t.active = true;
      t.row.classList.add("active");
      syncInput();
      if (cfg.onActive) cfg.onActive(t);
    }

    function activate(t) {
      setActive(t);
      try { view.src = t.url; } catch (e) {}
    }

    function create(opts) {
      const t = {
        id: tabs.length + 1,
        title: (opts && opts.title) || "新しいタブ",
        url: (opts && opts.url) || cfg.startSrc,
        active: false
      };
      t.row = makeRow(t);
      t.row.querySelector(".t-fav").style.background = favColor(hostOf(t.url) || t.title);
      t.row.addEventListener("click", (e) => {
        if (e.target.closest(".t-close")) { close(t); return; }
        if (t !== active) activate(t);
      });
      list.appendChild(t.row);
      tabs.push(t);
      setCount();
      return t;
    }

    function close(t) {
      if (tabs.length <= 1) { toast("最後のタブは閉じられません"); return; }
      const i = tabs.indexOf(t);
      const wasActive = active === t;
      tabs.splice(i, 1);
      t.row.remove();
      if (wasActive) activate(tabs[Math.max(0, i - 1)]);
      setCount();
    }

    function navigate(input) {
      const url = normalize(input);
      if (!url) return null;
      if (!active) create();
      active.url = url;
      active.title = titleFromUrl(url);
      refreshRow(active);
      try { view.src = url; } catch (e) {}
      syncInput();
      return url;
    }

    function reload() {
      try { view.contentWindow.location.reload(); }
      catch (e) { const s = view.src; view.src = s; }
    }

    function step(dir) {
      try {
        const w = view.contentWindow;
        if (dir < 0) w.history.back(); else w.history.forward();
      } catch (e) {
        toast(dir < 0 ? "戻れる履歴がありません" : "進める履歴がありません");
      }
      if (window.fafarin) {
        window.fafarin.invoke(dir < 0 ? "nav.back" : "nav.forward", {}).catch(() => {});
      }
    }

    const first = create({});
    setActive(first);
    try { view.src = cfg.startSrc; } catch (e) {}

    return {
      create, activate, close, navigate, reload,
      back: () => step(-1),
      fwd: () => step(1),
      all: () => tabs.slice(),
      activeTab: () => active,
      count: () => tabs.length
    };
  }

  window.TabsCore = { mount, normalize, toast, favColor };
})();
