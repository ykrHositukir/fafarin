/* start.js — スタートページ配線（テーマ引継ぎ / パネル切替 / 検索 / ダイヤル / 換算 /
   設定ページ遷移 / Chrome 拡張の実インストール） */

(function () {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);

  // ---- テーマ (?ui= をシェルから引き継ぐ・既定 safari / Vivaldi は設定からのみ切替) ----
  const params = new URLSearchParams(location.search);
  const KNOWN_UI = ["vivaldi", "safari", "original"];
  let ui = params.get("ui");
  if (!KNOWN_UI.includes(ui)) ui = "safari";
  document.body.dataset.ui = ui;
  // システムのダークモード追従（settings の scheme はシェル側で管理するためここは OS 値のみ）
  function applyOsScheme() {
    const dark = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    document.body.dataset.scheme = dark;
  }
  applyOsScheme();
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyOsScheme);

  // ---- トースト ----
  const toastEl = document.createElement("div");
  toastEl.style.cssText =
    "position:fixed;left:50%;bottom:18px;transform:translateX(-50%);" +
    "padding:7px 16px;border-radius:18px;font-size:12px;z-index:99;" +
    "background:rgba(20,20,24,.92);color:#f2f2f5;border:1px solid rgba(255,255,255,.14);";
  toastEl.hidden = true;
  document.body.appendChild(toastEl);
  let tTimer = null;
  window.toast = (msg) => {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(tTimer);
    tTimer = setTimeout(() => (toastEl.hidden = true), 1600);
  };

  // ---- 設定ページ遷移（ネイティブ: RPC / 単体開発: 相対 URL） ----
  const SETTINGS_URL = "fafarin://localhost/settings/index.html";
  function openSettings() {
    let viaRpc = false;
    try {
      if (window.fafarin && window.fafarin.invoke && window.cefQuery) {
        window.fafarin.invoke("tabs.navigate", { input: SETTINGS_URL }).catch(() => {});
        viaRpc = true;
      }
    } catch (e) {}
    if (!viaRpc) location.href = "../settings/index.html";
  }

  // ---- ナビゲーション ----
  let storeLoaded = false;
  function showPanel(key) {
    if (key === "settings") { openSettings(); return; }
    $$(".sp-navbtn").forEach((b) => b.classList.toggle("active", b.dataset.panel === key));
    $$(".panel").forEach((p) => p.classList.remove("active"));
    const panel = $(`#panel-${key}`);
    panel.classList.add("active");
    window.Motion?.small(panel, [
      { opacity: 0, transform: "translateY(8px)" },
      { opacity: 1, transform: "translateY(0)" }
    ]);
    if (key === "fafarin" && !storeLoaded) {
      const f = $("#store-view");
      f.src = f.dataset.src + `?r=${Date.now().toString(36)}`;
      storeLoaded = true;
    }
  }
  $$(".sp-navbtn").forEach((b) =>
    b.addEventListener("click", () => showPanel(b.dataset.panel)));

  // ---- 検索 ----
  $("#v-search-input").addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const q = e.target.value.trim();
    if (!q) return;
    window.fafarin?.invoke?.("tabs.navigate", { input: q });
    location.href = `https://www.google.com/search?q=${encodeURIComponent(q)}`;
  });

  // ---- ダイヤル ----
  $$(".v-dial").forEach((d) => d.addEventListener("click", () => {
    window.fafarin?.invoke?.("tabs.navigate", { input: d.dataset.url });
    location.href = d.dataset.url;
  }));

  // ---- 天気 ----
  const W = { city: "津市", temp: 14, pop: 16, hum: 65, wind: 2.5 };
  $("#w-city").textContent = W.city;
  $("#w-temp").textContent = W.temp;
  const now = new Date();
  const wd = "日月火水木金土"[now.getDay()];
  $("#w-date").textContent =
    `${String(now.getMonth() + 1).padStart(2, "0")}/${String(now.getDate()).padStart(2, "0")}(${wd})`;
  window.fafarin?.invoke?.("weather.current").then((w) => {
    if (!w) return;
    if (w.city) $("#w-city").textContent = w.city;
    if (w.temp != null) $("#w-temp").textContent = Math.round(w.temp);
  }).catch(() => {});

  // ---- 換算 ----
  const RATES = { currency: 149.2, length: 0.0254, weight: 0.4536 }; // 1左単位→右単位（既定対）
  const convA = $("#conv-a"), convB = $("#conv-b");
  const unitA = $("#conv-a-unit"), unitB = $("#conv-b-unit");
  function convert() {
    const v = parseFloat(convA.value);
    const r = RATES.currency;
    const a = unitA.value, b = unitB.value;
    let out;
    if (a === "米ドル" && b === "日本円") out = v * r;
    else if (a === "日本円" && b === "米ドル") out = v / r;
    else out = v;
    convB.value = isNaN(out) ? "" : (Math.round(out * 100) / 100).toLocaleString(
      "ja-JP", { maximumFractionDigits: 2 });
  }
  convA.addEventListener("input", convert);
  unitA.addEventListener("change", convert);
  unitB.addEventListener("change", convert);
  $("#conv-swap").addEventListener("click", () => {
    const a = unitA.value; unitA.value = unitB.value; unitB.value = a;
    convA.value = convB.value.replace(/,/g, "");
    convert();
  });
  $$(".v-tab").forEach((t) => t.addEventListener("click", () => {
    $$(".v-tab").forEach((x) => x.classList.remove("active"));
    t.classList.add("active");
    const isCurrency = t.dataset.unit === "currency";
    unitA.innerHTML = isCurrency
      ? "<option>米ドル</option><option>日本円</option>"
      : t.dataset.unit === "length"
        ? "<option>フィート</option><option>メートル</option>"
        : "<option>ポンド</option><option>キログラム</option>";
    unitB.innerHTML = isCurrency
      ? "<option>日本円</option><option>米ドル</option>"
      : t.dataset.unit === "length"
        ? "<option>メートル</option><option>フィート</option>"
        : "<option>キログラム</option><option>ポンド</option>";
    convA.value = isCurrency ? "1" : "1";
    convert();
    window.toast(`${t.textContent} の換算`);
  }));
  convert();

  // ---- 下部リンク ----
  $("#v-dl").addEventListener("click", () => window.toast("ダウンロードパネルを開きました"));
  $("#v-ul").addEventListener("click", () => window.toast("アップロードは準備中です"));

  // ---- Safari 風ホーム: お気に入り ----
  const FAVS = [
    ["Gmail", "G", "#EA4335,#c5221f", "https://mail.google.com"],
    ["YouTube", "▶", "#ff3d3d,#c4302b", "https://www.youtube.com"],
    ["GitHub", "GH", "#3a3f47,#1f2328", "https://github.com"],
    ["X", "✕", "#3a3a3a,#111", "https://x.com"],
    ["Amazon", "a", "#ffb84d,#e88f00", "https://www.amazon.co.jp"],
    ["Netflix", "N", "#f00f20,#8b0c14", "https://www.netflix.com"],
    ["Reddit", "R", "#ff6a33,#e03d00", "https://www.reddit.com"],
    ["Wikipedia", "W", "#4a5057,#202122", "https://ja.wikipedia.org"],
    ["Steam", "S", "#2a4c68,#16202d", "https://store.steampowered.com"],
    ["ChatGPT", "✦", "#1fce9a,#0e8f6f", "https://chatgpt.com"],
    ["Notion", "N", "#ffffff,#e8e8e8", "https://www.notion.so"],
    ["Figma", "F", "#b06bff,#a259ff", "https://www.figma.com"],
    ["Spotify", "♫", "#2fe07a,#1db954", "https://open.spotify.com"],
    ["Twitch", "TV", "#a86bff,#9146ff", "https://www.twitch.tv"],
    ["Discord", "D", "#6f7cf5,#5865f2", "https://discord.com/app"],
  ];
  const favBox = $("#s-favs");
  FAVS.forEach(([name, glyph, grad, url]) => {
    const [c1, c2] = grad.split(",");
    const b = document.createElement("button");
    b.className = "s-fav";
    const dark = name === "Notion";
    b.innerHTML = `<span class="s-fav-ico" style="background:linear-gradient(145deg,${c1},${c2});color:${dark ? "#111" : "#fff"}">${glyph}</span>
      <span class="s-fav-label">${name}</span>`;
    b.addEventListener("click", () => {
      if (!url) { window.toast(`${name} を開きます`); return; }
      window.fafarin?.invoke?.("tabs.navigate", { input: url });
      location.href = url;
    });
    favBox.appendChild(b);
  });

  // ---- 最近閉じたタブ ----
  const CLOSED = [
    "Rails アプリのデバッグ (Spring Encore) - Qiita",
    "StudyStream | Study With Strangers | Study Together",
    "git push の取り消し方法 - GitHub Docs",
    "StudyStream | Study With Strangers | Study Togethe",
    "私の PC がスリープしない原因を調べる - Google 検索",
    "StudyStream | Study With Strangers | Study Together",
  ];
  const closedBox = $("#s-closed");
  function renderClosed() {
    closedBox.innerHTML = "";
    CLOSED.forEach((t) => {
      const b = document.createElement("button");
      b.className = "s-closed-item";
      b.textContent = t;
      b.title = t;
      b.addEventListener("click", () => window.toast("再オープンしました"));
      closedBox.appendChild(b);
    });
  }
  renderClosed();
  $("#s-clear").addEventListener("click", () => {
    CLOSED.length = 0;
    renderClosed();
    window.toast("最近閉じたタブを消去しました");
  });
  $(".s-icloud-item")?.addEventListener("click", () => window.toast("iCloud タブを開きます"));
  $("#s-settings")?.addEventListener("click", openSettings);

  // ---- ネイティブ実行フラグ（デスクトップ透け半透明はこれで発動） ----
  if (window.fafarinNative) document.documentElement.classList.add("fafarin-native");

  // ---- スタート背景設定（settings.start_background があれば壁紙を敷く。
  // 無ければデスクトップ透け半透明のまま） ----
  window.fafarin?.invoke?.("settings.get").then((v) => {
    if (v && v.start_background) {
      const bg = document.getElementById("sp-bg");
      if (bg) {
        bg.classList.add("has-image");
        bg.style.backgroundImage = `url("${String(v.start_background).replace(/"/g, "%22")}")`;
      }
    }
  }).catch(() => {});

  // ---- 時間ウィジェット ----
  const spwTime = $("#spw-time"), spwDate = $("#spw-date");
  function tickClock() {
    const n = new Date();
    spwTime.textContent =
      String(n.getHours()).padStart(2, "0") + ":" + String(n.getMinutes()).padStart(2, "0");
    spwDate.textContent =
      `${n.getMonth() + 1}月${n.getDate()}日(${"日月火水木金土"[n.getDay()]})`;
  }
  tickClock();
  setInterval(tickClock, 15000);

  // ---- 時計ウィジェットの見た目（太さ / 縦伸び / 色・エディットで変更し永続化） ----
  const CLOCK_LS = "fafarin.spw.clock";
  const CLOCK_COLORS = ["#ffffff", "#ffd60a", "#ff9f0a", "#ff375f", "#bf5af2", "#0a84ff", "#30d158"];
  function clockStyle() {
    try { return JSON.parse(localStorage.getItem(CLOCK_LS) || "{}") || {}; } catch (e) { return {}; }
  }
  function applyClockStyle() {
    const st = clockStyle();
    const clock = $("#spw-clock");
    if (!clock) return;
    clock.style.setProperty("--cw", String(st.w || 640));
    clock.style.setProperty("--csy", String(st.sy || 1));
    clock.style.setProperty("--cc", st.c || "#ffffff");
    document.querySelectorAll("#spw-clock-colors button").forEach((b) => {
      b.classList.toggle("on", b.dataset.c === (st.c || "#ffffff"));
    });
  }
  function saveClockStyle(patch) {
    const st = Object.assign(clockStyle(), patch);
    try { localStorage.setItem(CLOCK_LS, JSON.stringify(st)); } catch (e) {}
    applyClockStyle();
  }
  (function initClockStyle() {
    const box = $("#spw-clock-colors");
    if (box) {
      CLOCK_COLORS.forEach((c) => {
        const b = document.createElement("button");
        b.type = "button";
        b.dataset.c = c;
        b.style.background = c;
        b.title = "文字色を " + c + " に変更";
        b.addEventListener("click", () => saveClockStyle({ c }));
        box.appendChild(b);
      });
    }
    applyClockStyle();
  })();

  // ---- ウィジェット エディットモード（掴んで移動・位置は localStorage 永続化） ----
  const LS_POS = "fafarin.spw.pos.";
  const spWidgets = $$(".spw");
  function applySavedPos() {
    spWidgets.forEach((w) => {
      try {
        const p = JSON.parse(localStorage.getItem(LS_POS + w.dataset.w) || "null");
        if (p && typeof p.x === "number") {
          w.style.right = "auto";
          w.style.left = Math.max(6, Math.min(p.x, window.innerWidth - 60)) + "px";
          w.style.top = Math.max(6, Math.min(p.y, window.innerHeight - 60)) + "px";
        }
      } catch (e) {}
    });
  }
  applySavedPos();
  window.addEventListener("resize", applySavedPos);
  let editing = false;
  function setEditing(on) {
    editing = on;
    document.body.classList.toggle("editing", on);
    const done = document.getElementById("sp-edit-done");
    if (done) done.hidden = !on;
    const btn = $("#s-customize");
    if (btn) btn.hidden = on;
    if (on) window.toast("ウィジェットをドラッグで移動できます");
  }
  $("#s-customize")?.addEventListener("click", () => setEditing(true));
  $("#sp-edit-done")?.addEventListener("click", () => setEditing(false));
  spWidgets.forEach((w) => {
    let sx = 0, sy = 0, ox = 0, oy = 0, drag = false;
    /* 時計の時間文字は別役割: 横ドラッグ=太さ / 下ドラッグ=縦長 */
    let glyphDrag = false, gW = 640, gSy = 1;
    w.addEventListener("pointerdown", (e) => {
      if (!editing) return;
      e.preventDefault();
      const onTime = e.target.closest && e.target.closest(".spw-clock-time") && w.id === "spw-clock";
      const r = w.getBoundingClientRect();
      if (onTime) {
        glyphDrag = true;
        const st = clockStyle();
        gW = st.w || 640;
        gSy = st.sy || 1;
        sx = e.clientX; sy = e.clientY;
        w.setPointerCapture(e.pointerId);
        window.toast("横へドラッグ=太さ / 下へドラッグ=縦長");
        return;
      }
      w.style.right = "auto";
      w.style.left = r.left + "px";
      w.style.top = r.top + "px";
      drag = true;
      sx = e.clientX; sy = e.clientY;
      ox = r.left; oy = r.top;
      w.setPointerCapture(e.pointerId);
    });
    w.addEventListener("pointermove", (e) => {
      if (glyphDrag) {
        const wgt = Math.max(200, Math.min(900, Math.round(gW + (e.clientX - sx) * 2.2)));
        const stretch = Math.max(0.8, Math.min(2.2, +(gSy + (e.clientY - sy) / 160).toFixed(3)));
        w.style.setProperty("--cw", String(wgt));
        w.style.setProperty("--csy", String(stretch));
        return;
      }
      if (!drag) return;
      const nx = ox + (e.clientX - sx);
      const ny = oy + (e.clientY - sy);
      w.style.left = Math.max(6, Math.min(nx, window.innerWidth - 80)) + "px";
      w.style.top = Math.max(6, Math.min(ny, window.innerHeight - 70)) + "px";
    });
    w.addEventListener("pointerup", () => {
      if (glyphDrag) {
        glyphDrag = false;
        saveClockStyle({
          w: parseInt(w.style.getPropertyValue("--cw") || "640", 10),
          sy: parseFloat(w.style.getPropertyValue("--csy") || "1")
        });
        return;
      }
      if (!drag) return;
      drag = false;
      try {
        localStorage.setItem(LS_POS + w.dataset.w, JSON.stringify({
          x: parseFloat(w.style.left), y: parseFloat(w.style.top)
        }));
      } catch (e2) {}
    });
  });

  // ---- 広告ブロッカーウィジェット（実統計 / adstats プッシュ連動） ----
  function fmtBytes(b) {
    if (!b || b <= 0) return "0 MB";
    if (b < 1024 * 1024) return Math.round(b / 1024) + " KB";
    if (b < 1024 * 1024 * 1024) return (b / (1024 * 1024)).toFixed(1).replace(".0", "") + " MB";
    return (b / (1024 * 1024 * 1024)).toFixed(2) + " GB";
  }
  function fmtTime(ms) {
    if (!ms || ms <= 0) return "0 秒";
    const s = Math.round(ms / 1000);
    if (s < 60) return s + " 秒";
    const m = Math.floor(s / 60);
    if (m < 60) return m + " 分" + (s % 60 ? (s % 60) + " 秒" : "");
    return Math.floor(m / 60) + " 時間" + (m % 60 ? (m % 60) + " 分" : "");
  }
  function renderAd(v) {
    if (!v) return;
    const t = $("#spw-ad-total");
    if (t) t.textContent = String(v.total || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    const m = $("#spw-ad-mem");
    if (m) m.textContent = fmtBytes(v.bytes);
    const tt = $("#spw-ad-time");
    if (tt) tt.textContent = fmtTime(v.timeSavedMs);
  }
  window.fafarin?.invoke?.("blocker.stats").then(renderAd).catch(() => {});
  window.__fafarinHandlers = window.__fafarinHandlers || [];
  window.__fafarinHandlers.push((ev) => {
    if (ev && ev.type === "adstats") renderAd(ev);
  });

  // ---- Chrome 拡張の実インストール（ext.install RPC / CRX ダウンロード + 展開） ----
  const CHROME_EXTS = [
    ["uBlock Origin Lite", "効率的な広告ブロッカー（MV3 対応）", "#7d4698", "UL", "ddkjiahejlhfcafbddmgiahcphecmpfh"],
    ["Dark Reader", "すべてのサイトにダークモードを適用", "#1a6aff", "DR", "eimadpbcbfnmbkopoojfekhnkhdbieeh"],
    ["Google 翻訳", "選択範囲をその場で翻訳", "#4a72f5", "翻", "aapbdbdomhkkpafbgklkkkpodmhlpkpi"],
    ["Tampermonkey", "ユーザースクリプトの管理", "#1e2a32", "TM", "dhdgffkkebhmkfjojejmpbldmpobfkfo"],
  ];
  const list = $("#chrome-ext-list");
  let installedIds = [];
  async function refreshInstalled() {
    try {
      const l = await window.fafarin?.invoke?.("ext.list");
      installedIds = (Array.isArray(l) ? l : []).map((x) => x.id);
    } catch (e) { installedIds = []; }
  }
  function extRow([name, desc, color, tag, id]) {
    const row = document.createElement("div");
    row.className = "ext-row";
    row.innerHTML = `<span class="ext-ico" style="background:${color}">${tag}</span>
      <div><div class="ext-name">${name}</div><div class="ext-desc">${desc}</div></div>
      <button class="ext-install">インストール</button>`;
    const btn = row.querySelector(".ext-install");
    const markInstalled = () => {
      btn.textContent = "インストール済み";
      btn.classList.add("done");
      btn.disabled = true;
    };
    if (installedIds.includes(id)) markInstalled();
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      btn.textContent = "インストール中…";
      try {
        await window.fafarin.invoke("ext.install", { id });
        await refreshInstalled();
        markInstalled();
        window.toast(`${name} をインストールしました`);
      } catch (e) {
        btn.textContent = "再試行";
        btn.disabled = false;
        window.toast(`${name}: ${e && e.message ? e.message : "インストールに失敗しました"}`);
      }
    });
    return row;
  }
  async function renderChromeExts() {
    await refreshInstalled();
    list.innerHTML = "";
    CHROME_EXTS.forEach((x) => list.appendChild(extRow(x)));
  }
  renderChromeExts();

  const extInput = $("#ext-input");
  $("#ext-install-btn").addEventListener("click", async () => {
    const v = (extInput.value || "").trim();
    if (!v) { window.toast("URL または ID を入力してください"); return; }
    const btn = $("#ext-install-btn");
    btn.disabled = true;
    btn.textContent = "インストール中…";
    try {
      const ext = await window.fafarin.invoke("ext.install", { id: v });
      window.toast(`${(ext && ext.name) || "拡張機能"} をインストールしました`);
      extInput.value = "";
      renderChromeExts();
    } catch (e) {
      window.toast(e && e.message ? e.message : "インストールに失敗しました");
    }
    btn.disabled = false;
    btn.textContent = "URL からインストール";
  });

  // ---- 付籤追加 ----
  $("#sticky-add").addEventListener("click", () => {
    const s = document.createElement("div");
    s.className = "sticky";
    s.contentEditable = "true";
    s.textContent = "新しいメモ";
    $("#panel-memo").insertBefore(s, $("#sticky-add"));
    window.Motion?.medium(s, [
      { opacity: 0, transform: "scale(0.9)" },
      { opacity: 1, transform: "scale(1)" }
    ]);
  });
})();
