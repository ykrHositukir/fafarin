//! 拡張機能ホスト（設計書 第10章・第11章）
//!
//! - **MV3 互換**: Chrome 拡張（Manifest V3）の manifest 解析、service worker、
//!   content script、主要 chrome.* API の架橋。
//! - **fafarin.\* API**: 独自名前空間（テーマ・ウィジェット・タブ制御・ブロッカー等）。
//! - **.fext パッケージ**: ZIP + manifest.json + Ed25519 署名ブロック。
//! - **内蔵ストア**: fafarin://start の「Fafarin拡張機能」タブからインストール。
//!
//! M4 で実ローダ実装。本ファイルはデータモデルとパースの骨格。

use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;

/// Chrome MV3 manifest の主要フィールド
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ManifestV3 {
    pub manifest_version: u32,
    pub name: String,
    pub version: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub permissions: BTreeSet<String>,
    #[serde(default)]
    pub host_permissions: BTreeSet<String>,
    /// content scripts の登録（matches / js / css）
    #[serde(default)]
    pub content_scripts: Vec<ContentScript>,
    /// service worker（background.type = "module"）
    #[serde(default)]
    pub background: Option<Background>,
    /// fafarin 拡張のみ: 独自 API の権限要求（例: "fafarin.theme"）
    #[serde(default)]
    pub fafarin_permissions: BTreeSet<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ContentScript {
    pub matches: Vec<String>,
    #[serde(default)]
    pub js: Vec<String>,
    #[serde(default)]
    pub css: Vec<String>,
    #[serde(default)]
    pub run_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Background {
    #[serde(rename = "service_worker")]
    pub service_worker: String,
    #[serde(rename = "type", default)]
    pub kind: Option<String>,
}

/// manifest.json をパース（MV3 のみ受付）。
pub fn parse_manifest(json: &str) -> Result<ManifestV3, ExtensionError> {
    let m: ManifestV3 =
        serde_json::from_str(json).map_err(ExtensionError::InvalidManifest)?;
    if m.manifest_version != 3 {
        return Err(ExtensionError::UnsupportedVersion(m.manifest_version));
    }
    Ok(m)
}

#[derive(Debug, thiserror::Error)]
pub enum ExtensionError {
    #[error("manifest.json が不正です: {0}")]
    InvalidManifest(#[source] serde_json::Error),
    #[error("MV3 のみ対応です（manifest_version = {0}）")]
    UnsupportedVersion(u32),
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_mv3_manifest() {
        let json = r#"{
            "manifest_version": 3,
            "name": "YouTube Ad Skipper",
            "version": "1.0.0",
            "fafarin_permissions": ["fafarin.blocker", "fafarin.tabs"]
        }"#;
        let m = parse_manifest(json).unwrap();
        assert!(m.fafarin_permissions.contains("fafarin.blocker"));
    }
}
