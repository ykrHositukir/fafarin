/* tabs-core.js — タブ行の生成・切替・閉じる・アドレス入力・ナビ・トースト（Safari / Vivaldi 共用） */

(function () {
  "use strict";

  function toast(msg) {
    const t = document.getElementById("toast");
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    window.Motion?.small(t, [{ opacity: 0 }, { opacity: 1 }]);
    clearTimeout(toast._tm);
    toast._tm = setTimeout(() => { t.hidden = true; }, 1700);
  }
  window.toast = toast;

  function makeRow(t) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "tab" + (t.active ? " active" : "");
    b.dataset.tab = String(t.id || "");
    b.title = t.title;
    const fav = document.createElement("span");
    fav.className = "fav";
    fav.style.background = t.color || "#666";
    fav.textContent = t.mark || "•";
    const ti = document.createElement("span");
    ti.className = "tab-title";
    ti.textContent = t.title;
    const x = document.createElement("span");
    x.className = "tab-close";
    x.textContent = "×";
    x.title = "タブを閉じる";
    b.append(fav, ti, x);
    return b;
  }

  function makeTabs(sel, data) {
    const list = document.querySelector(sel);
    (data || []).forEach((t) => list.appendChild(makeRow(t)));
    return {
      list,
      add(t) {
        t.id = t.id || Date.now();
        const row = makeRow(t);
        list.appendChild(row);
        window.Motion?.small(row, [
          { opacity: 0, transform: "translateY(-4px)" },
          { opacity: 1, transform: "translateY(0)" },
        ]);
        return row;
      },
      activate(row) {
        list.querySelectorAll(".tab").forEach((n) => n.classList.remove("active"));
        row.classList.add("active");
      },
      active() { return list.querySelector(".tab.active"); },
      count() { return list.querySelectorAll(".tab").length; },
      title(row) { return row.querySelector(".tab-title").textContent; },
    };
  }

  function wireTabs(tabs, opts) {
    tabs.list.addEventListener("click", (e) => {
      const row = e.target.closest(".tab");
      if (!row) return;
      if (e.target.closest(".tab-close")) {
        if (tabs.count() <= 1) { toast("最後のタブは閉じられません"); return; }
        const wasActive = row === tabs.active();
        opts?.onClose?.(row);
        const anim = window.Motion?.small(row, [
          { opacity: 1, maxHeight: "34px" },
          { opacity: 0, maxHeight: "0px" },
        ]);
        row.style.overflow = "hidden";
        row.style.pointerEvents = "none";
        const done = () => {
          row.remove();
          if (wasActive) {
            const next = tabs.list.querySelector(".tab");
            if (next) { tabs.activate(next); opts?.onActivate?.(next); }
          }
        };
        if (anim) anim.onfinish = done; else done();
        return;
      }
      tabs.activate(row);
      opts?.onActivate?.(row);
    });
  }

  function wireAddress(sel, onGo) {
    const input = document.querySelector(sel);
    input.addEventListener("focus", () => input.select());
    input.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      const q = input.value.trim();
      if (!q) return;
      const url = /^https?:\/\//.test(q) ? q
        : /^[\w-]+(\.[\w-]+)+/.test(q) ? "https://" + q
        : "https://www.google.com/search?q=" + encodeURIComponent(q);
      try { document.getElementById("view").src = url; } catch (err) {}
      onGo?.(url);
    });
  }

  function nav(id, method) {
    document.getElementById(id).addEventListener("click", () => {
      const w = document.getElementById("view").contentWindow;
      try {
        if (method === "reload") w.location.reload();
        else if (method === "back") w.history.back();
        else w.history.forward();
      } catch (err) { toast("利用できる履歴はありません"); }
      const rpc = method === "reload" ? "nav.reload"
        : method === "back" ? "nav.back" : "nav.forward";
      window.fafarin?.invoke?.(rpc, {}).catch(() => {});
    });
  }

  window.FafarinUI = { makeTabs, wireTabs, wireAddress, nav };
})();
