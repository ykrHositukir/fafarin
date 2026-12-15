/* tabs-native.js — Rust エンジン同期タブ（ネイティブモード）
   タブ状態の正本は Rust。ここではミラーを描画し、操作を IPC で依頼する。 */
(function () {
  "use strict";

  function mount(cfg, helpers) {
    const makeFav = helpers.makeFav;
    const list = cfg.list;
    let tabs = [], active = null;
    const invoke = (m, p) => window.fafarin.invoke(m, p || {}).catch(() => {});
    const isStart = (t) => !!t.isStart;
    const disp = (t) => isStart(t) ? "スタートページ" : t.title;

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

    function render() {
      list.innerHTML = "";
      tabs.forEach((t) => {
        const row = makeRow(t);
        row.addEventListener("click", (e) => {
          if (e.target.closest(".t-close")) { invoke("tabs.close", { id: t.id }); return; }
          if (!t.active) invoke("tabs.activate", { id: t.id });
        });
        list.appendChild(row);
      });
      active = tabs.find((t) => t.active) || null;
      if (cfg.urlInput) {
        cfg.urlInput.value =
          active && !isStart(active) ? (TabsCore.hostOf(active.url) || active.url) : "";
      }
      if (cfg.onCount) cfg.onCount(tabs.length);
      if (cfg.onState) cfg.onState(tabs, active);
    }

    window.__fafarinHandlers = window.__fafarinHandlers || [];
    window.__fafarinHandlers.push((ev) => {
      if (ev && ev.type === "tabs") { tabs = ev.tabs || []; render(); }
    });

    invoke("tabs.list").then((v) => {
      if (v && v.tabs) { tabs = v.tabs; render(); }
    }).catch(() => {});
    render();

    return {
      create: () => invoke("tabs.create"),
      activate: (t) => invoke("tabs.activate", { id: t && t.id }),
      close: (t) => invoke("tabs.close", { id: t && t.id }),
      navigate: (input) => {
        const u = TabsCore.normalize(input);
        if (!u) return null;
        invoke("nav.url", { input });
        return u;
      },
      reload: () => invoke("nav.reload"),
      back: () => invoke("nav.back"),
      fwd: () => invoke("nav.forward"),
      all: () => tabs.slice(),
      activeTab: () => active,
      count: () => tabs.length,
    };
  }

  window.TabsNative = { mount };
})();
