/*
 * hud.js — HUD のドラッグ移動（設計書 第8章: HUD 位置はドラッグで変更可）
 */

(function () {
  "use strict";

  const hud = document.querySelector("#hud");
  if (!hud) return;
  const handle = hud.querySelector(".hud-handle");
  let dragging = null;

  handle.addEventListener("pointerdown", (e) => {
    const rect = hud.getBoundingClientRect();
    dragging = {
      dx: e.clientX - rect.left,
      dy: e.clientY - rect.top
    };
    handle.setPointerCapture(e.pointerId);
    handle.style.cursor = "grabbing";
  });

  handle.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    hud.style.left = `${e.clientX - dragging.dx}px`;
    hud.style.top = `${e.clientY - dragging.dy}px`;
    hud.style.right = "auto";
  });

  handle.addEventListener("pointerup", () => {
    dragging = null;
    handle.style.cursor = "grab";
    // スナップバックのスプリングアニメーション（設計書 表3-1）
    window.Motion.spring(hud, 0);
    // 位置を設定へ保存（再起動後に復元）
    window.fafarin.invoke("hud.savePosition", {
      left: parseInt(hud.style.left || "0", 10),
      top: parseInt(hud.style.top || "0", 10)
    });
  });
})();
