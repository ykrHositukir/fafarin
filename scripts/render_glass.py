#!/usr/bin/env python3
"""Render Fafarin Safari glass screenshots via the ui/dev harnesses.

Starts an HTTP server rooted at ui/ on port 8791, drives the pages with
Playwright, and writes PNGs to download/fafarin-glass/.
"""
import http.server
import socketserver
import subprocess
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
UI = ROOT / "ui"
OUT = Path("/home/z/my-project/download/fafarin-glass")
OUT.mkdir(parents=True, exist_ok=True)
BASE = "http://127.0.0.1:8791"

INIT = """
window.fafarinNative = true;
window.__fafarinHudAllowFrame = true;
window.__fafarinHudDebug = true;
"""

SHIELD_RECT = """(() => {
  const r = window.__fafarinHudDebugApi.root().querySelector('#h-shield').getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
})()"""

def main():
    server = subprocess.Popen(
        [sys.executable, "-m", "http.server", "8791", "--bind", "127.0.0.1"],
        cwd=str(UI), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(0.8)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            ctx = browser.new_context(viewport={"width": 1440, "height": 940},
                                      device_scale_factor=2)
            errors = []

            def watch(page):
                page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: errors.append(str(e)))

            # 1: article page + HUD (light) — floating icons, centered pill, tab strip
            pg = ctx.new_page(); watch(pg)
            pg.add_init_script(INIT)
            pg.goto(f"{BASE}/dev/hud.html?scheme=light&ads=1337", wait_until="networkidle")
            pg.wait_for_timeout(1200)
            pg.screenshot(path=str(OUT / "01-hud-main.png"))
            print("01 ok")

            # 2: dark variant
            pg.goto(f"{BASE}/dev/hud.html?scheme=dark&ads=1337", wait_until="networkidle")
            pg.wait_for_timeout(900)
            pg.screenshot(path=str(OUT / "02-hud-dark.png"))
            print("02 ok")

            # 3: adblocker popup open
            pg.goto(f"{BASE}/dev/hud.html?scheme=light&ads=1337", wait_until="networkidle")
            pg.wait_for_timeout(800)
            pg.evaluate("window.__fafarinHudDebugApi.root().querySelector('#h-shield').click()")
            pg.wait_for_timeout(700)
            pg.screenshot(path=str(OUT / "03-hud-adblock-pop.png"))
            print("03 ok")

            # 4: long-press accumulation ring mid-way
            pg.goto(f"{BASE}/dev/hud.html?scheme=light&ads=1337", wait_until="networkidle")
            pg.wait_for_timeout(800)
            pos = pg.evaluate(SHIELD_RECT)
            pg.mouse.move(pos["x"], pos["y"])
            pg.mouse.down()
            pg.wait_for_timeout(380)
            pg.screenshot(path=str(OUT / "04-hud-longpress.png"))
            pg.mouse.up()
            pg.wait_for_timeout(900)
            print("04 ok")

            # 5: start page over fake desktop (translucent widgets + HUD)
            pg2 = ctx.new_page(); watch(pg2)
            pg2.add_init_script(INIT)
            pg2.goto(f"{BASE}/dev/hud-start.html", wait_until="networkidle")
            pg2.wait_for_timeout(1500)
            pg2.screenshot(path=str(OUT / "05-start-glass.png"))
            print("05 ok")

            # 6: edit mode (widget jiggle + 完了 button)
            frame = pg2.frame_locator("iframe").first
            frame.locator("#s-customize").click()
            pg2.wait_for_timeout(600)
            pg2.screenshot(path=str(OUT / "06-start-edit.png"))
            frame.locator("#sp-edit-done").click()
            print("06 ok")

            # 7: shell preview with sidebar (Mac Safari sidebar)
            pg3 = ctx.new_page(); watch(pg3)
            pg3.goto(f"{BASE}/shell/safari.html?ui=safari&demo=2", wait_until="networkidle")
            pg3.wait_for_timeout(1200)
            pg3.click("#btn-side")
            pg3.wait_for_timeout(500)
            pg3.screenshot(path=str(OUT / "07-side-tabs.png"))
            print("07 ok")

            # 8: settings page
            pg4 = ctx.new_page(); watch(pg4)
            pg4.goto(f"{BASE}/settings/index.html", wait_until="networkidle")
            pg4.wait_for_timeout(800)
            pg4.screenshot(path=str(OUT / "08-settings.png"))
            print("08 ok")

            if errors:
                print("CONSOLE ERRORS:")
                seen = set()
                for e in errors[:24]:
                    k = e[:120]
                    if k not in seen:
                        seen.add(k)
                        print(" -", e[:300])
            browser.close()
    finally:
        server.terminate()

if __name__ == "__main__":
    main()
