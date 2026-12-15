//! tao ウィンドウ + wry Webview の起動とイベント配線（tao クラシック API）

use crate::files;
use crate::inject;
use crate::rpc;
use crate::tabs;
use crate::tabs::Browser;
use crate::EngineConfig;
use anyhow::{Context, Result};
use serde_json::Value;
use tao::dpi::LogicalSize;
use tao::event::{Event, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoop, EventLoopBuilder, EventLoopProxy};
use tao::window::{Window, WindowBuilder};
use wry::{NewWindowResponse, PageLoadEvent, WebContext, WebView, WebViewBuilder};

/// イベントループへのユーザーイベント（Webview コールバックから投入）
#[derive(Debug, Clone)]
pub enum AppEvent {
    ShellIpc(String),
    ContentIpc(String),
    PageLoad { finished: bool, url: String },
    Title(String),
    NewWindow(String),
}

pub struct State {
    pub window: Option<Window>,
    pub shell: Option<WebView>,
    pub content: Option<WebView>,
    pub browser: Browser,
    pub cfg: EngineConfig,
    /// Linux（WebKitGTK）向けに WebContext を Webview と同じ期間生存させる
    pub ctx: Option<WebContext>,
}

/// fafarin:// URL を各プラットフォームのネイティブ形式へ変換。
/// Windows では WebView2 の制約から `http://fafarin.localhost/...` になる。
pub fn native_url(url: &str) -> String {
    #[cfg(windows)]
    {
        if let Some(rest) = url.strip_prefix("fafarin://localhost/") {
            return format!("http://fafarin.localhost/{}", rest);
        }
    }
    url.to_string()
}

pub fn launch(cfg: EngineConfig) -> Result<()> {
    let theme = cfg.settings.theme.clone();
    let engine = cfg.settings.search_engine.clone();
    let start = cfg.start_url.clone();
    let browser = Browser::new(theme, engine, start);
    let event_loop: EventLoop<AppEvent> = EventLoopBuilder::<AppEvent>::with_user_event().build();
    let proxy = event_loop.create_proxy();
    let mut state = State {
        window: None,
        shell: None,
        content: None,
        browser,
        cfg,
        ctx: None,
    };
    state
        .build(&event_loop, &proxy)
        .map_err(|e| {
            tracing::error!(err = %format!("{e:#}"), "初期化失敗");
            e
        })?;

    event_loop.run(move |event, _target, control_flow| {
        *control_flow = ControlFlow::Wait;
        match event {
            Event::UserEvent(AppEvent::ShellIpc(body)) => state.on_ipc(&body, true, control_flow),
            Event::UserEvent(AppEvent::ContentIpc(body)) => state.on_ipc(&body, false, control_flow),
            Event::UserEvent(AppEvent::PageLoad { finished, url }) => {
                state.on_page_load(finished, &url)
            }
            Event::UserEvent(AppEvent::Title(t)) => state.on_title(&t),
            Event::UserEvent(AppEvent::NewWindow(url)) => state.on_new_window(&url),
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => {
                *control_flow = ControlFlow::Exit;
            }
            Event::WindowEvent { event: WindowEvent::Resized(size), .. } => {
                // シェル（メイン Webview）は常にクライアント領域いっばいに保つ。
                // wry が自動リサイズしない環境でもシェル UI が欠けないようにする。
                if let Some(s) = state.shell.as_ref() {
                    let full = wry::Rect {
                        position: wry::dpi::PhysicalPosition::new(0i32, 0i32).into(),
                        size: wry::dpi::PhysicalSize::new(size.width, size.height).into(),
                    };
                    let _ = s.set_bounds(full);
                }
                if let (Some(g), Some(c)) = (state.browser.geom, state.content.as_ref()) {
                    let _ = c.set_bounds(rpc::wry_rect(g));
                }
            }
            Event::LoopDestroyed => tracing::info!("Fafarin 終了"),
            _ => {}
        }
    })
}

impl State {
    fn build(&mut self, el: &EventLoop<AppEvent>, proxy: &EventLoopProxy<AppEvent>) -> Result<()> {
        let win = WindowBuilder::new()
            .with_title("Fafarin")
            .with_inner_size(LogicalSize::new(1280.0f64, 832.0f64))
            .with_min_inner_size(LogicalSize::new(640.0f64, 420.0f64))
            .with_resizable(true)
            .with_decorations(false)
            .with_maximized(true)
            .build(el)
            .context("ウィンドウ生成に失敗")?;

        let data_dir = self.cfg.data_dir.clone();
        let mut ctx = WebContext::new(Some(data_dir.join("webview")));

        // ---- シェル UI（全ウィンドウ・自動リサイズ） ----
        let bundle = self.cfg.ui_bundle_dir.clone();
        let proxy_sh = proxy.clone();
        let shell_url = native_url(&self.cfg.shell_url);
        let shell = WebViewBuilder::new_with_web_context(&mut ctx)
            .with_custom_protocol("fafarin".into(), move |_, req| files::serve(&bundle, req))
            .with_navigation_handler(|u| {
                u.starts_with("fafarin://") || u.contains("fafarin.localhost")
            })
            .with_initialization_script(inject::SHELL_SHIM)
            .with_ipc_handler(move |req| {
                let _ = proxy_sh.send_event(AppEvent::ShellIpc(req.body().clone()));
            })
            .with_url(shell_url)
            .build(&win)
            .context("シェル Webview 生成に失敗")?;

        // ---- コンテンツ（実サイト・子 Webview） ----
        let bundle2 = self.cfg.ui_bundle_dir.clone();
        let proxy_c = proxy.clone();
        let proxy_pl = proxy.clone();
        let proxy_t = proxy.clone();
        let proxy_nw = proxy.clone();
        let start = self.cfg.start_url.clone();
        // ui.geometry 到着前の仮置き。テーマ別ツールバー帯の高さ（Safari 52px）。
        let tb_h = match self.cfg.settings.theme.as_str() {
            "vivaldi" | "original" => 88.0,
            _ => 52.0,
        };
        let content = WebViewBuilder::new_with_web_context(&mut ctx)
            .with_custom_protocol("fafarin".into(), move |_, req| files::serve(&bundle2, req))
            .with_initialization_script(inject::CONTENT_SCRIPT)
            .with_ipc_handler(move |req| {
                let _ = proxy_c.send_event(AppEvent::ContentIpc(req.body().clone()));
            })
            .with_navigation_handler(|_| true)
            .with_new_window_req_handler(move |url, _f| {
                let _ = proxy_nw.send_event(AppEvent::NewWindow(url));
                NewWindowResponse::Deny
            })
            .with_on_page_load_handler(move |ev: PageLoadEvent, url: String| {
                let _ = proxy_pl.send_event(AppEvent::PageLoad {
                    finished: matches!(ev, PageLoadEvent::Finished),
                    url,
                });
            })
            .with_document_title_changed_handler(move |t: String| {
                let _ = proxy_t.send_event(AppEvent::Title(t));
            })
            .with_autoplay(true)
            .with_devtools(true)
            .with_bounds(rpc::wry_rect((0.0, tb_h, 1280.0, 744.0)))
            .with_url(start)
            .build_as_child(&win)
            .context("コンテンツ Webview 生成に失敗")?;

        self.window = Some(win);
        self.shell = Some(shell);
        self.content = Some(content);
        self.ctx = Some(ctx);
        Ok(())
    }

    fn on_ipc(&mut self, body: &str, is_shell: bool, cf: &mut ControlFlow) {
        let outer = match serde_json::from_str::<Value>(body) {
            Ok(v) => v,
            Err(_) => return,
        };
        match outer.get("t").and_then(|v| v.as_str()) {
            Some("rpc") => {
                let id = outer.get("id").and_then(|v| v.as_i64()).unwrap_or(0);
                let raw = outer.get("body").and_then(|v| v.as_str()).unwrap_or("{}");
                let (inner_id, method, params) = match serde_json::from_str::<Value>(raw) {
                    Ok(v) => (
                        v.get("id").and_then(|i| i.as_i64()).unwrap_or(id),
                        v.get("method")
                            .and_then(|m| m.as_str())
                            .unwrap_or("")
                            .to_string(),
                        v.get("params").cloned().unwrap_or(Value::Null),
                    ),
                    Err(_) => return,
                };
                let res = rpc::dispatch(self, cf, &method, &params);
                let target = if is_shell {
                    self.shell.as_ref()
                } else {
                    self.content.as_ref()
                };
                if let Some(w) = target {
                    rpc::deliver(w, inner_id, res);
                }
            }
            Some("page") => {
                let title = outer
                    .get("title")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string();
                let icon = outer
                    .get("icon")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string();
                if let Some(t) = self.browser.active_mut() {
                    if !tabs::is_start(&t.url) {
                        if !icon.is_empty() {
                            t.icon = icon;
                        }
                        if !title.trim().is_empty() {
                            t.title = title;
                        }
                    }
                }
                rpc::emit_tabs(self);
            }
            _ => {}
        }
    }

    fn on_page_load(&mut self, finished: bool, url: &str) {
        if finished {
            if let Some(c) = self.content.as_ref() {
                let js = "window.__fafarinGrab && window.__fafarinGrab()";
                let _ = c.evaluate_script(js);
            }
            return;
        }
        if !tabs::is_start(url) {
            if let Some(t) = self.browser.active_mut() {
                t.url = url.to_string();
                t.title = tabs::host_of(url);
                t.icon.clear();
                t.push_hist(url);
            }
            rpc::emit_tabs(self);
        }
    }

    fn on_title(&mut self, title: &str) {
        if title.trim().is_empty() {
            return;
        }
        let is_start = self
            .browser
            .active_tab()
            .map(|t| t.is_start())
            .unwrap_or(false);
        if !is_start {
            if let Some(t) = self.browser.active_mut() {
                t.title = title.to_string();
            }
            rpc::emit_tabs(self);
        }
    }

    fn on_new_window(&mut self, url: &str) {
        if !url.starts_with("http://") && !url.starts_with("https://") {
            return;
        }
        let id = self.browser.open_tab(Some(url.to_string()));
        if let Some(t) = self.browser.tabs.iter().find(|t| t.id == id) {
            let u = t.url.clone();
            rpc::load_active(self, &u);
        }
        rpc::emit_tabs(self);
    }
}
