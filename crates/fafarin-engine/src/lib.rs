//! Fafarin ブラウザエンジン（tao ウィンドウ + wry WebView）
//!
//! 構成:
//!   - メイン Webview = シェル UI（タブバー / アドレスバー / Safari 26 UI）
//!     `fafarin://` カスタムプロトコルで ui_bundle/ から配信
//!   - 子 Webview = 実サイト描画（シェルの下部に重ねる）
//!   - Rust ⇄ UI は JSON-RPC（`window.cefQuery` シム + `__fafarinEvent`）
//!   - タブは Rust 側で管理（履歴・タイトル・実ファビコン）
//!   - 拡張機能は data_dir/extensions に CRX 展開し、ページロード後に注入
//!
//! CEF 依存は廃止し、Windows 11 標準搭載の WebView2 ランタイムを使用する。

pub mod app;
pub mod extensions;
pub mod files;
pub mod inject;
pub mod rpc;
pub mod tabs;

use anyhow::{Context, Result};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

/// エンジン動作設定（fafarin-app から渡す）
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EngineSettings {
    /// "safari" | "vivaldi" | "original"
    pub theme: String,
    /// "google" | "bing" | ... （fafarin-search のキー名）
    pub search_engine: String,
    /// ツールバー構成 "safari2"（タブ統合・従来） | "safari1"（下段タブバー・中央検索）
    #[serde(default = "default_toolbar")]
    pub toolbar: String,
    /// カラースキーム "system" | "light" | "dark"
    #[serde(default = "default_scheme")]
    pub scheme: String,
    /// スタートページ "fafarin" | "vivaldi" | "custom"
    #[serde(default = "default_startup")]
    pub startup: String,
    /// スタート背景（None ならデスクトップが透ける半透明・画像 URL/パスならそれを敷く）
    #[serde(default)]
    pub start_background: Option<String>,
    /// タブ幅レイアウト "big"（選択タブを大きく・既定） | "equal"（全部均等）
    #[serde(default = "default_tab_layout")]
    pub tab_layout: String,
    /// セッション復元 "auto"（自動・既定） | "ask"（起動時に確認） | "off"
    #[serde(default = "default_session_restore")]
    pub session_restore: String,
    /// タブ段組み 1（オフ・既定） | 2 | 3（入りきらない時 二重/三重タブ）
    #[serde(default)]
    pub tab_stack: u32,
    /// 選択タブの幅 px（0 = 自動）
    #[serde(default)]
    pub tab_w_act: f64,
    /// 非選択タブの幅 px（0 = 自動）
    #[serde(default)]
    pub tab_w_inact: f64,
}

fn default_toolbar() -> String {
    "safari2".into()
}
fn default_scheme() -> String {
    "system".into()
}
fn default_startup() -> String {
    "fafarin".into()
}
fn default_tab_layout() -> String {
    "big".into()
}
fn default_session_restore() -> String {
    "auto".into()
}

impl Default for EngineSettings {
    fn default() -> Self {
        Self {
            theme: "safari".into(),
            search_engine: "google".into(),
            toolbar: default_toolbar(),
            scheme: default_scheme(),
            startup: default_startup(),
            start_background: None,
            tab_layout: default_tab_layout(),
            session_restore: default_session_restore(),
            tab_stack: 1,
            tab_w_act: 0.0,
            tab_w_inact: 0.0,
        }
    }
}

/// ブラウザ起動設定
#[derive(Debug, Clone)]
pub struct EngineConfig {
    /// scripts/package-ui.ps1 が生成する ui_bundle/ ディレクトリ
    pub ui_bundle_dir: PathBuf,
    /// %APPDATA%/fafarin（ログ / 設定 / WebView2 プロファイル / 拡張機能）
    pub data_dir: PathBuf,
    pub settings: EngineSettings,
    /// 子 Webview の初期 URL（スタートページ）
    pub start_url: String,
    /// シェル UI の URL
    pub shell_url: String,
}

/// ui_bundle/ を検索する。見つからなければ data_dir に最小限の代替バンドルを
/// 生成して返す（画面に理由を表示するためクラッシュさせない）。
pub fn find_ui_bundle(data_dir: &Path) -> Result<PathBuf> {
    let mut cands: Vec<PathBuf> = Vec::new();
    if let Ok(exe) = std::env::current_exe() {
        if let Some(d) = exe.parent() {
            cands.push(d.join("ui_bundle"));
        }
    }
    if let Ok(cwd) = std::env::current_dir() {
        cands.push(cwd.join("ui_bundle"));
    }
    // 開発時: crates/fafarin-engine → リポジトリ直下 ui/
    if let Ok(manifest) = std::env::var("CARGO_MANIFEST_DIR") {
        cands.push(PathBuf::from(&manifest).join("../../ui"));
    }
    for c in &cands {
        if c.join("shell").is_dir() {
            tracing::info!(dir = %c.display(), "ui_bundle 検出");
            return Ok(c.clone());
        }
    }
    // フォールバックバンドル生成
    let fb = data_dir.join("ui_bundle_fallback");
    let shell = fb.join("shell");
    let start = fb.join("start");
    std::fs::create_dir_all(&shell)?;
    std::fs::create_dir_all(&start)?;
    std::fs::write(shell.join("index.html"), fallback_shell_html())
        .with_context(|| "フォールバックバンドル生成失敗")?;
    std::fs::write(start.join("index.html"), fallback_start_html())?;
    tracing::warn!("ui_bundle が無いためフォールバックを生成: {}", fb.display());
    Ok(fb)
}

/// ブラウザを起動し、ウィンドウが閉じるまでブロックする。
pub fn run(config: EngineConfig) -> Result<()> {
    tracing::info!(bundle = %config.ui_bundle_dir.display(), "エンジン起動");
    app::launch(config)
}

fn fallback_shell_html() -> String {
    format!(
        "<!DOCTYPE html><meta charset='utf-8'><body style='margin:0;background:#1c1c1e;\
color:#f2f2f5;font-family:system-ui;display:grid;place-items:center;height:100vh'>\
<div style='text-align:center'><h1 style='font-size:20px'>UI バンドルが見つかりません</h1>\
<p style='color:#999;font-size:13px'>scripts/package-ui.ps1 を実行して ui_bundle/ を\
作成するか、インストーラーを再入手してください。</p></div></body>"
    )
}

fn fallback_start_html() -> String {
    "<!DOCTYPE html><meta charset='utf-8'><body style='background:#1c1c1e'></body>".into()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fallback_bundle_is_created() {
        let dir = std::env::temp_dir().join(format!("fafarin-test-{}", std::process::id()));
        let b = find_ui_bundle(&dir).unwrap();
        assert!(b.join("shell").join("index.html").exists());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn engine_settings_defaults() {
        // 旧 settings.json（theme/search_engine のみ）でもデフォルトが効く
        let s: EngineSettings =
            serde_json::from_str(r#"{"theme":"safari","search_engine":"google"}"#).unwrap();
        assert_eq!(s.toolbar, "safari2");
        assert_eq!(s.scheme, "system");
        assert_eq!(s.startup, "fafarin");
        assert_eq!(s.tab_layout, "big");
        assert_eq!(s.session_restore, "auto");
        assert_eq!(s.tab_stack, 1);
        assert_eq!(s.tab_w_act, 0.0);
        assert_eq!(s.tab_w_inact, 0.0);
    }
}
