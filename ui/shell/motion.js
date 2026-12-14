/*
 * motion.js — スプリング物理アニメーション（設計書 第3章 表3-1）
 *
 * Web Animations API をラップし、theme.json の motion トークンで
 * 全 UI 操作の時間・イージングを統制する。
 *
 *   Motion.micro(el)   … 120ms  ホバー・押下フィードバック
 *   Motion.small(el)   … 200ms  メニュー開閉・チェック切替
 *   Motion.medium(el)  … 320ms  パネル・タブ遷移
 *   Motion.large(el)   … 480ms  ウィンドウ・画面遷移
 *   Motion.spring(el)  … スプリング（タブのドラッグ再配置、HUD スナップ）
 */

(function () {
  "use strict";

  // theme.json の motion セクションで上書き可能
  const TOKENS = {
    micro: 120,
    small: 200,
    medium: 320,
    large: 480,
    spring: { stiffness: 320, damping: 26, mass: 1 }
  };

  const EASE_OUT = "cubic-bezier(0.2, 0.8, 0.2, 1)";

  /** duration キーでアニメーション実行 */
  function animate(el, keyframes, token, easing = EASE_OUT) {
    if (!el || typeof el.animate !== "function") return null;
    const duration = TOKENS[token] ?? token;
    return el.animate(keyframes, {
      duration,
      easing,
      fill: "both",
      composite: "replace"
    });
  }

  /**
   * スプリング収束を keyframes に離散化（設計書 表3-1 の物理モデル）。
   * x'' = -k/m * x - c/m * x' を 60fps でサンプルする。
   */
  function springKeyframes(from, to, { stiffness, damping, mass } = TOKENS.spring) {
    const dt = 1 / 60;
    let x = 0, v = 0; // 変位（to からの差分）と速度
    const frames = [];
    for (let i = 0; i < 120; i++) {
      const a = (-stiffness * x - damping * v) / mass;
      v += a * dt;
      x += v * dt;
      const progress = 1 - x / (from - to || 1);
      frames.push({
        transform: `translateY(${(1 - progress) * (from - to)}px)`,
        offset: Math.min(1, (i + 1) * dt * 3)
      });
      if (Math.abs(x) < 0.001 && Math.abs(v) < 0.001) break;
    }
    return frames;
  }

  window.Motion = {
    tokens: TOKENS,
    /** theme.json の motion セクションでトークン上書き */
    applyTokens(motionSection) {
      if (!motionSection) return;
      Object.assign(TOKENS, motionSection.durations ?? {});
      if (motionSection.spring) Object.assign(TOKENS.spring, motionSection.spring);
      const r = document.documentElement.style;
      r.setProperty("--motion-micro", `${TOKENS.micro}ms`);
      r.setProperty("--motion-small", `${TOKENS.small}ms`);
      r.setProperty("--motion-medium", `${TOKENS.medium}ms`);
      r.setProperty("--motion-large", `${TOKENS.large}ms`);
    },
    micro: (el, kf) => animate(el, kf, "micro"),
    small: (el, kf) => animate(el, kf, "small"),
    medium: (el, kf) => animate(el, kf, "medium"),
    large: (el, kf) => animate(el, kf, "large"),
    spring: (el, from, to) =>
      animate(el, springKeyframes(from, to), "large", "linear")
  };
})();
