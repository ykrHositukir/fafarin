/*
 * hud.js — HUD のドラッグ移動（設計書 第8章: HUD 位置はドラッグで変更可）
 * 座標は #window 内にクランプして保存する。
 */

(function () {
  "use strict";

  const hud = document.querySelector("#hud");
  if (!hud) return;
  const handle = hud.querySelector(".hud-handle");
  const win = document.querySelector("#window");
  let dragging = null;

  handle.addEventListener("pointerdown", (e) => {
    const rect = hud.getBoundingClientRect();
    dragging = {
      dx: e.clientX - rect.left,
      dy: e.clientY - rect.top
    };
    handle.setPointerCapture(e.pointerId);
    handle.style.cursor = "grabbing";
    hud.classList.add("dragging");
  });

  handle.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const wrect = win.getBoundingClientRect();
    const left = Math.min(Math.max(e.clientX - dragging.dx - wrect.left, 4), wrect.width - hud.offsetWidth - 4);
    const top = Math.min(Math.max(e.clientY - dragging.dy - wrect.top, 4), wrect.height - hud.offsetHeight - 4);
    hud.style.left = `${left}px`;
    hud.style.top = `${top}px`;
    hud.style.right = "auto";
  });

  handle.addEventListener("pointerup", () => {
    dragging = null;
    handle.style.cursor = "grab";
    hud.classList.remove("dragging");
    // セットル用スプリング（設計書 表3-1）
    window.Motion.spring(hud, -4);
    // 位置を設定へ保存（再起動後に復元）
    window.fafarin.invoke("hud.savePosition", {
      left: parseInt(hud.style.left || "0", 10),
      top: parseInt(hud.style.top || "0", 10)
    });
  });
})();
