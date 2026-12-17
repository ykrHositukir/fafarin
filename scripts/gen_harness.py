#!/usr/bin/env python3
"""Generate preview harnesses (ui/dev/) for the in-page Liquid Glass HUD.

- ui/dev/hud.html        : fake article page + HUD (toolbar) overlay
- ui/dev/hud-start.html  : fake desktop wallpaper + start page iframe + HUD overlay
- ui/dev/README.md       : usage

These files are NOT packaged into ui_bundle/ (package-ui.ps1 copies only
shell/start/extensions/themes). They exist for Playwright screenshots and
local UI development with stubbed RPC.
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HUD = ROOT / "ui" / "shell" / "hud"
OUT = ROOT / "ui" / "dev"
OUT.mkdir(exist_ok=True)

parts = "".join((HUD / f).read_text(encoding="utf-8") for f in sorted(p.name for p in HUD.glob("0*.js")))
inject_rs = (ROOT / "crates" / "fafarin-engine" / "src" / "inject.rs").read_text(encoding="utf-8")
m = re.search(r'pub const AD_BLOCK_JS: &str = r#"(.*?)"#;', inject_rs, re.S)
ad_js = m.group(1) if m else ""

STUB = """<script>
/* ---- harness stub RPC (inject.rs の cefQuery シム相当) ---- */
(function () {
  window.__fafarinHudDebug = true;
  window.__fafarinHandlers = [];
  window.__fafarinEvent = function (ev) {
    (window.__fafarinHandlers || []).forEach(function (h) { try { h(ev); } catch (e) {} });
  };
  var q = new URLSearchParams(location.search);
  window.__hq = q;
  var adN = parseInt(q.get("ads") || "1337", 10);
  var adB = parseInt(q.get("bytes") || "187648000", 10);
  var excl = (q.get("excl") || "").split(",").filter(Boolean);
  window.__tabs = [
    { id: 1, url: "https://example.com/articles/glass-ui", title: "Liquid Glass UI の設計 Point — Example Times", icon: "", active: !q.has("start"), isStart: false, canBack: true, canFwd: true },
    { id: 2, url: "fafarin://localhost/start/index.html?ui=safari", title: "スタートページ", icon: "", active: q.has("start"), isStart: true, canBack: false, canFwd: false },
    { id: 3, url: "fafarin://localhost/settings/index.html", title: "設定", icon: "", active: false, isStart: false, canBack: false, canFwd: false }
  ];
  function stats() {
    return { enabled: true, exclusions: excl, tabOff: false,
             total: adN, bytes: adB, timeSavedMs: adN * 400, host: "example.com" };
  }
  function reply(o, res) {
    setTimeout(function () {
      try { o.onSuccess(JSON.stringify({ id: o.__id, result: res })); } catch (e) {}
    }, 0);
  }
  window.cefQuery = function (o) {
    var req = { id: 0, method: "", params: {} };
    try { req = JSON.parse(o.request); } catch (e) {}
    o.__id = req.id;
    switch (req.method) {
      case "hud.state":
        reply(o, { enabled: true, toolbar: q.get("mode") || "safari2",
                   scheme: q.get("scheme") || "light", boot: false,
                   bootAnim: q.has("boot"), tabLayout: "big", tabStack: 1,
                   tabWAct: 0, tabWInact: 0,
                   bookmarksBar: q.has("bbar"), restorePrompt: false, restoreCount: 0 });
        return;
      case "tabs.list":
        reply(o, { tabs: window.__tabs, engine: "google", theme: "safari" });
        return;
      case "bookmarks.list":
        reply(o, { items: [
          { title: "Apple (日本)", url: "https://www.apple.com/jp/" },
          { title: "GitHub", url: "https://github.com" },
          { title: "Human Interface Guidelines", url: "https://developer.apple.com/design/" },
          { title: "Qiita", url: "https://qiita.com/" }
        ]});
        return;
      case "reading.list":
        reply(o, { items: [] });
        return;
      case "blocker.stats":
        reply(o, stats());
        return;
      case "ext.list":
        reply(o, []);
        return;
      case "blocker.report":
        adN += req.params.n || 0;
        adB += req.params.bytes || 0;
        setTimeout(function () {
          var s = stats();
          window.__fafarinEvent({
            type: "adstats", enabled: true, exclusions: excl,
            total: s.total, bytes: s.bytes, timeSavedMs: s.timeSavedMs, host: "example.com"
          });
        }, 30);
        reply(o, true);
        return;
      default:
        reply(o, true);
    }
  };
})();
</script>
"""

PAGE_BODY = """
<div class="page">
  <article>
    <h1>Liquid Glass は UI の表面をどう変えたか</h1>
    <p class="byline">Example Times · テクノロジー · 2026年12月16日</p>
    <p>macOS Tahoe で導入された Liquid Glass は、UI 部品を「実際にそこにあるガラス」として
    描画する設計言語です。背後のコンテンツをぼかし、縁の鏡面反射とハイライトで厚みを示します。</p>
    <p>ツールバーは透明になり、アイコンだけが页面に浮かびます。スクロールすると必要なときだけ
    薄いベールが現れ、可読性を保ちます。本稿ではその実装手法を解説します。</p>
    <blockquote>「ガラスはコンテンツを隠さない。(context を) 拡張する」</blockquote>
    <p>半透明レイヤーの色は背景に応じて適応的に変化します。明るい背景では白半透明、
    暗い背景では黒半透明が選ばれ、コントラストが自動的に保たれます。</p>
    <p>関連記事: <a href="https://example.com/articles/glass-2027">Liquid Glass の進化（2027 年版）</a>をあわせてお読みください。リンクにホバーすると左下のステータスバーに URL が表示されます。</p>
    <p>このページにはデモ用の広告コンテナが 2 つ埋め込まれています。シールドボタンを
    押すとブロック状況と累計統計を確認できます。</p>
  </article>
  <div class="ad-slot" style="height:90px;margin:18px 0;border-radius:10px;
    background:repeating-linear-gradient(45deg,#ffe37a,#ffe37a 12px,#ffd24d 12px,#ffd24d 24px);
    display:flex;align-items:center;justify-content:center;color:#7a5c00;font-weight:700">
    AD — sponsored slot 1
  </div>
  <p>下のバナーは遅延挿入される広告コンテナです（MutationObserver デモ）。</p>
  <div class="ad-banner" style="height:120px;margin:18px 0;border-radius:10px;
    background:repeating-linear-gradient(45deg,#ffd24d,#ffd24d 12px,#ffc21f 12px,#ffc21f 24px);
    display:flex;align-items:center;justify-content:center;color:#7a5c00;font-weight:700">
    AD — sponsored slot 2 (late)
  </div>
  <p>記事の本文はここで終わります。Fafarin のページ内 HUD はこのように本文の上に
    直接浮かびます。</p>
</div>
"""

PAGE_CSS = """
html, body { margin: 0; }
body { font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", "Noto Sans CJK JP", "Meiryo", sans-serif; }
body.light { background: #f5f4ef; color: #1d1d1f; }
body.dark { background: #16161a; color: #f2f2f5; }
.page { max-width: 760px; margin: 0 auto; padding: 108px 24px 60px; }
h1 { font-size: 30px; line-height: 1.25; margin: 0 0 10px; }
.byline { color: #86868b; font-size: 13px; margin: 0 0 22px; }
p { line-height: 1.75; font-size: 15px; }
blockquote { margin: 22px 0; padding: 12px 20px; border-left: 3px solid #0a84ff;
  font-size: 16px; background: rgba(10,132,255,.07); border-radius: 0 10px 10px 0; }
"""

html = f"""<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8">
<title>HUD harness — Fafarin</title>
<style>{PAGE_CSS}</style>
{STUB}</head>
<body class="light">
{PAGE_BODY}
<script>
/* 遅延挿入広告（MutationObserver デモ用） */
setTimeout(function () {{
  var d = document.createElement("div");
  d.className = "ad-slot";
  d.style.cssText = "height:70px;margin:18px 0;border-radius:10px;background:#ffd24d;display:flex;align-items:center;justify-content:center;color:#7a5c00;font-weight:700";
  d.textContent = "AD — dynamically inserted (hidden by HUD ad-block)";
  document.querySelector(".page").appendChild(d);
}}, 300);
/* スキーム切替 */
var _q = new URLSearchParams(location.search);
if ((_q.get("scheme") || "light") === "dark") document.body.className = "dark";
if (_q.has("runads")) {{
  /* 本文に見せた実スクリプト: AD_BLOCK_JS（inject.rs と同一） */
}}
</script>
<script>
{ad_js}
</script>
<script>
{parts}
</script>
</body></html>
"""
(OUT / "hud.html").write_text(html, encoding="utf-8")

START_HARNESS = f"""<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8">
<title>HUD + start harness — Fafarin</title>
<style>
  /* 仮想デスクトップ（半透明 UI の向こうに見える壁紙の再現） */
  html, body {{ margin: 0; height: 100%; overflow: hidden;
    background:
      radial-gradient(120% 90% at 18% 12%, rgba(122,162,255,.85) 0%, rgba(122,162,255,0) 55%),
      radial-gradient(100% 80% at 82% 20%, rgba(255,120,190,.6) 0%, rgba(255,120,190,0) 55%),
      radial-gradient(120% 100% at 70% 90%, rgba(90,220,180,.55) 0%, rgba(90,220,180,0) 60%),
      linear-gradient(135deg, #3b2f77 0%, #2b4bb8 48%, #5d2f8f 100%);
  }}
  .desk {{ position: fixed; inset: 0; }}
  iframe {{ position: fixed; inset: 0; width: 100%; height: 100%; border: 0; background: transparent; }}
</style>
{STUB}</head>
<body>
<div class="desk"></div>
<iframe src="../start/index.html?ui=safari"></iframe>
<script>
{parts}
</script>
</body></html>
"""
(OUT / "hud-start.html").write_text(START_HARNESS, encoding="utf-8")

(OUT / "README.md").write_text(
    "# ui/dev — プレビューハーネス（生成物）\n\n"
    "`scripts/gen_harness.py` が生成する。ui_bundle には含まれない。\n\n"
    "- `hud.html?scheme=dark|light&start&ads=2000` — 記事ページ + ページ内 HUD\n"
    "- `hud-start.html` — 仮想デスクトップ + スタートページ iframe + HUD\n",
    encoding="utf-8")

print("harness written:", OUT / "hud.html", OUT / "hud-start.html")
