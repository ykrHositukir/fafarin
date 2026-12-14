//! CEF ラッパ（設計書 第2章）
//!
//! M2 マイルストーンで実装する内容:
//!   - CefMainArgs / CefApp / CefClient の構築（cef クレートを利用）
//!   - サブプロセス起動（--type=renderer 等）の分岐
//!   - fafarin:// カスタムスキームの登録（CefSchemeRegistrar）
//!   - CefMessageRouter による JSON-RPC ブリッジ（ui/shell/bridge.js と対）
//!
//! 現段階は骨格のみ。run() は設定を検証して正常終了する。

use anyhow::Result;
use serde::{Deserialize, Serialize};
use std::path::PathBuf;

/// CEF 初期化設定
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CefSettings {
    pub cache_path: String,
    pub locale: String,
    pub remote_debugging_port: Option<u16>,
}

/// ブラウザ起動設定
#[derive(Debug, Clone)]
pub struct BrowserConfig {
    pub settings: CefSettings,
    /// scripts/package-ui.ps1 が生成する ui_bundle/ ディレクトリ
    pub ui_bundle_dir: PathBuf,
    /// 起動時に UI プロセスへ読み込む URL
    pub start_url: String,
}

/// CEF を初期化してメッセージループに入る（M2 で実装）。
pub fn run(config: BrowserConfig) -> Result<()> {
    tracing::info!(
        start_url = %config.start_url,
        ui_bundle = %config.ui_bundle_dir.display(),
        "CEF ラッパ: 骨格モード（M2 で CEF 起動を実装）"
    );
    // TODO(M2): cef::init / CefBrowserHost::CreateBrowser / message loop
    Ok(())
}
