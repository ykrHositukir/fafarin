/*
 * motion.js — スプリング物理アニメーション（設計書 第3章 表3-1）
 * Motion.micro/small/medium/large/spring(el, ...)
 */
(function () {
  "use strict";
  const TOKENS = { micro: 120, small: 200, medium: 320, large: 480, spring: { stiffness: 320, damping: 26, mass: 1 } };
  const EASE_OUT = "cubic-bezier(0.2, 0.8, 0.2, 1)";
  function animate(el, keyframes, token) {
    if (!el || typeof el.animate !== "function") return null;
    return el.animate(keyframes, { duration: TOKENS[token] ?? token, easing: EASE_OUT, fill: "both" });
  }
  function springKeyframes(distance, { stiffness, damping, mass } = TOKENS.spring) {
    const dt = 1 / 60;
    let x = 1, v = 0;
    const frames = [];
    for (let i = 0; i < 120; i++) {
      const a = (-stiffness * (x - 0) - damping * v) / mass;
      v += a * dt;
      x += v * dt;
      frames.push({ transform: `translateY(${distance * x}px)`, offset: Math.min(1, (i + 1) * dt * 3) });
      if (Math.abs(x) < 0.001 && Math.abs(v) < 0.001) break;
    }
    return frames;
  }
  window.Motion = {
    tokens: TOKENS,
    applyTokens(m) {
      if (!m) return;
      Object.assign(TOKENS, m.durations ?? {});
      if (m.spring) Object.assign(TOKENS.spring, m.spring);
    },
    micro: (el, kf) => animate(el, kf, "micro"),
    small: (el, kf) => animate(el, kf, "small"),
    medium: (el, kf) => animate(el, kf, "medium"),
    large: (el, kf) => animate(el, kf, "large"),
    spring: (el, distance) => animate(el, springKeyframes(distance), "large")
  };
})();

/* ---- Safari スタートページ拡張: 実アイコンのお気に入り + 親シェルへのナビゲーション ----
   Figma「macOS 27 Safari UI」の Favorites を再現（Frlv Portfolio は Figma 素材を埋め込み） */
(function () {
  "use strict";
  const FRLV = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAkGBwgHBgkIBwgKCgkLDRYPDQwMDRsUFRAWIB0iIiAdHx8kKDQsJCYxJx8fLT0tMTU3Ojo6Iys/RD84QzQ5Ojf/2wBDAQoKCg0MDRoPDxo3JR8lNzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzf/wAARCABCAEADASIAAhEBAxEB/8QAGwAAAAcBAAAAAAAAAAAAAAAAAAEDBAUGBwL/xAAyEAACAQMCBAQFAQkAAAAAAAABAgMABBEFIQYSMUEHIlFxExQyYaFSFSMzQoGRscHR/8QAGQEAAwEBAQAAAAAAAAAAAAAAAAEEAgUD/8QAHhEAAgICAwEBAAAAAAAAAAAAAAIBAxEhEyIxBBL/2gAMAwEAAhEDEQA/ANMht2mO2yjqaeLZwgbgsfuaWRBGgVegrqmA3+Ug/R+TRPbWyKWcBVHdmwKqvH3GEnD9rGNNEE1wzYbnbZft71lWt8S3+pyuJTJLIQDPJ8zhIvRRgcoA/wC1iWNwmfTfltrVwSgVsHBw2cH0o/lIP0fk1g2icY3ulXglsrv5ySSUPMoDBZsjB+rG/TfuQK1/hTiuz4iiKpiK7RcyQE7rRDZEyY2TD2MTDy5U++aYTwvC3K/foR3qYpK5iEsLL36j3rZgXNIX0kkVlPJCpaRI2ZFAzkgbUua5dlVC0hAQDzE9hSHBgptrvi9yUtHVbefErlQoHc7jq7Y3PsKQPAl/FapM9uZGZsmIbqMnvjce9TD8e2uhabd21hZrcSC/kNwWbkw2SFwvUjA6060DxS0+6b4erJDZ8w8rrzNg+hqVuSNx4XJwzpp2QVzwjqOFtU01o4+YN8RHVuU+oJxkfau9NW/4b4qtPjK0c04VFdM8kxBxvj1G1Ptb8VbZLll022hngU4DMWBb7040viyz1rVOHf2hbi2kW7LQsrBgyb5zj6dwOtNf37Pgn4vFnZsh6miNAEEAg5BGc0KqITo1zKvPE64B5lIwa7NFSHE42YxxN4ay3k8txptzHFcSyMbi3lGY2Y/zKR09qj+HvDZtP1WKbiKW1MIyUhBLB2x3+1bPqkQ+GJQo8p8xFVzUb25jkBht4mTH1sSfwBtUjs6dMnSqSu3vjZlF14bX13dTTaLLbSWbSHk52KlR6dKsfCfAU1nqNnPdXEdzdRucQqP3UaYw3XcnerdZXk5if5iBIfTlY+b+mNqs2iWxhtA8igSOebJG4FNJZ+udGbVrp7RGyR6bUKFCqznHdFTe0uA6hHOHHTPenFIBK4RZIXRvpKnPtiqsJb2CMmCL44Ub+oH+6tc0YljZGJAI6jrUclhNAJBEyOHUrvsanuRmaJgt+axVWYmSpK9xqGowxTKIkaQZUHJO/c1fYv4a+wqFj0J2nEs8oTBziPc/3qbUBVCjoK1SrLnJn6bFbH5kOiYhVLHoBmjphfXIIMUZzn6iP8V7kghT+yZmj8zE+5oUKAHFChQpDAaKhQoEMdRZgAAxAPbNMKFCmB//2Q==";
  const S2 = (d) => "https://www.google.com/s2/favicons?domain=" + d + "&sz=64";
  const FAVS = [
    ["Apple", "https://www.apple.com/jp/", S2("apple.com")],
    ["Google", "https://www.google.com/", S2("google.com")],
    ["Frlv Portfolio", "https://frlv.example/", FRLV],
    ["ChatGPT", "https://chatgpt.com/", S2("chatgpt.com")]
  ];
  function init() {
    if (!document.body || document.body.dataset.ui !== "safari") return;
    const box = document.getElementById("s-favs");
    if (!box) return;
    box.innerHTML = "";
    FAVS.forEach(([name, url, icon]) => {
      const b = document.createElement("button");
      b.className = "s-fav";
      b.type = "button";
      b.innerHTML = '<span class="s-fav-ico"><img src="' + icon + '" alt=""></span>' +
        '<span class="s-fav-label">' + name + "</span>";
      b.addEventListener("click", () => {
        window.fafarin && window.fafarin.invoke && window.fafarin.invoke("tabs.navigate", { input: url }).catch(() => {});
        parent.postMessage({ fafarin: "navigate", url: url }, "*");
      });
      box.appendChild(b);
    });
    const si = document.getElementById("v-search-input");
    if (si) si.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && si.value.trim())
        parent.postMessage({ fafarin: "navigate", input: si.value.trim() }, "*");
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
