//! tao ウィンドウ + wry Webview の起動とイベント配線（tao クラシック API）

use crate::extensions;
use crate::files;
use crate::inject;
use crate::rpc;
use crate::rpc::load_session;
use crate::tabs;
use crate::tabs::Browser;
use crate::EngineConfig;
use anyhow::{Context, Result};
use serde_json::Value;
use std::collections::HashSet;
use tao::dpi::LogicalSize;
use tao::event::{Event, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoop, EventLoopBuilder, EventLoopProxy};
use tao::window::{Window, WindowBuilder, Icon};
use wry::{NewWindowResponse, PageLoadEvent, WebContext, WebView, WebViewBuilder};

/// イベントループへのユーザーイベント（Webview コールバックから投入）
#[derive(Debug, Clone)]
pub enum AppEvent {
    ShellIpc(String),
    ContentIpc(String),
    PageLoad { finished: bool, url: String },
    Title(String),
    NewWindow(String),
    /// スプラッシュを閉じる（シェル描画完了 / タイムアウト）
    CloseSplash,
}

pub struct State {
    pub window: Option<Window>,
    pub shell: Option<WebView>,
    pub content: Option<WebView>,
    pub browser: Browser,
    pub cfg: EngineConfig,
    /// インストール済み拡張機能（起動時に data_dir/extensions から読み込む）
    pub exts: Vec<extensions::InstalledExt>,
    /// Linux（WebKitGTK）向けに WebContext を Webview と同じ期間生存させる
    pub ctx: Option<WebContext>,
    /// 起動後最初の HUD 表示でのみドロップアニメを再生するフラグ
    pub boot_anim_done: bool,
    /// スプラッシュ（メイン UI が描けるまでの「白い画面」に表示する小窓）
    pub splash: Option<(Window, WebView)>,
    /// スプラッシュ用 WebContext（Linux では Webview と同じ期間生存させる）
    pub splash_ctx: Option<WebContext>,
    /// ブックマーク（bookmarks.json・Safari 互換でエンジン側が管理）
    pub bookmarks: Vec<Value>,
    /// 読書リスト（readinglist.json）
    pub reading: Vec<Value>,
    /// ブックマーク / 読書リスト項目の ID 採番
    pub next_item_id: u64,
    /// 広告ブロッカー: 全体スイッチ（既定 ON）
    pub adblock_on: bool,
    /// 広告ブロッカー恒久除外サイト（ホスト）。全体スイッチを ON にすると解消
    pub adblock_excl: HashSet<String>,
    /// タブ一時オフ（タブを閉じたら消える）
    pub adblock_taboff: HashSet<u64>,
    /// 累計ブロック数 / 推定解放バイト（adstats.json に永続化）
    pub ad_total: u64,
    pub ad_bytes: u64,
    /// 前回終了時のセッション（session.json・復元判定に使用）
    pub saved_session: Option<Value>,
    /// 「復元しない」を選択済みか（"ask" モードの再表示防止）
    pub session_dismissed: bool,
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

/// ウィンドウアイコン（RGBA 128×128 をビルド時に埋め込み）。
/// build.rs が assets/*.b64 から生成する。
fn load_window_icon() -> Option<Icon> {
    // build.rs が assets/*.b64 から書き出した RGBA（128×128）
    const ICON_RGBA: &[u8] = include_bytes!(env!("FAFARIN_ICON_RGBA"));
    const W: u32 = 128;
    const H: u32 = 128;
    Icon::from_rgba(ICON_RGBA.to_vec(), W, H).ok()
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
        exts: Vec::new(),
        ctx: None,
        boot_anim_done: false,
        splash: None,
        splash_ctx: None,
        bookmarks: Vec::new(),
        reading: Vec::new(),
        next_item_id: 1,
        adblock_on: true,
        adblock_excl: HashSet::new(),
        adblock_taboff: HashSet::new(),
        ad_total: 0,
        ad_bytes: 0,
        saved_session: None,
        session_dismissed: false,
    };
    state.load_adstats();
    state.saved_session = load_session(&state.cfg.data_dir);
    state.bookmarks = rpc::load_json_array(&state.cfg.data_dir, "bookmarks.json");
    state.reading = rpc::load_json_array(&state.cfg.data_dir, "readinglist.json");
    let max_id = state
        .bookmarks
        .iter()
        .chain(state.reading.iter())
        .filter_map(|v| v.get("id").and_then(|i| i.as_u64()))
        .max()
        .unwrap_or(0);
    state.next_item_id = max_id + 1;
    // 初回起動時は既定のブックマーク（Safari のお気に入り相当）をシード
    if state.bookmarks.is_empty() && !state.cfg.data_dir.join("bookmarks.json").exists() {
        state.bookmarks = serde_json::from_str::<Vec<Value>>(r#"[
            {"id": 1, "title": "Apple (日本)", "url": "https://www.apple.com/jp/"},
            {"id": 2, "title": "GitHub", "url": "https://github.com"},
            {"id": 3, "title": "Human Interface Guidelines", "url": "https://developer.apple.com/design/"},
            {"id": 4, "title": "Qiita", "url": "https://qiita.com/"}
        ]"#).unwrap_or_default();
        state.next_item_id = 5;
        let seed = serde_json::to_string_pretty(&state.bookmarks).unwrap_or_default();
        let _ = std::fs::write(state.cfg.data_dir.join("bookmarks.json"), seed);
    }
    state
        .build(&event_loop, &proxy)
        .map_err(|e| {
            tracing::error!(err = %format!("{e:#}"), "初期化失敗");
            e
        })?;
    // インストール済み拡張機能を読み込む（失敗時は空のまま続行）
    state.exts = extensions::load_installed(&state.cfg.data_dir);
    tracing::info!(count = state.exts.len(), "拡張機能を読み込み");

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
            Event::UserEvent(AppEvent::CloseSplash) => state.close_splash(),
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => {
                *control_flow = ControlFlow::Exit;
            }
            Event::WindowEvent { event: WindowEvent::Focused(focused), .. } => {
                // Safari 互換: ウィンドウ非アクティブ時はトラフィックライトをグレー化
                rpc::emit_winfocus(&state, focused);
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
            Event::LoopDestroyed => {
                // 終了時にセッションを保存（次回起動の復元用）
                let v = state.browser.session_json();
                if let Ok(s) = serde_json::to_string(&v) {
                    let _ = std::fs::write(state.cfg.data_dir.join("session.json"), s);
                }
                tracing::info!("Fafarin 終了");
            }
            _ => {}
        }
    })
}

impl State {
    fn build(&mut self, el: &EventLoop<AppEvent>, proxy: &EventLoopProxy<AppEvent>) -> Result<()> {
        // ---- スプラッシュ（真っ白な起動画面に「Fafarin browser vr.X by MaruRiln / Made in Japan」を描く） ----
        // メインウィンドウの WebView2 が初描画するまでの間、デスクトップ中央下に小窓を出す。
        let splash = self.build_splash(el);
        if let Some((sw, sv)) = splash {
            self.splash = Some((sw, sv));
        }

        let icon = load_window_icon();
        let mut wb = WindowBuilder::new()
            .with_title("Fafarin")
            .with_inner_size(LogicalSize::new(1280.0f64, 832.0f64))
            .with_min_inner_size(LogicalSize::new(640.0f64, 420.0f64))
            .with_resizable(true)
            .with_decorations(false)
            // デスクトップが透ける半透明 UI（Liquid Glass）。両 Webview も透過し、
            // スタートページは rgba 背景で下のデスクトップが見える。
            .with_transparent(true)
            .with_maximized(true);
        if let Some(ic) = icon {
            wb = wb.with_window_icon(Some(ic));
        }
        let win = wb
            .build(el)
            .context("ウィンドウ生成に失敗")?;

        let data_dir = self.cfg.data_dir.clone();
        let exts_dir = data_dir.join("extensions");
        let mut ctx = WebContext::new(Some(data_dir.join("webview")));

        // ---- シェル UI（全ウィンドウ・自動リサイズ） ----
        let bundle = self.cfg.ui_bundle_dir.clone();
        let bundle_sh = bundle.clone();
        let exts_sh = exts_dir.clone();
        let proxy_sh = proxy.clone();
        let shell_url = native_url(&self.cfg.shell_url);
        let shell = WebViewBuilder::new_with_web_context(&mut ctx)
            .with_transparent(true)
            .with_custom_protocol("fafarin".into(), move |_, req| {
                files::serve_ext(&bundle_sh, &exts_sh, req)
            })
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
        // Safari テーマではページ内 HUD（Liquid Glass）がツールバーを描くため
        // 子 WebView を窓全面（y=0）に置く。Vivaldi / Original は従来どおり
        // シェルのツールバー帯（88px）の下に置く。
        let bundle2 = bundle;
        let exts_c = exts_dir;
        let proxy_c = proxy.clone();
        let proxy_pl = proxy.clone();
        let proxy_t = proxy.clone();
        let proxy_nw = proxy.clone();
        let start = self.cfg.start_url.clone();
        let full_h = 832.0f64;
        let (c_x, c_y) = match self.cfg.settings.theme.as_str() {
            "vivaldi" | "original" => (0.0, 88.0),
            _ => (0.0, 0.0),
        };
        let content = WebViewBuilder::new_with_web_context(&mut ctx)
            // スタートページでデスクトップを透けさせるため透過（実サイトは
            // 不透明な body を描くため表示に影響しない）
            .with_transparent(true)
            .with_custom_protocol("fafarin".into(), move |_, req| {
                files::serve_ext(&bundle2, &exts_c, req)
            })
            .with_initialization_script(inject::CONTENT_SCRIPT)
            // Edg トークンなしの Chrome UA（ストアの「Microsoft Edge」誘導を防ぐ）
            .with_user_agent(extensions::CHROME_UA)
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
            .with_bounds(rpc::wry_rect((c_x, c_y, 1280.0, full_h - c_y)))
            .with_url(native_url(&start))
            .build_as_child(&win)
            .context("コンテンツ Webview 生成に失敗")?;

        self.window = Some(win);
        self.shell = Some(shell);
        self.content = Some(content);
        self.ctx = Some(ctx);
        // スプラッシュはシェルが「描けた」ことを報告してきたら閉じる（shell.ready IPC）。
        // 報告がなくてもシェル生成から 2.5 秒経ったら自動で閉じる。
        if self.splash.is_some() {
            let proxy_sp = proxy.clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_millis(2500));
                let _ = proxy_sp.send_event(AppEvent::CloseSplash);
            });
        }
        // スタート背景が未設定のときは Windows Acrylic（背面ぼかし）を有効化。
        // 非対応環境では Err を無視して従来どおり透過で動く。
        #[cfg(windows)]
        self.update_acrylic();
        // セッション復元（"auto" のみ自動。"ask" は HUD がポップアップで確認）。
        // 復元したらアクティブタブの URL を子 Webview へロードし直す。
        if self.cfg.settings.session_restore == "auto" {
            if let Some(url) = rpc::apply_saved_session(self) {
                rpc::load_active(self, &url);
                tracing::info!(url = %url, "前回のセッションを自動復元");
            }
        }
        Ok(())
    }

    /// スプラッシュウィンドウ（中央下・小窓・白背景）を生成する。
    /// 失敗時は None（スプラッシュなしで通常起動・致命的ではない）。
    fn build_splash(&mut self, el: &EventLoop<AppEvent>) -> Option<(Window, WebView)> {
        let bundle = self.cfg.ui_bundle_dir.clone();
        if !bundle.join("splash").join("index.html").exists() {
            return None;
        }
        let win = WindowBuilder::new()
            .with_title("Fafarin")
            .with_decorations(false)
            .with_resizable(false)
            .with_always_on_top(true)
            .with_inner_size(LogicalSize::new(460.0f64, 132.0f64))
            .build(el)
            .ok()?;
        // 画面の中央・やや下（真ん中の下くらい）に配置
        if let Some(m) = win.current_monitor() {
            let size = m.size();
            let (ww, wh) = (460i32, 132i32);
            let x = (size.width as i32 - ww) / 2;
            let y = (size.height as i32) * 3 / 5 - wh / 2;
            win.set_outer_position(tao::dpi::PhysicalPosition::new(x.max(0), y.max(0)));
        }
        let mut sp_ctx = WebContext::new(Some(self.cfg.data_dir.join("webview")));
        let url = native_url("fafarin://localhost/splash/index.html");
        let wv = WebViewBuilder::new_with_web_context(&mut sp_ctx)
            .with_custom_protocol("fafarin".into(), move |_, req| {
                files::serve(&bundle, req)
            })
            .with_url(url.as_str())
            .build(&win)
            .ok()?;
        self.splash_ctx = Some(sp_ctx);
        Some((win, wv))
    }

    /// スプラッシュを閉じる（シェル描画後 / タイムアウト後）。
    /// tao に Window::close はないため、非表示化してから drop する。
    pub fn close_splash(&mut self) {
        if let Some((w, _)) = self.splash.take() {
            tracing::info!("スプラッシュを閉じます");
            w.set_visible(false);
            // drop で閉じる（イベントループが Window drop を処理する）
        }
    }

    /// スタート背景設定に応じて Windows Acrylic（背面ぼかし）を付け替える。
    /// 背景なし → 有効 / 背景画像あり → 解除。失敗は無視（透過のまま）。
    #[cfg(windows)]
    pub fn update_acrylic(&self) {
        let Some(w) = self.window.as_ref() else {
            return;
        };
        if self.cfg.settings.start_background.is_none() {
            let _ = window_vibrancy::apply_acrylic(w, None);
            tracing::info!("Acrylic（背面ぼかし）を有効化");
        } else {
            let _ = window_vibrancy::clear_acrylic(w);
            tracing::info!("Acrylic を解除（背景画像設定）");
        }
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
            Some("drag") => {
                // ページ内 HUD の空き帯ドラッグ → ウィンドウ移動
                if let Some(w) = self.window.as_ref() {
                    let _ = w.drag_window();
                }
            }
            Some("shell.ready") => {
                // シェル UI が描けた → スプラッシュを閉じる
                self.close_splash();
            }
            Some("ctx") => {
                // コンテンツ側の右クリック → ページ内 HUD の Mac 風メニューへ。
                // HUD は子 Webview 内に存在するため座標はそのまま使える。
                let ev = serde_json::json!({
                    "type": "ctxmenu",
                    "x": outer.get("x").and_then(|v| v.as_f64()).unwrap_or(0.0),
                    "y": outer.get("y").and_then(|v| v.as_f64()).unwrap_or(0.0),
                    "href": outer.get("href").and_then(|v| v.as_str()).unwrap_or(""),
                    "src": outer.get("src").and_then(|v| v.as_str()).unwrap_or(""),
                    "text": outer.get("text").and_then(|v| v.as_str()).unwrap_or(""),
                });
                if let Some(c) = self.content.as_ref() {
                    let js = format!(
                        "window.__fafarinEvent({})",
                        serde_json::to_string(&ev).unwrap_or_else(|_| "null".into())
                    );
                    let _ = c.evaluate_script(js.as_str());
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
            // ズーム / ミュートを再適用（タブ単位で永続化・Safari 互換）
            rpc::apply_view_settings(self);
            // 広告ブロック（全体 ON / 恒久除外 / タブ一時オフをここで判定）
            self.inject_adblock(url);
            // インストール済み拡張機能のコンテンツスクリプトを注入
            self.inject_extensions(url);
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

    /// 広告ブロックを適用すべきページかを判定し、適用なら AD_BLOCK_JS を注入。
    /// 判定要素: 全体スイッチ / 恒久除外（ホスト）/ タブ一時オフ。
    fn inject_adblock(&self, url: &str) {
        if !self.adblock_on || tabs::is_start(url) || url.contains("fafarin.localhost") {
            return;
        }
        let host = tabs::host_of(url);
        if host.is_empty() || self.adblock_excl.contains(&host) {
            return;
        }
        let tab_off = self
            .browser
            .active_tab()
            .map(|t| self.adblock_taboff.contains(&t.id))
            .unwrap_or(false);
        if tab_off {
            return;
        }
        if let Some(c) = self.content.as_ref() {
            let _ = c.evaluate_script(inject::AD_BLOCK_JS);
            tracing::info!(host = %host, "広告ブロック適用");
        }
    }

    /// adstats.json を読み込む（無ければ既定値のまま）。
    fn load_adstats(&mut self) {
        let path = self.cfg.data_dir.join("adstats.json");
        let Ok(raw) = std::fs::read_to_string(&path) else {
            return;
        };
        let Ok(v) = serde_json::from_str::<Value>(&raw) else {
            return;
        };
        self.ad_total = v.get("total").and_then(|x| x.as_u64()).unwrap_or(0);
        self.ad_bytes = v.get("bytes").and_then(|x| x.as_u64()).unwrap_or(0);
        self.adblock_on = v.get("enabled").and_then(|x| x.as_bool()).unwrap_or(true);
        if let Some(arr) = v.get("exclusions").and_then(|x| x.as_array()) {
            for h in arr {
                if let Some(s) = h.as_str() {
                    self.adblock_excl.insert(s.to_string());
                }
            }
        }
    }

    /// adstats.json を保存（ブロック報告 / スイッチ / 除外変更のたび）。
    pub fn save_adstats(&self) {
        let v = serde_json::json!({
            "total": self.ad_total,
            "bytes": self.ad_bytes,
            "enabled": self.adblock_on,
            "exclusions": self.adblock_excl.iter().collect::<Vec<_>>(),
        });
        let path = self.cfg.data_dir.join("adstats.json");
        if let Ok(s) = serde_json::to_string_pretty(&v) {
            let _ = std::fs::write(path, s);
        }
    }

    /// content_scripts.matches に合致する拡張機能の JS / CSS を注入する。
    /// chrome シム → JS → CSS（style 要素）の順。
    fn inject_extensions(&self, url: &str) {
        if self.exts.is_empty() {
            return;
        }
        if let Some(c) = self.content.as_ref() {
            for ext in &self.exts {
                if !ext.enabled {
                    continue;
                }
                let hit = ext
                    .matches
                    .iter()
                    .any(|m| extensions::match_url(m, url));
                if !hit {
                    continue;
                }
                let _ = c.evaluate_script(extensions::shim_script(&ext.id).as_str());
                for js in &ext.js {
                    let _ = c.evaluate_script(js.as_str());
                }
                for css in &ext.css {
                    if let Ok(esc) = serde_json::to_string(css) {
                        let js = format!(
                            "(function(){{var s=document.createElement('style');s.textContent={};(document.head||document.documentElement).appendChild(s);}})();",
                            esc
                        );
                        let _ = c.evaluate_script(js.as_str());
                    }
                }
            }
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
        rpc::open_url_new_tab(self, url);
    }
}
