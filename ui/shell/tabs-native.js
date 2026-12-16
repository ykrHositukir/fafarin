/* tabs-native.js — Rust エンジン同期タブ（ネイティブモード）
   タブ状態の正本は Rust。ここではミラーを描画し、操作を IPC で依頼する。
   サイドバーのタブ一覧（#tabs 無し構成）では renderSide へ onTabs で委譲する。 */
(function () {
  "use strict";

  function mount(cfg, helpers) {
    const makeFav = helpers.makeFav;
    const list = cfg.list;
    let tabs = [], groups = [], active = null;
    const invoke = (m, p) => window.fafarin.invoke(m, p || {}).catch(() => {});
    const isStart = (t) => !!t.isStart;
    const disp = (t) => isStart(t) ? "スタートページ" : t.title;

    function makeRow(t) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "tab" + (t.active ? " active" : "") + (t.pinned ? " pinned" : "");
      b.title = (t.pinned ? "[ピン留め] " : "") + disp(t);
      const ti = document.createElement("span");
      ti.className = "t-title";
      ti.textContent = disp(t);
      const x = document.createElement("span");
      x.className = "t-close";
      x.innerHTML = '<svg viewBox="0 0 10 10"><path d="M2.2 2.2l5.6 5.6M7.8 2.2L2.2 7.8"/></svg>';
      const pin = document.createElement("span");
      pin.className = "s-pin";
      pin.innerHTML = '<svg viewBox="0 0 20 20"><path d="M10 2.8v6.4M7 9.2h6M10 9.2v7.6M6.6 16.8h6.8"/></svg>';
      const gdot = document.createElement("span");
      gdot.className = "side-gdot";
      if (t.group != null) {
        const g = (groups || []).find((gg) => gg.id === t.group);
        if (g) {
          gdot.style.background = g.color;
          gdot.style.display = "inline-block";
        }
      }
      b.append(makeFav(t, isStart(t)), gdot, ti, pin, x);
      return b;
    }

    function render() {
      if (list) {
        list.innerHTML = "";
        tabs.forEach((t) => {
          const row = makeRow(t);
          row.addEventListener("click", (e) => {
            if (e.target.closest(".t-close")) {
              invoke("tabs.close", { id: t.id }).catch((err) => {
                TabsCore.toast((err && err.message) || "このタブは閉じられません");
              });
              return;
            }
            if (!t.active) invoke("tabs.activate", { id: t.id });
          });
          row.addEventListener("contextmenu", (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (cfg.onTabMenu) cfg.onTabMenu(e.clientX, e.clientY, t);
          });
          list.appendChild(row);
        });
      }
      active = tabs.find((t) => t.active) || null;
      if (cfg.urlInput) {
        cfg.urlInput.value =
          active && !isStart(active) ? (TabsCore.hostOf(active.url) || active.url) : "";
      }
      if (cfg.onCount) cfg.onCount(tabs.length);
      if (cfg.onState) cfg.onState(tabs, active);
      if (cfg.onTabs) cfg.onTabs(tabs, groups, active);
    }

    window.__fafarinHandlers = window.__fafarinHandlers || [];
    window.__fafarinHandlers.push((ev) => {
      if (ev && ev.type === "tabs") { tabs = ev.tabs || []; groups = ev.groups || groups; render(); }
    });

    invoke("tabs.list").then((v) => {
      if (v && v.tabs) { tabs = v.tabs; groups = v.groups || groups; render(); }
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
      groups: () => groups.slice(),
      activeTab: () => active,
      count: () => tabs.length,
    };
  }

  window.TabsNative = { mount };
})();
