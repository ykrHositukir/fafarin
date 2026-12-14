/* tabs.js — タブ操作 / パネル切替 / ナビゲーション / ステータスバー / 時計 */

(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);
  const view = $("#view");

  // ---- パネル切替（タブ / ダウンロード / ブックマーク …） ----
  const views = { tabs: $("#sbv-tabs"), downloads: $("#sbv-downloads") };
  document.querySelectorAll(".strip button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.sbv;
      const target = views[key];
      if (!target) { window.toast(`${btn.title} は準備中です`); return; }
      const showing = !target.hidden && btn.classList.contains("on");
      document.querySelectorAll(".strip button").forEach((b) => b.classList.remove("on"));
      Object.values(views).forEach((v) => (v.hidden = true));
      if (!showing) {
        target.hidden = false;
        btn.classList.add("on");
        window.Motion?.small(target, [
          { opacity: 0, transform: "translateX(-8px)" },
          { opacity: 1, transform: "translateX(0)" }
        ]);
      }
    });
  });
  $("#sb-dl-x")?.addEventListener("click", () =>
    document.querySelector('[data-sbv="downloads"]').click());
  $("#dl-share")?.addEventListener("click", () => window.toast("リンクを共有しました"));
  $("#dl-open")?.addEventListener("click", () => window.fafarin?.invoke?.("downloads.openFolder"));

  // ---- タブ切替 / 新規 / 閉じる ----
  const tabsBox = $("#tabs");
  function activate(tab) {
    tabsBox.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    window.Motion?.micro(tab, [{ transform: "scale(0.97)" }, { transform: "scale(1)" }]);
    if (!location.protocol.startsWith("fafarin")) {
      const isStore = view.src.includes("store.html");
      const isStart = view.src.includes("../start/");
      if (isStore || !isStart) {
        const ui = document.documentElement.dataset.ui || "vivaldi";
        view.src = `../start/index.html?ui=${ui}${window.DEV_BUST()}`;
      }
    }
  }
  tabsBox.addEventListener("click", (e) => {
    const close = e.target.closest(".tab-close");
    const tab = e.target.closest(".tab");
    if (!tab) return;
    if (close) {
      if (tabsBox.querySelectorAll(".tab").length <= 1) {
        window.toast("最後のタブは閉じられません");
        return;
      }
      const anim = window.Motion?.small(tab, [
        { opacity: 1, maxWidth: "220px" },
        { opacity: 0, maxWidth: "0px" }
      ]);
      if (anim) anim.onfinish = () => tab.remove(); else tab.remove();
      return;
    }
    activate(tab);
  });
  $("#tab-new").addEventListener("click", () => {
    const tab = document.createElement("button");
    tab.className = "tab";
    tab.dataset.tab = String(Date.now());
    tab.innerHTML = `<span class="fav" style="background:#4a72f5">F</span>
      <span class="tab-title">新しいタブ</span><span class="tab-close">×</span>`;
    tabsBox.appendChild(tab);
    window.Motion?.medium(tab, [
      { opacity: 0, transform: "scale(0.9)" },
      { opacity: 1, transform: "scale(1)" }
    ]);
    activate(tab);
    window.fafarin?.invoke?.("tabs.new", {});
  });

  // ---- タブ位置切替（サイド ⇄ 上部） ----
  $("#btn-layout").addEventListener("click", () => {
    const win = $("#window");
    const toTop = !win.classList.contains("layout-top");
    win.classList.toggle("layout-top", toTop);
    window.toast(toTop ? "タブ: 上部配置" : "タブ: サイド配置（既定）");
    window.Motion?.medium($("#sidebar"), [
      { opacity: 0.4, transform: "translateX(-8px)" },
      { opacity: 1, transform: "translateX(0)" }
    ]);
  });

  // ---- 戻る / 進む / 再読み込み ----
  $("#btn-back").addEventListener("click", () => {
    try { view.contentWindow.history.back(); } catch (e) { window.toast("履歴はありません"); }
    window.fafarin?.invoke?.("nav.back");
  });
  $("#btn-fwd").addEventListener("click", () => {
    try { view.contentWindow.history.forward(); } catch (e) { window.toast("履歴はありません"); }
    window.fafarin?.invoke?.("nav.forward");
  });
  $("#btn-reload").addEventListener("click", () => {
    window.Motion?.medium($("#btn-reload"),
      [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }]);
    try { view.contentWindow.location.reload(); } catch (e) { /* noop */ }
    window.fafarin?.invoke?.("nav.reload");
  });

  // ---- ステータスバー: ズーム / ミュート / 時計 ----
  let zoom = 1;
  const zoomLabel = $("#sb-zoom-label");
  function setZoom(next) {
    zoom = Math.min(1.5, Math.max(0.5, Math.round(next * 10) / 10));
    view.style.zoom = zoom;
    zoomLabel.textContent = `${Math.round(zoom * 100)} %`;
  }
  $("#sb-zoom-in").addEventListener("click", () => setZoom(zoom + 0.1));
  $("#sb-zoom-out").addEventListener("click", () => setZoom(zoom - 0.1));
  $("#sb-mute").addEventListener("click", () => {
    const b = $("#sb-mute");
    b.classList.toggle("on");
    const muted = b.classList.contains("on");
    b.innerHTML = muted
      ? `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="m17 9 4 6M21 9l-4 6"/></svg>`
      : `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.4 5.6a9 9 0 0 1 0 12.8"/></svg>`;
    window.toast(muted ? "すべてのタブをミュート" : "ミュート解除");
    window.fafarin?.invoke?.("tabs.muteAll", { mute: muted });
  });
  function tickClock() {
    const now = new Date();
    const t = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const ac = $("#addr-clock");
    const sc = $("#sb-clock");
    if (ac) ac.textContent = t;
    if (sc) sc.textContent = t;
  }
  tickClock();
  setInterval(tickClock, 15000);

  // ---- HUD クイック操作 ----
  document.querySelectorAll(".hud-btn").forEach((b) => {
    b.addEventListener("click", () => {
      const act = b.dataset.hud;
      if (act === "reload") $("#btn-reload").click();
      if (act === "top") { try { view.contentWindow.scrollTo(0, 0); } catch (e) {} }
      if (act === "store") window.openStore();
    });
  });

  // ---- Safari のタブ行 ----
  $("#st-add")?.addEventListener("click", () => $("#tab-new").click());
  $("#st-pill")?.addEventListener("click", () => {
    const first = tabsBox.querySelector(".tab");
    if (first) activate(first);
  });

  // ---- 押下フィードバック ----
  document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest("button");
    if (b) window.Motion?.micro(b, [{ transform: "scale(0.93)" }, { transform: "scale(1)" }]);
  }, true);
})();
