/*
 * tabs.js — タブ操作 / ナビゲーション / ステータスバー / HUD クイック操作
 */

(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);
  const view = $("#view");
  const PROD = location.protocol === "fafarin:";

  // ---- タブ位置切替（上 ⇄ サイド。設定の切替と同じ挙動） ----
  $("#btn-layout").addEventListener("click", () => {
    const next = window.FafarinTheme.toggleLayout();
    window.toast(next === "side" ? "タブ: サイド配置" : "タブ: 上部配置");
    window.Motion.medium($("#tabbar"), [
      { opacity: 0.4, transform: "translateX(-8px)" },
      { opacity: 1, transform: "translateX(0)" }
    ]);
  });

  // ---- ストアボタン ----
  $("#btn-store").addEventListener("click", () => window.openStore());

  // ---- タブ切替 / 新規 / 閉じる ----
  const tabsBox = $("#tabs");
  function activate(tab) {
    tabsBox.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    window.Motion.medium(tab, [{ transform: "scale(0.97)" }, { transform: "scale(1)" }]);
    if (!PROD && !view.src.includes("../start/index.html")) {
      view.src = `../start/index.html${window.DEV_BUST()}`;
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
      window.Motion.small(tab, [
        { opacity: 1, maxWidth: "200px" },
        { opacity: 0, maxWidth: "0px" }
      ]).onfinish = () => tab.remove();
      return;
    }
    activate(tab);
  });
  $("#tab-new").addEventListener("click", () => {
    const tab = document.createElement("button");
    tab.className = "tab";
    tab.dataset.tab = String(Date.now());
    tab.innerHTML = `<span class="tab-title">新しいタブ</span><span class="tab-close">×</span>`;
    tabsBox.appendChild(tab);
    window.Motion.medium(tab, [
      { opacity: 0, transform: "scale(0.9)" },
      { opacity: 1, transform: "scale(1)" }
    ]);
    activate(tab);
    window.fafarin.invoke("tabs.new", {});
  });

  // ---- 戻る / 進む / 再読み込み ----
  $("#btn-back").addEventListener("click", () => {
    try { view.contentWindow.history.back(); } catch (e) { window.toast("履歴なし"); }
    window.fafarin.invoke("nav.back");
  });
  $("#btn-forward").addEventListener("click", () => {
    try { view.contentWindow.history.forward(); } catch (e) { window.toast("履歴なし"); }
    window.fafarin.invoke("nav.forward");
  });
  $("#btn-reload").addEventListener("click", () => {
    window.Motion.medium($("#btn-reload"),
      [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }]);
    try { view.contentWindow.location.reload(); } catch (e) { view.src = view.src; }
    window.fafarin.invoke("nav.reload");
  });

  // ---- ステータスバー（ズームは iframe に実適用） ----
  let zoom = 1;
  const zoomLabel = $("#sb-zoom-label");
  function setZoom(next) {
    zoom = Math.min(1.5, Math.max(0.5, Math.round(next * 10) / 10));
    view.style.zoom = zoom;
    zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
  }
  $("#sb-zoom-in").addEventListener("click", () => setZoom(zoom + 0.1));
  $("#sb-zoom-out").addEventListener("click", () => setZoom(zoom - 0.1));
  $("#sb-mute").addEventListener("click", () => {
    const b = $("#sb-mute");
    b.classList.toggle("on");
    window.toast(b.classList.contains("on") ? "すべてのタブをミュート" : "ミュート解除");
    window.fafarin.invoke("tabs.muteAll", { mute: b.classList.contains("on") });
  });

  // ---- HUD のクイック操作 ----
  document.querySelectorAll(".hud-btn").forEach((b) => {
    b.addEventListener("click", () => {
      const act = b.dataset.hud;
      if (act === "reload") $("#btn-reload").click();
      if (act === "top") { try { view.contentWindow.scrollTo(0, 0); } catch (e) {} }
      if (act === "store") window.openStore();
    });
  });

  // ---- 押下フィードバック（全ボタン共通・スプリング） ----
  document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest("button");
    if (b) window.Motion.micro(b, [{ transform: "scale(0.93)" }, { transform: "scale(1)" }]);
  }, true);

  // ---- ブロック統計 ----
  window.fafarin.invoke("blocker.stats").then((s) => {
    if (s) $("#sb-blocked").textContent = `ブロック ${s.blocked}`;
  }).catch(() => {});
})();
