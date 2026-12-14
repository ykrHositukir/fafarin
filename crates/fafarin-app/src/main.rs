//! Fafarin ブラウザ アプリケーション本体（設計書 第2章・第14章）
//!
//! 起動シーケンス:
//!   1. tracing 初期化
//!   2. 設定読込（%APPDATA%/fafarin/settings.json、無ければ既定値）
//!   3. CEF 初期化 + メインウィンドウ生成（fafarin-cef::run）
//!   4. fafarin://shell をロードして UI を表示

use anyhow::{Context, Result};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;

/// ユーザー設定（初回起動ウィザードで UI 種別を選択: 設計書 第1章）
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Settings {
    /// "safari26" | "vivaldi" | "original"
    pub ui_theme: String,
    /// 上タブ / サイドタブ（設定画面から切替可能）
    pub tabs_on_side: bool,
    /// 既定検索エンジン（既定: Google）
    pub default_search_engine: String,
    /// スタート背景 / 全体背景を独立設定（設計書 第8章）
    pub start_background: Option<String>,
    pub global_background: Option<String>,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            ui_theme: "safari26".into(),
            tabs_on_side: false,
            default_search_engine: "google".into(),
            start_background: None,
            global_background: None,
        }
    }
}

/// 設定ファイルの読み込み。存在しなければ既定値を返す。
pub fn load_settings(data_dir: &std::path::Path) -> Result<Settings> {
    let path = data_dir.join("settings.json");
    if path.exists() {
        let raw = std::fs::read_to_string(&path)
            .with_context(|| format!("設定読込失敗: {}", path.display()))?;
        Ok(serde_json::from_str(&raw)?)
    } else {
        Ok(Settings::default())
    }
}

fn main() -> Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "fafarin=info,warn".into()),
        )
        .init();

    let data_dir = dirs_data_dir()?;
    std::fs::create_dir_all(&data_dir)?;
    let settings = load_settings(&data_dir)?;
    tracing::info!(?settings, "Fafarin 起動");

    let config = fafarin_cef::BrowserConfig {
        settings: fafarin_cef::CefSettings {
            cache_path: data_dir.join("cef-cache").display().to_string(),
            locale: "ja".into(),
            remote_debugging_port: None,
        },
        ui_bundle_dir: PathBuf::from("ui_bundle"),
        start_url: "fafarin://shell/index.html".into(),
    };

    fafarin_cef::run(config)
}

/// %APPDATA%/fafarin（Windows）/ ~/.local/share/fafarin（それ以外・開発用）
fn dirs_data_dir() -> Result<PathBuf> {
    if let Some(appdata) = std::env::var_os("APPDATA") {
        return Ok(PathBuf::from(appdata).join("fafarin"));
    }
    let home = std::env::var_os("HOME")
        .map(PathBuf::from)
        .context("APPDATA も HOME も設定されていません")?;
    Ok(home.join(".local/share/fafarin"))
}
