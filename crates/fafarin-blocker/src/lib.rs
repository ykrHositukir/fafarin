//! 広告ブロック フィルタエンジン（設計書 第11章）
//!
//! EasyList / uBlock 系構文の実用サブセット:
//!
//! | 構文 | 意味 |
//! |---|---|
//! | `||example.com^` | ドメインアンカー（サブドメイン含む） |
//! | `||example.com/ads^` | ホスト + パス接頭辞アンカー |
//! | `@@...` | 例外（allow）ルール |
//! | `$script`, `$image`, `$xhr`, `$subdocument` | リソースタイプ制限 |
//! | `$third-party` / `$~third-party` | サードパーティ制限 |
//! | `!` コメント / `[Adblock Plus ...]` ヘッダ | 無視 |
//!
//! M4 で SIMD 検索（memchr 系）と CEF ResourceRequestHandler 統合を実装。

mod parse;

#[cfg(test)]
mod tests;

use parse::{host_of, parse_line, path_of};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum ResourceType {
    Script,
    Image,
    Xhr,
    Subdocument,
    Other,
}

impl ResourceType {
    fn from_token(t: &str) -> Option<Self> {
        match t {
            "script" => Some(Self::Script),
            "image" => Some(Self::Image),
            "xhr" | "xmlhttprequest" => Some(Self::Xhr),
            "subdocument" | "frame" => Some(Self::Subdocument),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Verdict {
    Block,
    Allow,
    NoMatch,
}

#[derive(Debug, Clone)]
pub struct NetworkFilter {
    /// マッチ対象パターン（`||` はドメインアンカーとして格納）
    pub pattern: String,
    /// `||` アンカー。ホストのみ、または「ホスト/パス接頭辞」
    pub domain_anchor: Option<String>,
    pub resource_types: Vec<ResourceType>,
    pub third_party: Option<bool>,
    pub exception: bool,
}

/// フィルタセット。
#[derive(Debug, Clone, Default)]
pub struct FilterEngine {
    filters: Vec<NetworkFilter>,
}

impl FilterEngine {
    pub fn from_easylist(text: &str) -> Self {
        let filters = text
            .lines()
            .filter_map(parse_line)
            .collect();
        Self { filters }
    }

    pub fn len(&self) -> usize {
        self.filters.len()
    }

    pub fn is_empty(&self) -> bool {
        self.filters.is_empty()
    }

    /// URL とリクエスト文脈から判定。例外ルールが優先。
    pub fn verdict(&self, url: &str, ty: ResourceType, third_party: bool) -> Verdict {
        let host = host_of(url);
        let mut blocked = false;
        for f in &self.filters {
            if !f.matches(url, host, ty, third_party) {
                continue;
            }
            if f.exception {
                return Verdict::Allow;
            }
            blocked = true;
        }
        if blocked {
            Verdict::Block
        } else {
            Verdict::NoMatch
        }
    }
}

impl NetworkFilter {
    fn matches(
        &self,
        url: &str,
        host: &str,
        ty: ResourceType,
        third_party: bool,
    ) -> bool {
        if let Some(tp) = self.third_party {
            if tp != third_party {
                return false;
            }
        }
        if !self.resource_types.is_empty()
            && !self.resource_types.contains(&ty)
        {
            return false;
        }
        if let Some(dom) = &self.domain_anchor {
            // アンカーは「ホスト」または「ホスト/パス接頭辞」の2形。
            // 例: ||ads.example.com^ / ||ads.example.com/allowed^
            let (anchor_host, anchor_path) = match dom.split_once('/') {
                Some((h, p)) => (h, Some(p)),
                None => (dom.as_str(), None),
            };
            if !host.ends_with(anchor_host) {
                return false;
            }
            // ドメイン境界確認（ad.example.com が ||example.com にマッチ、
            // ただし notad.example.com はマッチしない）
            let rest = &host[..host.len() - anchor_host.len()];
            if !(rest.is_empty() || rest.ends_with('.')) {
                return false;
            }
            if let Some(p) = anchor_path {
                // パス接頭辞確認。||ads.example.com/allowed は
                // https://ads.example.com/allowed.png にマッチする
                let want = ["/", p].concat();
                if !path_of(url).starts_with(&want) {
                    return false;
                }
            }
            return true;
        }
        url.contains(&self.pattern)
    }
}
