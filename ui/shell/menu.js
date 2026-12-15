/* menu.js — Mac 風メニューコンポーネント（共有 / 右クリック共通）
   showMenu(x, y, items) — items: {label, key, disabled, action, sep}
   メニュー外クリック / Esc で閉じる。開閉にスプリング風アニメーション。 */
(function () {
  "use strict";

  const menuEl = document.getElementById("menu");
  const scrim = document.getElementById("scrim");

  function closeAll() {
    if (!menuEl) return;
    menuEl.hidden = true;
    menuEl.innerHTML = "";
    if (scrim) scrim.hidden = true;
  }

  function showMenu(x, y, items) {
    if (!menuEl) return;
    menuEl.innerHTML = "";
    items.forEach((it) => {
      if (it.sep) {
        const s = document.createElement("div");
        s.className = "menu-sep";
        menuEl.appendChild(s);
        return;
      }
      const b = document.createElement("button");
      b.type = "button";
      b.className = "menu-item" + (it.disabled ? " disabled" : "");
      const lab = document.createElement("span");
      lab.textContent = it.label;
      b.appendChild(lab);
      if (it.key) {
        const k = document.createElement("span");
        k.className = "mi-key";
        k.textContent = it.key;
        b.appendChild(k);
      }
      if (!it.disabled && it.action) {
        b.addEventListener("click", () => { closeAll(); it.action(); });
      }
      menuEl.appendChild(b);
    });
    /* 位置決定（端なら内側へ反転）してから表示 */
    menuEl.style.left = "0px";
    menuEl.style.top = "0px";
    menuEl.style.visibility = "hidden";
    menuEl.hidden = false;
    if (scrim) scrim.hidden = false;
    requestAnimationFrame(() => {
      const mw = menuEl.offsetWidth, mh = menuEl.offsetHeight;
      let nx = x, ny = y;
      if (nx + mw > window.innerWidth - 8) nx = Math.max(8, window.innerWidth - mw - 8);
      if (ny + mh > window.innerHeight - 8) ny = Math.max(8, window.innerHeight - mh - 8);
      menuEl.style.left = nx + "px";
      menuEl.style.top = ny + "px";
      menuEl.style.visibility = "";
      if (window.Motion) {
        window.Motion.micro(menuEl, [
          { opacity: 0, transform: "scale(.96) translateY(-3px)" },
          { opacity: 1, transform: "scale(1) translateY(0)" }
        ]);
      }
    });
  }

  if (scrim) scrim.addEventListener("pointerdown", closeAll);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menuEl && !menuEl.hidden) closeAll();
  });
  window.addEventListener("blur", closeAll);
  window.addEventListener("resize", closeAll);

  window.MacMenu = { showMenu, closeAll };
})();
