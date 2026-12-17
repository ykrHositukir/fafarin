//! Fafarin ブラウザ アプリ本体
//!
//! 起動シーケンス:
//!   1. ログ初期化（%APPDATA%/fafarin/fafarin.log）+ panic フック
//!   2. 設定読込（%APPDATA%/fafarin/settings.json）
//!   3. エンジン起動（tao ウィンドウ + WebView2）

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use anyhow::{Context, Result};
use fafarin_engine::{EngineConfig, EngineSettings};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::Mutex;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Settings {
    /// "safari" | "vivaldi" | "original"
    #[serde(default)]
    pub ui_theme: String,
    /// 既定検索エンジン（既定: Google）
    #[serde(default)]
    pub default_search_engine: String,
    /// ツールバー構成 "safari2"（タブ統合・既定） | "safari1"（下段タブバー）
    #[serde(default)]
    pub toolbar: String,
    /// カラースキーム "system"（既定） | "light" | "dark"
    #[serde(default)]
    pub scheme: String,
    /// スタートページ "fafarin"（既定） | "vivaldi"（設定からのみ切替）
    #[serde(default)]
    pub startup: String,
    /// スタート背景（None = デスクトップ透け半透明 / 画像 URL・パス = それを敷く）
    #[serde(default)]
    pub start_background: Option<String>,
    /// タブ幅レイアウト "big"（選択タブを大きく・既定） | "equal"（全部均等）
    #[serde(default)]
    pub tab_layout: String,
    /// セッション復元 "auto"（既定） | "ask"（起動時に確認） | "off"
    #[serde(default)]
    pub session_restore: String,
    /// タブ段組み 1（既定） | 2 | 3
    #[serde(default)]
    pub tab_stack: u32,
    /// 選択タブ幅 px（0 = 自動）
    #[serde(default)]
    pub tab_w_act: f64,
    /// 非選択タブ幅 px（0 = 自動）
    #[serde(default)]
    pub tab_w_inact: f64,
    /// 起動アニメーション（UI がフローしながら配置に移動する・既定 ON）
    #[serde(default = "default_true")]
    pub boot_anim: bool,
    /// ブックマークバー（既定 OFF）
    #[serde(default)]
    pub bookmarks_bar: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            ui_theme: "safari".into(),
            default_search_engine: "google".into(),
            toolbar: "safari2".into(),
            scheme: "system".into(),
            startup: "fafarin".into(),
            start_background: None,
            tab_layout: "big".into(),
            session_restore: "auto".into(),
            tab_stack: 1,
            tab_w_act: 0.0,
            tab_w_inact: 0.0,
            boot_anim: true,
            bookmarks_bar: false,
        }
    }
}

fn default_true() -> bool {
    true
}

pub fn load_settings(data_dir: &std::path::Path) -> Result<Settings> {
    let path = data_dir.join("settings.json");
    if path.exists() {
        let raw = std::fs::read_to_string(&path)
            .with_context(|| format!("設定読込失敗: {}", path.display()))?;
        Ok(serde_json::from_str(&raw).unwrap_or_default())
    } else {
        Ok(Settings::default())
    }
}

fn main() -> Result<()> {
    let data_dir = dirs_data_dir()?;
    std::fs::create_dir_all(&data_dir)?;
    install_panic_hook(&data_dir);
    init_logging(&data_dir);

    let settings = load_settings(&data_dir)?;
    tracing::info!(?settings, "Fafarin 起動");

    let bundle = fafarin_engine::find_ui_bundle(&data_dir)?;
    let theme = match settings.ui_theme.as_str() {
        "vivaldi" | "original" => settings.ui_theme.clone(),
        _ => "safari".to_string(),
    };
    // スタートページ種別: テーマが Safari のときだけ設定の startup を反映する
    // （Vivaldi テーマならスタートページも Vivaldi になる）。既定は Fafarin
    // スタートなので、Vivaldi で起動することは設定で明示したときのみ。
    let start_ui = if theme == "safari" && settings.startup == "vivaldi" {
        "vivaldi".to_string()
    } else {
        theme.clone()
    };
    let config = EngineConfig {
        ui_bundle_dir: bundle,
        data_dir,
        settings: EngineSettings {
            theme: theme.clone(),
            search_engine: settings.default_search_engine.clone(),
            toolbar: match settings.toolbar.as_str() {
                "safari1" | "safari2" => settings.toolbar.clone(),
                _ => "safari2".to_string(),
            },
            scheme: match settings.scheme.as_str() {
                "light" | "dark" | "system" => settings.scheme.clone(),
                _ => "system".to_string(),
            },
            startup: match settings.startup.as_str() {
                "fafarin" | "vivaldi" | "custom" => settings.startup.clone(),
                _ => "fafarin".to_string(),
            },
            start_background: settings.start_background.clone(),
            tab_layout: match settings.tab_layout.as_str() {
                "equal" => "equal".to_string(),
                _ => "big".to_string(),
            },
            session_restore: match settings.session_restore.as_str() {
                "ask" => "ask".to_string(),
                "off" => "off".to_string(),
                _ => "auto".to_string(),
            },
            tab_stack: settings.tab_stack.clamp(1, 3),
            tab_w_act: settings.tab_w_act,
            tab_w_inact: settings.tab_w_inact,
            boot_anim: settings.boot_anim,
            bookmarks_bar: settings.bookmarks_bar,
        },
        start_url: format!("fafarin://localhost/start/index.html?ui={}", start_ui),
        shell_url: format!("fafarin://localhost/shell/index.html?ui={}", theme),
    };
    fafarin_engine::run(config)
}

/// %APPDATA%/fafarin（Windows）／ ~/.local/share/fafarin（開発用）
fn dirs_data_dir() -> Result<PathBuf> {
    if let Some(appdata) = std::env::var_os("APPDATA") {
        return Ok(PathBuf::from(appdata).join("fafarin"));
    }
    let home = std::env::var_os("HOME")
        .map(PathBuf::from)
        .context("APPDATA も HOME も未設定です")?;
    Ok(home.join(".local/share/fafarin"))
}

fn init_logging(data_dir: &std::path::Path) {
    let file = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(data_dir.join("fafarin.log"));
    if let Ok(f) = file {
        let (writer, _guard) = tracing_appender::non_blocking(f);
        // guard はプロセス生存中 保持する必要があるためリークして固定
        std::mem::forget(_guard);
        tracing_subscriber::fmt()
            .with_env_filter(
                tracing_subscriber::EnvFilter::try_from_default_env()
                    .unwrap_or_else(|_| "fafarin=info,warn".into()),
            )
            .with_writer(Mutex::new(writer))
            .with_ansi(false)
            .init();
    } else {
        tracing_subscriber::fmt()
            .with_env_filter(
                tracing_subscriber::EnvFilter::try_from_default_env()
                    .unwrap_or_else(|_| "fafarin=info,warn".into()),
            )
            .init();
    }
}

fn install_panic_hook(data_dir: &std::path::Path) {
    let path = data_dir.join("crash.log");
    std::panic::set_hook(Box::new(move |info| {
        let msg = format!(
            "[{}] panic: {}\n",
            chrono_like_now(),
            info
        );
        use std::io::Write as _;
        if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(&path) {
            let _ = f.write_all(msg.as_bytes());
        }
        let _ = std::fs::write(std::env::temp_dir().join("fafarin-panic.txt"), &msg);
    }));
}

fn chrono_like_now() -> String {
    let secs = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    format!("unix={}", secs)
}
