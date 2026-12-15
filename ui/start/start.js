/* start.js — スタートページ配線（テーマ引継ぎ / パネル切替 / 検索 / ダイヤル / 換算 /
   設定ページ遷移 / Chrome 拡張の実インストール） */

(function () {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);

  // ---- テーマ (?ui= をシェルから引き継ぐ・既定 safari / Vivaldi は設定からのみ切替) ----
  const params = new URLSearchParams(location.search);
  let ui = params.get("ui");
  if (!["vivaldi", "safari", "original"].includes(ui)) ui = "safari";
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
    ["Gmail", "G", "#EA4335,#c5221f"], ["YouTube", "▶", "#ff3d3d,#c4302b"],
    ["GitHub", "GH", "#3a3f47,#1f2328"], ["X", "✕", "#3a3a3a,#111"],
    ["Amazon", "a", "#ffb84d,#e88f00"], ["Netflix", "N", "#f00f20,#8b0c14"],
    ["Reddit", "R", "#ff6a33,#e03d00"], ["Wikipedia", "W", "#4a5057,#202122"],
    ["Steam", "S", "#2a4c68,#16202d"], ["ChatGPT", "✦", "#1fce9a,#0e8f6f"],
    ["Notion", "N", "#ffffff,#e8e8e8"], ["Figma", "F", "#b06bff,#a259ff"],
    ["Spotify", "♫", "#2fe07a,#1db954"], ["Twitch", "TV", "#a86bff,#9146ff"],
    ["Discord", "D", "#6f7cf5,#5865f2"],
  ];
  const favBox = $("#s-favs");
  FAVS.forEach(([name, glyph, grad]) => {
    const [c1, c2] = grad.split(",");
    const b = document.createElement("button");
    b.className = "s-fav";
    const dark = name === "Notion";
    b.innerHTML = `<span class="s-fav-ico" style="background:linear-gradient(145deg,${c1},${c2});color:${dark ? "#111" : "#fff"}">${glyph}</span>
      <span class="s-fav-label">${name}</span>`;
    b.addEventListener("click", () => window.toast(`${name} を開きます`));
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
  $("#s-customize")?.addEventListener("click", () => window.toast("スタートページのカスタマイズ"));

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
