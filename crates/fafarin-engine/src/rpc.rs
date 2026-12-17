//! JSON-RPC ディスパッチ（bridge.js / cefQuery シム と対になる Rust 側）

use crate::app::{native_url, State};
use crate::extensions;
use crate::tabs;
use anyhow::Result;
use fafarin_search::{parse_engine, SearchEngine, SearchEngine as SE};
use serde_json::{json, Value};
use tao::event_loop::ControlFlow;
use wry::WebView;

/// RPC を処理して応答値を返す。失敗は Err(メッセージ)。
pub fn dispatch(
    st: &mut State,
    cf: &mut ControlFlow,
    method: &str,
    params: &Value,
) -> Result<Value, String> {
    let p = |k: &str| params.get(k).cloned().unwrap_or(Value::Null);
    match method {
        // ---- タブ ----
        "tabs.list" | "tabs.state" => Ok(json!({
            "tabs": st.browser.tabs_json(),
            "groups": st.browser.groups_json(),
            "engine": st.browser.engine,
            "theme": st.browser.theme,
        })),
        "tabs.create" | "tabs.new" => {
            // url 指定があればその URL で開く（HUD の「新規ウィンドウで開く」等）
            let url = p("url").as_str().map(|s| s.to_string());
            let id = st.browser.open_tab(url);
            if id == st.browser.active {
                if let Some(t) = st.browser.tabs.iter().find(|t| t.id == id) {
                    let u = t.url.clone();
                    load_active(st, &u);
                }
            }
            emit_tabs(st);
            Ok(json!({"tabs": st.browser.tabs_json(), "engine": st.browser.engine, "theme": st.browser.theme}))
        }
        "tabs.close" => {
            let id = p("id").as_u64().unwrap_or(st.browser.active);
            match st.browser.close_tab(id) {
                Ok(Some(url)) => load_active(st, &url),
                Ok(None) => {}
                Err(msg) => {
                    // ピン留めタブは閉じられない（UI へ理由を返す）
                    return Err(msg);
                }
            }
            // 一時オフはタブ単位 → 閉じたタブのフラグを落とす
            st.adblock_taboff.remove(&id);
            emit_tabs(st);
            Ok(Value::Bool(true))
        }
        "tabs.pin" => {
            // ピン留め: 閉じられなくなり、セッション復元では常に復元される
            let id = p("id").as_u64().unwrap_or(st.browser.active);
            let pinned = p("pinned").as_bool().unwrap_or(true);
            if let Some(t) = st.browser.tabs.iter_mut().find(|t| t.id == id) {
                t.pinned = pinned;
            }
            emit_tabs(st);
            Ok(Value::Bool(true))
        }
        // ---- タブグループ ----
        "groups.list" => Ok(json!({
            "groups": st.browser.groups_json(),
            "tabs": st.browser.tabs_json(),
        })),
        "groups.create" => {
            let name = p("name").as_str().unwrap_or("").to_string();
            let g = st.browser.new_group(&name);
            let gid = g.id;
            // tabId があればそのタブをグループへ入れる
            if let Some(id) = p("tabId").as_u64() {
                if let Some(t) = st.browser.tabs.iter_mut().find(|t| t.id == id) {
                    t.group = Some(gid);
                }
            }
            emit_tabs(st);
            Ok(json!({"id": gid, "groups": st.browser.groups_json()}))
        }
        "groups.rename" => {
            let id = p("id").as_u64().unwrap_or(0);
            let name = p("name").as_str().unwrap_or("").trim().to_string();
            if let Some(g) = st.browser.groups.iter_mut().find(|g| g.id == id) {
                if !name.is_empty() {
                    g.name = name;
                }
            }
            emit_tabs(st);
            Ok(Value::Bool(true))
        }
        "groups.remove" => {
            let id = p("id").as_u64().unwrap_or(0);
            st.browser.groups.retain(|g| g.id != id);
            for t in st.browser.tabs.iter_mut() {
                if t.group == Some(id) {
                    t.group = None;
                }
            }
            emit_tabs(st);
            Ok(Value::Bool(true))
        }
        "tabs.setGroup" => {
            let id = p("id").as_u64().unwrap_or(st.browser.active);
            let gid = p("group").as_u64();
            if let Some(t) = st.browser.tabs.iter_mut().find(|t| t.id == id) {
                t.group = gid;
            }
            emit_tabs(st);
            Ok(Value::Bool(true))
        }
        // ---- セッション復元（自動 / 確認ポップアップ / オフ） ----
        "session.restore" => {
            if let Some(url) = apply_saved_session(st) {
                load_active(st, &url);
            }
            st.session_dismissed = true;
            emit_tabs(st);
            Ok(Value::Bool(true))
        }
        "session.dismiss" => {
            // 「復元しない」を選択（この起動中は再度出さない）
            st.session_dismissed = true;
            Ok(Value::Bool(true))
        }
        "tabs.activate" => {
            let id = p("id").as_u64().unwrap_or(st.browser.active);
            if let Some(t) = st.browser.tabs.iter().find(|t| t.id == id) {
                let url = t.url.clone();
                st.browser.active = id;
                load_active(st, &url);
            }
            apply_view_settings(st);
            emit_tabs(st);
            Ok(Value::Bool(true))
        }
        // ---- 閉じたタブを開く / タブを複製（Safari 互換） ----
        "tabs.reopen" => {
            if let Some((_, url)) = st.browser.reopen_closed() {
                load_active(st, &url);
            }
            emit_tabs(st);
            Ok(json!({"count": st.browser.closed.len()}))
        }
        "tabs.duplicate" => {
            let id = p("id").as_u64().unwrap_or(st.browser.active);
            match st.browser.duplicate_tab(id) {
                Some((_, url)) => load_active(st, &url),
                None => return Err("このタブは複製できません".into()),
            }
            emit_tabs(st);
            Ok(Value::Bool(true))
        }
        // ---- ナビゲーション ----
        "nav.url" | "tabs.navigate" => {
            let input = {
                let a = p("input");
                let b = p("url");
                a.as_str()
                    .or(b.as_str())
                    .unwrap_or("")
                    .to_string()
            };
            let url = resolve_input(&st.browser.engine, &input);
            match url {
                Some(u) => {
                    navigate_active(st, &u);
                    emit_tabs(st);
                    Ok(json!({"url": u}))
                }
                None => Err("入力が空です".into()),
            }
        }
        "nav.back" => {
            let url = st.browser.active_tab().and_then(|t| t.back_url().cloned());
            if let Some(u) = url {
                let t = st.browser.active_mut().unwrap();
                t.hidx -= 1;
                t.go_hist(&u);
                load_active(st, &u);
            }
            emit_tabs(st);
            Ok(Value::Bool(true))
        }
        "nav.forward" => {
            let url = st.browser.active_tab().and_then(|t| t.fwd_url().cloned());
            if let Some(u) = url {
                let t = st.browser.active_mut().unwrap();
                t.hidx += 1;
                t.go_hist(&u);
                load_active(st, &u);
            }
            emit_tabs(st);
            Ok(Value::Bool(true))
        }
        "nav.reload" => {
            if let Some(c) = st.content.as_ref() {
                let _ = c.reload();
            }
            Ok(Value::Bool(true))
        }
        "nav.stop" => {
            // 読み込み停止（Safari 互換: x ボタン / Esc / ⌘.）
            if let Some(c) = st.content.as_ref() {
                let _ = c.evaluate_script("try{window.stop()}catch(e){}");
            }
            Ok(Value::Bool(true))
        }
        "nav.history" => {
            // 戻る/進む長押しメニュー用: アクティブタブの履歴一覧を返す
            let dir = p("dir").as_str().unwrap_or("back").to_string();
            let Some(t) = st.browser.active_tab() else {
                return Ok(json!({"items": []}));
            };
            let mut items: Vec<Value> = Vec::new();
            if dir == "fwd" {
                for i in (t.hidx + 1)..t.hist.len() {
                    items.push(json!({"url": t.hist[i], "title": hist_title(&t.hist[i])}));
                }
            } else {
                for i in (0..t.hidx).rev() {
                    items.push(json!({"url": t.hist[i], "title": hist_title(&t.hist[i])}));
                }
            }
            Ok(json!({"items": items}))
        }
        // ---- ページズーム（Safari 互換・タブ単位で永続化） ----
        "page.zoom" => {
            let pct = p("pct").as_f64().unwrap_or(100.0);
            let z = (pct / 100.0).clamp(0.25, 5.0);
            if let Some(t) = st.browser.active_mut() {
                t.zoom = z;
            }
            apply_view_settings(st);
            emit_tabs(st);
            Ok(json!({"zoom": z}))
        }
        // ---- タブミュート（Safari 互換・タブ単位） ----
        "tabs.mute" => {
            let id = p("id").as_u64().unwrap_or(st.browser.active);
            let muted = p("muted").as_bool().unwrap_or(true);
            if let Some(t) = st.browser.tabs.iter_mut().find(|t| t.id == id) {
                t.muted = muted;
            }
            apply_view_settings(st);
            emit_tabs(st);
            Ok(Value::Bool(true))
        }
        "nav.start" => {
            // ホームボタン: アクティブタブをスタートページへ戻す
            let u = st.cfg.start_url.clone();
            navigate_active(st, &u);
            emit_tabs(st);
            Ok(json!({"url": u}))
        }
        // ---- UI 幾何（コンテンツ領域の報告） ----
        "ui.geometry" => {
            let g = (
                p("x").as_f64().unwrap_or(0.0),
                p("y").as_f64().unwrap_or(64.0),
                p("w").as_f64().unwrap_or(800.0),
                p("h").as_f64().unwrap_or(600.0),
            );
            st.browser.geom = Some(g);
            if let Some(c) = st.content.as_ref() {
                let _ = c.set_bounds(wry_rect(g));
            }
            // ページ内 HUD へサイドバー開閉状態を通知（x>0 = サイドバー開）
            let ev = json!({"type": "geom", "side": g.0 > 0.5, "x": g.0, "y": g.1, "w": g.2, "h": g.3});
            emit_event(st, &ev);
            Ok(Value::Bool(true))
        }
        "ui.overlay" => {
            // タブオーバービュー等、シェル側の全画面オーバーレイ表示中は
            // 子 WebView を隠す。子 WebView は常にシェル描画より前面に重なる
            // ため、隠さないとオーバーレイが見えなくなってしまう。
            let vis = p("visible").as_bool().unwrap_or(true);
            if let Some(c) = st.content.as_ref() {
                let _ = c.set_visible(vis);
            }
            Ok(Value::Bool(true))
        }
        // ---- ページ内 HUD からの要求 ----
        "hud.state" => {
            // HUD 有効化状態と起動アニメフラグを返す。
            // boot は読み出し時に消費（初回の 1 ページ目だけドロップアニメ）。
            let boot = !st.boot_anim_done;
            st.boot_anim_done = true;
            // セッション復元の確認ポップアップ（"ask" モード & 未復元 & 未回答）
            let saved_count = st
                .saved_session
                .as_ref()
                .and_then(|v| v.get("tabs"))
                .and_then(|t| t.as_array())
                .map(|a| a.len())
                .unwrap_or(0);
            let prompt = !st.session_dismissed
                && st.cfg.settings.session_restore == "ask"
                && saved_count > 0;
            Ok(json!({
                "enabled": st.browser.theme == "safari",
                "toolbar": st.cfg.settings.toolbar,
                "scheme": st.cfg.settings.scheme,
                "boot": boot,
                "tabLayout": st.cfg.settings.tab_layout,
                "tabStack": st.cfg.settings.tab_stack,
                "tabWAct": st.cfg.settings.tab_w_act,
                "tabWInact": st.cfg.settings.tab_w_inact,
                "restorePrompt": prompt,
                "restoreCount": saved_count,
                "bootAnim": st.cfg.settings.boot_anim,
                "bookmarksBar": st.cfg.settings.bookmarks_bar,
            }))
        }
        "ui.side" => {
            // ページ内 HUD のサイドバーボタン → シェルの既存ボタンを押す
            //（safari.js は無変更。トグル結果は ui.geometry / geom イベントで戻る）
            if let Some(s) = st.shell.as_ref() {
                let _ = s.evaluate_script("document.getElementById('btn-side').click()");
            }
            Ok(Value::Bool(true))
        }
        "ui.overview" => {
            // ページ内 HUD のタブ概要ボタン → 子 WebView を隠し、シェルの
            // 既存オーバービューボタンを押す（閉じると ui.overlay が戻る）
            let show = p("show").as_bool().unwrap_or(false);
            if let Some(c) = st.content.as_ref() {
                let _ = c.set_visible(!show);
            }
            if show {
                if let Some(s) = st.shell.as_ref() {
                    let _ = s.evaluate_script("document.getElementById('btn-overview').click()");
                }
            }
            Ok(Value::Bool(true))
        }
        // ---- ウィンドウ操作 ----
        "window.close" | "app.quit" => {
            *cf = ControlFlow::Exit;
            Ok(Value::Bool(true))
        }
        "window.minimize" => {
            if let Some(w) = st.window.as_ref() {
                w.set_minimized(true);
            }
            Ok(Value::Bool(true))
        }
        "window.toggleMaximize" => {
            if let Some(w) = st.window.as_ref() {
                let maxed = w.is_maximized();
                w.set_maximized(!maxed);
            }
            Ok(Value::Bool(true))
        }
        "window.drag" => {
            if let Some(w) = st.window.as_ref() {
                let _ = w.drag_window();
            }
            Ok(Value::Bool(true))
        }
        "window.fullscreen" => {
            // フルスクリーン切替（F11 / ⌃⌘F 相当）
            use tao::window::Fullscreen;
            if let Some(w) = st.window.as_ref() {
                let on = w.fullscreen().is_none();
                if on {
                    let _ = w.set_fullscreen(Some(Fullscreen::Borderless(None)));
                } else {
                    let _ = w.set_fullscreen(None);
                }
            }
            Ok(Value::Bool(true))
        }
        // ---- 開発メニュー ----
        "dev.open" => {
            // Web インスペクタ（WebView2 の DevTools ウィンドウ）
            // wry の devtools 機能を有効化済み（Cargo.toml）
            if let Some(c) = st.content.as_ref() {
                c.open_devtools();
            }
            Ok(Value::Bool(true))
        }
        "dev.source" => {
            // ページのソースを表示（view-source: へ遷移）
            let url = st.browser.active_tab().map(|t| t.url.clone()).unwrap_or_default();
            if url.is_empty() || url.starts_with("view-source:") {
                return Err("ソースを表示できるページがありません".into());
            }
            if let Some(c) = st.content.as_ref() {
                let _ = c.load_url(&format!("view-source:{}", url));
            }
            Ok(Value::Bool(true))
        }
        // ---- ブックマーク（Safari 互換・bookmarks.json に永続化） ----
        "bookmarks.list" => Ok(json!({"items": st.bookmarks.clone()})),
        "bookmarks.add" => {
            let title = p("title").as_str().unwrap_or("").trim().to_string();
            let url = p("url").as_str().unwrap_or("").trim().to_string();
            if url.is_empty() {
                return Err("URL が空です".into());
            }
            if st.bookmarks.iter().any(|b| b.get("url").and_then(|v| v.as_str()) == Some(url.as_str())) {
                return Err("既にブックマークに登録されています".into());
            }
            let item = json!({
                "id": next_item_id(st),
                "title": if title.is_empty() { tabs::host_of(&url) } else { title },
                "url": url,
            });
            st.bookmarks.push(item.clone());
            save_json(st, "bookmarks.json", &st.bookmarks);
            emit_bookmarks(st);
            Ok(item)
        }
        "bookmarks.remove" => {
            let id = p("id").as_u64().unwrap_or(0);
            let url = p("url").as_str().unwrap_or("").to_string();
            st.bookmarks.retain(|b| {
                (id != 0 && b.get("id").and_then(|v| v.as_u64()) != Some(id))
                    || (!url.is_empty() && b.get("url").and_then(|v| v.as_str()) != Some(url.as_str()))
            });
            save_json(st, "bookmarks.json", &st.bookmarks);
            emit_bookmarks(st);
            Ok(Value::Bool(true))
        }
        // ---- 読書リスト（Safari 互換・readinglist.json に永続化） ----
        "reading.list" => Ok(json!({"items": st.reading.clone()})),
        "reading.add" => {
            let title = p("title").as_str().unwrap_or("").trim().to_string();
            let url = p("url").as_str().unwrap_or("").trim().to_string();
            if url.is_empty() {
                return Err("URL が空です".into());
            }
            if st.reading.iter().any(|b| b.get("url").and_then(|v| v.as_str()) == Some(url.as_str())) {
                return Err("既に読書リストに登録されています".into());
            }
            let item = json!({
                "id": next_item_id(st),
                "title": if title.is_empty() { tabs::host_of(&url) } else { title },
                "url": url,
                "date": "",
            });
            st.reading.insert(0, item.clone());
            save_json(st, "readinglist.json", &st.reading);
            emit_bookmarks(st);
            Ok(item)
        }
        "reading.remove" => {
            let id = p("id").as_u64().unwrap_or(0);
            let url = p("url").as_str().unwrap_or("").to_string();
            st.reading.retain(|b| {
                (id != 0 && b.get("id").and_then(|v| v.as_u64()) != Some(id))
                    || (!url.is_empty() && b.get("url").and_then(|v| v.as_str()) != Some(url.as_str()))
            });
            save_json(st, "readinglist.json", &st.reading);
            emit_bookmarks(st);
            Ok(Value::Bool(true))
        }
        // ---- テーマ / 検索 ----
        "theme.list" => Ok(json!(["safari", "vivaldi", "original"])),
        "theme.set" => {
            let name = p("name").as_str().unwrap_or("safari").to_string();
            let name = match name.as_str() {
                "vivaldi" | "original" => name,
                _ => "safari".to_string(),
            };
            st.browser.theme = name.clone();
            save_settings(st);
            let url = format!("fafarin://localhost/shell/index.html?ui={}", name);
            if let Some(s) = st.shell.as_ref() {
                let _ = s.load_url(native_url(&url).as_str());
            }
            Ok(Value::Bool(true))
        }
        "search.defaultEngine" => Ok(json!(st.browser.engine)),
        "search.listEngines" => Ok(json!([
            "google", "bing", "duckduckgo", "brave", "wikipedia", "youtube", "amazon", "ai"
        ])),
        "search.set" => {
            st.browser.engine = p("engine").as_str().unwrap_or("google").to_string();
            save_settings(st);
            Ok(Value::Bool(true))
        }
        // ---- 設定（macOS 風設定ページ ↔ settings.json） ----
        "settings.get" => Ok(serde_json::to_value(&st.cfg.settings).unwrap_or_else(|_| json!({}))),
        "settings.set" => {
            let patch = p("patch");
            let mut theme_changed = false;
            if let Some(v) = patch.get("ui_theme").and_then(|v| v.as_str()) {
                let name = match v {
                    "vivaldi" | "original" => v.to_string(),
                    _ => "safari".to_string(),
                };
                if name != st.browser.theme {
                    theme_changed = true;
                }
                st.browser.theme = name.clone();
                st.cfg.settings.theme = name;
            }
            if let Some(v) = patch.get("toolbar").and_then(|v| v.as_str()) {
                st.cfg.settings.toolbar = match v {
                    "safari1" | "safari2" => v.to_string(),
                    _ => "safari2".to_string(),
                };
            }
            if let Some(v) = patch.get("scheme").and_then(|v| v.as_str()) {
                st.cfg.settings.scheme = match v {
                    "light" | "dark" | "system" => v.to_string(),
                    _ => "system".to_string(),
                };
            }
            if let Some(v) = patch.get("startup").and_then(|v| v.as_str()) {
                st.cfg.settings.startup = match v {
                    "fafarin" | "vivaldi" | "custom" => v.to_string(),
                    _ => "fafarin".to_string(),
                };
            }
            if let Some(v) = patch.get("search_engine").and_then(|v| v.as_str()) {
                st.cfg.settings.search_engine = v.to_string();
                st.browser.engine = v.to_string();
            }
            if let Some(v) = patch.get("start_background") {
                // null / 空文字でクリア（デスクトップ透け半透明に戻る）
                st.cfg.settings.start_background = match v {
                    Value::Null => None,
                    Value::String(s) if s.trim().is_empty() => None,
                    Value::String(s) => Some(s.clone()),
                    _ => st.cfg.settings.start_background.clone(),
                };
            }
            // スタート背景の変更で Windows Acrylic（背面ぼかし）を付け替え
            #[cfg(windows)]
            st.update_acrylic();
            if let Some(v) = patch.get("tab_layout").and_then(|v| v.as_str()) {
                st.cfg.settings.tab_layout = match v {
                    "equal" => "equal".to_string(),
                    _ => "big".to_string(),
                };
            }
            if let Some(v) = patch.get("session_restore").and_then(|v| v.as_str()) {
                st.cfg.settings.session_restore = match v {
                    "ask" => "ask".to_string(),
                    "off" => "off".to_string(),
                    _ => "auto".to_string(),
                };
            }
            if let Some(v) = patch.get("tab_stack").and_then(|v| v.as_u64()) {
                st.cfg.settings.tab_stack = (v as u32).clamp(1, 3);
            }
            if let Some(v) = patch.get("tab_w_act").and_then(|v| v.as_f64()) {
                st.cfg.settings.tab_w_act = v.clamp(0.0, 2000.0);
            }
            if let Some(v) = patch.get("tab_w_inact").and_then(|v| v.as_f64()) {
                st.cfg.settings.tab_w_inact = v.clamp(0.0, 2000.0);
            }
            if let Some(v) = patch.get("boot_anim").and_then(|v| v.as_bool()) {
                st.cfg.settings.boot_anim = v;
            }
            if let Some(v) = patch.get("bookmarks_bar").and_then(|v| v.as_bool()) {
                st.cfg.settings.bookmarks_bar = v;
            }
            save_settings(st);
            if theme_changed {
                // テーマ変更はシェル全体の再読込が必要（Vivaldi は別レイアウト）
                let url = format!(
                    "fafarin://localhost/shell/index.html?ui={}",
                    st.browser.theme
                );
                if let Some(s) = st.shell.as_ref() {
                    let _ = s.load_url(native_url(&url).as_str());
                }
            }
            // ツールバー / スキーム変更はシェルとページ内 HUD の両方へ通知
            let ev = json!({
                "type": "settings",
                "settings": st.cfg.settings,
            });
            emit_event(st, &ev);
            Ok(Value::Bool(true))
        }
        // ---- 拡張機能 ----
        "ext.list" => Ok(json!(st
            .exts
            .iter()
            .map(|e| json!({
                "id": e.id,
                "name": e.name,
                "version": e.version,
                "enabled": e.enabled,
                "icon": if e.icon.is_empty() {
                    String::new()
                } else {
                    format!("/ext/{}/{}", e.id, e.icon)
                },
            }))
            .collect::<Vec<_>>())),
        "ext.install" => {
            let input = p("id").as_str().unwrap_or("").to_string();
            let ext = extensions::install(&st.cfg.data_dir, &input)?;
            if !st.exts.iter().any(|e| e.id == ext.id) {
                st.exts.push(ext.clone());
            }
            Ok(json!(ext))
        }
        "ext.remove" => {
            let id = p("id").as_str().unwrap_or("").to_string();
            extensions::remove(&st.cfg.data_dir, &id)?;
            st.exts.retain(|e| e.id != id);
            Ok(Value::Bool(true))
        }
        "ext.setEnabled" => {
            let id = p("id").as_str().unwrap_or("").to_string();
            let enabled = p("enabled").as_bool().unwrap_or(true);
            extensions::set_enabled(&st.cfg.data_dir, &id, enabled)?;
            if let Some(e) = st.exts.iter_mut().find(|e| e.id == id) {
                e.enabled = enabled;
            }
            Ok(Value::Bool(true))
        }
        // ---- コンテキストメニュー操作 ----
        "ctx.action" => {
            let action = p("action").as_str().unwrap_or("").to_string();
            let url = p("url").as_str().unwrap_or("").to_string();
            let text = p("text").as_str().unwrap_or("").to_string();
            match action.as_str() {
                "newtab" => {
                    if !url.is_empty() {
                        open_url_new_tab(st, &url);
                    }
                    Ok(Value::Bool(true))
                }
                "copy" => {
                    if let Some(c) = st.content.as_ref() {
                        if let Ok(lit) = serde_json::to_string(&text) {
                            let js = r#"(function(){try{navigator.clipboard.writeText(__T__).catch(function(){});}catch(e){}})()"#
                                .replace("__T__", &lit);
                            let _ = c.evaluate_script(js.as_str());
                        }
                    }
                    Ok(Value::Bool(true))
                }
                "img.copy" => {
                    if let Some(c) = st.content.as_ref() {
                        if let Ok(lit) = serde_json::to_string(&url) {
                            let js = r#"(function(){try{fetch(__U__,{mode:'cors'}).then(function(r){return r.blob()}).then(function(b){var o={};o[b.type||'image/png']=b;return navigator.clipboard.write([new ClipboardItem(o)])}).catch(function(){})}catch(e){}})()"#
                                .replace("__U__", &lit);
                            let _ = c.evaluate_script(js.as_str());
                        }
                    }
                    Ok(Value::Bool(true))
                }
                "sel.search" => {
                    if !text.is_empty() {
                        let u = format!(
                            "https://www.google.com/search?q={}",
                            extensions::urlencode(&text)
                        );
                        open_url_new_tab(st, &u);
                    }
                    Ok(Value::Bool(true))
                }
                _ => Ok(Value::Bool(true)),
            }
        }
        // ---- 広告ブロッカー（実統計: AD_BLOCK_JS の blocker.report が正本） ----
        "blocker.stats" => Ok(json!({
            "enabled": st.adblock_on,
            "exclusions": st.adblock_excl.iter().collect::<Vec<_>>(),
            "tabOff": st.adblock_taboff.contains(&st.browser.active),
            "total": st.ad_total,
            "bytes": st.ad_bytes,
            // 推定: 広告 1 個あたり描画待ち ~0.4 秒
            "timeSavedMs": st.ad_total.saturating_mul(400),
            "host": st.browser.active_tab().map(|t| tabs::host_of(&t.url)).unwrap_or_default(),
        })),
        "blocker.setEnabled" => {
            let on = p("enabled").as_bool().unwrap_or(true);
            st.adblock_on = on;
            if on {
                // 仕様: 長押し除外は「ブロッカーをオンにするまで」→ ON への再切替で解消
                st.adblock_excl.clear();
            }
            st.save_adstats();
            emit_adstats(st);
            Ok(Value::Bool(true))
        }
        "blocker.excludeSite" => {
            let host = p("host").as_str().unwrap_or("").trim().to_string();
            if !host.is_empty() {
                st.adblock_excl.insert(host);
                st.save_adstats();
                emit_adstats(st);
            }
            Ok(Value::Bool(true))
        }
        "blocker.includeSite" => {
            let host = p("host").as_str().unwrap_or("").trim().to_string();
            if !host.is_empty() {
                st.adblock_excl.remove(&host);
                st.save_adstats();
                emit_adstats(st);
            }
            Ok(Value::Bool(true))
        }
        "blocker.setTab" => {
            // 通常オフ=タブ一時オフ（タブを閉じると解消）
            let off = p("off").as_bool().unwrap_or(false);
            let id = p("tabId").as_u64().unwrap_or(st.browser.active);
            if off {
                st.adblock_taboff.insert(id);
            } else {
                st.adblock_taboff.remove(&id);
            }
            emit_adstats(st);
            Ok(Value::Bool(true))
        }
        "blocker.report" => {
            // AD_BLOCK_JS からの差分報告を累積・永続化して UI へ通知
            let n = p("n").as_u64().unwrap_or(0);
            let bytes = p("bytes").as_u64().unwrap_or(0);
            if n > 0 || bytes > 0 {
                st.ad_total = st.ad_total.saturating_add(n);
                st.ad_bytes = st.ad_bytes.saturating_add(bytes);
                st.save_adstats();
                emit_adstats(st);
                tracing::info!(n = n, bytes = bytes, "広告ブロック報告");
            }
            Ok(Value::Bool(true))
        }
        "weather.current" => Ok(json!({
            "city": "津市", "temp": 14.2, "description": "晴れ・風 2.5 m/s",
            "pop": 16, "humidity": 65, "sunrise": "07:04", "sunset": "16:49"
        })),
        "tabs.muteAll" | "downloads.openFolder" | "noop" => Ok(Value::Bool(true)),
        _ => Err(format!("未知のメソッド: {}", method)),
    }
}

/// イベントをシェルとページ内 HUD（コンテンツ Webview）の両方へ通知。
fn emit_event(st: &State, ev: &Value) {
    let js = format!(
        "window.__fafarinEvent({})",
        serde_json::to_string(ev).unwrap_or_else(|_| "null".into())
    );
    if let Some(s) = st.shell.as_ref() {
        let _ = s.evaluate_script(js.as_str());
    }
    if let Some(c) = st.content.as_ref() {
        let _ = c.evaluate_script(js.as_str());
    }
}

/// 新しいタブで URL を開く（新規ウィンドウ要求 / 右クリック / 共有から共用）。
pub fn open_url_new_tab(st: &mut State, url: &str) {
    let id = st.browser.open_tab(Some(url.to_string()));
    if id == st.browser.active {
        if let Some(t) = st.browser.tabs.iter().find(|t| t.id == id) {
            let u = t.url.clone();
            load_active(st, &u);
        }
    }
    emit_tabs(st);
}

/// アドレスバー入力を URL へ変換（URL 表記ならそのまま、検索語なら既定エンジン）。
pub fn resolve_input(engine: &str, input: &str) -> Option<String> {
    let t = input.trim();
    if t.is_empty() {
        return None;
    }
    match SearchEngine::classify_input(t) {
        fafarin_search::InputKind::Url => Some(if t.contains("://") {
            t.to_string()
        } else {
            format!("https://{}", t)
        }),
        fafarin_search::InputKind::Search => Some(parse_engine(engine).build_query(t)),
        fafarin_search::InputKind::Empty => None,
    }
}

/// アクティブタブを url へ移動（履歴も更新）。
pub fn navigate_active(st: &mut State, url: &str) {
    let is_start = tabs::is_start(url);
    if let Some(t) = st.browser.active_mut() {
        t.url = url.to_string();
        t.title = if is_start {
            "スタートページ".into()
        } else {
            tabs::host_of(url)
        };
        t.icon.clear();
        t.push_hist(url);
    }
    load_active(st, url);
}

/// 子 Webview を url へロード。
pub fn load_active(st: &State, url: &str) {
    if let Some(c) = st.content.as_ref() {
        let mapped = native_url(url);
        if let Err(e) = c.load_url(mapped.as_str()) {
            tracing::warn!(url = %url, err = %e, "load_url 失敗");
        }
    }
}

/// タブ状態をシェル UI とページ内 HUD へ通知（セッションも併せて保存）。
pub fn emit_tabs(st: &State) {
    let ev = json!({
        "type": "tabs",
        "tabs": st.browser.tabs_json(),
        "groups": st.browser.groups_json(),
        "engine": st.browser.engine,
        "theme": st.browser.theme,
    });
    emit_event(st, &ev);
    save_session(st);
}

/// 広告ブロッカー状態を UI（シェル + ページ内 HUD / スタート）へ通知。
pub fn emit_adstats(st: &State) {
    let ev = json!({
        "type": "adstats",
        "enabled": st.adblock_on,
        "exclusions": st.adblock_excl.iter().collect::<Vec<_>>(),
        "total": st.ad_total,
        "bytes": st.ad_bytes,
        "timeSavedMs": st.ad_total.saturating_mul(400),
        "host": st.browser.active_tab().map(|t| tabs::host_of(&t.url)).unwrap_or_default(),
    });
    emit_event(st, &ev);
}

/// RPC 応答を cefQuery の onSuccess へ届ける。
pub fn deliver(wv: &WebView, id: i64, result: Result<Value, String>) {
    let env = match result {
        Ok(v) => json!({"id": id, "result": v}),
        Err(m) => json!({"id": id, "error": {"message": m}}),
    };
    let payload = serde_json::to_string(&env).unwrap_or_else(|_| "null".into());
    let js = format!("window.__fafarinDeliver({}, {})", id, payload);
    let _ = wv.evaluate_script(js.as_str());
}

/// (x, y, w, h) 論理 px を wry の Rect へ。
pub fn wry_rect(g: (f64, f64, f64, f64)) -> wry::Rect {
    wry::Rect {
        position: wry::dpi::LogicalPosition::new(g.0, g.1).into(),
        size: wry::dpi::LogicalSize::new(g.2, g.3).into(),
    }
}

fn save_settings(st: &State) {
    let v = json!({
        "ui_theme": st.browser.theme,
        "default_search_engine": st.browser.engine,
        "toolbar": st.cfg.settings.toolbar,
        "scheme": st.cfg.settings.scheme,
        "startup": st.cfg.settings.startup,
        "start_background": st.cfg.settings.start_background,
        "tab_layout": st.cfg.settings.tab_layout,
        "session_restore": st.cfg.settings.session_restore,
        "tab_stack": st.cfg.settings.tab_stack,
        "tab_w_act": st.cfg.settings.tab_w_act,
        "tab_w_inact": st.cfg.settings.tab_w_inact,
        "boot_anim": st.cfg.settings.boot_anim,
        "bookmarks_bar": st.cfg.settings.bookmarks_bar,
    });
    let path = st.cfg.data_dir.join("settings.json");
    if let Ok(s) = serde_json::to_string_pretty(&v) {
        let _ = std::fs::write(path, s);
    }
}

/// 履歴表示用の簡易タイトル（ホスト名）。
fn hist_title(url: &str) -> String {
    if tabs::is_start(url) {
        "スタートページ".to_string()
    } else {
        tabs::host_of(url)
    }
}

/// アクティブタブのズーム / ミュートを子 Webview へ適用。
/// ズームは documentElement.style.zoom（Chromium 準拠・ページ全体が拡大縮小）。
/// ミュートは全メディア要素の muted / pause を切り替える。
pub fn apply_view_settings(st: &State) {
    let Some(t) = st.browser.active_tab() else { return };
    let zoom_lit = format!("{}", t.zoom);
    let mute = t.muted;
    if let Some(c) = st.content.as_ref() {
        let js = format!(
            "(function(){{try{{var d=document.documentElement;if(d){{if(window.__fafarinZoomCur===undefined)window.__fafarinZoomCur=1;d.style.zoom={z};window.__fafarinZoomCur={z};}};var ms=document.querySelectorAll('video,audio');for(var i=0;i<ms.length;i++){{ms[i].muted={m};if({m}){{try{{ms[i].pause()}}catch(e){{}}}}}}}}catch(e){{}}}})()",
            z = zoom_lit,
            m = if mute { "true" } else { "false" }
        );
        let _ = c.evaluate_script(js.as_str());
    }
    // HUD はズームの影響を受けないよう逆ズームで相殺するため値を通知
    let ev = json!({"type": "viewzoom", "zoom": t.zoom});
    emit_event(st, &ev);
}

/// ウィンドウフォーカス状態を UI へ通知（Safari 互換: 非アクティブ時に
/// トラフィックライトをグレー化するために使う）。
pub fn emit_winfocus(st: &State, focused: bool) {
    let ev = json!({"type": "winfocus", "focused": focused});
    emit_event(st, &ev);
}

/// ブックマーク / 読書リスト / ズーム等の状態を UI へ通知。
fn emit_bookmarks(st: &State) {
    let ev = json!({
        "type": "bmlist",
        "bookmarks": st.bookmarks.clone(),
        "reading": st.reading.clone(),
    });
    emit_event(st, &ev);
}

/// JSON ファイルを data_dir へ保存（失敗は無視・ログに出す）。
fn save_json<T: serde::Serialize>(st: &State, name: &str, v: &T) {
    let path = st.cfg.data_dir.join(name);
    match serde_json::to_string_pretty(v) {
        Ok(s) => {
            if let Err(e) = std::fs::write(&path, s) {
                tracing::warn!(file = name, err = %e, "保存失敗");
            }
        }
        Err(e) => tracing::warn!(file = name, err = %e, "JSON 生成失敗"),
    }
}

/// ブックマーク / 読書リスト項目の ID 採番（St の next_item_id を使用）。
fn next_item_id(st: &mut State) -> u64 {
    st.next_item_id += 1;
    st.next_item_id
}

/// data_dir の JSON 配列ファイルを読み込む（無ければ空配列）。
pub fn load_json_array(data_dir: &std::path::Path, name: &str) -> Vec<Value> {
    std::fs::read_to_string(data_dir.join(name))
        .ok()
        .and_then(|raw| serde_json::from_str::<Vec<Value>>(&raw).ok())
        .unwrap_or_default()
}

/// セッション（タブ / グループ）を session.json へ保存。
/// emit_tabs のたびに呼ぶ（書き込みは小さく、頻度も人間操作レベル）。
fn save_session(st: &State) {
    let v = st.browser.session_json();
    if let Ok(s) = serde_json::to_string(&v) {
        let _ = std::fs::write(st.cfg.data_dir.join("session.json"), s);
    }
}

/// session.json を読み込む（無い / 壊れている / タブ 0 枚なら None）。
pub fn load_session(data_dir: &std::path::Path) -> Option<Value> {
    let raw = std::fs::read_to_string(data_dir.join("session.json")).ok()?;
    let v: Value = serde_json::from_str(&raw).ok()?;
    let n = v.get("tabs")?.as_array()?.len();
    if n == 0 {
        return None;
    }
    Some(v)
}

/// セッションを復元する（saved_session を適用）。アクティブ URL を返す。
pub fn apply_saved_session(st: &mut State) -> Option<String> {
    let v = st.saved_session.clone()?;
    let url = st.browser.apply_session(&v)?;
    Some(url)
}

#[allow(unused)]
fn unused_se(_: SE) {}
