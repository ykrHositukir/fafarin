/*
 * theme.js — theme.json ローダ / 適用エンジン（shell / start / extensions 共通）
 *
 * fafarin://themes/{name}.theme.json（本番）または ../themes/{name}.theme.json（開発）
 * を取得し、CSS 変数・レイアウトフラグ・背景・モーショントークンを適用する。
 * 選択は localStorage（本番は settings.setUiTheme へも通知）に保持。
 */

(function () {
  "use strict";

  const LS_THEME = "fafarin.uiTheme";
  const LS_LAYOUT = "fafarin.tabsLayout";
  const NAMES = ["safari26", "vivaldi", "original"];

  const DISPLAY = {
    safari26: "Safari 26 系 Liquid Glass",
    vivaldi: "Vivaldi 風",
    original: "Fafarin オリジナル"
  };

  function themeUrl(name) {
    if (location.protocol === "fafarin:") {
      return `fafarin://themes/${name}.theme.json`;
    }
    return `../themes/${name}.theme.json`;
  }

  function setVar(name, value) {
    document.documentElement.style.setProperty(name, value);
  }

  /* ダーク / ライトモード（OS 設定に追従。class で切替し CSS 変数の出自を一元化） */
  const darkMQ = matchMedia("(prefers-color-scheme: dark)");
  function applyMode() {
    const r = document.documentElement.classList;
    r.toggle("dark", darkMQ.matches);
    r.toggle("light", !darkMQ.matches);
  }
  darkMQ.addEventListener?.("change", () => applyMode());

  /** theme.json オブジェクトを DOM へ適用 */
  function apply(name, t) {
    const c = t.colors || {}, g = c.glass || {}, s = t.shape || {}, bg = c.backgrounds || {};
    const L = t.layout || {};

    applyMode();
    setVar("--accent", c.accent || "#216b91");
    setVar("--text-light", (c.text && c.text.primary) || "#151617");
    setVar("--text-dark", "#f2f4f5");
    setVar("--glass-tint-light", g.tint || "rgba(255,255,255,0.55)");
    setVar("--glass-tint-dark", g.tintDark || "rgba(28,30,34,0.55)");
    setVar("--glass-edge", g.edge || "rgba(255,255,255,0.55)");
    setVar("--glass-edge-soft", g.edgeSoft || "rgba(255,255,255,0.22)");
    setVar("--glass-blur-base", `${g.blurBase ?? 22}px`);
    setVar("--glass-blur-strong", `${g.blurStrong ?? 40}px`);
    setVar("--glass-saturate", g.saturate ?? 1.6);
    setVar("--radius-window", `${s.radiusWindow ?? 14}px`);
    setVar("--radius-panel", `${s.radiusPanel ?? 12}px`);
    setVar("--radius-inset", `${s.radiusInset ?? 10}px`);

    // デスクトップ壁紙（全体背景。ガラスはこれをぼかして表示する）
    setVar("--desktop", bg.desktop ||
      "linear-gradient(135deg, #74a8d8 0%, #9c7ad6 48%, #eda98c 100%)");

    document.documentElement.dataset.ui = name;

    // スタートページ背景（全体背景とは独立）
    const startBg = document.querySelector(".start-bg");
    if (startBg) {
      if (bg.start) startBg.style.background = bg.start;
      startBg.classList.toggle("blurred", (bg.startBlur | 0) > 0);
    }

    // レイアウトフラグ
    document.body.dataset.statusBar = L.statusBar ? "on" : "off";
    document.body.dataset.trafficLights = L.trafficLights === false ? "off" : "on";
    const side = localStorage.getItem(LS_LAYOUT) === "side";
    document.body.dataset.layout = side ? "side" : "top";

    if (window.Motion) window.Motion.applyTokens(t.motion);

    localStorage.setItem(LS_THEME, name);
    window.dispatchEvent(new CustomEvent("fafarin:theme", { detail: { name, theme: t } }));
  }

  async function load(name) {
    const res = await fetch(themeUrl(name));
    if (!res.ok) throw new Error(`theme ${name}: HTTP ${res.status}`);
    const t = await res.json();
    apply(name, t);
    try { window.fafarin?.invoke?.("settings.setUiTheme", { theme: name }); } catch (e) {}
    return t;
  }

  async function init() {
    const param = new URLSearchParams(location.search).get("ui");
    const name = NAMES.includes(param) ? param
      : (localStorage.getItem(LS_THEME) || "safari26");
    try {
      await load(name);
    } catch (e) {
      /* テーマ読込失敗時は CSS 既定値（safari26）で継続 */
    }
  }

  function current() {
    return document.documentElement.dataset.ui || localStorage.getItem(LS_THEME) || "safari26";
  }

  function toggleLayout() {
    const next = document.body.dataset.layout === "side" ? "top" : "side";
    document.body.dataset.layout = next;
    localStorage.setItem(LS_LAYOUT, next === "side" ? "side" : "top");
    try { window.fafarin?.invoke?.("settings.setTabsLayout", { layout: next }); } catch (e) {}
    return next;
  }

  window.FafarinTheme = { load, apply, init, toggleLayout, current, names: NAMES, display: DISPLAY };
})();
