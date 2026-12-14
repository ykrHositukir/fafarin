//! プロファイル同期（設計書 第13章）
//!
//! Google アカウント連携でブックマーク / 履歴 / 設定 / スタートページ構成を同期。
//!
//! M6 で実装する内容:
//!   - Google OAuth 2.0（PKCE、ローカルループバックリダイレクト）
//!   - 同期データは DPAPI で暗号化して %APPDATA%/fafarin/sync.db へ保存
//!   - 競合解決: last-writer-wins + 衝突ログ
//!
//! 本ファイルは同期ペイロードのデータモデル。

use serde::{Deserialize, Serialize};

/// 同期対象のペイロード（versioned）。
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SyncPayload {
    /// ペイロードスキーマのバージョン
    pub schema_version: u32,
    pub bookmarks: Vec<BookmarkNode>,
    #[serde(default)]
    pub history: Vec<HistoryEntry>,
    #[serde(default)]
    pub settings: serde_json::Value,
    /// スタートページのウィジェット配置（設計書 第8章）
    #[serde(default)]
    pub start_layout: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BookmarkNode {
    pub id: String,
    pub parent_id: Option<String>,
    pub title: String,
    pub url: Option<String>,
    pub children: Vec<BookmarkNode>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HistoryEntry {
    pub url: String,
    pub title: String,
    /// RFC 3339
    pub visited_at: String,
}

#[derive(Debug, thiserror::Error)]
pub enum SyncError {
    #[error("OAuth トークンが無効または期限切れです")]
    InvalidToken,
    #[error("同期サーバとの通信に失敗しました（リトライ予定）")]
    Network,
}

/// 同期エンジンの共通インターフェース。
pub trait SyncEngine {
    fn push(&mut self, payload: &SyncPayload) -> Result<(), SyncError>;
    fn pull(&mut self) -> Result<SyncPayload, SyncError>;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn payload_roundtrip() {
        let p = SyncPayload {
            schema_version: 1,
            bookmarks: vec![BookmarkNode {
                id: "b1".into(),
                parent_id: None,
                title: "Fafarin".into(),
                url: Some("https://github.com/ykrHositukir/fafarin".into()),
                children: vec![],
            }],
            history: vec![],
            settings: serde_json::json!({"ui_theme": "safari26"}),
            start_layout: serde_json::json!({"widgets": ["clock"]}),
        };
        let json = serde_json::to_string(&p).unwrap();
        let back: SyncPayload = serde_json::from_str(&json).unwrap();
        assert_eq!(back.schema_version, 1);
        assert_eq!(back.bookmarks[0].title, "Fafarin");
    }
}
