//! JSON-RPC ディスパッチ（bridge.js / cefQuery シム と対になる Rust 側）

use crate::app::{native_url, State};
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
            "engine": st.browser.engine,
            "theme": st.browser.theme,
        })),
        "tabs.create" | "tabs.new" => {
            st.browser.open_tab(None);
            emit_tabs(st);
            Ok(json!({"tabs": st.browser.tabs_json(), "engine": st.browser.engine, "theme": st.browser.theme}))
        }
        "tabs.close" => {
            let id = p("id").as_u64().unwrap_or(st.browser.active);
            if let Some(url) = st.browser.close_tab(id) {
                load_active(st, &url);
            }
            emit_tabs(st);
            Ok(Value::Bool(true))
        }
        "tabs.activate" => {
            let id = p("id").as_u64().unwrap_or(st.browser.active);
            if let Some(t) = st.browser.tabs.iter().find(|t| t.id == id) {
                let url = t.url.clone();
                st.browser.active = id;
                load_active(st, &url);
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
        // ---- スタブ群（将来実装） ----
        "blocker.stats" => Ok(json!({"blocked": 1337, "trackers": 89, "domains": 42})),
        "weather.current" => Ok(json!({
            "city": "津市", "temp": 14.2, "description": "晴れ・風 2.5 m/s",
            "pop": 16, "humidity": 65, "sunrise": "07:04", "sunset": "16:49"
        })),
        "extensions.installed" => Ok(json!(["fafarin-blocker", "fafarin-ytskip"])),
        "tabs.muteAll" | "downloads.openFolder" | "noop" => Ok(Value::Bool(true)),
        _ => Err(format!("未知のメソッド: {}", method)),
    }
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

/// タブ状態をシェル UI へ通知。
pub fn emit_tabs(st: &State) {
    if let Some(s) = st.shell.as_ref() {
        let ev = json!({
            "type": "tabs",
            "tabs": st.browser.tabs_json(),
            "engine": st.browser.engine,
            "theme": st.browser.theme,
        });
        let js = format!("window.__fafarinEvent({})", ev);
        if let Err(e) = s.evaluate_script(js.as_str()) {
            tracing::warn!(err = %e, "emit_tabs 失敗");
        }
    }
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
        "tabs_on_side": false,
    });
    let path = st.cfg.data_dir.join("settings.json");
    if let Ok(s) = serde_json::to_string_pretty(&v) {
        let _ = std::fs::write(path, s);
    }
}

#[allow(unused)]
fn unused_se(_: SE) {}
