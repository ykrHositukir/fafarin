//! 検索エンジンレジストリ（設計書 第9章）
//!
//! 既定は Google。アドレスバー横の虫眼鏡アイコンから切替可能な
//! 8 エンジンを保持する。

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum SearchEngine {
    Google,
    Bing,
    DuckDuckGo,
    Brave,
    Wikipedia,
    YouTube,
    Amazon,
    AiSearch,
}

impl Default for SearchEngine {
    fn default() -> Self {
        Self::Google
    }
}

impl SearchEngine {
    /// 虫眼鏡メニュー表示名。
    pub fn label(self) -> &'static str {
        match self {
            Self::Google => "Google",
            Self::Bing => "Bing",
            Self::DuckDuckGo => "DuckDuckGo",
            Self::Brave => "Brave Search",
            Self::Wikipedia => "Wikipedia",
            Self::YouTube => "YouTube",
            Self::Amazon => "Amazon",
            Self::AiSearch => "AI 検索",
        }
    }

    /// 検索 URL テンプレート（{q} にクエリを挿入）。
    pub fn template(self) -> &'static str {
        match self {
            Self::Google => "https://www.google.com/search?q={q}",
            Self::Bing => "https://www.bing.com/search?q={q}",
            Self::DuckDuckGo => "https://duckduckgo.com/?q={q}",
            Self::Brave => "https://search.brave.com/search?q={q}",
            Self::Wikipedia => "https://ja.wikipedia.org/wiki/Special:Search?search={q}",
            Self::YouTube => "https://www.youtube.com/results?search_query={q}",
            Self::Amazon => "https://www.amazon.co.jp/s?k={q}",
            Self::AiSearch => "fafarin://ai-search?q={q}",
        }
    }

    /// クエリを URL に変換。
    pub fn build_query(self, query: &str) -> String {
        self.template().replace("{q}", &urlencode(query))
    }

    /// 入力文字列が検索クエリか URL かの判定。
    ///   - スキーム付き / ドットを含む 1 トークン → URL
    ///   - それ以外 → 検索
    pub fn classify_input(input: &str) -> InputKind {
        let t = input.trim();
        if t.is_empty() {
            return InputKind::Empty;
        }
        if t.contains("://") || t.starts_with("localhost") {
            return InputKind::Url;
        }
        if !t.contains(char::is_whitespace)
            && t.contains('.')
            && t.split('.').all(|p| {
                p.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
                    && !p.is_empty()
            })
        {
            return InputKind::Url;
        }
        InputKind::Search
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum InputKind {
    Url,
    Search,
    Empty,
}

fn urlencode(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for b in s.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'.' | b'_' | b'~' => {
                out.push(b as char)
            }
            _ => out.push_str(&format!("%{b:02X}")),
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_is_google() {
        assert_eq!(SearchEngine::default(), SearchEngine::Google);
    }

    #[test]
    fn builds_google_query() {
        assert_eq!(
            SearchEngine::Google.build_query("ブラウザ 開発"),
            "https://www.google.com/search?q=%E3%83%96%E3%83%A9%E3%82%A6%E3%82%B6%20%E9%96%8B%E7%99%BA"
        );
    }

    #[test]
    fn classifies_input() {
        assert_eq!(SearchEngine::classify_input("example.com"), InputKind::Url);
        assert_eq!(SearchEngine::classify_input("https://a.b/c"), InputKind::Url);
        assert_eq!(SearchEngine::classify_input("rust cef"), InputKind::Search);
    }
}
