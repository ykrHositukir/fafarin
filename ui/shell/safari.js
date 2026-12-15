/* safari.js — Safari shell 制御（タブ / サイドバー / オーバービュー / ウィンドウ制御） */
(function () {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const view = $("#view");
  const START = "../start/index.html?ui=safari";
  const NATIVE = !!(window.fafarinNative && window.fafarin);

  const Tabs = TabsCore.mount({
    list: $("#tabs"), iframe: view, urlInput: $("#url-input"), startSrc: START
  });

  /* デモ表示（?demo=N で N 枚のスタートタブ） */
  const demo = parseInt(new URLSearchParams(location.search).get("demo") || "0", 10);
  for (let i = 0; i < demo; i++) Tabs.create({});

  /* ネイティブモード: iframe をプレースホルダーへ置換し、コンテンツ領域を
     Rust へ報告（子 WebView がその矩形に配置される）。フレームレス
     ウィンドウの余白ドラッグもここで配線する。
     ※ geometry は「ツールバーの下・（サイドバー開時は）サイドバーの右」の
       矩形を報告する。ウィンドウ全面を報告すると子 WebView がシェル全体を
       覆い、タブバー / HUD が全て背面に隠れて見えなくなっていた。 */
  let sendGeom = () => {};
  if (NATIVE) {
    document.documentElement.classList.add("native");
    const ph = document.createElement("div");
    ph.id = "view";
    view.replaceWith(ph);
    sendGeom = function () {
      const el = document.getElementById("view");
      if (!el) return;
      const r = el.getBoundingClientRect();
      window.fafarin.invoke("ui.geometry",
        { x: r.left, y: r.top, w: r.width, h: r.height }).catch(() => {});
    };
    sendGeom(); /* 起動直後に即報告（仮置きの初期 bounds を直す） */
    window.addEventListener("resize", () => {
      sendGeom();
      setTimeout(sendGeom, 90);
    });
    setTimeout(sendGeom, 150);
    setTimeout(sendGeom, 600);
    document.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const t = e.target;
      if (!t.closest || !t.closest("[data-drag-region]")) return;
      if (t.closest("input, button, select, textarea, a, .glass, .tab, #side, #overview")) return;
      window.fafarin.invoke("window.drag").catch(() => {});
    });
  }

  /* アドレスバー */
  const input = $("#url-input");
  $("#addr").addEventListener("submit", (e) => {
    e.preventDefault();
    if (Tabs.navigate(input.value)) input.blur(); else input.focus();
  });
  input.addEventListener("focus", () => input.select());

  /* ナビゲーション */
  $("#btn-back").addEventListener("click", () => Tabs.back());
  $("#btn-fwd").addEventListener("click", () => Tabs.fwd());
  $("#btn-reload").addEventListener("click", () => Tabs.reload());
  $("#btn-newtab").addEventListener("click", () => Tabs.create());

  /* サイドバー（既定では非表示・Safari と同じ）
     ネイティブモードでは、開いた分だけコンテンツ領域（子 WebView）を右へ
     寄せる。寄せないとサイドバーは子 WebView の背面に隠れて見えない。 */
  const side = $("#side"), btnSide = $("#btn-side");
  btnSide.addEventListener("click", () => {
    side.hidden = !side.hidden;
    btnSide.classList.toggle("on", !side.hidden);
    document.documentElement.classList.toggle("side-open", NATIVE && !side.hidden);
    if (NATIVE) {
      sendGeom();
      setTimeout(sendGeom, 260);
    }
  });
  document.querySelectorAll(".srow[data-url]").forEach((b) => {
    b.addEventListener("click", () => Tabs.navigate(b.dataset.url));
  });
  /* サイドバーアイコンの読込失敗 → 頭文字フォールバック */
  document.querySelectorAll(".srow .s-ico").forEach((img) => {
    img.onerror = () => {
      const s = document.createElement("span");
      s.className = "s-ico-fb";
      s.textContent = img.closest(".srow").querySelector("span").textContent.trim().charAt(0);
      img.replaceWith(s);
    };
  });

  /* タブオーバービュー
     ネイティブモードでは表示中、子 WebView を隠す（ui.overlay）。
     隠さないとオーバービューは子 WebView の背面に沈み何も見えない。 */
  const ov = $("#overview");
  const STAR = '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="#4c4c4c" stroke-width="1.4" stroke-linejoin="round"><path d="M10 3.4l2.1 4.4 4.8.7-3.5 3.4.8 4.8L10 14.5l-4.2 2.2.8-4.8-3.5-3.4 4.8-.7z"/></svg>';
  function renderOverview() {
    ov.innerHTML = "";
    Tabs.all().forEach((t) => {
      const card = document.createElement("button");
      card.className = "ov-card";
      const head = document.createElement("span");
      head.className = "ov-head";
      const fav = document.createElement("span");
      fav.className = "t-fav";
      const isSt = t.isStart || t.url === START;
      if (isSt) fav.innerHTML = STAR;
      else {
        const img = document.createElement("img");
        img.src = t.icon || TabsCore.faviconOf(t.url);
        img.referrerPolicy = "no-referrer";
        fav.appendChild(img);
      }
      const name = document.createElement("span");
      name.className = "ov-name";
      name.textContent = isSt ? "スタートページ" : t.title;
      head.append(fav, name);
      card.append(head);
      card.addEventListener("click", () => { setOverview(false); Tabs.activate(t); });
      ov.appendChild(card);
    });
  }
  function setOverview(show) {
    ov.hidden = !show;
    /* オーバーレイを表示している間だけ子 WebView を隠す */
    if (NATIVE) window.fafarin.invoke("ui.overlay", { visible: !show }).catch(() => {});
  }
  $("#btn-overview").addEventListener("click", () => {
    renderOverview();
    setOverview(ov.hidden);
  });
  ov.addEventListener("click", (e) => { if (e.target === ov) setOverview(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOverview(false); });

  /* ウィンドウ制御 → Rust */
  const rpc = (m) => { if (window.fafarin) window.fafarin.invoke(m, {}).catch(() => {}); };
  $("#win-close").addEventListener("click", () => rpc("window.close"));
  $("#win-min").addEventListener("click", () => rpc("window.minimize"));
  $("#win-zoom").addEventListener("click", () => rpc("window.toggleMaximize"));

  $("#btn-dl").addEventListener("click", () => TabsCore.toast("ダウンロードはありません"));
  $("#btn-share").addEventListener("click", () => TabsCore.toast("共有メニューは準備中です"));
})();
